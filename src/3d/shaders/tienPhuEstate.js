import { VALUE_NOISE_GLSL } from './blackHole';
import { LAKE_RIPPLES, TONE_GLSL } from './tienPhuSky';

// The estate carries its light baked into every vertex. These shaders only unpack it and add
// what lives: wind, flicker, water, and the platinum light of the passing dragon.
export const PLACE_STEP = 1 / 400; // metres in one step of the packed positions
export const KIND = { land: 1, jade: 2, stone: 3, tile: 4, gold: 5, wood: 6, paper: 7, lantern: 8, trunk: 9, plant: 10, bloom: 11 };

const UNPACK_GLSL = /* glsl */ `
  #define PLACE ${PLACE_STEP}
  uniform float uTime, uGust;
  vec3 light(vec3 tone) { return pow(tone, vec3(2.4)) * 6.0; }
  // One slow gust crosses the land from left to right; every blade adds its own tremble.
  vec3 wind(vec3 at, float phase) {
    float sweep = sin(at.x * 0.16 - uTime * 0.85 + at.z * 0.05) * 0.5 + 0.5;
    float gust = 0.35 + 0.65 * sweep * sweep, shiver = sin(uTime * (2.1 + phase) + phase * 40.0 + at.x * 1.7);
    return vec3(gust + 0.35 * shiver * gust, -0.12 * gust, 0.45 * sin(uTime * 1.3 + phase * 21.0 + at.z)) * uGust;
  }
`;
const DRAGON_LIGHT_GLSL = /* glsl */ `
  uniform vec4 uDragon; // where it is, how brightly it shines
  uniform float uHush;
  vec3 answer(vec3 c, vec3 at, float facing) {
    vec3 d = uDragon.xyz - at;
    float near = uDragon.w * 90.0 / (60.0 + dot(d, d));
    vec3 skin = c / (max(c.r, max(c.g, c.b)) + 0.10);
    return c * (1.0 - 0.45 * uHush) + skin * vec3(0.85, 0.92, 1.0) * near * facing * 0.16;
  }
`;
const DRY_GLSL = /* glsl */ `
  uniform float uDry; // the mirror pass drops everything below the water
  #define ABOVE(y) if (y < uDry) discard
`;

export const SOLID_VERT = /* glsl */ `
  attribute vec4 facing, tint; // normal and kind, light and phase
  varying vec3 vAt, vFacing, vLight;
  flat varying float vKind, vPhase;
  ${UNPACK_GLSL}
  void main() {
    vAt = position * PLACE;
    vKind = floor(facing.w * 127.0 + 0.5);
    vPhase = tint.a;
    vFacing = facing.xyz;
    vLight = light(tint.rgb);
    if (vKind > 9.5) vAt += wind(vAt, tint.a) * 0.05;
    gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
  }
`;
export const SOLID_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec3 vAt, vFacing, vLight;
  flat varying float vKind, vPhase;
  ${VALUE_NOISE_GLSL}
  ${DRAGON_LIGHT_GLSL}
  ${DRY_GLSL}
  // Grain finer than a vertex fades out before it can shimmer.
  float grain(vec3 p, float metres) { return mix(noise(p) - 0.5, 0.0, smoothstep(0.35, 1.0, metres)); }
  void main() {
    ABOVE(vAt.y);
    vec3 n = normalize(vFacing), c = max(vLight, vec3(0.0));
    float pixel = length(fwidth(vAt));
    if (vKind < 1.5) {
      float steep = 1.0 - smoothstep(0.55, 0.8, abs(n.y));
      vec3 layered = vAt * mix(vec3(5.0), vec3(1.6, 6.5, 1.6), steep);
      float g = grain(layered, pixel * 6.0) + 0.6 * grain(vAt * 14.0, pixel * 14.0);
      c *= 1.0 + g * mix(0.7, 1.3, steep);
    } else if (vKind < 2.5) {
      c *= 1.0 + 0.30 * grain(vAt * vec3(4.0, 9.0, 4.0), pixel * 8.0);
    } else if (vKind < 3.5) { // weathered courses of cut stone
      vec2 wall = vec2(vAt.x + vAt.z, vAt.y) / vec2(0.62, 0.27);
      wall.x += 0.5 * mod(floor(wall.y), 2.0);
      vec2 seam = abs(fract(wall) - 0.5) * vec2(0.62, 0.27);
      float cut = smoothstep(0.018 + pixel, 0.004, min(0.31 - seam.x, 0.135 - seam.y));
      float block = noise(vec3(floor(wall) * 3.7, 1.0));
      c *= mix(0.78 + 0.5 * block, 0.30, cut * (1.0 - smoothstep(0.05, 0.2, pixel)) * (1.0 - step(0.8, abs(n.y))));
    } else if (vKind > 6.5 && vKind < 8.5) { // paper and lanterns: a flame breathes behind them
      float flame = 0.94 + 0.06 * sin(uTime * 2.3 + vAt.x * 3.1) + 0.05 * sin(uTime * 5.9 + vAt.x * 7.7);
      c *= flame * (1.0 - 0.5 * uHush);
    } else if (vKind > 8.5 && vKind < 9.5) { // furrowed bark
      c *= 1.0 + 1.1 * grain(vAt * vec3(9.0, 1.6, 9.0), pixel * 9.0) + 0.5 * grain(vAt * vec3(24.0, 5.0, 24.0), pixel * 24.0);
    } else if (vKind > 10.5) {
      c *= 0.88 + 0.24 * sin(uTime * 0.9 + vPhase * 50.0);
    }
    vec3 toward = normalize(uDragon.xyz - vAt);
    gl_FragColor = vec4(answer(c, vAt, 0.25 + 0.75 * max(dot(n, toward), 0.0)), 1.0);
  }
