import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useTranslation } from 'react-i18next';
import { AddEquation, CustomBlending, SrcAlphaFactor, Vector2, Vector4, ZeroFactor } from 'three';
import { useMediaQuery } from '@/3d/hooks/useMediaQuery';
import { SceneBoundary } from '@/3d/components/SceneBoundary';
import { TienPhuSky } from '@/3d/tienphu/TienPhuSky';
import { SpiritLake } from '@/3d/tienphu/SpiritLake';
import { SpiritDragon } from '@/3d/tienphu/dragon/SpiritDragon';
import { createOmen } from '@/3d/tienphu/dragon/flight';
import { SpiritEstate } from '@/3d/tienphu/estate/SpiritEstate';
import { aimLens, createTienPhuView, EYE } from '@/3d/tienphu/view';
import { FULLSCREEN_VERT } from '@/3d/shaders/tienPhuSky';
import { farMouth, portalProgress, portalSmooth } from '@/3d/utils/portal';
import { useScrollStore } from '@/stores/useScrollStore';
import land from '@/assets/tien-phu-lab/tien-phu-land.webp';
import lakeMask from '@/assets/tien-phu-lab/tien-phu-lake.webp';
import still from '@/assets/tien-phu-lab/tien-phu-still.webp';
import { coverOf, journeyAt } from './journey';

// Local checks can hold the dragon at one second of its story: ?dragon=12.2
const DRAGON_AT = import.meta.env.DEV && window.location.search.includes('dragon=') ? Number(new URLSearchParams(window.location.search).get('dragon')) : null;

const RADIANS = Math.PI / 180;

/**
 * Scroll drives the lens, which follows a moment behind, like something with weight.
 * `inside`: it walks through the estate. Otherwise it stands still and the picture is framed for it.
 */
function Journey({ coverRef, lensRef, inside, still }) {
  const size = useThree(state => state.size);
  const pose = useRef(null);
  const goal = useRef([]);
  const drift = useRef({ time: 0, x: 0, y: 0, toX: 0, toY: 0 });
  useEffect(() => {
    if (still) return undefined;
    const lean = (event) => {
      if (event.pointerType === 'touch') return;
      drift.current.toX = event.clientX / window.innerWidth * 2 - 1;
      drift.current.toY = event.clientY / window.innerHeight * 2 - 1;
    };
    window.addEventListener('pointermove', lean, { passive: true });
    return () => window.removeEventListener('pointermove', lean);
  }, [still]);
  useFrame((_, delta) => {
    const { storyChapter, chapterProgress } = useScrollStore.getState();
    const next = journeyAt(storyChapter, chapterProgress, goal.current);
    if (inside) next[6] = storyChapter === 'portal' ? next[6] : 1;
    else for (let i = 0; i < 3; i++) next[i] = EYE[i];
    const now = pose.current ??= [...next], air = drift.current, step = Math.min(delta, 0.1);
    const k = still ? 1 : 1 - Math.exp(-step * 5);
    for (let i = 0; i < now.length; i++) now[i] += (next[i] - now[i]) * k;
    coverOf(now[4], now[5], now[6], size.width / size.height, coverRef.current);
    let x = now[0], y = now[1], z = now[2];
    const down = inside ? now[3] : 2.18;
    if (inside && !still) { // a breath of its own, and a slight lean toward the pointer
      air.time += step;
      air.x += (air.toX - air.x) * (1 - Math.exp(-step * 2.5));
      air.y += (air.toY - air.y) * (1 - Math.exp(-step * 2.5));
      const reach = z / 88;
      x += (0.9 * air.x + 0.35 * Math.sin(air.time * 0.21)) * reach;
      y += (-0.35 * air.y + 0.16 * Math.sin(air.time * 0.33 + 1)) * reach;
    }
    aimLens(lensRef.current, [x, y, z], [x, y - Math.tan(down * RADIANS) * z, 0], coverRef.current, size.width, size.height);
  }, -2);
  return null;
}

const SLOW = 1 / 44; // seconds a frame may take, on average, before the scene gives something up

/** Counts two seconds of frames at a time and calls `onSlow` when the machine falls behind. */
function Pace({ onSlow }) {
  const seen = useRef({ frames: 0, time: -1.5 }); // the first moments only warm the shaders up
  useFrame((_, delta) => {
    const now = seen.current;
    if (delta > 0.25) return; // a hidden tab or a page still loading says nothing about the machine
    now.time += delta;
    if (now.time > 0) now.frames += 1;
    if (now.time < 2) return;
    if (now.time / now.frames > SLOW) onSlow();
    now.time = now.frames = 0;
  });
  return null;
}

const MOUTH_FRAG = /* glsl */ `
  uniform vec2 uViewport, uCenter;
  uniform float uRadius, uOpen;
  varying vec2 vUv;
  void main() {
    float d = distance(vec2(vUv.x, 1.0 - vUv.y) * uViewport, uCenter);
    // The edge sits just inside the photon ring, so the ring stays lit in front of the world.
    gl_FragColor = vec4(0.0, 0.0, 0.0, uOpen * (1.0 - smoothstep(uRadius * 0.955, uRadius * 0.985, d)));
  }
`;

