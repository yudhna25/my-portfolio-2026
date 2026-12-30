// Files written by the Blender exports: a gzip of a small JSON header and packed integer arrays.
const TYPES = { int8: Int8Array, uint8: Uint8Array, int16: Int16Array, uint16: Uint16Array, float32: Float32Array };

export async function unpack(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
  const buffer = await new Response(stream).arrayBuffer();
  const headerLength = new DataView(buffer).getUint32(0, true);
  const { arrays, ...header } = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, headerLength)));
  const data = {};
  for (const [name, [type, offset, size]] of Object.entries(arrays)) data[name] = new TYPES[type](buffer, 4 + headerLength + offset, size);
  return { header, data };
}

/** Two byte planes back to 16-bit integers. */
export function join(bytes, Type) {
  const half = bytes.length / 2, out = new Type(half);
  for (let i = 0; i < half; i++) out[i] = bytes[i] | bytes[i + half] << 8;
  return out;
}

/** Undoes "difference from the previous vertex", stored one channel after another. */
export function accumulate(planes, channels, Type) {
  const count = planes.length / channels, out = new Type(planes.length);
  for (let c = 0; c < channels; c++) {
    let sum = 0;
    for (let i = 0; i < count; i++) out[i * channels + c] = sum += planes[c * count + i];
  }
  return out;
}

/** Triangles stored as a step to the first corner and offsets to the other two. */
export function triangles(planes, Type) {
  const count = planes.length / 3, out = new Type(planes.length);
  let first = 0;
  for (let i = 0; i < count; i++) {
    first += planes[i];
    out[i * 3] = first;
    out[i * 3 + 1] = first + planes[count + i];
    out[i * 3 + 2] = first + planes[2 * count + i];
  }
  return out;
}
