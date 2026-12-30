import {
  AddEquation, CustomBlending, DoubleSide, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, OneFactor, OneMinusSrcAlphaFactor,
  PerspectiveCamera, Points, Scene, ShaderMaterial, Vector2, Vector3, Vector4, WebGLRenderTarget,
} from 'three';
import {
  BEAD_FRAG, BEAD_VERT, CARD_VERT, ESTATE_VIEW_FRAG, FALL_FRAG, FOLIAGE_FRAG, GRASS_VERT, LAKE_FRAG, SHOAL_FRAG, SHOAL_VERT, SOLID_FRAG, SOLID_VERT, STREAM_FRAG, WATER_VERT,
} from '@/3d/shaders/tienPhuEstate';
import { FULLSCREEN_VERT, LAKE_RIPPLES } from '@/3d/shaders/tienPhuSky';
import { WATER_LEVEL } from '../view';

const MIRROR_SCALE = 0.5;
const ALL = -1000; // "above this height" for the pass that keeps everything
const LIGHT = { transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor };

/** The land, the house and all that lives there, drawn into one image whose bright parts can glow. */
export function createEstate(gl, parts, view) {
  const shared = {
    uTime: { value: 20 }, uGust: { value: 1 }, uDry: { value: ALL }, uPixels: { value: 1 },
    uDragon: { value: new Vector4(0, 60, 0, 0) }, uHush: { value: 0 }, uSurface: { value: WATER_LEVEL },
    uSkyMap: { value: null }, uMirrorMap: { value: null }, uSkyProjection: { value: view.skyProjection }, uViewport: { value: new Vector2(1, 1) },
    uDragonMap: { value: null }, uDragonThere: { value: 0 },
    uRipples: { value: Array.from({ length: LAKE_RIPPLES }, () => new Vector4(0, 0, -100, 0)) },
  };
  const image = { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter };
  const target = new WebGLRenderTarget(1, 1, { ...image, samples: 4 });
  const mirror = new WebGLRenderTarget(1, 1, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter });
  shared.uMirrorMap.value = mirror.texture;

  const scene = new Scene(), owned = [target, mirror];
  const add = (Kind, geometry, vertexShader, fragmentShader, order, options) => {
    const material = new ShaderMaterial({ vertexShader, fragmentShader, uniforms: shared, side: DoubleSide, toneMapped: false, ...options });
    const object = new Kind(geometry, material);
    object.frustumCulled = false;
    object.renderOrder = order;
    object.matrixAutoUpdate = false;
    scene.add(object);
    owned.push(geometry, material);
    return object;
  };
  add(Mesh, parts.solid, SOLID_VERT, SOLID_FRAG, 0);
  add(Mesh, parts.cards, CARD_VERT, FOLIAGE_FRAG, 1);
  // Not worth a second drawing in the ripples: grass, and the water itself.
  const once = [
    add(Mesh, parts.grass, GRASS_VERT, FOLIAGE_FRAG, 2),
    // The lake leaves no depth, so the koi can show through it from below.
    add(Mesh, parts.lake, WATER_VERT, LAKE_FRAG, 3, { depthWrite: false }),
    add(Mesh, parts.shoal, SHOAL_VERT, SHOAL_FRAG, 4, { transparent: true }),
    add(Mesh, parts.stream, WATER_VERT, STREAM_FRAG, 3),
  ];
  add(Mesh, parts.fall, WATER_VERT, FALL_FRAG, 4, LIGHT);
  add(Points, parts.beads, BEAD_VERT, BEAD_FRAG, 5, LIGHT);

  const below = new PerspectiveCamera(), flip = new Matrix4().set(1, 0, 0, 0, 0, -1, 0, 2 * WATER_LEVEL, 0, 0, 1, 0, 0, 0, 0, 1);
  below.matrixAutoUpdate = below.matrixWorldAutoUpdate = false;
  const foot = new Vector3();
  let next = 0, mirrored = false;

  function paint(into, camera) { // without a camera it only wipes the image
    const previous = gl.getRenderTarget(), alpha = gl.getClearAlpha();
    gl.setRenderTarget(into);
    gl.setClearAlpha(0);
    gl.clear();
    if (camera) gl.render(scene, camera);
    gl.setRenderTarget(previous);
    gl.setClearAlpha(alpha);
  }

  return {
    texture: target.texture,
    /** A ring on the lake at (x, z), in metres. */
    ripple(x, z, strength) {
      shared.uRipples.value[next].set(x, z, shared.uTime.value, strength);
      next = (next + 1) % LAKE_RIPPLES;
    },
    /** Draws one moment through `lens`. `omen` carries the dragon. */
    draw(lens, step, sky, omen, width, height, reflect) {
      if (target.width !== width || target.height !== height) {
        target.setSize(width, height);
        mirror.setSize(Math.ceil(width * MIRROR_SCALE), Math.ceil(height * MIRROR_SCALE));
      }
      shared.uTime.value += step;
      shared.uViewport.value.set(width, height);
      shared.uSkyMap.value = sky;
      shared.uHush.value = omen.hush;
      shared.uDragon.value.set(omen.at.x, omen.at.y, omen.at.z, omen.on ? omen.light : 0);
      shared.uDragonMap.value = omen.map;
      shared.uDragonThere.value = omen.on ? foot.set(omen.at.x, WATER_LEVEL, omen.at.z).project(lens).y * 0.5 + 0.5 : 0;
      const pixels = height * lens.projectionMatrix.elements[5] * 0.5;
      if (reflect) {
        below.projectionMatrix.copy(lens.projectionMatrix);
        below.projectionMatrixInverse.copy(lens.projectionMatrixInverse);
        below.matrixWorld.multiplyMatrices(flip, lens.matrixWorld);
        below.matrixWorldInverse.copy(below.matrixWorld).invert();
        for (const object of once) object.visible = false;
        shared.uDry.value = WATER_LEVEL;
        shared.uPixels.value = pixels * MIRROR_SCALE;
        shared.uMirrorMap.value = null; // never read the image while it is being drawn
        paint(mirror, below);
        shared.uMirrorMap.value = mirror.texture;
        for (const object of once) object.visible = true;
        shared.uDry.value = ALL;
      }
      if (mirrored && !reflect) paint(mirror, null);
      mirrored = reflect;
      shared.uPixels.value = pixels;
      paint(target, lens);
    },
    warm: () => gl.compileAsync(scene, view.camera),
    dispose: () => { for (const thing of owned) thing.dispose(); },
  };
}

export const estateScreen = { vertexShader: FULLSCREEN_VERT, fragmentShader: ESTATE_VIEW_FRAG, ...LIGHT, depthTest: false, toneMapped: false };
