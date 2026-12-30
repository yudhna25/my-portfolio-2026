import { VIEW_ASPECT } from '@/3d/tienphu/view';

// Where the camera rests in each chapter: the point it looks at (0..1 across and up the
// approved frame) and how far it leans in. The path only ever drifts left to right.
const STOPS = [
  ['portal', 0.5, 0.5, 1.22],
  ['about', 0.42, 0.5, 1.02],
  ['education', 0.3, 0.42, 1.28],
  ['achievements', 0.36, 0.42, 1.34],
  ['experience', 0.42, 0.4, 1.34],
  ['works', 0.36, 0.2, 1.6],
  ['skills', 0.64, 0.24, 1.42],
  ['contact', 0.72, 0.5, 1.1],
];
const smooth = t => t * t * (3 - 2 * t);
const clamp = value => Math.min(1, Math.max(0, value));

/** Framing at a story position, written to `out` as {x, y, zoom}. Holds, then glides to the next stop. */
export function journeyAt(chapter, progress, out = {}) {
  const at = Math.max(0, STOPS.findIndex(stop => stop[0] === chapter));
  const from = STOPS[at], to = STOPS[Math.min(at + 1, STOPS.length - 1)];
  const t = chapter === 'portal' ? smooth(clamp((progress - 0.55) / 0.45)) : smooth(clamp((progress - 0.35) / 0.65));
  out.x = from[1] + (to[1] - from[1]) * t;
  out.y = from[2] + (to[2] - from[2]) * t;
  out.zoom = from[3] + (to[3] - from[3]) * t;
  return out;
}

/** The part of the 16:9 frame a window of `aspect` shows, as (x, y, width, height) in 0..1. */
export function coverOf({ x, y, zoom }, aspect, target) {
  const w = Math.min(1, aspect / VIEW_ASPECT) / zoom, h = Math.min(1, VIEW_ASPECT / aspect) / zoom;
  return target.set(clamp((x - w / 2) / Math.max(1 - w, 1e-6)) * (1 - w), clamp((y - h / 2) / Math.max(1 - h, 1e-6)) * (1 - h), w, h);
}
