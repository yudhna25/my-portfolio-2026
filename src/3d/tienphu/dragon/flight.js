import { CatmullRomCurve3, Vector3, Vector4 } from 'three';

// Everything here is in the world of the approved stills: x right, y up, z toward the lens.
const at = (x, y, z) => new Vector3(x, y, z);

// Out of the light on the rock arch, up over the spring, across the black hole, a turn
// toward the viewer, then a wide coil down over the lake.
const FLIGHT = [
  at(24.7, 9.6, 13.2), at(25.6, 13.2, 11.8), at(28.6, 17.4, 9.4), at(28.2, 22.0, 7.6), at(23.8, 25.2, 6.8), at(18.6, 25.6, 6.6), at(14.6, 22.6, 7.0),
  at(11.4, 19.0, 7.6), at(7.2, 17.2, 8.2), at(2.6, 17.9, 9.0), at(-1.4, 20.6, 10.0), at(-4.8, 22.2, 11.2), at(-8.4, 21.6, 13.4),
at(-13.0, 19.4, 14.6), at(-18.0, 17.4, 15.8), at(-21.6, 16.8, 20.0), at(-19.8, 17.6, 25.0), at(-14.4, 19.0, 26.4), at(-9.4, 18.6, 23.6), at(-7.4, 15.4, 18.6), at(-8.6, 11.0, 13.6),
];
const STEP = 0.12;

/** The flight as evenly spaced points, each with the direction the dragon's back faces. */
export function createFlight() {
  const curve = new CatmullRomCurve3(FLIGHT, false, 'centripetal');
  curve.arcLengthDivisions = 1200;
  const length = curve.getLength(), count = Math.ceil(length / STEP) + 1;
  const points = new Float32Array(count * 3), backs = new Float32Array(count * 3);
  const back = at(0, 1, 0.25), rest = at(0, 1, 0.22), p = new Vector3(), t = new Vector3();
  for (let i = 0; i < count; i++) {
    curve.getPointAt(i / (count - 1), p).toArray(points, i * 3);
    curve.getTangentAt(i / (count - 1), t);
    back.multiplyScalar(0.93).addScaledVector(rest, 0.07);
    back.addScaledVector(t, -back.dot(t)).normalize().toArray(backs, i * 3);
  }
  // The roar comes where the flight points most directly at the lens.
  let roarAt = 0, facing = -1;
  for (let i = Math.floor(count / 2); i < count; i++) {
    const z = curve.getTangentAt(i / (count - 1), t).z;
    if (z > facing) { facing = z; roarAt = i / (count - 1) * length; }
  }
  const read = (table, arc, out) => {
    const f = Math.min(count - 1.001, Math.max(0, arc / length * (count - 1))), i = Math.floor(f), k = f - i;
    for (const [axis, o] of [['x', 0], ['y', 1], ['z', 2]]) out[axis] = table[i * 3 + o] * (1 - k) + table[i * 3 + 3 + o] * k;
    return out;
  };
  return { length, roarAt, point: (arc, out) => read(points, arc, out), back: (arc, out) => read(backs, arc, out) };
}

export const GATE = FLIGHT[0];
const LANDING = at(-9, -0.75, 10.5);
// Lake, stream, foot of the fall, lip of the rock arch.
const CLIMB = new CatmullRomCurve3([
  at(-9.5, -0.95, 9.5), at(-4.6, -0.84, 11.6), at(-1.4, -0.70, 14.4), at(2.6, -0.52, 16.9), at(8, -0.38, 18.0), at(14, -0.26, 18.5), at(19.8, -0.14, 17.9), at(23.2, -0.05, 16.2),
  at(24.5, 0.6, 14.6), at(24.7, 3.2, 14.1), at(24.7, 6.4, 13.9), at(24.7, 9.6, 13.2),
], false, 'centripetal');
CLIMB.arcLengthDivisions = 400;
const FOOT = 0.735; // share of the climb that is spent before the fall

const SWIM = 4.2, LEAP = 2.3, WAKE = 0.35, SPEED = 11.5, DISSOLVE = 2.1, DROP = 1.5;
const clamp = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => x * x * (3 - 2 * x);

