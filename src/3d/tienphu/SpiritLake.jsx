import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CustomBlending, LinearFilter, NoColorSpace, OneFactor, OneMinusSrcAlphaFactor, TextureLoader, Vector4 } from 'three';
import { FULLSCREEN_VERT, LAKE_RIPPLES, SPIRIT_LAKE_FRAG } from '@/3d/shaders/tienPhuSky';
import { usePointerRipples } from './usePointerRipples';
import { WATER_LEVEL } from './view';

function loadStill(url) {
  const texture = new TextureLoader().load(url);
  texture.colorSpace = NoColorSpace;
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

/** The land as a still, with a live lake that mirrors the sky and answers the pointer and, through `omenRef`, the dragon. */
export function SpiritLake({ view, skyRef, coverRef, lensRef, land, lakeMask, omenRef, frozen = false }) {
  const material = useRef(null);
  const next = useRef(0);
  const splashes = useRef(0);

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

  usePointerRipples(lensRef, ripple, frozen);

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
