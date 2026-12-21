#version 300 es
precision highp float;

// The mercury: a raymarched liquid-chrome SDF that morphs between forms.
uniform vec2 uRes;        // canvas size (device px)
uniform vec2 uCenter;     // droplet centre (device px, bottom-left origin)
uniform float uRadius;    // droplet radius (device px)
uniform float uTime;
uniform vec2 uPointer;    // pointer relative to centre, in radii (clamped)
uniform float uShapeA;
uniform float uShapeB;
uniform float uMix;       // 0 → A, 1 → B
uniform float uPulse;     // swallow / impact 0..1
uniform float uIrid;      // thin-film accent amount (state)
uniform float uProgress;  // job progress 0..1
uniform float uEnvRot;
uniform sampler2D uEnv;

out vec4 outColor;

const float PI = 3.14159265;

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float sdRoundBox(vec3 p, vec3 b, float r) {
  vec3 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}

float sdTorus(vec3 p, vec2 t) {
  vec2 q = vec2(length(p.xz) - t.x, p.y);
  return length(q) - t.y;
}

float sdCylZ(vec3 p, float r, float h) {
  vec2 d = abs(vec2(length(p.xy), p.z)) - vec2(r, h);
  return min(max(d.x, d.y), 0.0) + length(max(d, 0.0));
}

float hash(vec2 p) { return fract(sin(dot(p, vec2(41.7, 289.3))) * 43758.5453); }

float shape(float id, vec3 p) {
  float t = uTime;
  if (id < 0.5) {
    // drop: wobbling metaball + a satellite pulled toward the pointer
    float d = length(p) - (0.8 + 0.12 * uPulse);
    d += 0.04 * sin(3.1 * p.x + t * 1.3) * sin(2.7 * p.y + t * 1.1) * sin(2.3 * p.z + t * 0.9);
    vec3 c2 = vec3(uPointer * 0.62, 0.25);
    d = smin(d, length(p - c2) - 0.26, 0.5);
    vec3 c3 = vec3(0.35 * sin(t * 0.7), -0.45 + 0.1 * cos(t * 0.9), 0.1);
    d = smin(d, length(p - c3) - 0.3, 0.45);
    return d;
  }
  if (id < 1.5) {
    // board: a thick tilted plate with a faint 8x8 relief
    vec3 q = p;
    q.yz *= rot(-1.0);
    q.xz *= rot(0.25 * sin(t * 0.4));
    float d = sdRoundBox(q, vec3(0.95, 0.09, 0.95), 0.06);
    vec2 cell = floor((q.xz + 0.95) / 0.2375);
    float checker = mod(cell.x + cell.y, 2.0);
    return d - 0.012 * checker * step(abs(q.x), 0.95) * step(abs(q.z), 0.95);
  }
  if (id < 2.5) {
    // deck: a fan of cards
    float d = 1e5;
    for (int i = 0; i < 5; i++) {
      float fi = float(i) - 2.0;
      vec3 q = p - vec3(0.0, -0.55, 0.06 * fi);
      q.xy *= rot(fi * (0.18 + 0.05 * sin(t)) );
      q.y -= 0.55;
      d = min(d, sdRoundBox(q, vec3(0.42, 0.62, 0.015), 0.06));
    }
    return d;
  }
  if (id < 3.5) {
    // cube
    vec3 q = p;
    q.xz *= rot(t * 0.5 + 0.6);
    q.yz *= rot(0.6);
    return sdRoundBox(q, vec3(0.62), 0.1);
  }
  if (id < 4.5) {
    // wave: a ribbon rippling with the music
    vec3 q = p;
    q.yz *= rot(-0.35);
    float amp = 0.22 + 0.1 * uPulse;
    q.y -= amp * sin(3.2 * q.x - t * 2.4) * (1.0 - 0.3 * abs(q.x));
    return sdRoundBox(q, vec3(1.25, 0.05, 0.38), 0.05) * 0.7;
  }
  if (id < 5.5) {
    // helix: two strands + rungs
    vec3 q = p;
    q.xy *= rot(0.5);
    float a = q.y * 3.8 + t * 1.2;
    vec2 xz = q.xz * rot(a);
    float s1 = length(xz - vec2(0.4, 0.0)) - 0.085;
    float s2 = length(xz + vec2(0.4, 0.0)) - 0.085;
    float rungY = (fract(q.y * 2.2) - 0.5) / 2.2;
    float rung = max(abs(rungY) - 0.025, max(abs(xz.y) - 0.04, abs(xz.x) - 0.4));
    float d = min(min(s1, s2), rung);
    d = max(d, abs(q.y) - 0.86);
    return d * 0.6;
  }
  if (id < 6.5) {
    // grid: QR-like modules rising with progress
    vec3 q = p;
    q.yz *= rot(-0.5);
    q.xz *= rot(0.2 * sin(t * 0.3));
    vec2 g = clamp(floor((q.xz + 0.9) / 0.36), 0.0, 4.0);
    vec2 c = (g + 0.5) * 0.36 - 0.9;
    float on = step(0.45, hash(g + floor(t * 0.6 + uProgress * 6.0)));
    float h = 0.05 + 0.14 * on;
    float d = sdRoundBox(vec3(q.x - c.x, q.y - h * 0.5, q.z - c.y), vec3(0.15, h, 0.15), 0.04);
    return min(d, sdRoundBox(q + vec3(0.0, 0.06, 0.0), vec3(0.95, 0.03, 0.95), 0.03)) * 0.8;
  }
  if (id < 7.5) {
    // slab: a photo / sheet
    vec3 q = p;
    q.xz *= rot(-0.35 + 0.1 * sin(t * 0.5));
    q.yz *= rot(0.12);
    return sdRoundBox(q, vec3(0.78, 0.98, 0.035), 0.05);
  }
  if (id < 8.5) {
    // ring
    vec3 q = p;
    q.yz *= rot(1.15 + 0.15 * sin(t * 0.6));
    q.xy *= rot(t * 0.3);
    return sdTorus(q, vec2(0.68, 0.18));
  }
  if (id < 9.5) {
    // reels: three drums
    float d = 1e5;
    for (int i = 0; i < 3; i++) {
      float fi = float(i) - 1.0;
      // Drum axis along x, like slot-machine reels seen from the front.
      vec3 q = p - vec3(fi * 0.6, 0.0, 0.0);
      q.yz *= rot(t * (1.5 + 0.4 * fi) * (1.0 - uProgress));
      d = min(d, sdCylZ(q.zyx, 0.42, 0.24) - 0.04);
    }
    return d;
  }
  // twin: two sheets sliding together
  float gap = 0.55 * (1.0 - uProgress) + 0.05;
  vec3 q = p;
  q.xz *= rot(-0.5);
  float a = sdRoundBox(q - vec3(-gap, 0.0, -0.12), vec3(0.62, 0.8, 0.025), 0.04);
  float b = sdRoundBox(q - vec3(gap, 0.0, 0.12), vec3(0.62, 0.8, 0.025), 0.04);
  return min(a, b);
}

