import { BufferAttribute, BufferGeometry, InstancedBufferAttribute, InstancedBufferGeometry, InterleavedBuffer, InterleavedBufferAttribute } from 'three';

// The file is written by the Blender export: a gzip of a small JSON header and packed
// integer arrays. Rest pose axes: x along the spine (tail 0, neck `length`), y to the
// dragon's side, z up its back. The shaders bend that straight pose along the flight.
const POSITION_STEP = 90 / 32767;
const TYPES = { int8: Int8Array, uint8: Uint8Array, int16: Int16Array, uint16: Uint16Array, float32: Float32Array };

async function unpack(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`dragon: ${response.status}`);
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
  const buffer = await new Response(stream).arrayBuffer();
  const headerLength = new DataView(buffer).getUint32(0, true);
  const { arrays, ...header } = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, headerLength)));
  const data = {};
  for (const [name, [type, offset, size]] of Object.entries(arrays)) data[name] = new TYPES[type](buffer, 4 + headerLength + offset, size);
  return { header, data };
}

/** Two byte planes back to 16-bit integers. */
function join(bytes, Type) {
  const half = bytes.length / 2, out = new Type(half);
  for (let i = 0; i < half; i++) out[i] = bytes[i] | bytes[i + half] << 8;
  return out;
}

/** Undoes "difference from the previous vertex", stored one channel after another. */
function accumulate(planes, channels, Type) {
  const count = planes.length / channels, out = new Type(planes.length);
  for (let c = 0; c < channels; c++) {
    let sum = 0;
    for (let i = 0; i < count; i++) out[i * channels + c] = sum += planes[c * count + i];
  }
  return out;
}

function triangles(planes) {
  const count = planes.length / 3, out = new Uint16Array(planes.length);
  let first = 0;
  for (let i = 0; i < count; i++) {
    first += planes[i];
    out[i * 3] = first;
    out[i * 3 + 1] = first + planes[count + i];
    out[i * 3 + 2] = first + planes[2 * count + i];
  }
  return out;
}

const metres = (packed) => Float32Array.from(packed, value => value * POSITION_STEP);

function solid(position, normal, color, index) {
  const geometry = new BufferGeometry();
  const place = new InterleavedBuffer(position, 4), facing = new InterleavedBuffer(normal, 4);
  geometry.setAttribute('position', new InterleavedBufferAttribute(place, 3, 0));
  geometry.setAttribute('anchor', new InterleavedBufferAttribute(place, 1, 3));
  geometry.setAttribute('normal', new InterleavedBufferAttribute(facing, 3, 0));
  geometry.setAttribute('legKind', new InterleavedBufferAttribute(facing, 1, 3));
  geometry.setAttribute('tint', new BufferAttribute(color, 4, true));
  geometry.setIndex(new BufferAttribute(index, 1));
  return geometry;
}

/** Mane, beard and tail: each strand is stored as nine points and built here as a tapered blade. */
function strands({ lockPoints, lockSide, lockColor, lockWidth }) {
  const RINGS = 9, SIDES = 4, count = lockWidth.length / 2, vertices = count * RINGS * SIDES;
  const position = new Float32Array(vertices * 4), normal = new Int8Array(vertices * 4), tint = new Uint8Array(vertices * 4);
  const index = new Uint16Array(count * (RINGS - 1) * SIDES * 6);
  const p = metres(lockPoints);
  let v = 0, f = 0;
  for (let l = 0; l < count; l++) {
    const base = v, at = l * RINGS * 3, limb = lockColor[l * 8 + 3] > 0;
    const width = lockWidth[l * 2] * POSITION_STEP, anchor = lockWidth[l * 2 + 1] * POSITION_STEP, flat = lockSide[l * 4 + 3] / 100;
    for (let i = 0; i < RINGS; i++) {
      const a = at + Math.max(i - 1, 0) * 3, b = at + Math.min(i + 1, RINGS - 1) * 3, o = at + i * 3;
      let tx = p[b] - p[a], ty = p[b + 1] - p[a + 1], tz = p[b + 2] - p[a + 2];
      const tl = Math.hypot(tx, ty, tz) || 1;
      tx /= tl; ty /= tl; tz /= tl;
      let ex = lockSide[l * 4] / 127, ey = lockSide[l * 4 + 1] / 127, ez = lockSide[l * 4 + 2] / 127;
      const along = ex * tx + ey * ty + ez * tz;
      ex -= along * tx; ey -= along * ty; ez -= along * tz;
      const el = Math.hypot(ex, ey, ez) || 1;
      ex /= el; ey /= el; ez /= el;
      const nx = ty * ez - tz * ey, ny = tz * ex - tx * ez, nz = tx * ey - ty * ex;
      const u = i / (RINGS - 1), radius = width * (u + 0.28) ** 0.6 * (1 - u) ** 0.75 + 0.002, fade = u ** 1.3;
      for (let j = 0; j < SIDES; j++) {
        const c = Math.cos(j * Math.PI / 2), s = Math.sin(j * Math.PI / 2);
        position[v * 4] = p[o] + (c * ex + s * flat * nx) * radius;
        position[v * 4 + 1] = p[o + 1] + (c * ey + s * flat * ny) * radius;
        position[v * 4 + 2] = p[o + 2] + (c * ez + s * flat * nz) * radius;
        position[v * 4 + 3] = limb ? anchor : 1e3;
        normal[v * 4] = (c * 0.5 * ex + s * nx) * 110;
        normal[v * 4 + 1] = (c * 0.5 * ey + s * ny) * 110;
        normal[v * 4 + 2] = (c * 0.5 * ez + s * nz) * 110;
        normal[v * 4 + 3] = limb ? 1 : 5;
        for (let k = 0; k < 3; k++) tint[v * 4 + k] = lockColor[l * 8 + k] * (1 - fade) + lockColor[l * 8 + 4 + k] * fade;
        v++;
      }
    }
    for (let i = 0; i < RINGS - 1; i++) for (let j = 0; j < SIDES; j++) {
      const a = base + i * SIDES + j, b = base + i * SIDES + (j + 1) % SIDES;
      index.set([a, b, b + SIDES, a, b + SIDES, a + SIDES], f);
      f += 6;
    }
  }
  return solid(position, normal, tint, index);
}

