import {
  GLSL3, HalfFloatType, Mesh, NearestFilter, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, WebGLRenderTarget,
} from 'three';
import { RAY_MAP_FRAG, RAY_MAP_VERT } from '@/3d/shaders/tienPhuSky';

/**
 * Traces the bent light once. `trace(rows)` advances by that many rows and returns true when
 * the map is complete, so the work can be spread over frames instead of freezing one.
 */
export function createRayMap(gl, {
  width, height, observer, diskFrame, cameraMatrix, inverseProjection, steps = 192, step = 0.09, ringFootprint = 2.5, sky = true,
}) {
  const target = new WebGLRenderTarget(width, height, {
    count: 4, type: HalfFloatType, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false,
  });
  const material = new ShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: RAY_MAP_VERT,
    fragmentShader: RAY_MAP_FRAG,
    defines: { TRACE_STEPS: steps, TRACE_STEP: step.toFixed(3) },
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uObserver: { value: observer },
      uCameraMatrix: { value: cameraMatrix },
      uInverseProjection: { value: inverseProjection },
      uDiskFrame: { value: diskFrame },
      uRingFootprint: { value: ringFootprint },
      uSky: { value: sky ? 1 : 0 },
    },
  });
  const quad = new Mesh(new PlaneGeometry(2, 2), material);
  const scene = new Scene().add(quad);
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  target.scissorTest = true;
  let row = 0;

  return {
    textures: target.textures,
    trace(rows = height) {
      if (row >= height) return true;
      target.scissor.set(0, row, width, Math.min(rows, height - row));
      const previous = gl.getRenderTarget();
      const autoClear = gl.autoClear;
      gl.autoClear = false;
      gl.setRenderTarget(target);
      gl.render(scene, camera);
      gl.setRenderTarget(previous);
      gl.autoClear = autoClear;
      row += rows;
      return row >= height;
    },
    dispose() {
      row = 0; // three rebuilds a disposed target on next use, empty: trace it again
      target.dispose();
      material.dispose();
      quad.geometry.dispose();
    },
  };
}
