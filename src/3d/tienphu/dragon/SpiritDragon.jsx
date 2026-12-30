import { useEffect, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CustomBlending, OneFactor, OneMinusSrcAlphaFactor, Vector2, Vector4 } from 'three';
import { FULLSCREEN_VERT } from '@/3d/shaders/tienPhuSky';
import { DRAGON_VIEW_FRAG } from '@/3d/shaders/tienPhuDragon';
import { loadDragon } from './asset';
import { attemptAt, attemptLength, createAttempt } from './flight';
import { createDragon } from './createDragon';
import file from '@/assets/tien-phu-lab/chan-long.bin?url';

const FIRST_REST = 3, REST = 14; // seconds of calm before the first attempt and between attempts
const SUCCEEDS = [true, false, false]; // one leap in three clears the gate

/**
 * The koi that keeps trying the Dragon Gate, and the dragon it is for a moment.
 * `omenRef` tells the sky and the lake what is happening; `mayStart` holds new attempts back.
 */
export function SpiritDragon({ view, lensRef, omenRef, frozen = false, mayStart = true, at = null }) {
  const gl = useThree(state => state.gl);
  const [dragon, setDragon] = useState(null);
  const material = useRef(null);
  const mesh = useRef(null);
  const clock = useRef({ time: 5, attempt: 0, t: -FIRST_REST, landed: false, fresh: true });
  const state = useRef(null);
  const size = useRef(new Vector2());
  const spot = useRef(new Vector4());
  const uniforms = useRef({ uDragonMap: { value: null }, uTime: { value: 0 }, uAura: { value: 1 }, uUnit: { value: 20 } });

  useEffect(() => {
    let live = true, made = null;
    loadDragon(file).then(async (parts) => {
      if (!live) return;
      made = createDragon(gl, parts, view);
      await made.warm();
      if (live) setDragon(made);
    }).catch(() => { /* The world is complete without the dragon. */ });
    return () => { live = false; made?.dispose(); };
  }, [gl, view]);

  useFrame((_, delta) => {
    const omen = omenRef.current;
    if (!dragon || !material.current) return;
    const now = clock.current, scene = state.current ??= createAttempt();
    const succeeds = at !== null || SUCCEEDS[now.attempt % SUCCEEDS.length];
    if (at !== null) { now.t = at; now.time = 5 + at; }
    else if (!frozen) {
      const step = Math.min(delta, 0.1);
      now.time += step;
      if (now.t >= 0 || mayStart || now.t < -0.2) now.t += step;
      if (now.t > attemptLength(dragon.flight, succeeds)) { now.t = -REST; now.attempt += 1; now.landed = false; now.fresh = true; }
    }
    const active = now.t > 0;
    mesh.current.visible = active;
    omen.on = active;
    if (import.meta.env.DEV) window.__dragon = (window.__dragon ?? 0) + (active ? 1 : 0);
    if (!active) { omen.hush = 0; omen.light = 0; omen.roar.w = 0; return; }
    attemptAt(dragon.flight, now.t, succeeds, scene);
    if (scene.landed && !now.landed) { now.landed = true; omen.splash = { count: omen.splash.count + 1, x: scene.landing.x, z: scene.landing.z }; }
    if (scene.koi.size > 0.01) { dragon.follow(scene.koi.at, now.fresh); now.fresh = false; } else now.fresh = true;

    gl.getDrawingBufferSize(size.current);
    const centre = dragon.draw(scene, now.time, lensRef.current, size.current.x, size.current.y);
    const u = material.current.uniforms;
    u.uDragonMap.value = dragon.texture;
    u.uTime.value = now.time;
    omen.map = dragon.texture;
    omen.hush = scene.hush;
    omen.light = scene.head === null ? 0 : Math.min(1, Math.max(0, scene.head / 14)) * (1 - scene.gone);
    const roar = scene.head === null ? 0 : (scene.head - dragon.flight.roarAt) / 26;
    omen.roar.set(omen.x, omen.y, 0.05 + roar * 1.5, roar > 0 && roar < 1 ? (1 - roar) * Math.min(1, roar * 8) : 0);
    if (centre) {
      const lens = lensRef.current, reach = centre.distanceTo(lens.position);
      u.uUnit.value = size.current.y * lens.projectionMatrix.elements[5] * 0.5 / reach;
      omen.at.copy(centre);
      // Its place among the stars behind it.
      const { x, y, w } = spot.current.set(centre.x - lens.position.x, centre.y - lens.position.y, centre.z - lens.position.z, 0).applyMatrix4(view.skyProjection);
      omen.x = x / w * 0.5 + 0.5;
      omen.y = y / w * 0.5 + 0.5;
    }
  }, -0.5);

  return (
    <mesh ref={mesh} visible={false} frustumCulled={false} renderOrder={2}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial ref={material} vertexShader={FULLSCREEN_VERT} fragmentShader={DRAGON_VIEW_FRAG} uniforms={uniforms.current}
        transparent depthTest={false} depthWrite={false} toneMapped={false} blending={CustomBlending} blendSrc={OneFactor} blendDst={OneMinusSrcAlphaFactor} />
    </mesh>
  );
}
