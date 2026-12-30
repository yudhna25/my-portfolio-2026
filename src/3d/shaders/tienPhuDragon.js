import { TONE_GLSL } from './tienPhuSky';

export const SPINE_SAMPLES = 192;
export const SPINE_START = -14; // the flames trail behind the tail
export const TRAIL_POINTS = 24;

// The dragon is modelled straight. `uSpine` holds the living spine, one column per sample:
// row 0 position + body radius, row 1 tangent, row 2 the direction of the back.
const SPINE_GLSL = /* glsl */ `
  uniform sampler2D uSpine;
  uniform float uLength, uSpineStep, uTime, uBorn, uGone;
  vec4 spine(float s, int row) {
    float f = clamp((s - ${SPINE_START.toFixed(1)}) / uSpineStep, 0.0, ${(SPINE_SAMPLES - 1.001).toFixed(3)});
    int i = int(f);
    return mix(texelFetch(uSpine, ivec2(i, row), 0), texelFetch(uSpine, ivec2(i + 1, row), 0), fract(f));
  }
  // x tangent, y side, z back
  mat3 spineFrame(float s) {
    vec3 t = normalize(spine(s, 1).xyz), u = spine(s, 2).xyz;
    u = normalize(u - t * dot(t, u));
    return mat3(t, cross(t, u), u);
  }
  // 0 where the body is still light at the gate, or already light again behind the last scale.
  float awake(float s) { return smoothstep(uBorn, uBorn + 5.0, s) * smoothstep(uGone, uGone + 6.0, s); }
  // Legs swing from the spine like oars; everything else follows the curve it sits on.
  vec3 stride(vec3 p, float anchor) {
    float a = 0.13 * sin(uTime * 1.5 + anchor * 0.55), c = cos(a), n = sin(a);
    float x = p.x - anchor;
    return vec3(anchor + x * c - p.z * n, p.y, x * n + p.z * c);
  }
  vec3 bend(vec3 p, float anchor, out mat3 frame) {
    frame = spineFrame(anchor);
    float thin = mix(0.04, 1.0, awake(p.x));
    return spine(anchor, 0).xyz + frame * vec3(p.x - anchor, p.yz * thin);
  }
`;
const WHEEL_GLSL = /* glsl */ `
  vec3 wheel(float p) { return clamp(0.62 + 0.50 * cos(6.2832 * p - vec3(0.0, 2.1, 4.2)), 0.0, 1.2); }
`;
const FLAT_NOISE_GLSL = /* glsl */ `
  float grain(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float drift(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(grain(i), grain(i + vec2(1, 0)), f.x), mix(grain(i + vec2(0, 1)), grain(i + vec2(1, 1)), f.x), f.y);
  }
`;

const HIDE_VARYINGS = /* glsl */ `
  varying vec3 vNormal, vWorld, vTint;
  varying float vKind, vAlong, vAwake, vHorn;
`;

export const DRAGON_VERT = /* glsl */ `
  attribute vec4 tint;
  ${HIDE_VARYINGS}
  ${SPINE_GLSL}
  attribute float anchor, legKind;
  void main() {
    // legKind: 0 body, 1 leg, 2 horn, 3 eye, 4 pearl, 5 mane
    float kind = floor(legKind + 0.5);
    vec3 p = position;
    bool leg = kind == 1.0 || kind == 4.0;
    float at = leg ? anchor : min(p.x, uLength);
    if (leg) p = stride(p, at);
    if (kind == 5.0) p.yz += 0.05 * sin(uTime * 2.6 + p.x * 1.7 + vec2(0.0, 1.6)) * clamp((uLength + 1.0 - p.x) * 0.3, 0.0, 1.0);
    mat3 frame;
    vec3 world = bend(p, at, frame);
    vNormal = frame * normal;
    vWorld = world;
    vTint = tint.rgb * tint.rgb * 2.6;
    vHorn = tint.a;
    vKind = kind;
    vAlong = p.x;
    vAwake = awake(p.x);
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  }
`;

