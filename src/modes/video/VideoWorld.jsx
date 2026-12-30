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
import { createTienPhuView } from '@/3d/tienphu/view';
import { FULLSCREEN_VERT } from '@/3d/shaders/tienPhuSky';
import { farMouth, portalProgress, portalSmooth } from '@/3d/utils/portal';
import { useScrollStore } from '@/stores/useScrollStore';
import land from '@/assets/tien-phu-lab/tien-phu-land.webp';
import lakeMask from '@/assets/tien-phu-lab/tien-phu-lake.webp';
import still from '@/assets/tien-phu-lab/tien-phu-still.webp';
import { coverOf, journeyAt } from './journey';

// Local checks can hold the dragon at one second of its story: ?dragon=12.2
const DRAGON_AT = import.meta.env.DEV && window.location.search.includes('dragon=') ? Number(new URLSearchParams(window.location.search).get('dragon')) : null;

/** Scroll drives the frame; the camera follows a moment behind, like something with weight. */
function Journey({ coverRef, still }) {
  const size = useThree(state => state.size);
  const pose = useRef(null);
  const goal = useRef({});
  useFrame((_, delta) => {
    const { storyChapter, chapterProgress } = useScrollStore.getState();
    const next = journeyAt(storyChapter, chapterProgress, goal.current);
    const now = pose.current ??= { ...next };
    const k = still ? 1 : 1 - Math.exp(-Math.min(delta, 0.1) * 5);
    for (const key of ['x', 'y', 'zoom']) now[key] += (next[key] - now[key]) * k;
    coverOf(now, size.width / size.height, coverRef.current);
  }, -2);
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
  const omenRef = useRef(null);
  omenRef.current ??= createOmen(view);
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const seen = useScrollStore(state => portalProgress(state.storyChapter, state.chapterProgress, staticMotion) >= 0.46);
  const reading = useScrollStore(state => portalProgress(state.storyChapter, state.chapterProgress, staticMotion) >= covers);
  // Films come first: no new dragon rises while the works are being watched.
  const calm = useScrollStore(state => state.storyChapter === 'works');
  const painted = useCallback(() => { setReady(true); onReady?.(true); }, [onReady]);
  useEffect(() => () => onReady?.(false), [onReady]);
  const frozen = staticMotion || paused;

  return <>
    <div aria-hidden="true" data-video-world={ready ? 'ready' : 'loading'} className={`pointer-events-none fixed inset-0 z-0 ${seen && ready ? '' : 'invisible'}`}>
      <SceneBoundary fallback={<Still onShown={painted} />}>
      <Canvas dpr={[1, 1.5]} gl={{ antialias: false, powerPreference: 'high-performance' }} flat linear
        frameloop={seen || !ready ? 'always' : 'never'} className="pointer-events-none!">
        <Journey coverRef={coverRef} still={staticMotion} />
        <TienPhuSky view={view} skyRef={skyRef} coverRef={coverRef} width={small ? 1280 : 1920} height={small ? 720 : 1080} octaves={small ? 3 : 4} frozen={frozen} onReady={painted} omenRef={omenRef} />
        {ready && <SpiritLake view={view} skyRef={skyRef} coverRef={coverRef} land={land} lakeMask={lakeMask} omenRef={omenRef} frozen={frozen} />}
        {ready && !staticMotion && <SpiritDragon view={view} coverRef={coverRef} omenRef={omenRef} frozen={frozen} mayStart={reading && !calm} at={DRAGON_AT} />}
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