`;

// One triangle per blade, turned to the lens so it never thins to nothing.
export const GRASS_VERT = /* glsl */ `
  attribute vec3 root, blade;
  attribute vec4 low, high;
  varying vec3 vAt, vLight;
  ${UNPACK_GLSL}
  void main() {
    vec3 foot = root * PLACE, up = blade * PLACE * 0.25;
    vec3 across = normalize(cross(up, foot - cameraPosition));
    float reach = length(foot - cameraPosition);
    vec3 at = foot + up * position.y + across * position.x * (0.020 + 0.00028 * reach);
    at += wind(foot, low.a) * position.y * length(up) * 0.42;
    vAt = at;
    vLight = light(mix(low.rgb, high.rgb, position.y));
    gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
  }
`;
// Leaves and petals: small cards with the light of the leaf they stand for.
export const CARD_VERT = /* glsl */ `
  attribute vec4 centre, tint; // place and sway
  attribute vec3 across, along;
  varying vec3 vAt, vLight;
  ${UNPACK_GLSL}
  void main() {
    vec3 middle = centre.xyz * PLACE;
    float flutter = sin(uTime * (1.7 + tint.a * 2.0) + tint.a * 60.0) * 0.35 * uGust;
    vec3 at = middle + across * PLACE * 0.25 * position.x * (1.0 + 0.3 * flutter) + along * PLACE * 0.25 * position.y;
    at += across * PLACE * 0.25 * position.y * flutter + wind(middle, tint.a) * centre.w * 0.01;
    vAt = at;
    vLight = light(tint.rgb);
    gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
  }
`;
export const FOLIAGE_FRAG = /* glsl */ `
  varying vec3 vAt, vLight;
  ${DRAGON_LIGHT_GLSL}
  ${DRY_GLSL}
  void main() {
    ABOVE(vAt.y);
    gl_FragColor = vec4(answer(max(vLight, vec3(0.0)), vAt, 0.7), 1.0);
  }
`;

// Beads of light: pearls on the posts, dew, stamens, drifting motes.
export const BEAD_VERT = /* glsl */ `
  attribute vec4 bead, tint; // place and size, light and phase
  uniform float uPixels;
  varying vec3 vLight;
  varying float vSoft, vHeight;
  ${UNPACK_GLSL}
  void main() {
    vec3 at = bead.xyz * PLACE + wind(bead.xyz * PLACE, tint.a) * 0.03;
    float size = bead.w * PLACE * 0.25, reach = distance(cameraPosition, at);
    vHeight = at.y;
    vLight = light(tint.rgb) * (0.82 + 0.35 * sin(uTime * (0.8 + tint.a) + tint.a * 70.0));
    float wide = size * 1.35 * uPixels / reach, drawn = max(wide, 1.5);
    vSoft = min(wide * wide / (drawn * drawn), 1.0); // too small to see: dimmer, not smaller
    gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
    gl_PointSize = drawn;
  }
