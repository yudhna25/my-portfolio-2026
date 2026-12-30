// The koi and the dragon must never jump: samples the whole story at 60 frames a second and checks
// that nothing moves faster than it could, that the parts hand over to each other, and that the packed model opens.
import { readFile } from 'node:fs/promises';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const problems = [];
const must = (ok, text) => { if (!ok) problems.push(text); };
try {
  const { createFlight, createAttempt, attemptAt, attemptLength } = await server.ssrLoadModule('/src/3d/tienphu/dragon/flight.js');
  const flight = createFlight(), distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  for (const succeeds of [true, false]) {
    const state = createAttempt(), end = attemptLength(flight, succeeds);
    let last = null, head = null, landed = false, empty = 0;
    for (let t = 0; t <= end; t += 1 / 60) {
      attemptAt(flight, t, succeeds, state);
      const { at, heading, size } = state.koi;
      if (size > 0.01) {
        must(Number.isFinite(at.x + at.y + at.z) && heading.length() > 0.9, `koi lost at ${t.toFixed(2)} s`);
        if (last) must(distance(last, at) < 0.6, `koi jumps ${distance(last, at).toFixed(2)} m at ${t.toFixed(2)} s`);
        last = at.clone();
      } else last = null;
      if (state.head !== null) {
        if (head !== null) must(state.head >= head && state.head - head < 0.5, `dragon jumps at ${t.toFixed(2)} s`);
        head = state.head;
      }
      empty = size <= 0.01 && state.head === null && state.flash < 0.2 && t > 0.2 && !state.landed ? empty + 1 / 60 : 0;
      must(empty < 0.2, `nothing to see at ${t.toFixed(2)} s`);
      landed ||= state.landed;
    }
    must(landed, `the koi never comes home (${succeeds ? 'leap' : 'slip'})`);
    must(succeeds === (head !== null), 'the dragon appears only when the leap succeeds');
    if (succeeds) must(state.gone === 0 || state.head === null, 'the dragon is still there at the end');
  }
  const { loadDragon } = await server.ssrLoadModule('/src/3d/tienphu/dragon/asset.js');
  const file = await readFile('src/assets/tien-phu-lab/chan-long.bin');
  globalThis.fetch = async () => new Response(file);
  const parts = await loadDragon('');
  for (const name of ['body', 'strands', 'scales', 'ribbons', 'koi']) {
    const { index, attributes } = parts[name];
    must(Math.max(...[0, 1, 2, 3].map(i => index.getX(i))) < attributes.position.count && index.array.reduce((a, b) => Math.max(a, b), 0) < attributes.position.count, `${name}: index out of range`);
  }
  must(file.length < 640_000, `model is ${file.length} bytes`);
} finally { await server.close(); }
if (problems.length) { console.error([...new Set(problems)].slice(0, 12).join('\n')); process.exit(1); }
console.log('Dragon story and model pass.');