/** The body scales: one bent plate, laid row after row along the spine. */
function scales(length, radiusAt) {
  const PER_ROW = 17, SPREAD = (2 * Math.PI - 1.55) / PER_ROW;
  const profile = [[1, 0.60, 0.95], [0.55, 1.02, 1.03], [0.10, 0.98, 1.10], [-0.16, 0.70, 1.135], [-0.34, 0, 1.15]];
  const plate = profile.flatMap(([along, width, height], row) => [-1, 0, 1].flatMap(side => [along, side * width * 0.56 * SPREAD, height - (side ? 0.028 : -0.016), row + (side ? 0.5 : 0)]));
  const index = [];
  for (let a = 0; a < 4; a++) for (let b = 0; b < 2; b++) index.push(a * 3 + b, a * 3 + b + 1, a * 3 + b + 4, a * 3 + b, a * 3 + b + 4, a * 3 + b + 3);
  const placed = [];
  for (let s = 0.46, row = 0; s < length - 0.71; row++) {
    const radius = radiusAt(s), size = Math.max(0.06, radius * 2 * Math.PI / (PER_ROW + 4) * 1.08);
    for (let i = 0; i < PER_ROW; i++) placed.push(s, -Math.PI / 2 + 0.775 + SPREAD * (i + 0.5 + 0.5 * (row % 2) - 0.25), size, radius);
    s += size * 0.62;
  }
  const geometry = new InstancedBufferGeometry();
  const plan = new InterleavedBuffer(new Float32Array(plate), 4);
  geometry.setAttribute('position', new InterleavedBufferAttribute(plan, 3, 0));
  geometry.setAttribute('row', new InterleavedBufferAttribute(plan, 1, 3));
  geometry.setAttribute('place', new InstancedBufferAttribute(new Float32Array(placed), 4));
  geometry.setIndex(index);
  geometry.instanceCount = placed.length / 4;
  return geometry;
}

/** Fire, aura and horn light: one strip, drawn once per ribbon. Aura first, so the fire lies over it. */
function ribbons(flame) {
  const SEGMENTS = 22, STRIDE = 16, count = flame.length / STRIDE;
  const strip = [], index = [];
  for (let i = 0; i <= SEGMENTS; i++) strip.push(-1.25, i / SEGMENTS, 0, 1.25, i / SEGMENTS, 0);
  for (let i = 0; i < SEGMENTS; i++) index.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
  const order = Array.from({ length: count }, (_, i) => i).sort((a, b) => (flame[b * STRIDE + 7] === 1) - (flame[a * STRIDE + 7] === 1));
  const columns = [new Float32Array(count * 4), new Float32Array(count * 4), new Float32Array(count * 4), new Float32Array(count * 4)];
  const step = [
    [POSITION_STEP, POSITION_STEP, POSITION_STEP, POSITION_STEP], [1 / 32767, 1 / 32767, 1 / 32767, 1],
    [1 / 32767, 1 / 32767, 1 / 32767, 1 / 32767], [POSITION_STEP, POSITION_STEP, POSITION_STEP, 1 / 16384],
  ];
  order.forEach((from, to) => columns.forEach((column, c) => {
    for (let k = 0; k < 4; k++) column[to * 4 + k] = flame[from * STRIDE + c * 4 + k] * step[c][k];
  }));
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(strip), 3));
  ['root', 'heading', 'lift', 'shape'].forEach((name, c) => geometry.setAttribute(name, new InstancedBufferAttribute(columns[c], 4)));
  geometry.setIndex(index);
  geometry.instanceCount = count;
  return geometry;
}

/** Fetches the dragon and the koi and returns ready geometries. */
export async function loadDragon(url) {
  const { header, data } = await unpack(url);
  const { radius } = data;
  const radiusAt = (s) => {
    const f = Math.min(1, Math.max(0, s / header.length)) * (radius.length - 1), i = Math.min(Math.floor(f), radius.length - 2);
    return radius[i] + (radius[i + 1] - radius[i]) * (f - i);
  };
  const body = solid(
    metres(accumulate(join(data.position, Int16Array), 4, Int16Array)),
    accumulate(data.normal, 4, Int8Array), accumulate(data.color, 4, Uint8Array), triangles(join(data.index, Int16Array)),
  );
  const fish = data.koiPosition.length / 3, koi = new Float32Array(fish * 4);
  for (let i = 0; i < fish; i++) for (let k = 0; k < 3; k++) koi[i * 4 + k] = data.koiPosition[i * 3 + k] / 16384;
  return {
    length: header.length, headAt: header.head[0], headScale: header.headScale, radiusAt,
    body, strands: strands(data), scales: scales(header.length, radiusAt), ribbons: ribbons(data.flame),
    koi: solid(koi, new Int8Array(data.koiNormal), new Uint8Array(data.koiColor), new Uint16Array(data.koiIndex)),
  };
}