export const SCALE_VERT = /* glsl */ `
  attribute vec4 place; // along the spine, angle, size, radius
  ${HIDE_VARYINGS}
  ${SPINE_GLSL}
  attribute float row;
  void main() {
    float s = place.x + position.x * place.z, a = place.y + position.y;
    float radius = spine(s, 0).w * position.z;
    vec3 p = vec3(s, cos(a) * 0.9 * radius, sin(a) * radius);
    mat3 frame;
    vec3 world = bend(p, min(s, uLength), frame);
    float b = place.y + position.y * 1.7;
    vNormal = frame * normalize(vec3(0.45, cos(b), sin(b)));
    vWorld = world;
    float side = fract(row) * 2.0, r = floor(row);
    float shade = 0.80 + 0.28 * fract(sin(dot(place.xy, vec2(12.99, 78.23))) * 43758.5);
    vec3 platinum = vec3(0.47, 0.50, 0.565) * shade, rim = vec3(1.75, 1.62, 1.30);
    vTint = r < 0.5 ? vec3(0.054, 0.066, 0.098) : r < 1.5 ? platinum * mix(0.80, 0.62, side) : r < 2.5 ? platinum * mix(1.0, 0.86, side) : rim * (r < 3.5 ? 0.50 : 0.78);
    vKind = 0.0; vHorn = 0.0;
    vAlong = s;
    vAwake = awake(s);
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  }
`;

export const DRAGON_FRAG = /* glsl */ `
  uniform float uTime, uLength;
  ${HIDE_VARYINGS}
  ${WHEEL_GLSL}
  float gloss(vec3 n, vec3 v, vec3 l, float power) { return pow(max(dot(n, normalize(l + v)), 0.0), power); }
  void main() {
    if (vAwake < 0.004) discard;
    vec3 v = normalize(cameraPosition - vWorld), n = normalize(vNormal + v * 1e-3);
    if (dot(n, v) < 0.0) n = -n;
    float facing = clamp(dot(n, v), 0.0, 1.0), rim = pow(1.0 - facing, 3.2);
    vec3 base = clamp(vTint, 0.0, 0.95), burning = clamp(vTint - 1.0, 0.0, 1.6);
    // The disk stands behind and to the right; the lanterns and the lake answer from below.
    vec3 disk = normalize(vec3(0.45, 0.62, -0.42)), front = normalize(vec3(-0.35, 0.45, 0.82));
    float wrap = clamp(dot(n, disk) * 0.6 + 0.4, 0.0, 1.0);
    vec3 light = mix(vec3(0.07, 0.06, 0.065), vec3(0.20, 0.21, 0.30), n.y * 0.5 + 0.5);
    light += vec3(1.05, 0.80, 0.54) * wrap * wrap + vec3(0.46, 0.46, 0.50) * pow(max(dot(n, front), 0.0), 1.5);
    if (abs(vKind - 5.0) < 0.5) light += vec3(0.34, 0.35, 0.42); // hair lets light through
    vec3 colour = base * light + vec3(1.0, 0.92, 0.78) * (gloss(n, v, front, 38.0) * 0.16 + gloss(n, v, disk, 14.0) * 0.18);
    colour += burning * 1.3 + vec3(1.0, 0.95, 0.84) * rim * 0.62;
    // Life running through the scales from the tail to the brow.
    float beat = (fract(vAlong / uLength * 3.0 - uTime * 0.55) - 0.5) / 0.10;
    colour += exp(-beat * beat) * (0.03 + 0.55 * dot(colour, vec3(0.333))) * vec3(0.85, 0.98, 0.92);
    if (abs(vKind - 2.0) < 0.5) {
      float flow = 0.5 + 0.5 * sin(vHorn * 16.0 - uTime * 3.4);
      colour = colour * 0.55 + wheel(vHorn * 0.95 + 0.02 - uTime * 0.22) * (0.30 + 0.75 * vHorn) * (0.7 + 0.6 * flow) + vec3(1.0, 0.96, 0.9) * (0.04 + 0.5 * vHorn * vHorn);
    } else if (abs(vKind - 3.0) < 0.5) {
      colour = vec3(2.6, 1.35, 0.22) * (0.75 + 0.35 * facing);
    } else if (abs(vKind - 4.0) < 0.5) {
      colour = mix(vec3(0.75, 0.95, 0.95), mix(vec3(0.75, 0.42, 0.16), vec3(1.7, 1.25, 0.68), smoothstep(0.55, 0.95, facing)), smoothstep(0.0, 0.5, facing)) * (0.95 + 0.2 * sin(uTime * 2.3 + vAlong));
    } else if (abs(vKind - 5.0) < 0.5) {
      colour *= 0.85;
    }
    // Scale by scale the body is light first, then flesh.
    colour = mix(vec3(2.4, 2.1, 1.6), colour, smoothstep(0.35, 1.0, vAwake));
    gl_FragColor = vec4(colour, 1.0);
  }
`;

