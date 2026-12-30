import {
  AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DataTexture, DoubleSide, FloatType, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry,
  LinearFilter, LinearMipmapLinearFilter, Mesh, NearestFilter, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, Points, RGBAFormat, Scene, ShaderMaterial, Vector3, WebGLRenderTarget,
} from 'three';
import {
  BOLT_FRAG, BOLT_VERT, BURST_FRAG, CARD_VERT, DRAGON_FRAG, DRAGON_VERT, FLAME_FRAG, FLAME_VERT, GLORY_FRAG, KOI_FRAG, KOI_VERT, SCALE_VERT, SPARK_FRAG, SPARK_VERT,
  SPINE_SAMPLES, SPINE_START, TRAIL_FRAG, TRAIL_POINTS, TRAIL_VERT,
} from '@/3d/shaders/tienPhuDragon';
import { createFlight, GATE } from './flight';

const SPARKS = 700, BOLTS = 9;
const AHEAD = 5; // the head reaches this far past the neck
const NECK = 11; // metres of neck that turn when it looks at the viewer

function stripGeometry(rows, perInstance) {
  const geometry = perInstance ? new InstancedBufferGeometry() : new BufferGeometry();
  const points = [], index = [];
  for (let i = 0; i <= rows; i++) points.push(-1, perInstance ? i / rows : i, 0, 1, perInstance ? i / rows : i, 0);
  for (let i = 0; i < rows; i++) index.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(points), 3));
  geometry.setIndex(index);
  return geometry;
}

