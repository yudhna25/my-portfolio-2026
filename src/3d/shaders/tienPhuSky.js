import { DISK_GAS_GLSL, DISK_PALETTE_GLSL, GEODESIC_GLSL, VALUE_NOISE_GLSL } from './blackHole';

export const FULLSCREEN_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Bends every light ray once and stores where it lands. The hole and the camera do not
// move in this scene, so the 192-step trace never has to run again; only the gas does.
// oHit[n]: x, z on the disk, speed toward the observer, footprint (0 = no crossing).
// oStill: the star field seen at the end of the bent ray, and the photon rim.
export const RAY_MAP_FRAG = /* glsl */ `
  precision highp float;
  in vec2 vRayUv;
  layout(location = 0) out vec4 oHitA;
  layout(location = 1) out vec4 oHitB;
  layout(location = 2) out vec4 oHitC;
  layout(location = 3) out vec4 oStill;
  uniform vec3 uObserver;
  uniform mat4 uCameraMatrix;
  uniform mat4 uInverseProjection;
  uniform mat3 uDiskFrame;
  uniform float uRingFootprint;
  uniform float uSky;
  ${VALUE_NOISE_GLSL}
  ${GEODESIC_GLSL}
  float skyFbm(vec3 p) {
    float sum = 0.0, amplitude = 0.5;
    for (int i = 0; i < 6; i++) {
      sum += amplitude * noise(p + 40.0);
      p = p * 2.03 + vec3(1.7, 9.2, 3.1);
      amplitude *= 0.5;
    }
    return sum;
  }
  vec3 stars(vec3 d, float scale, float threshold) {
    vec3 q = d * scale, cell = floor(q);
    if (hash(cell + 7.0) <= threshold) return vec3(0.0);
    vec3 centre = 0.3 + 0.4 * vec3(hash(cell + 1.3), hash(cell + 2.7), hash(cell + 5.1));
    float r = length(fract(q) - centre), magnitude = pow(hash(cell + 11.0), 6.0);
    vec3 tint = mix(vec3(1.0, 0.72, 0.48), vec3(0.70, 0.82, 1.0), hash(cell + 3.0));
    return tint * (0.15 + 3.0 * magnitude) * exp(-r * r * 2600000.0 / (scale * scale));
  }
  // Nebula follows the bent ray; stars keep the straight one, or they smear into arcs.
  vec3 sky(vec3 bent, vec3 direct) {
    float a = skyFbm(bent * 1.7 + skyFbm(bent * 2.3) * 1.4), b = skyFbm(bent * 3.1 + 9.0);
    float cloud = smoothstep(0.47, 0.78, a);
    vec3 c = vec3(0.0035, 0.005, 0.011) + vec3(0.030, 0.050, 0.115) * cloud * (0.35 + b)
      + vec3(0.075, 0.038, 0.060) * cloud * cloud * smoothstep(0.45, 0.7, b);
    float across = dot(direct, normalize(vec3(-0.35, 0.9, 0.12)));
    float river = exp(-across * across / 0.0075) * smoothstep(0.22, 0.75, skyFbm(direct * 7.0 + 3.0));
    c += vec3(0.020, 0.026, 0.055) * river + vec3(0.050, 0.030, 0.045) * river * river;
    return c + stars(direct, 90.0, 0.965) * 0.7 + stars(direct, 170.0, 0.95) * 0.5
      + stars(direct, 300.0, 0.93) * (0.3 + 1.1 * river) + stars(direct, 420.0, 0.90) * river * 0.6;
  }
  void main() {
    vec4 hits[3];
    hits[0] = vec4(0.0); hits[1] = vec4(0.0); hits[2] = vec4(0.0);
    vec4 view = uInverseProjection * vec4(vRayUv * 2.0 - 1.0, 1.0, 1.0);
    vec3 direction = normalize(mat3(uCameraMatrix) * (view.xyz / view.w));
    vec3 p = uObserver;
    float observerRadius = length(p);
    vec3 radial = p / observerRadius;
    vec3 vr = dot(direction, radial) * radial;
    vec3 v = vr + (direction - vr) / sqrt(1.0 - 1.0 / observerRadius);
    vec3 momentum = cross(p, v);
    float momentum2 = dot(momentum, momentum), impact = sqrt(momentum2);
    float rimWidth = max(fwidth(impact), 0.0005);
    vec3 diskNormal = vec3(uDiskFrame[0].y, uDiskFrame[1].y, uDiskFrame[2].y);
    bool caught = false;
    int crossings = 0;
    for (int i = 0; i < TRACE_STEPS; i++) {
      vec3 previous = p, previousVelocity = v;
      float r = length(p), h = max(0.035, r * TRACE_STEP);
      float inwardSpeed = max(-dot(p, v) / r, 0.0);
      if (inwardSpeed > 0.0) h = min(h, (r - 1.0) * 0.4 / inwardSpeed);
      advance(p, v, h, momentum2);
      float radius = length(p);
      float previousPlane = dot(diskNormal, previous), plane = dot(diskNormal, p);
      if (previousPlane * plane <= 0.0 && abs(previousPlane - plane) > 0.000001) {
        float t = previousPlane / (previousPlane - plane);
        vec3 c1 = previousVelocity * h;
        vec3 c2 = 3.0 * (p - previous) - 2.0 * c1 - v * h;
        vec3 c3 = 2.0 * (previous - p) + c1 + v * h;
        for (int refine = 0; refine < 2; refine++) {
          vec3 point = previous + t * (c1 + t * (c2 + t * c3));
          float slope = dot(diskNormal, c1 + t * (2.0 * c2 + t * 3.0 * c3));
          if (abs(slope) > 0.000001) t = clamp(t - dot(diskNormal, point) / slope, 0.0, 1.0);
        }
        vec3 hit = previous + t * (c1 + t * (c2 + t * c3));
        float diskRadius = length(hit);
        if (diskRadius >= 1.7 && diskRadius <= 9.0) {
          vec3 onDisk = uDiskFrame * hit, ray = normalize(uDiskFrame * mix(previousVelocity, v, t));
          float toward = dot(vec3(onDisk.z, 0.0, -onDisk.x) / length(onDisk), -ray);
          float footprint = rimWidth * 1.6 * pow(uRingFootprint, float(crossings));
          hits[crossings] = vec4(onDisk.xz, toward, min(footprint, 100.0));
          crossings++;
          if (crossings >= 3) break;
        }
      }
      if (radius < 1.01) { caught = true; break; }
      if (radius > max(observerRadius + 1.0, 24.0) && dot(p, v) > 0.0) break;
      if (i == TRACE_STEPS - 1) caught = true;
    }
    if (length(p) < 8.0) caught = true;
    float rim = exp(-pow((impact - 2.598076) / rimWidth, 2.0))
      * smoothstep(2.598076 - rimWidth * 0.4, 2.598076 + rimWidth * 0.4, impact)
      * step(dot(direction, radial), 0.0);
    oHitA = hits[0]; oHitB = hits[1]; oHitC = hits[2];
    oStill = vec4(caught || uSky < 0.5 ? vec3(0.0) : sky(normalize(v), direction), rim);
  }
`;