export const FLAME_VERT = /* glsl */ `
  attribute vec4 root, heading, lift, shape; // +anchor, +kind, +spectral, (length, width, phase, heat)
  varying vec2 vUv;
  varying vec4 vShape;
  varying vec3 vSeed;
  varying float vEdge, vAwake;
  ${SPINE_GLSL}
  vec3 tongue(float v, float kind) {
    float reach = shape.x, ph = shape.z, pace = kind == 1.0 ? 0.55 : 1.0;
    float flick = 1.0 + (kind == 2.0 ? 0.10 : 0.20) * sin(uTime * 5.1 * pace + ph * 3.0) + 0.13 * sin(uTime * 9.7 * pace + ph * 7.0);
    vec3 side = normalize(cross(heading.xyz, lift.xyz));
    float e = pow(v, 1.25);
    float w1 = sin(v * 5.2 - uTime * 6.5 * pace + ph) * 0.21 + sin(v * 9.7 - uTime * 10.5 * pace + ph * 2.3) * 0.085 * v;
    float w2 = sin(v * 4.3 - uTime * 5.3 * pace + ph * 1.7) * 0.17;
    vec3 p = root.xyz + heading.xyz * reach * flick * v + lift.xyz * reach * (e * w1 + 0.08 * sin(v * 3.1416)) + side * reach * e * w2;
    float at = min(p.x, uLength);
    if (root.w > 0.0) { at = root.w; p = stride(p, at); }
    mat3 frame;
    vec3 world = bend(p, at, frame);
    world.y += reach * v * v * (kind == 1.0 ? 0.22 : 0.16);
    return world;
  }
  void main() {
    float v = position.y, kind = floor(heading.w + 0.5);
    vAwake = awake(root.x);
    vec3 p = tongue(v, kind), eye = normalize(p - cameraPosition);
    vec3 along = kind == 1.0 ? normalize(tongue(1.0, kind) - tongue(0.0, kind)) : normalize(tongue(v + 0.02, kind) - p);
    vec3 across = cross(along, eye);
    float turned = length(across);
    vEdge = smoothstep(0.12, 0.50, turned);
    float width = shape.y * (pow(v + 0.03, 0.35) * pow(1.0 - v, 0.55) * 1.35) * (0.62 + 0.38 * cos(v * 2.6 + shape.z));
    p += across / (turned + 1e-5) * position.x * width * mix(0.3, 1.0, vAwake);
    vUv = position.xy;
    vShape = vec4(shape.xyz, kind);
    vSeed = vec3(fract(shape.z * 7.31) * 50.0, lift.w, shape.w);
    // Fire licks a hand's breadth over the scales instead of being cut by them.
    gl_Position = projectionMatrix * viewMatrix * vec4(p - eye * (kind == 1.0 ? -0.2 : 0.28), 1.0);
  }
`;