/** Cuts the world to the far mouth of the black hole, which opens until it fills the frame. */
function Mouth({ covers, still }) {
  const size = useThree(state => state.size);
  const material = useRef(null);
  const uniforms = useMemo(() => ({ uViewport: { value: new Vector2(1, 1) }, uCenter: { value: new Vector2() }, uRadius: { value: 0 }, uOpen: { value: 0 } }), []);
  useFrame(() => {
    if (!material.current) return;
    const u = material.current.uniforms;
    const { storyChapter, chapterProgress } = useScrollStore.getState();
    const p = portalProgress(storyChapter, chapterProgress, still);
    u.uViewport.value.set(size.width, size.height);
    u.uCenter.value.set(farMouth.x, farMouth.y);
    u.uRadius.value = p >= covers ? 1e6 : farMouth.radius;
    u.uOpen.value = p >= covers ? 1 : portalSmooth(0.47, 0.54, p);
  });
  // Multiplies what is already drawn: colour and alpha both keep only what the mouth shows.
  return <mesh frustumCulled={false} renderOrder={100}>
    <planeGeometry args={[2, 2]} />
    <shaderMaterial ref={material} vertexShader={FULLSCREEN_VERT} fragmentShader={MOUTH_FRAG} uniforms={uniforms}
      transparent depthTest={false} depthWrite={false} toneMapped={false}
      blending={CustomBlending} blendEquation={AddEquation} blendSrc={ZeroFactor} blendDst={SrcAlphaFactor} blendSrcAlpha={ZeroFactor} blendDstAlpha={SrcAlphaFactor} />
  </mesh>;
}

/** The same view as a picture, for browsers without WebGL. */
function Still({ onShown }) {
  useEffect(() => { onShown(); }, [onShown]);
  return <img src={still} alt="" width="1600" height="900" className="size-full object-cover object-[60%_50%]" />;
}

/** The immortal's estate, seen from the far side of the black hole for the rest of the page. */
export function VideoWorld({ covers, staticMotion = false, onReady }) {
  const { t } = useTranslation('video');
  const small = useMediaQuery('(max-width: 900px)');
  const view = useMemo(() => createTienPhuView(), []);
  const skyRef = useRef(null);
  const coverRef = useRef(new Vector4(0, 0, 1, 1));
  const lensRef = useRef(null);
  lensRef.current ??= view.camera.clone();
  const omenRef = useRef(null);
  omenRef.current ??= createOmen(view);
  // Large screens walk through the estate; small ones, and any that cannot load it, keep the picture.
  const [estate, setEstate] = useState('loading');
  const [eased, setEased] = useState(0); // 1: water without the estate in it, 2: also one pixel per point
  const ease = useCallback(() => setEased(level => Math.min(2, level + 1)), []);
  const inside = !small && estate === 'ready';
  const [painted, setPainted] = useState(false);
  const ready = painted && (small || estate !== 'loading');
  const [paused, setPaused] = useState(false);
  const seen = useScrollStore(state => portalProgress(state.storyChapter, state.chapterProgress, staticMotion) >= 0.46);
  const reading = useScrollStore(state => portalProgress(state.storyChapter, state.chapterProgress, staticMotion) >= covers);
  // A new dragon rises only where the lens stands back far enough to hold all of it, and never over the films.
  const wide = useScrollStore(state => ['about', 'contact'].includes(state.storyChapter));
  const onPainted = useCallback(() => setPainted(true), []);
  const onEstate = useCallback(ok => setEstate(ok ? 'ready' : 'failed'), []);
  useEffect(() => { onReady?.(ready); }, [onReady, ready]);
  useEffect(() => () => onReady?.(false), [onReady]);
  const frozen = staticMotion || paused;

  return <>
    <div aria-hidden="true" data-video-world={ready ? 'ready' : 'loading'} className={`pointer-events-none fixed inset-0 z-0 ${seen && ready ? '' : 'invisible'}`}>
      <SceneBoundary fallback={<Still onShown={onPainted} />}>
      <Canvas dpr={eased > 1 ? 1 : [1, 1.5]} gl={{ antialias: false, powerPreference: 'high-performance' }} flat linear
        frameloop={seen || !ready ? 'always' : 'never'} className="pointer-events-none!">
        <Journey coverRef={coverRef} lensRef={lensRef} inside={inside} still={staticMotion} />
        <TienPhuSky view={view} skyRef={skyRef} lensRef={lensRef} width={small ? 1280 : 1920} height={small ? 720 : 1080} octaves={small ? 3 : 4} frozen={frozen} aurora={!small && estate !== 'failed'} onReady={onPainted} omenRef={omenRef} />
        {painted && !small && estate !== 'failed' && <SpiritEstate view={view} skyRef={skyRef} lensRef={lensRef} omenRef={omenRef} frozen={frozen} reflect={eased === 0} onReady={onEstate} />}
        {inside && reading && eased < 2 && <Pace key={eased} onSlow={ease} />}
        {ready && !inside && <SpiritLake view={view} skyRef={skyRef} coverRef={coverRef} lensRef={lensRef} land={land} lakeMask={lakeMask} omenRef={omenRef} frozen={frozen} />}
        {ready && !staticMotion && <SpiritDragon view={view} lensRef={lensRef} omenRef={omenRef} frozen={frozen} mayStart={reading && wide} at={DRAGON_AT} />}
        <Mouth covers={covers} still={staticMotion} />
      </Canvas>
      </SceneBoundary>
    </div>
    {!staticMotion && <button type="button" onClick={() => setPaused(value => !value)} inert={!reading}
      className={`fixed right-[max(1.5rem,env(safe-area-inset-right))] bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 inline-flex min-h-11 items-center rounded-sm bg-[#080A14]/70 px-4 text-sm text-[#F1F2F4] transition-opacity duration-500 hover:text-[#F2C46D] focus-visible:outline-2 focus-visible:outline-white ${reading ? '' : 'opacity-0'}`}>
      {t(paused ? 'play' : 'pause')}
    </button>}
  </>;
}