export const RAY_MAP_VERT = /* glsl */ `
  out vec2 vRayUv;
  void main() {
    vRayUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Repaints the moving gas on the stored rays. Linear light out.
export const TIEN_PHU_SKY_FRAG = /* glsl */ `
  uniform sampler2D uHitA, uHitB, uHitC, uStill;
  uniform float uTime, uDiskIntensity, uDiskWarm, uRim, uGrade;
  uniform vec3 uObserver;
  #define DISK_SPIN 0.85
  #define DISK_FLOW 7.0
  varying vec2 vUv;
  ${DISK_PALETTE_GLSL}
  ${VALUE_NOISE_GLSL}
  ${DISK_GAS_GLSL}
  bool shade(vec4 hit, inout vec3 light, inout float transmit) {
    if (hit.w <= 0.0) return false;
    vec3 p = vec3(hit.x, 0.0, hit.y);
    vec3 forward = vec3(p.z, 0.0, -p.x) / length(p);
    vec3 ray = -hit.z * forward + vec3(0.0, sqrt(max(1.0 - hit.z * hit.z, 0.0)), 0.0);
    vec4 gas = diskEmission(p, ray, hit.w);
    light += transmit * gas.rgb;
    transmit *= 1.0 - gas.a;
    return transmit >= 0.04;
  }
  void main() {
    vec4 still = texture2D(uStill, vUv);
    vec3 light = vec3(0.0);
    float transmit = 1.0;
    if (shade(texture2D(uHitA, vUv), light, transmit) && shade(texture2D(uHitB, vUv), light, transmit))
      shade(texture2D(uHitC, vUv), light, transmit);
    light += transmit * still.rgb + still.a * uRim * uDiskIntensity * diskPalette(1.05);
    // The art-directed grade of the approved stills: disk a little redder, sky untouched.
    float warm = clamp((light.r - light.b) * 6.0, 0.0, 1.0) * uGrade;
    light *= mix(vec3(1.0), vec3(1.22, 0.88, 0.62), warm) * (1.0 + 0.2 * uGrade);
    gl_FragColor = vec4(min(light, vec3(4.0)), 1.0);
  }