export const FLAME_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying vec4 vShape;
  varying vec3 vSeed;
  varying float vEdge, vAwake;
  ${FLAT_NOISE_GLSL}
  ${WHEEL_GLSL}
  void main() {
    float kind = floor(vShape.w + 0.5), seen = clamp(vEdge * vAwake, 0.0, 1.0), v = clamp(vUv.y, 0.0, 1.0), pace = kind == 1.0 ? 0.5 : 1.0;
    float a = vUv.x + (drift(vec2(v * 3.0 - uTime * 3.0 * pace, vSeed.x)) - 0.5) * 0.75 * v, d = 1.0 - abs(a);
    if (seen <= 0.0 || d <= 0.0) discard;
    float f = drift(vec2(vUv.x * 2.2 + vSeed.x * 7.0, v * 4.2 - uTime * 4.6 * pace + vSeed.x)) * 0.62
      + drift(vec2(vUv.x * 5.0 + vSeed.x * 3.0, v * 8.5 - uTime * 8.0 * pace + vSeed.x * 2.0)) * 0.38;
    float strand = drift(vec2(a * 4.2 + vSeed.x * 11.0, v * 2.0 - uTime * 2.6 * pace)), foot = smoothstep(0.0, 0.10, v);
    if (kind == 0.0) {
      float b = d * 1.25 + 0.30 - v * 0.95 - (f * 1.25 - 0.22) * (0.30 + v * 1.15);
      b -= smoothstep(0.45, 0.8, v) * 0.36 * smoothstep(0.2, 0.9, sin(v * 15.0 - uTime * 9.0 + vShape.z * 3.0));
      float heat = clamp(b * 1.1 + (0.50 - v) * 0.60, 0.0, 1.0) * vSeed.z * (0.34 + 0.95 * strand);
      vec3 c = mix(vec3(0.17, 0.21, 0.50), vec3(0.55, 0.62, 0.90), smoothstep(0.0, 0.34, heat));
      c = mix(c, vec3(0.98, 0.92, 0.82), smoothstep(0.30, 0.66, heat));
      c = mix(c, vec3(2.1, 1.95, 1.65), smoothstep(0.68, 1.10, heat));
      float alpha = smoothstep(0.0, 0.13, b) * foot * seen * (0.52 + 0.32 * smoothstep(0.0, 0.6, heat));
      gl_FragColor = vec4(c * alpha * (0.80 + 0.5 * smoothstep(0.0, 0.05, b) * smoothstep(0.14, 0.05, b)), alpha * 0.92);
    } else if (kind == 1.0) {
      float b = d * 1.1 + 0.15 - v * 0.8 - (f * 0.9 - 0.15) * (0.3 + v);
      vec3 c = mix(vec3(0.95, 0.74, 0.42), vec3(0.46, 0.72, 0.95), smoothstep(0.1, 0.8, v + vSeed.y * 0.5 - 0.25));
      c = mix(c, vec3(0.62, 0.50, 1.0), smoothstep(0.55, 1.0, v) * 0.6);
      float alpha = smoothstep(0.0, 0.55, b) * foot * seen * (0.60 + 0.45 * strand) * (1.0 - v) * smoothstep(0.0, 0.35, v);
      gl_FragColor = vec4(c * alpha * 0.15, alpha * 0.02);
    } else if (kind == 2.0) {
      float b = d * 1.1 + 0.2 - v * 0.8 - (f * 0.8 - 0.1) * (0.3 + v);
      vec3 c = mix(wheel(vSeed.y + v * 0.42 - uTime * 0.22 + a * 0.10), vec3(1.0, 0.97, 0.92), 0.22);
      float alpha = smoothstep(0.0, 0.45, b) * foot * seen * (0.25 + 1.1 * strand * strand) * pow(1.0 - v, 0.8);
      gl_FragColor = vec4(c * alpha * 0.20, alpha * 0.08);
    } else {
      float b = d * 1.2 + 0.2 - v * 0.9 - (f * 0.7 - 0.1) * (0.3 + v);
      float alpha = smoothstep(0.0, 0.3, b) * foot * seen * (1.0 - v);
      gl_FragColor = vec4(mix(vec3(1.9, 1.25, 0.42), vec3(1.1, 0.45, 0.10), v) * alpha * 0.34, alpha * 0.2);
    }
  }
