import { Matrix3, Matrix4, PerspectiveCamera, Vector3 } from 'three';

// Placement of the approved stills. World: x right, y up, z toward the lens.
const HOLE = { azimuth: 6.7, elevation: 2.75, distance: 21, inclination: 9, roll: 13 };
export const EYE = [0, 15.8, 88];
export const TARGET = [0, 12.45, 0];
const HORIZONTAL_FOV = 41.6;
export const VIEW_ASPECT = 16 / 9;
export const WATER_LEVEL = -0.75;

const radians = (degrees) => degrees * Math.PI / 180;

/** Camera and black hole of the side view, in the units the ray shaders expect. */
export function createTienPhuView() {
  const fov = 2 * Math.atan(Math.tan(radians(HORIZONTAL_FOV) / 2) / VIEW_ASPECT) * 180 / Math.PI;
  const camera = new PerspectiveCamera(fov, VIEW_ASPECT, 0.1, 900);
  camera.position.set(...EYE);
  camera.lookAt(...TARGET);
  camera.updateMatrixWorld();

  const a = radians(HOLE.azimuth), e = radians(HOLE.elevation);
  const toHole = new Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
  const right = new Vector3().crossVectors(toHole, new Vector3(0, 1, 0)).normalize();
  const up = new Vector3().crossVectors(right, toHole);
  const i = radians(HOLE.inclination);
  const normal = up.multiplyScalar(Math.cos(i)).addScaledVector(toHole, -Math.sin(i))
    .applyAxisAngle(toHole, radians(HOLE.roll));
  const x = new Vector3().crossVectors(normal, new Vector3(0.3, 0.1, -1)).normalize();
  const z = new Vector3().crossVectors(x, normal);
  const diskFrame = new Matrix3().set(x.x, x.y, x.z, normal.x, normal.y, normal.z, -z.x, -z.y, -z.z);

  // Directions only: the sky is infinitely far, so the camera's position drops out.
  const rotation = new Matrix4().extractRotation(camera.matrixWorld);
  return {
    camera,
    observer: toHole.multiplyScalar(-HOLE.distance),
    diskFrame,
    cameraMatrix: camera.matrixWorld.clone(),
    inverseProjection: camera.projectionMatrixInverse.clone(),
    holeAt: { azimuth: HOLE.azimuth, elevation: HOLE.elevation },
    skyProjection: camera.projectionMatrix.clone().multiply(rotation.invert()),
  };
}

const target = new Vector3(), turn = new Matrix4(), way = new Matrix4();

/** Points the lens. `cover` is the part of the 16:9 frame the window shows, as (x, y, width, height) in 0..1. */
export function aimLens(lens, eye, at, cover, width, height) {
  const fullWidth = width / cover.z, fullHeight = height / cover.w;
  lens.position.fromArray(eye);
  lens.lookAt(target.fromArray(at));
  lens.updateMatrixWorld();
  lens.setViewOffset(fullWidth, fullHeight, cover.x * fullWidth, (1 - cover.y - cover.w) * fullHeight, width, height);
}

/** Where each point of the window falls on the traced sky: the sky is infinitely far, so only the turn matters. */
export function windowToSky(view, lens, out) {
  way.multiplyMatrices(view.skyProjection, turn.extractRotation(lens.matrixWorld));
  const p = lens.projectionMatrixInverse.elements, m = way.elements, columns = [];
  // A window point (x, y, 1) leaves the lens along x * p0 + y * p1 + (p2 + p3).
  for (const [x, y, z] of [[p[0], p[1], p[2]], [p[4], p[5], p[6]], [p[8] + p[12], p[9] + p[13], p[10] + p[14]]]) {
    columns.push([m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[3] * x + m[7] * y + m[11] * z]);
  }
  const [a, b, c] = columns;
  return out.set(a[0], b[0], c[0], a[1], b[1], c[1], a[2], b[2], c[2]);
}