`;

export const TONE_GLSL = /* glsl */ `
  vec3 filmic(vec3 x) {
    x = max(x, vec3(0.0));
    return pow(clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0), vec3(1.0 / 2.2));
  }
`;

// Shows the sky with a soft glare read from its own mip chain, so the glow costs three fetches.
export const TIEN_PHU_VIEW_FRAG = /* glsl */ `
  uniform sampler2D uSkyMap;
  uniform mat3 uToSky; // from the window to the traced sky, whichever way the lens turns
  uniform vec4 uRoar; // where the dragon looks at the viewer (0..1 of the traced sky), ring radius, strength
  uniform vec4 uAurora; // the hole's place in degrees, strength, time
  uniform mat4 uFromSky; // back from the traced sky to a direction in the world
  varying vec2 vUv;
  ${TONE_GLSL}
  float roll(float x, float seed) {
    float i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    vec2 h = fract(sin(vec2(i, i + 1.0) * 127.1 + seed * 311.7) * 43758.5453);
    return mix(h.x, h.y, f);
  }
  // One folded curtain over the ancient tree, gone well before the hole. Its folds drift like cloth in deep water.
  vec3 aurora(vec2 uv) {
    vec4 far = uFromSky * vec4(uv * 2.0 - 1.0, 1.0, 1.0);
    vec3 d = normalize(far.xyz / far.w);
    float az = degrees(atan(d.x, -d.z)), el = degrees(asin(d.y)), t = uAurora.w;
    if (az > -5.0 || el < 3.0) return vec3(0.0);
    vec3 sum = vec3(0.0);
    for (int k = 0; k < 2; k++) {
      float fk = float(k), x = az + 0.9 * sin(az * 0.62 + fk * 2.0 + el * 0.18 + t * 0.07);
      float base = mix(5.7, 7.1, fk) + 0.55 * sin(x * 0.42 + fk + t * 0.05) + 0.30 * sin(x * 1.1 - t * 0.09);
      float h = el - base, tall = 2.3 * (0.6 + 0.7 * roll(x * 1.6 + t * 0.06, fk + 3.0));
      float ray = 0.32 + 0.95 * pow(roll(x * 4.0 - t * 0.12, fk + 1.0) * 0.6 + roll(x * 9.0 + t * 0.2, fk + 5.0) * 0.4, 1.4);
      float veil = h > 0.0 ? exp(-h / tall) : exp(-h * h / 0.1444);
      float edge = exp(-pow((az + 15.0) / 3.4, 4.0)), q = clamp(h / (tall * 1.7), 0.0, 1.0);
      sum += veil * ray * edge * mix(1.0, 0.45, fk) * mix(vec3(0.05, 0.60, 0.44), vec3(0.30, 0.15, 0.58), q);
    }
    float open = smoothstep(6.6, 11.1, distance(vec2(az, el), uAurora.xy));
    return sum * 0.52 * open * uAurora.z;
  }
  vec3 glare(vec2 uv, float level) {
    vec2 d = vec2(0.5) * exp2(level) / vec2(textureSize(uSkyMap, 0));
    vec3 sum = textureLod(uSkyMap, uv + d, level).rgb + textureLod(uSkyMap, uv - d, level).rgb
      + textureLod(uSkyMap, uv + vec2(d.x, -d.y), level).rgb + textureLod(uSkyMap, uv + vec2(-d.x, d.y), level).rgb;
    return max(sum * 0.25 - 0.10, 0.0);
  }
  void main() {
    vec3 way = uToSky * vec3(vUv * 2.0 - 1.0, 1.0);
    vec2 uv = way.xy / way.z * 0.5 + 0.5;
    if (uRoar.w > 0.0) { // a silent roar: one ring crosses the stars
      vec2 d = (uv - uRoar.xy) * vec2(1.7778, 1.0);
      float r = length(d), band = (r - uRoar.z) / 0.07;
      uv += d / max(r, 0.001) * vec2(0.5625, 1.0) * band * exp(-band * band) * 0.022 * uRoar.w;
    }
    vec3 c = texture2D(uSkyMap, uv).rgb;
    c += glare(uv, 3.0) * 0.12 + glare(uv, 5.0) * 0.12 + glare(uv, 7.0) * vec3(0.24, 0.17, 0.10);
    if (uAurora.z > 0.0) c += aurora(uv);
    gl_FragColor = vec4(filmic(c * 0.92), 1.0);
  }