`;

// Heaven's lightning: thin arcs that crawl round the coils, each redrawn a few times a second.
export const BOLT_VERT = /* glsl */ `
  attribute float bolt;
  varying float vLight, vAcross, vAwake;
  ${SPINE_GLSL}
  float pick(float n) { return fract(sin(n * 91.345) * 47453.5453); }
  float jag(float x, float n) {
    float sum = 0.0, reach = 1.0, cells = 3.0;
    for (int i = 0; i < 4; i++) {
      float c = x * cells, k = floor(c);
      sum += reach * (mix(pick(k + n), pick(k + 1.0 + n), fract(c)) - 0.5);
      cells *= 2.3; reach *= 0.55; n += 17.0;
    }
    return sum * smoothstep(0.0, 0.12, x) * smoothstep(1.0, 0.88, x);
  }
  void main() {
    float beat = uTime / (0.42 + 0.05 * bolt) + bolt * 0.37, n = floor(beat) * 13.0 + bolt * 101.0, age = fract(beat);
    float redraw = n + floor(age * 7.0) * 3.1;
    float from = mix(0.14, 0.92, pick(n)) * uLength, reach = mix(4.0, 11.0, pick(n + 1.0)), v = position.y;
    float s = min(from + reach * v, uLength), a = mix(6.28 * pick(n + 2.0), 6.28 * pick(n + 3.0), v) + jag(v, redraw) * 1.3;
    float r = spine(s, 0).w * (1.30 + 0.9 * jag(v, redraw + 40.0));
    mat3 frame;
    float shifted = s + jag(v, redraw + 80.0) * 1.2;
    vec3 p = bend(vec3(shifted, cos(a) * r, sin(a) * r), min(shifted, uLength), frame);
    float a2 = a + 0.05, w = 0.075 * (1.0 - 0.6 * abs(2.0 * v - 1.0));
    vec3 along = frame * normalize(vec3(1.0, -sin(a2) * 0.7, cos(a2) * 0.7)), eye = normalize(p - cameraPosition);
    p += normalize(cross(along, eye)) * position.x * w - eye * 0.1;
    vAcross = position.x;
    vAwake = awake(s);
    vLight = step(0.45, pick(n + 5.0)) * pow(max(1.0 - age / 0.62, 0.0), 0.7) * mix(1.0, 0.5, step(0.6, fract(uTime * 8.0)));
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;
export const BOLT_FRAG = /* glsl */ `
  varying float vLight, vAcross, vAwake;
  void main() {
    float d = min(abs(vAcross), 1.0), core = smoothstep(0.42, 0.0, d), halo = (1.0 - d) * (1.0 - d) * 0.30;
    gl_FragColor = vec4((vec3(1.9, 2.0, 2.8) * core + vec3(0.6, 0.6, 1.5) * halo) * clamp(vLight * vAwake, 0.0, 1.0), 0.0);
  }
`;

// Sparks shed by the scales: born on the hide, drifting up and back.
export const SPARK_VERT = /* glsl */ `
  attribute vec4 dice;
  uniform float uPixels;
  varying vec3 vLight;
  ${SPINE_GLSL}
  void main() {
    float life = mix(1.8, 3.6, dice.y), age = fract(dice.x * 7.0 + uTime / life), a = dice.z * 6.2832;
    float s = uLength * (1.02 - pow(dice.x, 1.7));
    float r = spine(s, 0).w * (1.05 + 2.2 * dice.w * dice.w) * (1.0 + 0.35 * age);
    vec3 p = vec3(s - age * mix(1.5, 5.5, fract(dice.w * 13.0)), cos(a) * r, sin(a) * r);
    mat3 frame;
    vec3 world = bend(p, min(p.x, uLength), frame);
    world.y += pow(age, 1.4) * mix(0.4, 2.2, dice.w);
    world += 0.22 * sin(vec3(dice.xyz * 40.0) + uTime * 2.2 + age * 5.0);
    float hue = fract(dice.w * 29.0), big = pow(fract(dice.z * 31.0), 5.0);
    vec3 c = hue < 0.2 ? vec3(1.1, 0.88, 0.55) : hue < 0.6 ? vec3(1.05, 1.0, 0.95) : hue < 0.8 ? vec3(0.36, 0.86, 0.84) : vec3(0.56, 0.50, 1.0);
    float twinkle = 0.55 + 0.45 * sin(uTime * 9.0 * (0.5 + dice.y) + dice.y * 40.0);
    vLight = c * sin(3.1416 * age) * (0.5 + 2.2 * dice.y * dice.y) * twinkle * awake(s);
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
    gl_PointSize = max(2.0, uPixels * (0.10 + 0.34 * big) / gl_Position.w);
  }
`;
export const SPARK_FRAG = /* glsl */ `
  varying vec3 vLight;
  void main() {
    vec2 d = gl_PointCoord * 2.0 - 1.0;
    float r = dot(d, d);
    gl_FragColor = vec4(vLight * exp(-r * 5.0) * smoothstep(1.0, 0.6, r), 0.0);
  }
`;

// A camera-facing card, used for the ring of heaven behind the horns and for the light at the gate.
export const CARD_VERT = /* glsl */ `
  uniform vec3 uCentre;
  uniform float uSize;
  varying vec2 vUv;
  void main() {
    vUv = position.xy;
    vec4 p = viewMatrix * vec4(uCentre, 1.0);
    p.xy += position.xy * uSize;
    gl_Position = projectionMatrix * p;
  }
`;
export const GLORY_FRAG = /* glsl */ `
  uniform float uTime, uStrength;
  varying vec2 vUv;
  ${FLAT_NOISE_GLSL}
  ${WHEEL_GLSL}
  void main() {
    float r = length(vUv) * 3.7, a = atan(vUv.y, vUv.x), cloud = drift(vUv * 4.0 + uTime * 0.12) - 0.5;
    float q1 = (r - 2.15) / 0.30, q2 = (r - 3.05) / 0.36;
    float broken = clamp(0.62 + 0.30 * sin(a * 2.0 + 0.6 * uTime) + cloud * 0.8, 0.05, 1.3);
    vec3 c = exp(-q1 * q1 * 1.6) * 0.15 * (wheel(0.52 - q1 * 0.36) * 0.85 + 0.15) + exp(-q2 * q2 * 1.6) * 0.06 * (wheel(0.52 - q2 * 0.36) * 0.85 + 0.15);
    c = c * broken + exp(-r * r / 3.6) * 0.05;
    gl_FragColor = vec4(c * uStrength * smoothstep(1.0, 0.92, length(vUv)), 0.0);
  }
`;
export const BURST_FRAG = /* glsl */ `
  uniform float uTime, uStrength;
  varying vec2 vUv;
  ${FLAT_NOISE_GLSL}
  void main() {
    float r = length(vUv);
    float veil = 0.75 + 0.5 * drift(vUv * 3.0 - vec2(0.0, uTime * 0.8));
    float core = exp(-r * r * 70.0) * 1.3, haze = exp(-r * r * 9.0) * 0.26 * veil;
    vec3 c = vec3(1.0, 0.94, 0.82) * core + mix(vec3(1.0, 0.80, 0.50), vec3(0.45, 0.75, 1.0), smoothstep(0.1, 0.6, r)) * haze;
    gl_FragColor = vec4(c * uStrength * smoothstep(1.0, 0.7, r), 0.0);
  }
`;

export const KOI_VERT = /* glsl */ `
  attribute vec4 tint;
  uniform vec3 uCentre, uHeading;
  uniform float uSize, uTime;
  varying vec3 vNormal, vTint, vWorld;
  void main() {
    vec3 t = normalize(uHeading), r = normalize(cross(t, abs(t.y) > 0.9 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0))), u = cross(r, t);
    vec3 p = position;
    float back = 0.5 - p.x;
    p.y += sin(back * 5.0 - uTime * 11.0) * 0.11 * back * back;
    vWorld = uCentre + uSize * (t * p.x + r * p.y + u * p.z);
    vNormal = t * normal.x + r * normal.y + u * normal.z;
    vTint = tint.rgb * tint.rgb * 2.6;
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
  }
`;
export const KOI_FRAG = /* glsl */ `
  uniform float uWet;
  varying vec3 vNormal, vTint, vWorld;
  void main() {
    vec3 v = normalize(cameraPosition - vWorld), n = normalize(vNormal);
    if (dot(n, v) < 0.0) n = -n;
    vec3 c = vTint * (0.55 + 0.75 * max(n.y, 0.0) + 0.5 * max(dot(n, v), 0.0)) + vec3(1.0, 0.9, 0.7) * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0) * 0.5;
    c = mix(c, c * vec3(0.45, 0.85, 0.85) + vec3(0.0, 0.03, 0.03), uWet * 0.6);
    float a = mix(1.0, 0.85, uWet);
    gl_FragColor = vec4(c * a, a);
  }
`;
// One unbroken band of light behind the koi.
export const TRAIL_VERT = /* glsl */ `
  uniform vec3 uTrail[${TRAIL_POINTS}];
  uniform float uStrength;
  varying vec2 vUv;
  void main() {
    int i = int(position.y + 0.5);
    vec3 p = uTrail[i], along = uTrail[max(i - 1, 0)] - uTrail[min(i + 1, ${TRAIL_POINTS - 1})];
    float moved = length(along);
    vec3 across = cross(along / max(moved, 1e-4), normalize(p - cameraPosition));
    float v = position.y / ${(TRAIL_POINTS - 1).toFixed(1)};
    p += across * position.x * 0.34 * (1.0 - v) * smoothstep(0.0, 0.05, moved);
    vUv = vec2(position.x, v);
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;
export const TRAIL_FRAG = /* glsl */ `
  uniform float uStrength;
  varying vec2 vUv;
  void main() {
    float d = 1.0 - abs(vUv.x);
    gl_FragColor = vec4(mix(vec3(1.0, 0.86, 0.6), vec3(0.35, 0.8, 0.85), vUv.y) * d * d * (1.0 - vUv.y) * uStrength * 0.8, 0.0);
  }
`;

// Lays the dragon over the land. Its glow and aura come from its own mip chain.
export const DRAGON_VIEW_FRAG = /* glsl */ `
  uniform sampler2D uDragonMap;
  uniform float uTime, uAura, uUnit;
  varying vec2 vUv;
  ${TONE_GLSL}
  ${FLAT_NOISE_GLSL}
  // A soft tent over one mip level hides its square cells.
  vec4 soft(float level) {
    vec2 d = 0.75 * exp2(level) / vec2(textureSize(uDragonMap, 0));
    vec4 sum = textureLod(uDragonMap, vUv, level) * 4.0;
    sum += 2.0 * (textureLod(uDragonMap, vUv + vec2(d.x, 0.0), level) + textureLod(uDragonMap, vUv - vec2(d.x, 0.0), level)
      + textureLod(uDragonMap, vUv + vec2(0.0, d.y), level) + textureLod(uDragonMap, vUv - vec2(0.0, d.y), level));
    sum += textureLod(uDragonMap, vUv + d, level) + textureLod(uDragonMap, vUv - d, level)
      + textureLod(uDragonMap, vUv + vec2(d.x, -d.y), level) + textureLod(uDragonMap, vUv + vec2(-d.x, d.y), level);
    return sum / 16.0;
  }
  void main() {
    vec4 body = texture2D(uDragonMap, vUv);
    // uUnit: pixels in one metre at the dragon, so the aura keeps its size at every zoom.
    float near = log2(max(uUnit * 0.30, 1.0)), mid = near + 1.4, far = near + 2.8;
    vec4 a = soft(near), b = soft(mid), c = soft(far);
    float open = 1.0 - body.a;
    vec2 p = gl_FragCoord.xy / uUnit;
    float n1 = drift(p * 0.75 + vec2(uTime * 0.9, -uTime * 0.6)), n2 = drift(p * 0.30 + vec2(uTime * 0.35, -uTime * 0.25));
    float breath = 1.0 + 0.10 * sin(uTime * 1.9) + 0.05 * sin(uTime * 4.3), torn = 0.45 + 0.6 * n1 + 0.5 * n2;
    vec3 aura = vec3(0.98, 0.84, 0.64) * pow(min(a.a * 1.5, 1.0), 1.7) * (0.55 + 0.45 * torn) * 0.16
      + vec3(0.78, 0.79, 0.84) * pow(min(b.a * 1.7, 1.0), 1.6) * torn * 0.13
      + vec3(0.54, 0.68, 1.0) * pow(min(c.a * 2.2, 1.0), 1.8) * (0.55 + 0.6 * n2) * 0.06;
    float edge = max(body.a - soft(max(near - 1.4, 0.0)).a, 0.0) * body.a;
    vec3 light = body.rgb + (max(a.rgb - 0.25, 0.0) * 0.16 + b.rgb * 0.10 + c.rgb * 0.08) * (1.0 - 0.75 * body.a);
    light += (aura * open + pow(edge, 1.3) * vec3(1.0, 0.95, 0.86) * 0.9) * breath * uAura;
    gl_FragColor = vec4(filmic(light * 0.92), body.a);
  }
`;
