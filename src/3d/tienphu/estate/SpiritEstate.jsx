import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector2 } from 'three';
import { usePointerRipples } from '../usePointerRipples';
import { loadEstate } from './asset';
import { createEstate, estateScreen } from './createEstate';
import file from '@/assets/tien-phu-lab/tien-phu.bin?url';

/** The estate as a place the lens can enter. Calls `onReady(true)` once it can be shown, `onReady(false)` if it never will. */
export function SpiritEstate({ view, skyRef, lensRef, omenRef, frozen = false, reflect = true, onReady }) {
  const gl = useThree(state => state.gl);
  const [estate, setEstate] = useState(null);
  const splashes = useRef(0);
  const size = useRef(new Vector2());
  const uniforms = useMemo(() => ({ uEstateMap: { value: null }, uFade: { value: 0 } }), []);
  const material = useRef(null);

  useEffect(() => {
    let live = true, made = null;
    loadEstate(file).then(async (parts) => {
      if (!live) return;
      made = createEstate(gl, parts, view);
      await made.warm();
      if (live) { setEstate(made); onReady?.(true); }
    }).catch(() => { if (live) onReady?.(false); });
    return () => { live = false; made?.dispose(); };
  }, [gl, view, onReady]);

  const ripple = useCallback((x, z, strength) => estate?.ripple(x, z, strength), [estate]);
  usePointerRipples(lensRef, ripple, frozen);

  useFrame((_, delta) => {
    if (!estate || !material.current) return;
    const omen = omenRef.current, step = Math.min(delta, 0.1);
    if (omen.splash.count !== splashes.current) {
      splashes.current = omen.splash.count;
      ripple(omen.splash.x, omen.splash.z, 2.4);
    }
    gl.getDrawingBufferSize(size.current);
    estate.draw(lensRef.current, frozen ? 0 : step, skyRef.current, omen, size.current.x, size.current.y, reflect);
    const u = material.current.uniforms;
    u.uEstateMap.value = estate.texture;
    u.uFade.value = Math.min(1, u.uFade.value + step / 0.9);
  }, -0.4);

  return <mesh visible={Boolean(estate)} frustumCulled={false} renderOrder={1}>
    <planeGeometry args={[2, 2]} />
    <shaderMaterial ref={material} uniforms={uniforms} {...estateScreen} />
  </mesh>;
}
