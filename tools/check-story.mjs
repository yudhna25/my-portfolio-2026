// Run with: node tools/check-story.mjs
// The sky story (camera, waves, palettes, sky layers) is approved: this guards it against
// accidental changes and checks that the Achievements chapter sits inside it seamlessly.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { STORY_CHAPTERS, storyCameraPath } from '../src/3d/utils/cameraPath.js';
import { chapterWave, paletteWeights, skyLayers } from '../src/3d/utils/chapterWave.js';

const POSE = ['x', 'y', 'z', 'lookX', 'lookY', 'lookZ', 'roll'];
const round = value => typeof value === 'number' ? Number(value.toFixed(6)) + 0 : value;
const flat = object => JSON.stringify(Object.keys(object).sort().map(key => [key, round(object[key])]));
const STEPS = Array.from({ length: 101 }, (_, i) => i / 100);

// Everything the sky draws from, for one chapter on desktop and phone, moving and frozen.
function fingerprint(chapter) {
  const hash = createHash('sha256');
  for (const p of STEPS) {
    for (const aspect of [1.78, 0.46]) for (const frozen of [false, true]) hash.update(flat(storyCameraPath(chapter, p, {}, frozen, aspect)));
    const wave = chapterWave(chapter, p);
    // Education's wave opens onto Achievements, which wears Experience's sky.
    for (const key of ['to', 'next']) if (wave[key] === 'achievements') wave[key] = 'experience';
    hash.update(flat(wave)).update(flat(paletteWeights(chapter, p))).update(flat(skyLayers(chapter, p)));
  }
  return hash.digest('hex').slice(0, 16);
}

// Recorded on main before Achievements was added (2026-12-24).
const APPROVED = {
  hero: '7ab221fb6c674cd5',
  portal: 'f60914cbfd6f06e6',
  about: '47be846908bae05d',
  skills: 'd7e82691d135ab23',
  education: 'b579d61f17b8ee38',
  experience: '56b0f2792ffec2d8',
  departure: '4250e00c46b8e0f1',
  works: 'e13addcd0a6f7aed',
  finale: '781c26c8ffbab745',
  contact: '94ba3bef3f1b9acd',
};

if (process.argv.includes('--print')) {
  for (const { id } of STORY_CHAPTERS) if (id !== 'achievements') console.log(`  ${id}: '${fingerprint(id)}',`);
  process.exit();
}
for (const [id, expected] of Object.entries(APPROVED)) assert.equal(fingerprint(id), expected, `${id}: the approved sky changed`);

const order = STORY_CHAPTERS.map(item => item.id);
assert.equal(order[order.indexOf('education') + 1], 'achievements');
assert.equal(order[order.indexOf('achievements') + 1], 'experience');

// Education's last frame, all of Achievements and Experience's first frame are one held shot.
const near = (a, b, keys, label) => { for (const key of keys) assert.ok(Math.abs(a[key] - b[key]) < 1e-3, `${label}: ${key} ${a[key]} vs ${b[key]}`); };
const layers = Object.keys(skyLayers('education', 1));
const shot = [storyCameraPath('experience', 0, {}), skyLayers('experience', 0), paletteWeights('experience', 0)];
for (const [chapter, p] of [['education', 1], ...STEPS.map(step => ['achievements', step])]) {
  near(storyCameraPath(chapter, p, {}), shot[0], POSE, `${chapter} ${p} camera`);
  near(skyLayers(chapter, p), shot[1], layers, `${chapter} ${p} sky`);
  if (chapter === 'achievements') {
    near(paletteWeights(chapter, p), shot[2], Object.keys(shot[2]), `${chapter} ${p} palette`);
    assert.equal(chapterWave(chapter, p).active, false);
  }
}
console.log(`✓ ${Object.keys(APPROVED).length} approved chapters unchanged; Achievements holds Experience's opening shot.`);