`;
export const BEAD_FRAG = /* glsl */ `
  varying vec3 vLight;
  varying float vSoft, vHeight;
  ${DRY_GLSL}
  void main() {
    ABOVE(vHeight);
    float r = length(gl_PointCoord - 0.5) * 2.0;
    float a = smoothstep(1.0, 0.62, r) * vSoft;
    gl_FragColor = vec4(vLight * a, a);
  }
`;

// Koi: one small body, bent as it swims round its own slow path.
export const SHOAL_VERT = /* glsl */ `
  attribute vec3 facing;
  attribute vec4 path, manner; // circle: x, z, radius, height; phase, speed, size, coat
  varying vec3 vFacing, vLocal, vAt;
  flat varying float vCoat;
  uniform float uTime;
  void main() {
    float turn = manner.x + uTime * manner.y, sense = sign(manner.y);
    vec2 squash = vec2(1.0, 0.62);
    vec3 at = vec3(path.x + cos(turn) * path.z * squash.x, path.w, path.y + sin(turn) * path.z * squash.y);
    vec3 t = normalize(vec3(-sin(turn) * squash.x, 0.0, cos(turn) * squash.y) * sense), r = vec3(-t.z, 0.0, t.x);
    vec3 p = position;
    float back = 0.5 - p.x;
    p.y += sin(back * 5.0 - uTime * (5.0 + 3.0 * abs(manner.y)) + manner.x * 9.0) * 0.10 * back * back;
    at.y += 0.05 * sin(uTime * 0.4 + manner.x * 5.0);
    vAt = at + manner.z * (t * p.x + r * p.y + vec3(0.0, p.z, 0.0));
    vFacing = t * facing.x + r * facing.y + vec3(0.0, facing.z, 0.0);
    vLocal = position;
    vCoat = manner.w;
    gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
  }
`;
export const SHOAL_FRAG = /* glsl */ `
  varying vec3 vFacing, vLocal, vAt;
  flat varying float vCoat;
  uniform float uSurface;
  ${VALUE_NOISE_GLSL}
  void main() {
    vec3 pale = vec3(0.95, 0.90, 0.84), coat = vec3(0.90, 0.13, 0.03), spot = pale;
    if (vCoat > 0.5) { pale = vec3(0.95, 0.32, 0.04); coat = vec3(1.0, 0.55, 0.12); spot = pale; }
    if (vCoat > 1.5) { pale = vec3(0.95, 0.92, 0.88); coat = vec3(0.85, 0.09, 0.03); spot = vec3(0.03, 0.03, 0.04); }
    if (vCoat > 2.5) { pale = vec3(0.92, 0.62, 0.16); coat = vec3(1.0, 0.80, 0.34); spot = pale; }
    float n = noise(vLocal * vec3(4.5, 8.0, 5.0) + vCoat * 13.0 + 3.0);
    vec3 c = mix(mix(pale, coat, smoothstep(0.46, 0.50, n)), spot, smoothstep(0.70, 0.73, n));
    vec3 facing = normalize(vFacing);
    c *= 0.30 + 0.42 * max(facing.y, 0.0) + 0.16 * abs(facing.z);
    float under = max(uSurface - vAt.y, 0.0);
    c = mix(c, vec3(0.02, 0.17, 0.17), 1.0 - exp(-under * 2.2));
    gl_FragColor = vec4(c, mix(1.0, 0.86 * exp(-under * 1.6), smoothstep(0.0, 0.03, under)));
  }