/** The dragon, its light and the koi, drawn into their own image so the glow can be read from it. */
export function createDragon(gl, parts, view) {
  const flight = createFlight();
  const stepOf = (parts.length + AHEAD - SPINE_START) / (SPINE_SAMPLES - 1);
  const spine = new Float32Array(SPINE_SAMPLES * 3 * 4);
  const spineMap = new DataTexture(spine, SPINE_SAMPLES, 3, RGBAFormat, FloatType);
  spineMap.minFilter = spineMap.magFilter = NearestFilter;

  const shared = { uSpine: { value: spineMap }, uLength: { value: parts.length }, uSpineStep: { value: stepOf }, uTime: { value: 0 }, uBorn: { value: 0 }, uGone: { value: -20 } };
  const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter });
  const scene = new Scene();
  const owned = [spineMap, target];
  const light = { transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor };
  const add = (Kind, geometry, options, order) => {
    const material = new ShaderMaterial({ side: DoubleSide, toneMapped: false, ...options });
    const object = new Kind(geometry, material);
    object.frustumCulled = false;
    object.renderOrder = order;
    object.matrixAutoUpdate = false;
    scene.add(object);
    owned.push(geometry, material);
    return object;
  };

  const strengthOf = () => ({ uCentre: { value: new Vector3() }, uSize: { value: 1 }, uStrength: { value: 0 }, uTime: shared.uTime });
  const card = new PlaneGeometry(2, 2);
  const glory = strengthOf(), burst = strengthOf(), ember = strengthOf();
  const fish = { uCentre: { value: new Vector3() }, uHeading: { value: new Vector3(1, 0, 0) }, uSize: { value: 0 }, uWet: { value: 0 }, uTime: shared.uTime };
  const trail = { uTrail: { value: Array.from({ length: TRAIL_POINTS }, () => new Vector3()) }, uStrength: { value: 0 } };
  const pixels = { value: 1 };

  const dragon = [
    add(Mesh, parts.body, { vertexShader: DRAGON_VERT, fragmentShader: DRAGON_FRAG, uniforms: shared }, 0),
    add(Mesh, parts.scales, { vertexShader: SCALE_VERT, fragmentShader: DRAGON_FRAG, uniforms: shared }, 0),
    add(Mesh, parts.strands, { vertexShader: DRAGON_VERT, fragmentShader: DRAGON_FRAG, uniforms: shared }, 0),
    add(Mesh, card, { ...light, vertexShader: CARD_VERT, fragmentShader: GLORY_FRAG, uniforms: glory }, 2),
    add(Mesh, parts.ribbons, { ...light, vertexShader: FLAME_VERT, fragmentShader: FLAME_FRAG, uniforms: shared }, 3),
  ];
  const bolts = stripGeometry(40, true);
  bolts.setAttribute('bolt', new InstancedBufferAttribute(Float32Array.from({ length: BOLTS }, (_, i) => i), 1));
  bolts.instanceCount = BOLTS;
  dragon.push(add(Mesh, bolts, { ...light, vertexShader: BOLT_VERT, fragmentShader: BOLT_FRAG, uniforms: shared }, 4));
  const sparks = new BufferGeometry();
  let seed = 7;
  const dice = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  sparks.setAttribute('position', new BufferAttribute(new Float32Array(SPARKS * 3), 3));
  sparks.setAttribute('dice', new BufferAttribute(Float32Array.from({ length: SPARKS * 4 }, dice), 4));
  dragon.push(add(Points, sparks, { ...light, vertexShader: SPARK_VERT, fragmentShader: SPARK_FRAG, uniforms: { ...shared, uPixels: pixels } }, 5));
  const koi = add(Mesh, parts.koi, { ...light, depthWrite: true, vertexShader: KOI_VERT, fragmentShader: KOI_FRAG, uniforms: fish }, 1);
  const band = add(Mesh, stripGeometry(TRAIL_POINTS - 1, false), { ...light, vertexShader: TRAIL_VERT, fragmentShader: TRAIL_FRAG, uniforms: trail }, 1);
  const gate = add(Mesh, card, { ...light, depthTest: false, vertexShader: CARD_VERT, fragmentShader: BURST_FRAG, uniforms: burst }, 6);
  const glow = add(Mesh, card, { ...light, depthTest: false, vertexShader: CARD_VERT, fragmentShader: BURST_FRAG, uniforms: ember }, 6);
  burst.uCentre.value.copy(GATE);

  const camera = view.camera.clone();
  const p = new Vector3(), q = new Vector3(), back = new Vector3(), side = new Vector3(), head = new Vector3(), toward = new Vector3();

  /** Lays the spine along the flight with the neck at `arc`, plus a slow swell that grows toward the tail. */
  function pose(arc, time) {
    // Around the roar it turns its head to the lens and lifts its chin.
    const glance = (arc - flight.roarAt) / 9, look = 5.2 * Math.exp(-glance * glance);
    toward.copy(camera.position).sub(flight.point(arc, p)).normalize();
    toward.y += 0.55;
    for (let i = 0; i < SPINE_SAMPLES; i++) {
      const s = SPINE_START + i * stepOf, a = arc - (parts.length - s);
      flight.point(a, p);
      flight.back(a, back);
      flight.point(a + 0.3, q).sub(flight.point(a - 0.3, side));
      side.crossVectors(q, back).normalize();
      const loose = Math.min(1, Math.max(0, (parts.length - s) / 24)) * Math.min(1, Math.max(0, a / 9));
      p.addScaledVector(back, 0.62 * loose * Math.sin(s * 0.27 + time * 1.5)).addScaledVector(side, 0.75 * loose * Math.sin(s * 0.21 + time * 1.15 + 1));
      const turn = Math.max(0, (s - parts.length + NECK) / NECK);
      p.addScaledVector(toward, look * turn * turn);
      spine[i * 4] = p.x; spine[i * 4 + 1] = p.y; spine[i * 4 + 2] = p.z; spine[i * 4 + 3] = parts.radiusAt(s);
      const u = (SPINE_SAMPLES * 2 + i) * 4;
      spine[u] = back.x; spine[u + 1] = back.y; spine[u + 2] = back.z;
    }
    for (let i = 0; i < SPINE_SAMPLES; i++) {
      const a = Math.max(0, i - 1) * 4, b = Math.min(SPINE_SAMPLES - 1, i + 1) * 4, t = (SPINE_SAMPLES + i) * 4;
      // Where the flight has not begun every sample sits on the gate: keep a direction anyway.
      const x = spine[b] - spine[a], y = spine[b + 1] - spine[a + 1], z = spine[b + 2] - spine[a + 2], l = Math.hypot(x, y, z);
      if (l > 1e-3) { spine[t] = x / l; spine[t + 1] = y / l; spine[t + 2] = z / l; } else { spine[t] = 0; spine[t + 1] = 0.2; spine[t + 2] = -1; }
    }
    spineMap.needsUpdate = true;
  }

  /** Draws one moment. `cover` is the visible part of the frame (x, y, width, height). */
  function draw(state, time, cover, width, height) {
    if (target.width !== width || target.height !== height) target.setSize(width, height);
    shared.uTime.value = time;
    const flying = state.head !== null;
    for (const object of dragon) object.visible = flying;
    if (flying) {
      pose(state.head, time);
      shared.uBorn.value = parts.length - state.head;
      shared.uGone.value = -12 + state.gone * (parts.length + 18);
      // The neck and what stands behind the horns.
      const at = Math.round((parts.length - SPINE_START) / stepOf);
      head.fromArray(spine, at * 4);
      q.fromArray(spine, (SPINE_SAMPLES + at) * 4);
      back.fromArray(spine, (SPINE_SAMPLES * 2 + at) * 4);
      glory.uCentre.value.copy(head).addScaledVector(q, parts.headAt - parts.length - parts.headScale * 1.15).addScaledVector(back, parts.headScale * 1.25);
      glory.uSize.value = parts.headScale * 3.7;
      glory.uStrength.value = Math.min(1, Math.max(0, state.head / 12)) * (1 - state.gone) ** 2;
      head.addScaledVector(q, 2);
    }
    const { at, heading, size, wet } = state.koi;
    koi.visible = band.visible = size > 0.01;
    fish.uCentre.value.copy(at);
    fish.uHeading.value.copy(heading);
    fish.uSize.value = size;
    fish.uWet.value += (wet - fish.uWet.value) * 0.2;
    trail.uStrength.value = Math.min(1, size) * (wet ? 0.45 : 1);
    burst.uStrength.value = state.flash;
    burst.uSize.value = 9 + 5 * state.flash;
    gate.visible = state.flash > 0.004;
    // The same light travels with the head as the body folds back into a koi.
    const folding = state.gone > 0 ? Math.min(1, state.gone * 1.6) * (flying ? 1 : 0) : 0;
    ember.uStrength.value = Math.max(folding * 0.9, koi.visible ? 0.10 : 0);
    ember.uSize.value = koi.visible && !flying ? 4 : 7;
    ember.uCentre.value.copy(flying ? head : at);
    glow.visible = ember.uStrength.value > 0.004;

    const fullWidth = width / cover.z, fullHeight = height / cover.w;
    camera.setViewOffset(fullWidth, fullHeight, cover.x * fullWidth, (1 - cover.y - cover.w) * fullHeight, width, height);
    pixels.value = fullHeight * camera.projectionMatrix.elements[5] * cover.w * 0.5;
    const previous = gl.getRenderTarget(), alpha = gl.getClearAlpha();
    gl.setRenderTarget(target);
    gl.setClearAlpha(0);
    gl.clear();
    gl.render(scene, camera);
    gl.setRenderTarget(previous);
    gl.setClearAlpha(alpha);
    return flying ? head : koi.visible ? fish.uCentre.value : null;
  }

  /** Moves the band of light one step on behind the koi. */
  function follow(at, restart) {
    const points = trail.uTrail.value;
    if (restart) { for (const point of points) point.copy(at); return; }
    if (points[0].distanceToSquared(at) < 0.02) return;
    for (let i = points.length - 1; i > 0; i--) points[i].copy(points[i - 1]);
    points[0].copy(at);
  }

  return {
    flight, texture: target.texture, draw, follow,
    warm: () => gl.compileAsync(scene, camera),
    dispose: () => { for (const thing of owned) thing.dispose(); },
  };
}
