import { Matrix3, Matrix4, PerspectiveCamera, Vector3 } from 'three';

// Placement of the approved stills. World: x right, y up, z toward the lens.
const HOLE = { azimuth: 6.7, elevation: 2.75, distance: 21, inclination: 9, roll: 13 };
const EYE = [0, 15.8, 88];
const TARGET = [0, 12.45, 0];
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
    skyProjection: camera.projectionMatrix.clone().multiply(rotation.invert()),
  };
}