`;

const WATER_GLSL = /* glsl */ `
  uniform sampler2D uSkyMap, uMirrorMap;
  uniform mat4 uSkyProjection;
  uniform vec2 uViewport;
  uniform float uTime;
  float swell(vec3 p) { return noise(p) * 0.6 + noise(p * 2.3 + 7.0) * 0.3 + noise(p * 5.1 + 3.0) * 0.1; }
  vec3 skyAlong(vec3 ray) {
    vec4 clip = uSkyProjection * vec4(ray, 0.0);
    vec2 uv = clip.xy / max(clip.w, 0.001) * 0.5 + 0.5;
    return textureLod(uSkyMap, clamp(uv, 0.01, 0.99), 2.0).rgb;
  }
  // What the surface shows: the estate upside down, and the bent light of the disk behind it.
  vec3 mirrored(vec3 ray, vec3 normal) {
    vec2 uv = gl_FragCoord.xy / uViewport + normal.xz * vec2(0.16, 0.22);
    vec4 land = textureLod(uMirrorMap, clamp(uv, 0.002, 0.998), 0.0);
    return land.rgb + skyAlong(reflect(ray, normal)) * 1.25 * (1.0 - land.a);
  }
`;
export const WATER_VERT = /* glsl */ `
  attribute vec2 flow; // across and along the current, in metres
  varying vec3 vAt;
  varying vec2 vFlow;
  void main() {
    vAt = position * ${PLACE_STEP};
    vFlow = flow;
    gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
  }
`;
export const LAKE_FRAG = /* glsl */ `
  varying vec3 vAt;
  uniform sampler2D uDragonMap;
  uniform vec4 uRipples[${LAKE_RIPPLES}]; // x, z, birth time, strength
  uniform float uDragonThere;
  ${VALUE_NOISE_GLSL}
  ${WATER_GLSL}
  ${DRAGON_LIGHT_GLSL}
  void main() {
    vec3 ray = normalize(vAt - cameraPosition);
    vec3 q = vec3(vAt.x * 0.9, uTime * 0.35, vAt.z * 2.2);
    float e = 0.12, h = swell(q), calm = 1.0 - 0.7 * uHush;
    vec2 slope = vec2(swell(q + vec3(e, 0.0, 0.0)) - h, swell(q + vec3(0.0, 0.0, e)) - h) * 0.34 * calm;
    float rings = 0.0;
    for (int i = 0; i < ${LAKE_RIPPLES}; i++) {
      float age = uTime - uRipples[i].z;
      if (uRipples[i].w <= 0.0 || age < 0.0 || age > 5.0) continue;
      vec2 d = vAt.xz - uRipples[i].xy;
      float r = length(d), front = age * 1.9;
      float band = exp(-pow((r - front) / (0.28 + age * 0.22), 2.0)) * exp(-age * 0.75) * uRipples[i].w;
      slope += d / max(r, 0.05) * cos((r - front) * 8.0) * band * 0.26;
      rings += band;
    }
    vec3 normal = normalize(vec3(-slope.x, 1.0, -slope.y));
    float fresnel = 0.06 + 0.94 * pow(1.0 - max(dot(-ray, normal), 0.0), 4.0);
    // Spirit light drifting under the surface, folded like silk.
    vec3 deep = vec3(vAt.x * 0.55, uTime * 0.05, vAt.z * 0.55);
    float fold = swell(deep + 1.4 * vec3(noise(deep * 1.7), 0.0, noise(deep * 1.7 + 9.0)));
    float web = 1.0 - abs(noise(vec3(vAt.xz * 1.5 + slope * 2.0, uTime * 0.28)) * 2.0 - 1.0);
    vec3 below = mix(vec3(0.010, 0.070, 0.078), vec3(0.034, 0.25, 0.24), smoothstep(0.30, 0.78, fold));
    below += vec3(0.02, 0.09, 0.08) * pow(web, 9.0);
    vec3 c = below * (1.0 - fresnel) + mirrored(ray, normal) * min(fresnel * 1.15, 1.0);
    c += vec3(0.20, 0.62, 0.52) * rings * 0.30;
    if (uDragonThere > 0.0) {
      vec2 uv = gl_FragCoord.xy / uViewport;
      vec4 beast = textureLod(uDragonMap, vec2(uv.x + slope.x * 0.05, 2.0 * uDragonThere - uv.y + slope.y * 0.06), 2.0);
      c += beast.rgb * (0.10 + 0.5 * fresnel);
    }
    gl_FragColor = vec4(answer(c, vAt, 0.35), 1.0);
  }
