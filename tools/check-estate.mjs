// The walk through the estate: the lens must never jump, never sink into the land, and never look past
// the edge of the traced sky. Also opens the packed scene and holds it to its budget.
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { createServer } from 'vite';

const MAX_BYTES = 8e6, MAX_TRIANGLES = 390_000;
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const problems = [];
const must = (ok, text) => { if (!ok) problems.push(text); };
try {
  const { Matrix3, Vector3, Vector4 } = await server.ssrLoadModule('three');
  const { aimLens, createTienPhuView, windowToSky } = await server.ssrLoadModule('/src/3d/tienphu/view.js');
  const { coverOf, journeyAt } = await server.ssrLoadModule('/src/modes/video/journey.js');
  const view = createTienPhuView(), lens = view.camera.clone(), cover = new Vector4(), toSky = new Matrix3(), at = new Vector3();
  const chapters = ['portal', 'about', 'education', 'achievements', 'experience', 'works', 'skills', 'contact'];
  for (const [width, height] of [[1920, 1080], [2560, 1080], [1440, 900], [1024, 1366]]) {
    let last = null;
    for (const chapter of chapters) for (let p = 0; p <= 1; p += 0.02) {
      const [x, y, z, down, fx, fy] = journeyAt(chapter, p, []), where = `${width}x${height} ${chapter} ${p.toFixed(2)}`;
      if (last) must(Math.hypot(x - last[0], y - last[1], z - last[2]) < 3, `the lens jumps at ${where}`);
      last = [x, y, z];
      must(y > 2.4 && z > 29, `the lens is too low or too close at ${where}`);
      coverOf(fx, fy, 1, width / height, cover);
      aimLens(lens, [x, y, z], [x, y - Math.tan(down * Math.PI / 180) * z, 0], cover, width, height);
      windowToSky(view, lens, toSky);
      for (const cx of [-1, 1]) {
        at.set(cx, 1, 1).applyMatrix3(toSky);
        const u = at.x / at.z, v = at.y / at.z;
        must(Math.abs(u) < 1.02 && v < 1.02, `the sky ends inside the window at ${where} (${u.toFixed(2)}, ${v.toFixed(2)})`);
      }
    }
  }
  const file = await readFile('src/assets/tien-phu-lab/tien-phu.bin'), raw = gunzipSync(file);
  const { arrays } = JSON.parse(raw.subarray(4, 4 + raw.readUInt32LE(0)).toString());
  const size = name => arrays[name][2];
  const triangles = size('index') / 12 + size('low') / 4 + size('cardTint') / 2 + (size('lakeIndex') + size('streamIndex') + size('fallIndex')) / 3 + 16 * size('koiIndex') / 3;
  must(file.length < MAX_BYTES, `the scene weighs ${(file.length / 1e6).toFixed(1)} MB`);
  must(triangles < MAX_TRIANGLES, `the scene has ${Math.round(triangles)} triangles`);
  console.log(`estate: ${(file.length / 1e6).toFixed(2)} MB, ${Math.round(triangles)} triangles`);
} finally {
  await server.close();
}
if (problems.length) {
  console.error([...new Set(problems)].slice(0, 12).join('\n'));
  process.exit(1);
}
console.log('check-estate: the lens travels in one piece, under one sky.');
