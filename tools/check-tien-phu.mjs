// Compares the Tiên phủ sky, painted from stored rays, with the site's own black hole shader.
// Same view, same moment, plain black sky. Fails when the mean difference reaches 3/255.
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = createRequire(import.meta.url)('playwright');
const LIMIT = 3;
const page = `
import * as T from 'three';
import { BLACK_HOLE_FRAG, BLACK_HOLE_VERT } from '@/3d/shaders/blackHole';
import { FULLSCREEN_VERT, TIEN_PHU_SKY_FRAG } from '@/3d/shaders/tienPhuSky';
import { createRayMap } from '@/3d/tienphu/rayMap';
import { createTienPhuView } from '@/3d/tienphu/view';
window.run = (w, h, time) => {
  const gl = new T.WebGLRenderer(), view = createTienPhuView(), quality = { steps: 192, step: 0.09 };
  const value = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }]));
  const target = new T.WebGLRenderTarget(w, h, { type: T.FloatType, depthBuffer: false });
  const scene = new T.Scene(), camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2)); scene.add(quad);
  const read = (material) => {
    quad.material = material; gl.setRenderTarget(target); gl.render(scene, camera);
    const out = new Float32Array(w * h * 4), start = performance.now();
    gl.render(scene, camera); gl.readRenderTargetPixels(target, 0, 0, w, h, out);
    return { out, ms: performance.now() - start };
  };
  const shared = { uTime: time, uDiskIntensity: 1, uDiskWarm: 0, uObserver: view.observer };
  const v2 = (x, y) => new T.Vector2(x, y);
  const original = read(new T.ShaderMaterial({ vertexShader: BLACK_HOLE_VERT, fragmentShader: BLACK_HOLE_FRAG, depthTest: false, toneMapped: false, blending: T.NoBlending,
    defines: { TRACE_STEPS: quality.steps, TRACE_STEP: '0.09', DISK_OCTAVES: 4, DISK_CROSSINGS: 3 },
    uniforms: value({ ...shared, uCameraMatrix: view.cameraMatrix, uInverseProjection: view.inverseProjection, uDiskFrame: view.diskFrame,
      uPortalEnabled: 0, uPortalMini: 0, uPortalScale: 1, uPortalVisibility: 1, uPortalCenter: v2(.5, .5), uRayCenter: v2(.5, .5), uPortalRadius: v2(1, 1), uPortalViewport: v2(w, h),
      uFinaleEnabled: 0, uFinaleHole: 0, uFinaleOrigin: 0, uFinaleScale: 1, uFinaleGas: new T.Vector4(), uOpening: new T.Vector4() }) }));
  const map = createRayMap(gl, { ...view, ...quality, width: w, height: h, ringFootprint: 23, sky: false });
  while (!map.trace(60));
  const [a, b, c, d] = map.textures;
  const painted = read(new T.ShaderMaterial({ vertexShader: FULLSCREEN_VERT, fragmentShader: TIEN_PHU_SKY_FRAG, depthTest: false, toneMapped: false, blending: T.NoBlending,
    defines: { DISK_OCTAVES: 4 }, uniforms: value({ ...shared, uHitA: a, uHitB: b, uHitC: c, uStill: d, uRim: 0.85, uGrade: 0 }) }));
  let sum = 0, n = 0, lit = 0, off = 0;
  for (let i = 0; i < w * h; i++) {
    const alpha = original.out[i * 4 + 3]; let worst = 0, bright = 0;
    for (let k = 0; k < 3; k++) {
      const x = Math.min(1, original.out[i * 4 + k] * alpha) * 255, y = Math.min(1, painted.out[i * 4 + k]) * 255;
      sum += Math.abs(x - y); n++; worst = Math.max(worst, Math.abs(x - y)); bright = Math.max(bright, x);
    }
    if (bright > 8) lit++; if (worst > 16) off++;
  }
  return { mean: sum / n, litShare: lit / w / h, offShare: off / w / h, originalMs: original.ms, paintedMs: painted.ms, glError: gl.getContext().getError() };
};`;
const bundle = await build({
  stdin: { contents: page, resolveDir: root }, bundle: true, write: false, format: 'iife', alias: { '@': path.join(root, 'src') },
});
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const tab = await browser.newPage();
const problems = [];
tab.on('console', (m) => m.type() === 'error' && problems.push(m.text().slice(0, 1200)));
tab.on('pageerror', (e) => problems.push(String(e).slice(0, 1200)));
await tab.setContent('<body></body>');
await tab.addScriptTag({ content: bundle.outputFiles[0].text });
const result = await tab.evaluate(() => window.run(640, 360, 11));
await browser.close();
console.log(result);
problems.forEach((p) => console.error(p));
const ok = !problems.length && result.litShare > 0.05 && result.mean < LIMIT;
console.log(ok ? `Tiên phủ sky matches the original shader (mean ${result.mean.toFixed(2)}/255).` : 'Tiên phủ sky does NOT match.');
process.exit(ok ? 0 : 1);
