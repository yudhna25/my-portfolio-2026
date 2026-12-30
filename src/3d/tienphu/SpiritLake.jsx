import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CustomBlending, LinearFilter, NoColorSpace, OneFactor, OneMinusSrcAlphaFactor, TextureLoader, Vector3, Vector4 } from 'three';
import { FULLSCREEN_VERT, LAKE_RIPPLES, SPIRIT_LAKE_FRAG } from '@/3d/shaders/tienPhuSky';
import { WATER_LEVEL } from './view';

const TRAIL_GAP = 0.9; // metres of travel between two pointer ripples

function loadStill(url) {
  const texture = new TextureLoader().load(url);
  texture.colorSpace = NoColorSpace;
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

/** The land as a still, with a live lake that mirrors the sky and answers the pointer and, through `omenRef`, the dragon. */
export function SpiritLake({ view, skyRef, coverRef, land, lakeMask, omenRef, frozen = false }) {
  const canvas = useThree((state) => state.gl.domElement);
  const material = useRef(null);
  const next = useRef(0);
  const splashes = useRef(0);
  const last = useRef(new Vector3(1e3, 0, 1e3));

  const uniforms = useMemo(() => ({
    uSkyMap: { value: null },
    uLand: { value: loadStill(land) },
    uLakeMask: { value: loadStill(lakeMask) },
    uDragonMap: { value: null },
    uOmen: { value: new Vector4() },
    uMirror: { value: 0 },
    uCover: { value: new Vector4(0, 0, 1, 1) },
    uTime: { value: 0 },
    uWaterLevel: { value: WATER_LEVEL },
    uEye: { value: view.camera.position },
    uCameraMatrix: { value: view.cameraMatrix },
    uInverseProjection: { value: view.inverseProjection },
    uViewProjection: { value: view.skyProjection },
    uRipples: { value: Array.from({ length: LAKE_RIPPLES }, () => new Vector4(0, 0, -100, 0)) },
  }), [view, land, lakeMask]);

  useEffect(() => () => {
    uniforms.uLand.value.dispose();
    uniforms.uLakeMask.value.dispose();
  }, [uniforms]);

  const ripple = useCallback((x, z, strength) => {
    const shader = material.current;
    if (!shader) return;
    shader.uniforms.uRipples.value[next.current].set(x, z, shader.uniforms.uTime.value, strength);
    next.current = (next.current + 1) % LAKE_RIPPLES;
  }, []);

  useEffect(() => {
    if (frozen) return undefined;
    const point = new Vector3();
    const onWater = (event) => {
      const box = canvas.getBoundingClientRect();
      const { x, y, z, w } = coverRef.current;
      const u = x + (event.clientX - box.left) / box.width * z;
      const v = y + (1 - (event.clientY - box.top) / box.height) * w;
      point.set(u * 2 - 1, v * 2 - 1, 0.5).unproject(view.camera).sub(view.camera.position);
      if (point.y > -0.001) return false;
      point.multiplyScalar((WATER_LEVEL - view.camera.position.y) / point.y).add(view.camera.position);
      return true;
    };
    const move = (event) => {
      if (!onWater(event) || point.distanceTo(last.current) < TRAIL_GAP) return;
      last.current.copy(point);
      ripple(point.x, point.z, 0.45);
    };
    const press = (event) => { if (onWater(event)) ripple(point.x, point.z, 1.6); };
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerdown', press, { passive: true });
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', press);
    };
  }, [canvas, coverRef, frozen, ripple, view]);

  useFrame((_, delta) => {
    const shader = material.current;
    if (!shader) return;
    shader.uniforms.uSkyMap.value = skyRef.current;
    shader.uniforms.uCover.value.copy(coverRef.current);
    if (omenRef) {
      const omen = omenRef.current;
      if (omen.splash.count !== splashes.current) {
        splashes.current = omen.splash.count;
        ripple(omen.splash.x, omen.splash.z, 2.4);
      }
      shader.uniforms.uDragonMap.value = omen.map;
      shader.uniforms.uMirror.value = omen.on ? omen.waterline : 0;
      shader.uniforms.uOmen.value.set(omen.x, omen.y, omen.light, omen.hush);
    }
    if (!frozen) shader.uniforms.uTime.value += Math.min(delta, 0.1);
  });

  return (
    <mesh frustumCulled={false} renderOrder={1}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        ref={material}
        vertexShader={FULLSCREEN_VERT}
        fragmentShader={SPIRIT_LAKE_FRAG}
        uniforms={uniforms}
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
        transparent
        blending={CustomBlending}
        blendSrc={OneFactor}
        blendDst={OneMinusSrcAlphaFactor}
      />
    </mesh>
  );
}
