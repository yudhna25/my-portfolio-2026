import { EYE, VIEW_ASPECT } from '@/3d/tienphu/view';

const CHAPTERS = ['portal', 'about', 'education', 'achievements', 'experience', 'works', 'skills', 'contact'];

// The way through the estate, always left to right and always facing the hole, so the sky stays
// whole. Each key: where in the story, where the lens stands (metres), how far it looks down (degrees),
// and, for the still picture that phones get, the point to look at (0..1) and how far to lean in.
const REST = [...EYE, 2.18];
const KEYS = [
  ['portal', 0.55, REST, [0.5, 0.5, 1.22]],
  ['about', 0, [0, 15.8, 88, 2.18], [0.46, 0.5, 1.03]],
  ['about', 0.4, [-3, 14.8, 82, 2.3], [0.42, 0.5, 1.02]],
  ['about', 1, [-28, 9.6, 51, 3.0], [0.34, 0.45, 1.18]],
  ['education', 0.5, [-24.5, 7.6, 46, 3.4], [0.3, 0.42, 1.28]],
  ['achievements', 0.5, [-19.5, 6.8, 43, 3.6], [0.36, 0.42, 1.34]],
  ['experience', 0.5, [-15, 6.4, 41, 3.8], [0.42, 0.4, 1.34]],
  ['works', 0.15, [-12.5, 3.7, 31, 4.6], [0.36, 0.2, 1.6]],
  ['works', 0.7, [-10.5, 3.4, 30.5, 4.4], [0.4, 0.2, 1.6]],
  ['skills', 0.3, [6, 6.6, 42, 5.0], [0.64, 0.24, 1.42]],
  ['skills', 0.75, [8, 6.4, 41, 4.8], [0.68, 0.24, 1.42]],
  ['contact', 0.45, [3, 15, 85, 2.2], [0.72, 0.5, 1.1]],
  ['contact', 1, [2.5, 15.2, 86, 2.2], [0.72, 0.5, 1.08]],
].map(([chapter, progress, place, frame]) => ({ at: CHAPTERS.indexOf(chapter) + progress, values: [...place, ...frame] }));

const clamp = value => Math.min(1, Math.max(0, value));

// Speeds at the keys, limited so that the lens never overshoots a stop and swings back.
const SLOPES = KEYS.map((key, i) => key.values.map((value, c) => {
  if (i === 0 || i === KEYS.length - 1) return 0;
  const before = (value - KEYS[i - 1].values[c]) / (key.at - KEYS[i - 1].at), after = (KEYS[i + 1].values[c] - value) / (KEYS[i + 1].at - key.at);
  return before * after <= 0 ? 0 : 2 * before * after / (before + after);
}));

/** The lens at a story position, written to `out` as [x, y, z, look down, frame x, frame y, zoom]. */
export function journeyAt(chapter, progress, out = []) {
  const at = Math.max(0, CHAPTERS.indexOf(chapter)) + clamp(progress);
  let i = 0;
  while (i < KEYS.length - 2 && at > KEYS[i + 1].at) i++;
  const from = KEYS[i], to = KEYS[i + 1], span = to.at - from.at, t = clamp((at - from.at) / span), t2 = t * t, t3 = t2 * t;
  for (let c = 0; c < from.values.length; c++) {
    out[c] = (2 * t3 - 3 * t2 + 1) * from.values[c] + (t3 - 2 * t2 + t) * span * SLOPES[i][c]
      + (3 * t2 - 2 * t3) * to.values[c] + (t3 - t2) * span * SLOPES[i + 1][c];
  }
  return out;
}

/** The part of the 16:9 frame a window of `aspect` shows, as (x, y, width, height) in 0..1. */
export function coverOf(x, y, zoom, aspect, target) {
  const w = Math.min(1, aspect / VIEW_ASPECT) / zoom, h = Math.min(1, VIEW_ASPECT / aspect) / zoom;
  return target.set(clamp((x - w / 2) / Math.max(1 - w, 1e-6)) * (1 - w), clamp((y - h / 2) / Math.max(1 - h, 1e-6)) * (1 - h), w, h);
}