`;

export const LAKE_RIPPLES = 8;

// The land is a still for now; the water is live. Each visible lake pixel is traced back to
// the water plane, tilted by the ripples, and shown the piece of sky it mirrors.
export const SPIRIT_LAKE_FRAG = /* glsl */ `
  uniform sampler2D uSkyMap, uLand, uLakeMask, uDragonMap;
  uniform vec4 uOmen;  // dragon's place in the frame, its light, the hush before it comes
  uniform float uMirror; // height in the frame where the water would meet the dragon, 0 when it is away
  uniform vec4 uCover;
  uniform float uTime, uWaterLevel;
  uniform vec3 uEye;
  uniform mat4 uCameraMatrix, uInverseProjection, uViewProjection;
  uniform vec4 uRipples[${LAKE_RIPPLES}]; // x, z, birth time, strength
  varying vec2 vUv;
  ${VALUE_NOISE_GLSL}
  ${TONE_GLSL}
  // Slope of the water (xz) and how much spirit light the rings carry (y).
  vec3 water(vec2 at) {
    vec3 q = vec3(at * vec2(0.9, 2.2), uTime * 0.35);
    float e = 0.12, n = noise(q);
    vec2 slope = vec2(noise(q + vec3(e, 0.0, 0.0)) - n, noise(q + vec3(0.0, e, 0.0)) - n) * 0.32;
    float light = 0.0;
    for (int i = 0; i < ${LAKE_RIPPLES}; i++) {
      float age = uTime - uRipples[i].z;
      if (uRipples[i].w <= 0.0 || age < 0.0 || age > 5.0) continue;
      vec2 d = at - uRipples[i].xy;
      float r = length(d), front = age * 1.9;
      float band = exp(-pow((r - front) / (0.28 + age * 0.22), 2.0)) * exp(-age * 0.75) * uRipples[i].w;
      slope += d / max(r, 0.05) * cos((r - front) * 8.0) * band * 0.26;
      light += band;
    }
    return vec3(slope.x, light, slope.y);
  }
  void main() {
    vec2 uv = uCover.xy + vUv * uCover.zw;
    vec4 land = texture2D(uLand, uv);
    float wet = texture2D(uLakeMask, uv).r;
    vec3 colour = land.rgb;
    if (wet > 0.01) {
      vec4 view = uInverseProjection * vec4(uv * 2.0 - 1.0, 1.0, 1.0);
      vec3 ray = normalize(mat3(uCameraMatrix) * (view.xyz / view.w));
      vec3 at = uEye + ray * ((uWaterLevel - uEye.y) / min(ray.y, -0.001));
      vec3 w = water(at.xz);
      vec3 normal = normalize(vec3(-w.x, 1.0, -w.z));
      vec3 mirrored = reflect(ray, normal);
      vec4 clip = uViewProjection * vec4(mirrored, 0.0);
      vec2 seen = clip.xy / max(clip.w, 0.001) * 0.5 + 0.5;
      vec3 reflected = textureLod(uSkyMap, clamp(seen, 0.01, 0.99), 2.0).rgb;
      float fresnel = 0.10 + 0.90 * pow(1.0 - max(dot(-ray, normal), 0.0), 4.0);
      // Refraction: look the painted water up where the tilted surface points.
      vec2 bent = uv + vec2(w.x, w.z * 0.4) * 0.035;
      vec3 below = mix(land.rgb, texture2D(uLand, bent).rgb, step(0.5, texture2D(uLakeMask, bent).r));
      vec3 lit = below * (0.86 + 1.6 * w.x) + filmic(reflected * 1.5) * fresnel * 0.75;
      lit += vec3(0.50, 0.85, 0.78) * w.y * 0.6;
      if (uMirror > 0.0) {
        vec2 there = (vec2(uv.x + w.x * 0.05, 2.0 * uMirror - uv.y + w.z * 0.06) - uCover.xy) / uCover.zw;
        float inside = smoothstep(0.0, 0.04, there.x) * smoothstep(1.0, 0.96, there.x) * smoothstep(1.0, 0.94, there.y);
        lit += filmic(textureLod(uDragonMap, there, 2.0).rgb) * inside * (0.22 + 0.5 * fresnel);
      }
      colour = mix(colour, lit, wet);
    }
    // Lanterns sink while the world holds its breath; then platinum light sweeps the land below the dragon.
    vec2 off = (uv - uOmen.xy) * vec2(1.7778, 0.8);
    colour *= 1.0 - 0.42 * uOmen.w;
    colour += colour * vec3(0.95, 1.0, 1.15) * uOmen.z * 0.5 * land.a * exp(-dot(off, off) * 9.0);
    // Premultiplied: light in the air over the land adds to the sky behind it.
    gl_FragColor = vec4(colour, land.a);
  }
`;
