// Works as a sky full of hidden phenomena. Each constellation keeps a real one inside it
// (Omega Centauri in the Centaur, the Jellyfish Nebula in the Twins, the Wild Duck Cluster
// in the Shield, the Ring Nebula in the Lyre, the Pleiades on the Bull's shoulder), and the
// project's picture is made of that
// phenomenon's light:
//   rest   the cursor's trail lets you glimpse it behind the figure,
//   hover  it blooms from the brightest star and the picture forms out of it,
//   open   the mythological drawing breaks into dust and the picture clears into colour,
//          the phenomenon still glowing around and through it.
// The shared cursor field stirs it, and a click sends a gravitational ripple through it.

// Viewport uv of each fragment, where the shared gravity field is sampled.
const SCREEN = /* glsl */ `
  varying vec2 vScreen;
`;
const PASS_SCREEN = /* glsl */ `
  ${SCREEN}
  void passScreen(vec4 clip) { vScreen = clip.xy / clip.w * 0.5 + 0.5; }
`;

const NOISE = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fbm(vec2 p) { return noise(p) * 0.55 + noise(p * 2.1) * 0.3 + noise(p * 4.3) * 0.15; }
  float ridge(vec2 p, float sharp) { return pow(1.0 - abs(noise(p) * 2.0 - 1.0), sharp); }
`;

export const ART_VERT = /* glsl */ `
  varying vec2 vUv;
  ${PASS_SCREEN}
  void main() {
    vUv = uv;
    vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    passScreen(clip);
    gl_Position = clip;
  }
`;

// Mythological figure (the Stellarium line art). Hover redraws its ink outward from the
// brightest star behind an amber front; opening breaks it into dust that drifts away.
export const ART_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform sampler2D uField;
  uniform vec2 uOrigin, uViewport;
  uniform float uReveal, uDissolve, uTime, uOpacity, uIdle;
  varying vec2 vUv;
  ${SCREEN}
  ${NOISE}
  void main() {
    vec4 field = texture2D(uField, vScreen);
    float aspect = uViewport.x / max(uViewport.y, 1.0);
    // Living ink: a slow flow in the lines, plus the cursor's pull.
    vec2 flow = (vec2(noise(vUv * 6.0 + uTime * 0.15), noise(vUv * 6.0 - uTime * 0.12 + 7.0)) - 0.5) * 0.004 * uReveal;
    vec2 uv = vUv + flow - field.rg * vec2(1.0 / aspect, 1.0) * 0.012;
    // Each grain of ink leaves at its own moment, outward from the heart of the figure.
    float grain = hash(floor(vUv * 180.0));
    float drift = clamp(uDissolve * 1.5 - grain * 0.5, 0.0, 1.0);
    vec2 away = normalize(vUv - uOrigin + 1e-4);
    uv -= (away * 0.08 + vec2(0.0, 0.03)) * drift * drift;
    // Loosened ink is round dust, and it thins out before the edge of the drawing.
    float speck = 1.0 - smoothstep(0.2, 0.45, length(fract(vUv * 180.0) - 0.5));
    vec2 rim = min(vUv, 1.0 - vUv);
    float loose = smoothstep(0.0, 0.15, drift) * (1.0 - smoothstep(0.0, 0.12, min(rim.x, rim.y)));
    vec4 art = texture2D(uMap, uv);
    float r = length(vUv - uOrigin);
    float front = uReveal * 1.6 - r + (fbm(vUv * 9.0) - 0.5) * 0.12;
    float drawn = smoothstep(0.0, 0.05, front);
    float glow = exp(-front * front / 0.0012) * smoothstep(0.0, 0.15, uReveal) * (1.0 - uDissolve);
    float ember = sin(drift * 3.14159);
    float ink = art.a * max(uIdle, drawn * (0.5 + 0.1 * sin(uTime * 1.3 + r * 9.0)));
    vec3 ivory = vec3(0.93, 0.92, 0.89);
    vec3 color = mix(ivory, vec3(1.0, 0.70, 0.36), clamp(glow * 1.5 + field.a * 0.5 + ember * 0.8, 0.0, 1.0));
    float alpha = (ink + art.a * glow * 0.9) * (1.0 + ember * 0.6) * (1.0 - smoothstep(0.55, 1.0, drift))
      * mix(1.0, speck, smoothstep(0.0, 0.2, drift)) * (1.0 - loose) * uOpacity;
    gl_FragColor = vec4(color, alpha);
  }
`;