/** Seconds from the first stroke of the tail to the last ring on the water. */
export function attemptLength(flight, succeeds) {
  return succeeds ? SWIM + LEAP + WAKE + (flight.length + 4) / SPEED + DROP + 1.2 : SWIM + LEAP + 1.4;
}

/**
 * One attempt at the Dragon Gate, `t` seconds in, written to `out`:
 * koi {at, heading, size, wet}, head (arc of the neck along the flight, or null), gone (0..1 of the
 * body turned back to light), flash (at the gate), hush (the world holding its breath), landed.
 */
export function attemptAt(flight, t, succeeds, out) {
  const koi = out.koi, gate = SWIM + LEAP;
  out.head = null; out.gone = 0; out.flash = 0; out.hush = 0; out.landed = false;
  koi.size = 0; koi.wet = 0;
  if (t < 0) return out;
  if (t < gate) {
    let u = t < SWIM ? FOOT * smooth(clamp(t / SWIM)) ** 0.9 : FOOT + (1 - FOOT) * (1 - (1 - clamp((t - SWIM) / LEAP)) ** 1.6);
    if (!succeeds) u = Math.min(u, FOOT + (1 - FOOT) * 0.62);
    CLIMB.getPointAt(clamp(u), koi.at);
    CLIMB.getTangentAt(clamp(u), koi.heading);
    koi.size = 1.7 * smooth(clamp(t / 0.8));
    koi.wet = u < FOOT ? 1 : 0;
  }
  if (!succeeds) {
    // Not this time: it hangs on the water for a breath, then slides back down the fall.
    const slip = t - (SWIM + LEAP * 0.62);
    if (slip > 0) {
      CLIMB.getPointAt(FOOT + (1 - FOOT) * 0.62, koi.at);
      koi.at.y = Math.max(-0.4, koi.at.y - 4.9 * slip * slip);
      koi.at.x -= slip * 0.7;
      koi.heading.set(-0.5 * slip, 1 - 1.7 * slip, 0.15).normalize();
      koi.size = 1.7 * clamp((koi.at.y + 0.4) * 2);
      out.landed = koi.at.y <= -0.4;
      out.landing.copy(koi.at);
    }
    return out;
  }
  out.hush = smooth(clamp((t - gate + 0.9) / 0.6)) * (1 - smooth(clamp((t - gate - 1.2) / 2.2)));
  out.flash = smooth(clamp((t - gate + 0.35) / 0.4)) * (1 - smooth(clamp((t - gate - 0.3) / 3.2)));
  const flown = t - gate - WAKE, duration = (flight.length + 4) / SPEED;
  if (flown > 0 && flown < duration + 0.5) {
    out.head = Math.min(flight.length, -4 + flown * SPEED);
    out.gone = clamp((flown - duration + DISSOLVE) / (DISSOLVE + 0.4));
  }
  const fall = flown - duration - 0.15;
  if (fall > 0) {
    flight.point(flight.length, koi.at);
    const u = clamp(fall / DROP), top = koi.at.y;
    koi.at.lerp(LANDING, u);
    koi.at.y = top + 5.2 * u * (1 - u) + (LANDING.y - top) * u * u;
    koi.heading.set(-0.3, u < 0.25 ? 0.6 - u * 4 : -1.2 * u - 0.2, 1.5).normalize();
    koi.size = 1.7 * smooth(clamp(fall / 0.25)) * (u < 1 ? 1 : 0);
    out.landed = u >= 1;
    out.landing.copy(LANDING);
  }
  return out;
}

export const createAttempt = () => ({ koi: { at: new Vector3(), heading: at(1, 0, 0), size: 0, wet: 0 }, head: null, gone: 0, flash: 0, hush: 0, landed: false, landing: new Vector3() });

/** What the rest of the world needs to know about the dragon, frame by frame. */
export const createOmen = (view) => ({
  on: false, map: null, at: new Vector3(), x: 0.5, y: 0.5, light: 0, hush: 0, roar: new Vector4(), splash: { count: 0, x: 0, z: 0 },
  waterline: at(0, -0.75, 10).project(view.camera).y * 0.5 + 0.5,
});