`;
export const STREAM_FRAG = /* glsl */ `
  varying vec3 vAt;
  varying vec2 vFlow;
  ${VALUE_NOISE_GLSL}
  ${WATER_GLSL}
  ${DRAGON_LIGHT_GLSL}
  void main() {
    vec3 ray = normalize(vAt - cameraPosition);
    vec3 q = vec3(vFlow.x * 3.4, vFlow.y * 0.55 - uTime * 0.95, uTime * 0.22);
    float h = swell(q), e = 0.15;
    vec2 slope = vec2(swell(q + vec3(e, 0.0, 0.0)) - h, swell(q + vec3(0.0, e, 0.0)) - h) * 0.6;
    vec3 normal = normalize(vec3(-slope.x, 1.0, -slope.y));
    float fresnel = 0.06 + 0.94 * pow(1.0 - max(dot(-ray, normal), 0.0), 4.0);
    vec3 c = mix(vec3(0.006, 0.045, 0.050), vec3(0.05, 0.30, 0.30), smoothstep(0.42, 0.72, h)) * 0.7;
    c += vec3(0.42, 0.72, 0.74) * smoothstep(0.66, 0.80, h) * 0.45;
    c = c * (1.0 - fresnel) + mirrored(ray, normal) * fresnel;
    gl_FragColor = vec4(answer(c, vAt, 0.35), 1.0);
  }
`;
// The fall: long threads that stretch as they drop, never a repeating sheet.
export const FALL_FRAG = /* glsl */ `
  varying vec3 vAt;
  varying vec2 vFlow;
  uniform float uTime;
  ${VALUE_NOISE_GLSL}
  ${DRAGON_LIGHT_GLSL}
  ${DRY_GLSL}
  void main() {
    ABOVE(vAt.y);
    float drop = vFlow.y, t = uTime * 1.9;
    float broad = noise(vec3(vFlow.x * 7.0, drop * 0.55 - t * 0.55, uTime * 0.15));
    float thread = noise(vec3(vFlow.x * 22.0, drop * 1.1 - t, 3.0)) * 0.6 + noise(vec3(vFlow.x * 46.0, drop * 1.9 - t * 1.35, 9.0)) * 0.4;
    float a = smoothstep(0.28, 0.66, thread * 0.72 + broad * 0.42);
    float foam = smoothstep(1.6, -0.1, vAt.y) * (0.5 + 0.5 * noise(vec3(vFlow.x * 9.0, vAt.y * 3.0 + t, uTime)));
    a = clamp(0.16 + 0.74 * a + foam * 0.5, 0.0, 0.96);
    vec3 c = mix(vec3(0.075, 0.16, 0.18), vec3(0.62, 0.74, 0.76), smoothstep(0.38, 0.76, thread * 0.75 + broad * 0.4)) + vec3(0.22, 0.27, 0.28) * foam;
    gl_FragColor = vec4(answer(c, vAt, 0.8) * a, a);
  }
`;

// Lays the finished estate over the sky, with a glow read from its own mip chain.
export const ESTATE_VIEW_FRAG = /* glsl */ `
  uniform sampler2D uEstateMap;
  uniform float uFade;
  varying vec2 vUv;
  ${TONE_GLSL}
  vec3 glare(float level) {
    vec2 d = vec2(0.6) * exp2(level) / vec2(textureSize(uEstateMap, 0));
    vec3 sum = textureLod(uEstateMap, vUv + d, level).rgb + textureLod(uEstateMap, vUv - d, level).rgb
      + textureLod(uEstateMap, vUv + vec2(d.x, -d.y), level).rgb + textureLod(uEstateMap, vUv + vec2(-d.x, d.y), level).rgb;
    return max(sum * 0.25 - 0.16, 0.0);
  }
  void main() {
    vec4 land = texture2D(uEstateMap, vUv);
    vec3 c = land.rgb + glare(2.5) * 0.16 + glare(4.5) * 0.14 + glare(6.5) * vec3(0.16, 0.12, 0.08);
    vec2 off = (vUv - 0.5) * vec2(1.9, 1.7);
    c *= 1.0 - 0.26 * clamp(dot(off, off) - 0.25, 0.0, 1.0);
    gl_FragColor = vec4(filmic(c * 0.92), land.a) * uFade;
  }
`;
