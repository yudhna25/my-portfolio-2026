import { BufferAttribute, BufferGeometry, InstancedBufferAttribute, InstancedBufferGeometry, InterleavedBuffer, InterleavedBufferAttribute } from 'three';
import { accumulate, join, triangles, unpack } from '../packed';
import { WATER_LEVEL } from '../view';

// Fish and where they swim: circle centre x, z, its radius, depth; phase, speed, length, coat.
const SHOAL = [
  [-9.6, 9.4, 1.7, 0.2, 0.34, 1.45, 0], [-7.4, 8.2, 2.3, 2.7, -0.26, 1.3, 1], [-12.6, 10.4, 2.0, 0.6, 0.30, 1.5, 2], [-14.8, 8.0, 1.6, 4.4, -0.36, 1.2, 3],
  [-9.8, 12.2, 2.6, 2.9, 0.24, 1.55, 1], [-5.4, 8.6, 1.5, 2.2, -0.33, 1.2, 0], [-13.4, 12.2, 2.4, 0.1, 0.22, 1.35, 3], [-16.6, 9.6, 2.1, 0.9, -0.28, 1.5, 0],
  [-19.2, 11.6, 1.8, 0.4, 0.31, 1.3, 1], [-17.6, 12.8, 2.2, 3.0, -0.24, 1.4, 2], [-8.4, 3.4, 2.4, 3.5, 0.27, 1.3, 0], [-11.6, 4.2, 2.8, 5.2, -0.21, 1.45, 1],
  [-6.6, 11.6, 1.6, 1.2, 0.35, 1.15, 2], [-15.4, 11.2, 3.0, 3.3, 0.19, 1.5, 1], [-10.6, 6.6, 3.2, 1.8, -0.18, 1.4, 3], [-12.4, 1.6, 2.2, 0.7, 0.25, 1.25, 2],
];

function indexed(position, index, extra) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  for (const [name, attribute] of Object.entries(extra)) geometry.setAttribute(name, attribute);
  geometry.setIndex(new BufferAttribute(index, 1));
  return geometry;
}

function repeated(corners, index, count, extra) {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(corners), 3));
  for (const [name, attribute] of Object.entries(extra)) geometry.setAttribute(name, attribute);
  geometry.setIndex(index);
  geometry.instanceCount = count;
  return geometry;
}

const each = (array, size, normalized = false) => new InstancedBufferAttribute(array, size, normalized);

/** Fetches the estate and returns ready geometries. Positions stay packed: the shaders scale them. */
export async function loadEstate(url) {
  const { data } = await unpack(url);
  const metres = (name, channels) => accumulate(join(data[name], Int16Array), channels, Int16Array);
  const planes = data.index.length / 4, steps = new Int32Array(planes);
  for (let i = 0; i < planes; i++) steps[i] = data.index[i] | data.index[i + planes] << 8 | data.index[i + planes * 2] << 16 | data.index[i + planes * 3] << 24;

  // Four channels everywhere: the graphics card wants every vertex on a 4-byte step.
  const packed = metres('position', 3), vertices = packed.length / 3, place = new Int16Array(vertices * 4);
  for (let i = 0; i < vertices; i++) for (let k = 0; k < 3; k++) place[i * 4 + k] = packed[i * 3 + k];
  const solid = new BufferGeometry();
  solid.setAttribute('position', new InterleavedBufferAttribute(new InterleavedBuffer(place, 4), 3, 0));
  solid.setAttribute('facing', new BufferAttribute(accumulate(data.facing, 4, Int8Array), 4, true));
  solid.setAttribute('tint', new BufferAttribute(accumulate(data.tint, 4, Uint8Array), 4, true));
  solid.setIndex(new BufferAttribute(triangles(steps, Uint32Array), 1));

  const water = name => indexed(data[`${name}Position`], data[`${name}Index`], {
    flow: new BufferAttribute(Float32Array.from(data[`${name}Flow`], value => value / 400), 2),
  });
  const koi = new Float32Array(data.koiPosition.length);
  for (let i = 0; i < koi.length; i++) koi[i] = data.koiPosition[i] / 16384;
  const shoal = new InstancedBufferGeometry();
  shoal.setAttribute('position', new BufferAttribute(koi, 3));
  shoal.setAttribute('facing', new BufferAttribute(new Float32Array(data.koiFacing), 3));
  shoal.setAttribute('path', each(Float32Array.from(SHOAL.flatMap(([x, z, r]) => [x, z, r, WATER_LEVEL - 0.15])), 4));
  shoal.setAttribute('manner', each(Float32Array.from(SHOAL.flatMap(fish => fish.slice(3))), 4));
  shoal.setIndex(new BufferAttribute(data.koiIndex, 1));
  shoal.instanceCount = SHOAL.length;

  const beads = new BufferGeometry(), bead = new BufferAttribute(metres('bead', 4), 4);
  beads.setAttribute('position', bead);
  beads.setAttribute('bead', bead);
  beads.setAttribute('tint', new BufferAttribute(accumulate(data.beadTint, 4, Uint8Array), 4, true));

  return {
    solid, beads, shoal,
    grass: repeated([-1, 0, 0, 1, 0, 0, 0, 1, 0], [0, 1, 2], data.low.length / 4, {
      root: each(metres('root', 3), 3), blade: each(metres('blade', 3), 3),
      low: each(accumulate(data.low, 4, Uint8Array), 4, true), high: each(accumulate(data.high, 4, Uint8Array), 4, true),
    }),
    cards: repeated([-1, -1, 0, 0.55, -1.05, 0, 1, 1, 0, -1.05, 0.55, 0], [0, 1, 2, 0, 2, 3], data.cardTint.length / 4, {
      centre: each(metres('cardPlace', 4), 4), across: each(metres('cardAcross', 3), 3), along: each(metres('cardAlong', 3), 3),
      tint: each(accumulate(data.cardTint, 4, Uint8Array), 4, true),
    }),
    lake: water('lake'), stream: water('stream'), fall: water('fall'),
  };
}