float map(vec3 p) {
  // tilt toward the pointer
  p.xz *= rot(uPointer.x * 0.25);
  p.yz *= rot(-uPointer.y * 0.2);
  float a = shape(uShapeA, p);
  if (uMix <= 0.001) return a;
  float b = shape(uShapeB, p);
  // melt through a blob halfway so the morph reads as liquid
  float melt = sin(uMix * PI);
  float d = mix(a, b, smoothstep(0.0, 1.0, uMix));
  float blob = length(p) - 0.78;
  return mix(d, smin(d, blob, 0.5), melt * 0.55);
}

vec3 calcNormal(vec3 p) {
  const vec2 k = vec2(1.0, -1.0);
  const float h = 0.0015;
  return normalize(k.xyy * map(p + k.xyy * h) + k.yyx * map(p + k.yyx * h) + k.yxy * map(p + k.yxy * h) + k.xxx * map(p + k.xxx * h));
}

vec3 env(vec3 d) {
  d.xz *= rot(uEnvRot);
  vec2 uv = vec2(atan(d.z, d.x) / (2.0 * PI) + 0.5, acos(clamp(d.y, -1.0, 1.0)) / PI);
  return texture(uEnv, uv).rgb;
}

vec3 thinFilm(float x) {
  // magenta → amber → cyan oil-slick
  vec3 m = vec3(1.0, 0.353, 0.784);
  vec3 a = vec3(1.0, 0.702, 0.353);
  vec3 c = vec3(0.353, 0.847, 1.0);
  x = fract(x);
  return x < 0.333 ? mix(m, a, x * 3.0) : x < 0.666 ? mix(a, c, (x - 0.333) * 3.0) : mix(c, m, (x - 0.666) * 3.0);
}

vec3 aces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

void main() {
  vec2 uv = (gl_FragCoord.xy - uCenter) / uRadius;
  if (dot(uv, uv) > 5.0) { outColor = vec4(0.0); return; }
  vec3 ro = vec3(0.0, 0.0, 4.0);
  vec3 rd = normalize(vec3(uv * 0.2, -1.0));

  // bounding sphere r=1.6
  float b = dot(ro, rd);
  float c = dot(ro, ro) - 2.56;
  float h = b * b - c;
  if (h < 0.0) { outColor = vec4(0.0); return; }
  float t = -b - sqrt(h);
  float tMax = -b + sqrt(h);
  float minD = 1e5;
  bool hit = false;
  for (int i = 0; i < 90; i++) {
    vec3 p = ro + rd * t;
    float d = map(p);
    minD = min(minD, d);
    if (d < 0.0012) { hit = true; break; }
    t += d * 0.85;
    if (t > tMax) break;
  }
  float px = 1.0 / uRadius; // world size of ~1.5 px at the object
  if (!hit) {
    float a = 1.0 - smoothstep(0.0, px, minD);
    if (a <= 0.0) { outColor = vec4(0.0); return; }
  }
  vec3 p = ro + rd * t;
  vec3 n = calcNormal(p);
  vec3 r = reflect(rd, n);
  float fres = pow(1.0 - max(dot(-rd, n), 0.0), 3.0);
  vec3 refl = env(r);
  // polished silver: high base reflectance, slightly cooler at grazing angles
  vec3 base = refl * mix(vec3(0.62, 0.63, 0.66), vec3(1.0), fres);
  // thin film on the rim, only as state
  vec3 film = thinFilm(dot(n, vec3(0.3, 0.6, 0.2)) * 1.3 + uTime * 0.05 + uProgress);
  base = mix(base, base * film * 1.6, clamp(uIrid * (0.25 + fres * 0.9), 0.0, 1.0));
  // soft occlusion in the creases
  float ao = clamp(map(p + n * 0.08) / 0.08, 0.35, 1.0);
  vec3 col = aces(base * ao * 1.15);
  col = pow(col, vec3(1.0 / 2.2));
  float alpha = hit ? 1.0 : 1.0 - smoothstep(0.0, px, minD);
  outColor = vec4(col * alpha, alpha);
}