export const PHENOMENON_VERT = ART_VERT;

// The phenomenon behind a figure. The mesh is larger than the picture (uPad) so the light
// can spill past it. Output is premultiplied: emission adds, the cleared picture covers.
export const PHENOMENON_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform sampler2D uField;
  uniform vec4 uPulse;
  uniform vec2 uViewport;
  uniform vec2 uSource;
  uniform float uKind, uDraw, uOpen, uTime, uOpacity, uAspect, uPad, uGrain;
  // The Pleiades' brightest members around their cluster centre: offset (unit circle) + brightness.
  uniform vec3 uSisters[8];
  // The Wild Duck Cluster's brightest real members: offset (unit circle) + brightness + warmth.
  uniform vec4 uFlock[40];
  varying vec2 vUv;
  ${SCREEN}
  ${NOISE}
  // Each phenomenon sits at the heart of its picture.
  const vec2 HEART = vec2(0.5);
  float inside(vec2 p) { return step(0.0, p.x) * step(p.x, 1.0) * step(0.0, p.y) * step(p.y, 1.0); }
  // The picture's edge is a drifting cloud, never a straight frame.
  float cloud(vec2 p) {
    vec2 e = min(p, 1.0 - p) * vec2(uAspect, 1.0);
    return smoothstep(0.0, 0.05 + 0.08 * fbm(p * 6.0 + uTime * 0.05), min(e.x, e.y)) * inside(p);
  }
  float lightAt(vec2 p) { return cloud(p) * pow(dot(texture2D(uMap, p).rgb, vec3(0.299, 0.587, 0.114)), 0.9); }

  // Gas glows only where the picture holds real light, thinning away from the heart.
  float glowAt(vec2 p, float r) {
    return cloud(p) * smoothstep(0.18, 0.95, dot(texture2D(uMap, p).rgb, vec3(0.299, 0.587, 0.114))) * exp(-r * r / 0.4);
  }

  // Omega Centauri: the picture as a swarm of suns. The cluster is crowded at its core and
  // thins outward; the picture's light decides which suns burn, so no grid ever shows.
  float swarm(vec2 p, float cells, float seed, float bloom, float crowding, out float hue) {
    // Each layer's cells are turned at their own angle, so layers never line up into rows.
    mat2 turn = mat2(cos(seed), sin(seed), -sin(seed), cos(seed));
    vec2 g = turn * ((p - HEART) * vec2(uAspect, 1.0)) * cells;
    vec2 cell = floor(g);
    vec2 h = vec2(hash(cell + seed), hash(cell + seed + 17.3));
    vec2 centre = cell + 0.5 + (h - 0.5) * 0.6;
    mat2 back = mat2(cos(seed), -sin(seed), sin(seed), cos(seed));
    vec2 star = (back * (centre / cells)) / vec2(uAspect, 1.0) + HEART;
    float r = length((star - HEART) * vec2(uAspect, 1.0));
    float light = lightAt(star);
    // At most every other cell holds a sun, so the swarm never fills into a lattice.
    float present = step(hash(cell + seed + 41.7), min(0.5, light * 0.6 + crowding / (1.0 + r * r / 0.12)));
    float born = smoothstep(0.0, 0.08, bloom * 1.9 - r - h.x * 0.3);
    float flash = born * (1.0 - born) * 4.0;
    float twinkle = 0.65 + 0.35 * sin(uTime * (1.4 + h.y * 3.0) + h.x * 40.0);
    // Radius stays under 0.2 of a cell, inside the cell whatever the jitter.
    float core = pow(1.0 - smoothstep(0.0, mix(0.11, 0.2, light), length(g - centre)), 1.5);
    hue = h.y;
    return core * present * (born * (0.45 + light) * twinkle + flash * 0.9);
  }

  // The Jellyfish Nebula (IC 443): a glowing bell of shocked gas with soft tendrils hanging
  // beneath it, every line a smooth ribbon of light.
  const vec2 BELL = vec2(0.0, 0.1);
  const vec2 BELL_SIZE = vec2(0.5, 0.36);
  float ribbon(float offset, float width) { return exp(-offset * offset / (width * width)); }

  // The Wild Duck Cluster (M11, NGC 6705): nearly three thousand stars born together, seen
  // in a small telescope as a V of wild ducks in flight. It wakes where M11 really sits in
  // the shield (uSource) and flies to the heart as a V, the brightest star leading and the
  // wings beating back along each arm; once it arrives every duck settles into its real
  // place in the cluster (Gaia members), over the warm grain of the Scutum Star Cloud.
  const vec2 GALACTIC = vec2(0.8, 0.6);

  // The Ring Nebula (M57): a dying star's last breath, a slightly oval shell of glowing gas
  // around a faint white dwarf, teal inside, gold in the ring, ember red at its clumpy rim.
  // It is born in the lyre's sound box, where M57 really lies (uSource), and rises to the
  // heart of the picture as it widens: the same O the whole voyage opens through.
  float shell(float d, float radius, float width) { return exp(-pow((d - radius) / width, 2.0)); }

  // The Pleiades (M45, Subaru): seven sisters born together and still travelling together,
  // wrapped in the blue dust they happen to be crossing. They wake at their real place on
  // the bull's shoulder (uSource), drift in from the dark to gather, and rise to the heart;
  // their light combs the dust into the fine parallel streaks the real cluster shows.
  const float COMB = -0.5;
  float combed(vec2 q, float t) {
    mat2 turn = mat2(cos(COMB), sin(COMB), -sin(COMB), cos(COMB));
    vec2 s = turn * q;
    float streaks = fbm(vec2(s.x * 2.2 + t, s.y * 15.0)) * 0.7 + fbm(vec2(s.x * 4.0 - t * 0.6, s.y * 34.0 + 3.1)) * 0.3;
    return smoothstep(0.32, 0.85, streaks);
  }

  void main() {
    vec4 field = texture2D(uField, vScreen);
    float aspect = uViewport.x / max(uViewport.y, 1.0);
    // Click: a gravitational ripple runs through the phenomenon.
    vec2 fromClick = (vScreen - uPulse.xy) * vec2(aspect, 1.0);
    float wave = exp(-pow((length(fromClick) - uPulse.z * 0.95) * 12.0, 2.0)) * exp(-uPulse.z * 1.6) * uPulse.w;
    vec2 iuv = (vUv - 0.5) * uPad + 0.5;
    vec2 p = iuv - field.rg * vec2(1.0 / aspect, 1.0) * 0.02 * (1.0 - uOpen) + normalize(fromClick + 1e-4) * vec2(1.0 / uAspect, 1.0) * wave * 0.012;
    vec2 q = (p - HEART) * vec2(uAspect, 1.0);
    float r = length(q);
    // The cursor's trail opens a window onto it even before a figure is woken.
    float peek = smoothstep(0.2, 0.6, field.b) * (1.0 - uOpen);
    float bloom = max(uDraw, peek);
    float shown = max(smoothstep(0.0, 0.06, uDraw), peek * 0.75);
    vec3 amber = vec3(1.0, 0.70, 0.36);
    vec3 emission = vec3(0.0);
    if (uKind < 0.5) {
      float hue1, hue2, hue3;
      float fine = swarm(p, uGrain, 0.4, bloom, 0.3, hue1);
      float mid = swarm(p, uGrain * 0.6, 1.3, bloom, 0.12, hue2);
      float giant = swarm(p, uGrain * 0.3, 2.1, bloom, 0.05, hue3);
      // Mostly white and blue-white suns, a few old gold giants among them.
      vec3 white = vec3(0.95, 0.94, 0.9), blue = vec3(0.74, 0.84, 1.0), gold = vec3(1.0, 0.78, 0.5);
      emission = mix(mix(white, blue, step(0.55, hue1)), gold, step(0.88, hue1)) * fine * 1.4
        + mix(white, blue, step(0.5, hue2)) * mid * 1.5 + mix(white, gold, step(0.6, hue3)) * giant * 1.8;
      // Unresolved starlight: the picture's own glow behind the swarm, as a real cluster has.
      emission += mix(gold, white, 0.6) * (exp(-r * r / 0.03) * 0.3 + exp(-r * r / 0.5) * 0.08 + glowAt(p, r) * 0.22) * bloom;
    } else if (uKind < 1.5) {
      // The jellyfish: the picture glows inside its bell, the rim burns brightest on top, and
      // the tendrils sway below. It wakes from the crown of the bell downward.
      vec2 b = (q - BELL) / BELL_SIZE;
      // The bell breathes and its edge ripples, so it never reads as a drawn arc.
      float breath = 1.0 + sin(uTime * 0.7) * 0.03;
      float shell = length(b * vec2(1.0, breath)) + (fbm(vec2(atan(b.y, b.x) * 3.0, uTime * 0.15)) - 0.5) * 0.12;
      float dome = smoothstep(-0.35, 0.25, b.y);
      float rim = (ribbon(shell - 1.0, 0.06) * 0.8 + ribbon(shell - 1.0, 0.25) * 0.3) * dome * (0.45 + 0.55 * smoothstep(-0.2, 0.9, b.y));
      // Inner folds of gas follow the bell's curve.
      float folds = ribbon(shell - 0.72 - (fbm(b * 2.5 + uTime * 0.08) - 0.5) * 0.2, 0.05) * dome * 0.35;
      // Its lower edge flutters like a scalloped skirt.
      float hem = b.y + 0.3 + sin(b.x * 7.0 + uTime * 1.3) * 0.05 + (fbm(vec2(b.x * 3.0, uTime * 0.2)) - 0.5) * 0.12;
      float skirt = ribbon(hem, 0.1) * smoothstep(1.05, 0.7, abs(b.x)) * 0.45;
      float body = smoothstep(1.05, 0.5, shell) * dome;
      float tendrils = 0.0;
      for (int i = 0; i < 9; i++) {
        float k = float(i) / 8.0;
        float h1 = hash(vec2(k, 4.2)), h2 = hash(vec2(k, 1.3));
        float drop = BELL.y - BELL_SIZE.y * 0.3 - q.y;
        // Uneven roots, each tendril drifting on its own current and thinning as it trails.
        float root = (k - 0.5 + (h2 - 0.5) * 0.08) * BELL_SIZE.x * 1.45;
        float x = root + sin(drop * (4.0 + h1 * 3.0) - uTime * (0.6 + h2 * 0.5) + h1 * 9.0) * 0.06 * drop * 2.2 + field.r * drop * 0.05;
        float reach = 0.3 + h1 * 0.45;
        tendrils += ribbon(q.x - x, 0.012 * (1.0 - smoothstep(0.0, reach, drop) * 0.7)) * smoothstep(0.0, 0.08, drop)
          * pow(1.0 - smoothstep(0.0, reach, drop), 1.3) * (0.4 + 0.6 * h2);
      }
      float wake = smoothstep(0.0, 0.25, bloom * 1.5 - ((BELL.y + BELL_SIZE.y) - q.y));
      float light = glowAt(p, r);
      vec3 aqua = vec3(0.62, 0.95, 1.0), lilac = vec3(0.78, 0.66, 1.0), rose = vec3(1.0, 0.62, 0.8);
      emission = (mix(lilac, aqua, smoothstep(0.2, 0.9, b.y)) * (rim * 1.25 + folds) + rose * skirt + mix(lilac, rose, 0.5) * tendrils * 0.9
        + mix(lilac, vec3(1.0), 0.5) * (body * (0.1 + light * 0.9))) * wake;
    } else if (uKind > 3.5) {
      float rise = smoothstep(0.05, 0.85, bloom);
      vec2 centre = (mix(uSource, HEART, rise) - HEART) * vec2(uAspect, 1.0);
      // The cluster widens from its true size to fill the picture, and opens a little more to frame it.
      float spread = mix(0.05, 0.36, smoothstep(0.0, 1.0, bloom)) * (1.0 + 0.012 * sin(uTime * 0.5)) + 0.12 * uOpen;
      // Before they gather the sisters wander a little further out and turned, then settle.
      float apart = 1.0 - smoothstep(0.0, 0.7, bloom);
      float swing = apart * 0.9;
      mat2 turn = mat2(cos(swing), sin(swing), -sin(swing), cos(swing));
      vec3 blue = vec3(0.42, 0.6, 1.0), deep = vec3(0.2, 0.3, 0.95), white = vec3(0.86, 0.92, 1.0);
      float suns = 0.0, halo = 0.0, lit = 0.0, glints = 0.0;
      for (int i = 0; i < 8; i++) {
        vec3 sister = uSisters[i];
        vec2 at = centre + turn * sister.xy * spread * (1.0 + apart * 0.7);
        vec2 d = q - at;
        float r2 = dot(d, d);
        // Each sister wakes on her own, brightest first.
        float born = smoothstep(0.0, 0.18, bloom * 1.6 - (1.0 - sister.z) * 0.55 - float(i) * 0.03);
        float twinkle = 0.85 + 0.15 * sin(uTime * (1.1 + float(i) * 0.37) + float(i) * 2.4);
        suns += (exp(-r2 / (0.00006 + sister.z * 0.00012)) * 2.4 + exp(-r2 / (0.0025 + sister.z * 0.003)) * 0.35) * sister.z * born * twinkle;
        // The dust only shines where a sister lights it.
        lit += exp(-r2 / (0.012 + sister.z * 0.03 * spread / 0.36)) * sister.z * born;
        glints += (ribbon(d.x, 0.0025) * ribbon(d.y, 0.05 + sister.z * 0.05) + ribbon(d.y, 0.0025) * ribbon(d.x, 0.05 + sister.z * 0.05)) * sister.z * born * 0.5;
      }
      float dust = combed(q - centre, uTime * 0.02) * min(lit, 1.4);
      // A wider, fainter veil holds the whole family together.
      float veil = exp(-dot(q - centre, q - centre) / max(spread * spread * 1.6, 1e-4)) * (0.4 + 0.6 * fbm(q * 3.0 + uTime * 0.03)) * smoothstep(0.0, 0.3, bloom);
      float light = glowAt(p, length(q - centre));
      emission = deep * veil * 0.35 + mix(deep, blue, 0.6) * dust * 0.9 + blue * light * 0.5 * smoothstep(0.0, 0.4, bloom)
        + white * (suns + glints);
    } else if (uKind > 2.5) {
      float rise = smoothstep(0.05, 0.85, bloom);
      vec2 c = (p - mix(uSource, HEART, rise)) * vec2(uAspect, 1.0);
      // A gently tilted oval, as the shell is seen slightly from its side.
      float tilt = 0.55;
      vec2 e = mat2(cos(tilt), sin(tilt), -sin(tilt), cos(tilt)) * c * vec2(1.0, 1.22);
      float d = length(e), angle = atan(e.y, e.x);
      // It exhales: the ring widens as it wakes, breathes while held, and opens to frame the picture.
      float radius = (0.05 + 0.24 * smoothstep(0.0, 1.0, bloom)) * (1.0 + 0.025 * sin(uTime * 0.6)) + 0.16 * uOpen;
      float warp = (fbm(vec2(angle * 2.0, uTime * 0.05)) - 0.5) * radius * 0.18;
      float rd = d + warp;
      // Dense knots of gas stud the rim, drifting slowly outward like the real shell's globules.
      float knots = 0.25 + 1.3 * pow(noise(vec2(angle * 26.0, rd * 30.0 - uTime * 0.12)), 2.5);
      float spokes = 0.6 + 0.4 * noise(vec2(angle * 40.0, uTime * 0.03));
      float teal = shell(rd, radius * 0.72, radius * 0.32) * 0.55 + exp(-rd * rd / max(radius * radius * 0.5, 1e-4)) * 0.18;
      float band = shell(rd, radius, radius * 0.14);
      float rim = shell(rd, radius * 1.17, radius * 0.11) * knots;
      // Fainter shells the star cast off earlier, broken arcs further out.
      float arcs = (shell(rd, radius * 1.55, radius * 0.035) * smoothstep(0.35, 0.7, noise(vec2(angle * 3.0, 1.7)))
        + shell(rd, radius * 1.9, radius * 0.03) * smoothstep(0.4, 0.75, noise(vec2(angle * 2.0, 5.3)))) * 0.2 * rise;
      // The picture's own light shows through the clear heart of the ring.
      float inner = glowAt(p, length(c)) * smoothstep(radius * 1.05, radius * 0.5, rd);
      float dwarf = exp(-dot(c, c) / 0.00012) * (1.6 + 0.4 * sin(uTime * 2.3));
      vec3 cyan = vec3(0.45, 0.85, 1.0), gold = vec3(1.0, 0.8, 0.45), ember = vec3(1.0, 0.42, 0.28);
      float wake = smoothstep(0.0, 0.12, bloom);
      emission = (cyan * (teal * 0.7 + inner * 0.5) + gold * band * spokes * 0.75 + ember * rim * 0.8
        + mix(ember, amber, 0.5) * arcs + vec3(0.85, 0.92, 1.0) * dwarf) * wake;
    } else {
      float rise = smoothstep(0.05, 0.85, bloom);
      vec2 from = (uSource - HEART) * vec2(uAspect, 1.0);
      vec2 centre = from * (1.0 - rise);
      vec2 heading = length(from) > 1e-3 ? -normalize(from) : vec2(0.0, 1.0);
      vec2 wing = vec2(-heading.y, heading.x);
      // The cluster widens from its true size to fill the picture, and opens a little more to frame it.
      float spread = mix(0.05, 0.34, smoothstep(0.0, 1.0, bloom)) * (1.0 + 0.012 * sin(uTime * 0.45)) + 0.12 * uOpen;
      // In flight they hold the V; arriving, they ease into their real places.
      float flying = 1.0 - smoothstep(0.3, 0.9, bloom);
      float scale = mix(0.35, 1.0, smoothstep(0.0, 0.6, bloom));
      vec3 blue = vec3(0.72, 0.84, 1.0), cream = vec3(1.0, 0.93, 0.8), ember = vec3(1.0, 0.62, 0.32);
      vec3 stars = vec3(0.0);
      float lit = 0.0;
      for (int i = 0; i < 40; i++) {
        vec4 m = uFlock[i];
        float k = float(i);
        float arm = mod(k, 2.0) * 2.0 - 1.0;
        float rank = floor((k + 1.0) * 0.5);
        // Each wing beat ripples back along the arm, so the flock reads as alive, never drawn.
        vec2 slot = (-heading * rank * 0.017 + wing * arm * rank * 0.014) * scale
          + wing * arm * sin(uTime * 2.1 - rank * 0.55) * 0.0025 * rank * scale;
        vec2 at = centre + mix(m.xy * spread, slot, flying);
        vec2 d = q - at;
        float r2 = dot(d, d);
        float born = smoothstep(0.0, 0.15, bloom * 1.6 - k * 0.012 - (1.0 - m.z) * 0.25) * step(0.001, m.z);
        float twinkle = 0.82 + 0.18 * sin(uTime * (1.3 + fract(k * 0.37) * 2.0) + k * 1.7);
        float sun = (exp(-r2 / (0.00003 + m.z * 0.00009)) * 2.2 + exp(-r2 / (0.0012 + m.z * 0.002)) * 0.22) * m.z * born * twinkle;
        stars += mix(mix(blue, cream, smoothstep(0.0, 0.5, m.w)), ember, smoothstep(0.55, 1.0, m.w)) * sun;
        lit += exp(-r2 / (0.01 + m.z * 0.02)) * m.z * born;
      }
      // The leader's light catches the optics in a soft four-point glint.
      vec4 lead = uFlock[0];
      vec2 g = q - centre - mix(lead.xy * spread, vec2(0.0), flying);
      float glint = (ribbon(g.x, 0.003) * ribbon(g.y, 0.09) + ribbon(g.y, 0.003) * ribbon(g.x, 0.09)) * 0.6 * smoothstep(0.0, 0.3, bloom);
      // Thousands of fainter members: fine grains, crowded at the core, thinning outward.
      vec2 dq = q - centre;
      vec2 cell = floor(dq * 150.0);
      float crowd = exp(-dot(dq, dq) / max(spread * spread * 0.35, 1e-5)) * (1.0 - flying * 0.7);
      float grain = step(1.0 - crowd * 0.35, hash(cell + 7.1)) * pow(1.0 - smoothstep(0.0, 0.32, length(fract(dq * 150.0) - 0.5)), 2.0)
        * (0.55 + 0.45 * sin(uTime * 1.7 + hash(cell) * 40.0)) * smoothstep(0.1, 0.5, bloom);
      // The Scutum Star Cloud behind: warm grain along the Milky Way, no dark lanes.
      float across = dot(q, normalize(GALACTIC).yx * vec2(-1.0, 1.0));
      float cloudBand = exp(-across * across / 0.05) * exp(-dot(dq, dq) / max(spread * spread * 2.5, 1e-4))
        * (0.3 + 0.7 * fbm(q * 4.0 + vec2(uTime * 0.01, 0.0))) * smoothstep(0.0, 0.6, bloom);
      float halo = exp(-dot(dq, dq) / max(spread * spread * 1.4, 1e-4)) * smoothstep(0.0, 0.3, bloom);
      float light = glowAt(p, length(dq));
      emission = cream * (cloudBand * 0.12 + halo * 0.16 + light * 0.45 * rise) + mix(cream, blue, 0.4) * grain * 0.9
        + stars + cream * glint + ember * lit * 0.04;
    }
    // Once the picture is open the phenomenon steps back to frame it.
    emission *= shown * (1.0 + wave * 2.5) * (1.0 - 0.35 * uOpen);
    // Opening clears the picture from the phenomenon's heart; its edge stays a cloud, never a frame.
    float wet = uOpen * 1.75 - 0.25 - r + (fbm(iuv * 5.0 + 3.0) - 0.5) * 0.45;
    float picture = smoothstep(0.0, 0.25, wet) * cloud(iuv);
    vec3 photo = texture2D(uMap, p).rgb;
    float vignette = 1.0 - smoothstep(0.7, 1.0, length((vUv - 0.5) * 2.0));
    vec3 color = photo * picture + emission * vignette * (1.0 - 0.7 * picture);
    gl_FragColor = vec4(color, picture) * uOpacity;
  }
`;
