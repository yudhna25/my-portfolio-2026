import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, NoBlending, OrthographicCamera, Matrix3, PlaneGeometry, Scene, ShaderMaterial, Vector4, WebGLRenderTarget,
} from 'three';
import { FULLSCREEN_VERT, TIEN_PHU_SKY_FRAG, TIEN_PHU_VIEW_FRAG } from '@/3d/shaders/tienPhuSky';
import { createRayMap } from './rayMap';
import { windowToSky } from './view';

const TRACE_STRIPS = 12; // one strip a frame: a fifth of a second, no frozen frame

/** Black hole, disk and stars, painted from rays traced once. Shares its image through `skyRef`. `omenRef` carries the dragon's roar. */
export function TienPhuSky({ view, skyRef, lensRef, width = 1920, height = 1080, octaves = 4, frozen = false, onReady, omenRef, aurora = false }) {
  const gl = useThree((state) => state.gl);
  const time = useRef(11);
  const painted = useRef(false);

  const resources = useMemo(() => {
    const map = createRayMap(gl, { ...view, width, height });
    const target = new WebGLRenderTarget(width, height, {
      type: HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter,
    });
    const [a, b, c, still] = map.textures;
    const material = new ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: TIEN_PHU_SKY_FRAG,
      defines: { DISK_OCTAVES: octaves },
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      blending: NoBlending,
      uniforms: {
        uHitA: { value: a }, uHitB: { value: b }, uHitC: { value: c }, uStill: { value: still },
        uTime: { value: 11 }, uDiskIntensity: { value: 1 }, uDiskWarm: { value: 0 }, uRim: { value: 0.25 }, uGrade: { value: 1 },
        uObserver: { value: view.observer },
      },
    });
    const quad = new Mesh(new PlaneGeometry(2, 2), material);
    const scene = new Scene().add(quad);
    const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const paint = (at) => {
      material.uniforms.uTime.value = at;
      const previous = gl.getRenderTarget();
      gl.setRenderTarget(target);
      gl.render(scene, camera);
      gl.setRenderTarget(previous);
    };
    const dispose = () => {
      map.dispose();
      target.dispose();
      material.dispose();
      quad.geometry.dispose();
    };
    return { trace: map.trace, texture: target.texture, paint, dispose };
  }, [gl, view, width, height, octaves]);

  const uniforms = useMemo(() => ({ uSkyMap: { value: resources.texture }, uToSky: { value: new Matrix3() }, uRoar: { value: new Vector4() },
    uAurora: { value: new Vector4(view.holeAt.azimuth, view.holeAt.elevation, 0, 0) }, uFromSky: { value: view.skyProjection.clone().invert() } }), [resources, view]);
  const screen = useRef(null);

  useEffect(() => {
    skyRef.current = resources.texture;
    painted.current = false;
    return () => {
      skyRef.current = null;
      resources.dispose();
    };
  }, [resources, skyRef]);

  useFrame((_, delta) => {
    if (!resources.trace(Math.ceil(height / TRACE_STRIPS))) return;
    if (screen.current) {
      windowToSky(view, lensRef.current, screen.current.uniforms.uToSky.value);
      const curtain = screen.current.uniforms.uAurora.value;
      curtain.w = time.current;
      if (aurora) curtain.z = Math.min(1, curtain.z + Math.min(delta, 0.1) / 0.9);
      if (omenRef) screen.current.uniforms.uRoar.value.copy(omenRef.current.roar);
    }
    if (frozen && painted.current) return;
    if (!frozen) time.current += Math.min(delta, 0.1);
    resources.paint(time.current);
    if (!painted.current) {
      painted.current = true;
      onReady?.();
    }
  }, -1);

  return (
    <mesh frustumCulled={false} renderOrder={0}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        ref={screen}
        vertexShader={FULLSCREEN_VERT}
        fragmentShader={TIEN_PHU_VIEW_FRAG}
        uniforms={uniforms}
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}
