/* How the house is drawn: burgundy pencil on paper.

   Faces: a flat tint, the cloth it's papered with, then shading laid on as
   hatching, more strokes and heavier ones the darker it is. The strokes lie on
   the surface, so they turn with it, but they keep their size on screen: coming
   closer, new strokes are drawn in between the old ones instead of the old ones
   swelling up. Each room is lit by its own lamp.

   Lines: ribbons a pixel or two wide that waver like a drawn line, press harder
   here and lighter there, run on a little past their corners, and "boil": they're
   redrawn a few times a second, as hand-drawn animation is.

   Colours are written straight to the screen, as in the site's other scenes. */

const NOISE = /* glsl */ `
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
`;

export const FACE_VERT = /* glsl */ `
invariant gl_Position; // the depth laid down first has to match to the last bit
in vec3 aTint;
in vec4 aUv;
in vec3 aInfo;
uniform float uTime;
out vec3 vWorld;
out vec3 vNormal;
out vec3 vTint;
out vec4 vUv4;
flat out vec3 vInfo;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vNormal = mat3(modelMatrix) * normal;
  vTint = aTint;
  vUv4 = aUv;
  vInfo = aInfo;
  if (aInfo.z > 1.5) {
    // the wind: more of it higher up, and hardly any in what's holding on to a wall
    float much = aInfo.z > 2.5 ? 0.012 : 0.008 + 0.05 * smoothstep(0.8, 6.0, w.y);
    float gust = 0.6 + 0.4 * sin(uTime * 0.37);
    w.x += much * gust * (sin(uTime * 1.25 + w.x * 0.8 + w.y * 0.55) + 0.45 * sin(uTime * 2.7 + w.y * 2.1 + w.z * 1.7));
    w.y += much * 0.35 * sin(uTime * 1.9 + w.x * 1.6);
  }
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

/* depth alone, before the faces: then nothing that ends up hidden is shaded */
export const DEPTH_FRAG = /* glsl */ `
precision lowp float;
out vec4 outColor;
void main() { outColor = vec4(1.0); }
`;

export const FACE_FRAG = /* glsl */ `
precision highp float;
uniform vec4 uLamps[ROOMS]; // where each room's lamp is, and how bright (0 to 1)
uniform vec3 uSun;
uniform vec3 uInk;
uniform vec3 uPaper;
uniform float uPx;    // device px to a CSS px
uniform float uWash;  // the colour coming up after the lines are drawn
uniform float uTall;
uniform float uTime;
in vec3 vWorld;
in vec3 vNormal;
in vec3 vTint;
in vec4 vUv4;
flat in vec3 vInfo;
out vec4 outColor;
${NOISE}

// one set of pencil strokes across a face: how much ink is on this pixel
// (gx and gy are how the uv runs across the screen: worked out once, outside, so this can be skipped where it's light)
float strokes(vec2 uv, vec2 gx, vec2 gy, float angle, float gap, float shade) {
  if (shade <= 0.0) return 0.0;
  float c = cos(angle), s = sin(angle);
  vec2 q = vec2(c * uv.x + s * uv.y, c * uv.y - s * uv.x);
  float per = max(length(vec2(c * gx.y - s * gx.x, c * gy.y - s * gy.x)), 1e-6); // metres to a pixel, across the strokes
  q.y += (noise(q * 1.7) - 0.5) * 0.09 + sin(q.x * 9.0 + sin(q.x * 21.0)) * per * 0.6;
  float level = log2(per * gap * uPx);
  float whole = floor(level);
  float P = exp2(whole);
  float k = q.y / P;
  float i = floor(k + 0.5);
  float away = abs(k - i) * P / per;
  float press = 0.45 + 1.0 * noise(vec2(q.x / (P * 11.0) + i * 7.31, i * 1.73));
  float w = shade * press * 1.25 * uPx;
  // every other stroke fades as they crowd together, until the next set takes over
  w *= mix(1.0, 1.0 - (level - whole), mod(i, 2.0));
  return (1.0 - smoothstep(w - 0.65, w + 0.65, away)) * min(1.0, w * 1.6);
}

float edge(float x, float at, float w) { return smoothstep(at - w, at + w, x); }
float bar(float x, float half_, float w) { return 1.0 - edge(abs(x), half_, w); }

// the cloth on a face: how much of its second colour is here
float cloth(int kind, vec2 p) {
  vec2 fw = fwidth(p) + 1e-6;
  float f = max(fw.x, fw.y);
  if (kind == 1) return bar(fract(p.x / 0.17) - 0.5, 0.05, f / 0.17) * 0.75;
  if (kind == 2) {
    vec2 g = p / 0.3;
    vec2 e = fw / 0.3;
    float a = bar(fract(g.x) - 0.5, 0.25, e.x), b = bar(fract(g.y) - 0.5, 0.25, e.y);
    return (a + b) * 0.42;
  }
  if (kind == 3) { // woven as it really is: four dark threads, four light, two over two
    vec2 t = floor(p / 0.055);
    float warp = step(mod(t.x, 8.0), 3.5), weft = step(mod(t.y, 8.0), 3.5);
    float over = step(mod(t.x + t.y, 4.0), 1.5);
    float far = smoothstep(0.02, 0.055, f);
    return mix(mix(weft, warp, over), 0.5, far) * 0.8;
  }
  if (kind == 4) {
    float zig = abs(fract(p.x / 0.36) - 0.5) * 0.36;
    float e = f / 0.085;
    return mix(bar(fract((p.y + zig) / 0.085) - 0.5, 0.2, e), 0.4, smoothstep(0.3, 0.8, e)) * 0.6;
  }
  if (kind == 5) {
    vec2 g = p / 0.27;
    g.x += 0.5 * mod(floor(g.y), 2.0);
    return (1.0 - edge(length(fract(g) - 0.5), 0.13, f / 0.27)) * 0.85;
  }
  if (kind == 6) {
    vec2 g = abs(fract(p / 0.56) - 0.5) * 0.56;
    return max(max(bar(g.x - 0.03, 0.007, f), bar(g.x, 0.004, f)), max(bar(g.y - 0.03, 0.007, f), bar(g.y, 0.004, f))) * 0.6;
  }
  if (kind == 7) {
    float row = floor(p.y / 0.17);
    float a = bar(fract(p.y / 0.17) - 0.5, 0.42, f / 0.17);
    float b = bar(fract(p.x / 0.42 + 0.5 * mod(row, 2.0)) - 0.5, 0.465, f / 0.42);
    float n = hash(vec2(floor(p.x / 0.42 + 0.5 * mod(row, 2.0)), row));
    return (1.0 - a * b) * 0.55 + a * b * step(0.8, n) * 0.22;
  }
  if (kind == 8) {
    float row = floor(p.y / 0.3);
    float a = 1.0 - bar(fract(p.y / 0.3) - 0.5, 0.485, f / 0.3);
    float b = 1.0 - bar(fract(p.x / 1.9 + hash(vec2(row, 4.0))) - 0.5, 0.497, f / 1.9);
    float grain = noise(vec2(p.x * 1.4, p.y * 26.0 + row * 9.0));
    return max(max(a, b) * 0.7, smoothstep(0.62, 0.9, grain) * 0.22);
  }
  if (kind == 9) {
    vec2 g = p / 0.5;
    vec2 e = fw / 0.5;
    float a = bar(fract(g.x) - 0.5, 0.25, e.x), b = bar(fract(g.y) - 0.5, 0.25, e.y);
    return mix(a, 1.0 - a, b) * 0.6;
  }
  if (kind == 10) { // a page of print
    vec2 g = p / vec2(0.055, 0.045);
    float row = floor(g.y);
    float word = step(0.24, noise(vec2(g.x * 1.3 + row * 17.0, row * 3.1)));
    return bar(fract(g.y) - 0.5, 0.22, f / 0.045) * word * 0.7 * (1.0 - smoothstep(0.012, 0.04, f)) + 0.28 * smoothstep(0.012, 0.04, f);
  }
  if (kind == 11) return bar(fract(p.x / 0.42) - 0.5, 0.25, f / 0.42) * 0.9;
  if (kind == 12) { // glass: two strokes of light across it
    float d = p.x * 0.7 + p.y;
    return max(bar(fract(d / 1.3) - 0.42, 0.05, f), bar(fract(d / 1.3) - 0.56, 0.018, f)) * 0.8;
  }
  if (kind == 13) { // roof tiles with round ends, each row lapped over the one under it
    vec2 g = p / vec2(0.3, 0.27);
    float row = floor(g.y);
    float x = g.x + 0.5 * mod(row, 2.0);
    float u = fract(x) - 0.5, y = fract(g.y);
    float e = f / 0.27;
    float round_ = 0.46 - sqrt(max(0.0, 0.25 - u * u)) * 0.9;
    float line = max(bar(y - round_, 0.055, e), step(0.46, y) * bar(0.5 - abs(u), 0.04, f / 0.3));
    float n = hash(vec2(floor(x) + (y < round_ ? 40.0 : 0.0), row));
    return mix(max(line * 0.62, step(0.72, n) * 0.26), 0.24, smoothstep(0.25, 0.7, e));
  }
  if (kind == 14) { // a lawn: tufts, thicker here and there
    vec2 g = p / vec2(0.13, 0.2);
    vec2 c = floor(g);
    float n = hash(c), m = noise(p * 0.9);
    vec2 q = fract(g) - 0.5 + vec2(n - 0.5, hash(c + 9.0) - 0.5) * 0.5;
    float blade = bar(q.x + q.y * (n - 0.5) * 1.1, 0.05, fw.x / 0.13) * bar(q.y, 0.26, fw.y / 0.2);
    return blade * step(0.35, n * 0.5 + m * 0.7) * 0.75 + smoothstep(0.45, 0.8, m) * 0.14;
  }
  if (kind == 15) { // dressed stone, in long blocks
    float row = floor(p.y / 0.42);
    float a = bar(fract(p.x / 1.1 + 0.5 * mod(row, 2.0)) - 0.5, 0.494, f / 1.1);
    return (1.0 - a) * 0.4 + smoothstep(0.6, 0.85, noise(p * vec2(3.0, 9.0))) * 0.1;
  }
  return 0.0;
}

void main() {
  vec3 N = normalize(vNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(cameraPosition - vWorld);
  int kind = int(vInfo.x + 0.5);
  float dark = 1.0 - smoothstep(0.25, 0.55, dot(vTint, vec3(0.3, 0.59, 0.11)));

  float light;
  if (vInfo.y > -0.5) {
    vec4 lamp = uLamps[int(vInfo.y + 0.5)];
    vec3 to = lamp.xyz - vWorld;
    float far = length(to);
    float face = dot(N, to / far) * 0.5 + 0.5;
    light = 0.2 + 0.12 * N.y + mix(0.36, 1.02, lamp.w) * face * face / (1.0 + 0.045 * far * far) + 0.12 * lamp.w;
  } else {
    light = 0.3 + 0.62 * max(dot(N, uSun), 0.0) + 0.12 * N.y;
  }
  if (vUv4.z > 0.0) { // the inside of a room: darker into its corners
    vec2 e = min(vUv4.xy, vUv4.zw - vUv4.xy);
    light -= 0.26 * exp(-e.x * 2.6) + 0.26 * exp(-e.y * 2.6);
  }
  float shade = clamp(1.0 - light, 0.0, 1.0);

  // the second colour of a cloth: deeper on a light ground, lighter on a dark one
  vec3 second = mix(mix(vTint, vec3(0.549, 0.184, 0.263), 0.62), mix(vTint, vec3(0.949, 0.769, 0.796), 0.5), dark);
  if (kind == 12) second = vec3(1.0, 0.985, 0.95);
  vec3 col = mix(vTint, second, cloth(kind, vUv4.xy));

  // a thin wash, then the pencil over it
  col *= mix(vec3(1.0), vec3(0.79, 0.60, 0.63), shade * 0.75);
  vec3 lead = mix(col, uInk, mix(0.62, 0.85, dark));
  vec2 gx = dFdx(vUv4.xy), gy = dFdy(vUv4.xy);
  float ink = strokes(vUv4.xy, gx, gy, 0.72, 6.5, smoothstep(0.24, 0.85, shade));
  ink = max(ink, strokes(vUv4.xy + 3.7, gx, gy, -0.62, 7.5, smoothstep(0.52, 1.0, shade) * 0.9));
  col = mix(col, lead, ink * 0.72);
  // on the darkest things the light is what's drawn
  col = mix(col, vec3(0.843, 0.659, 0.694), dark * 0.34 * strokes(vUv4.xy + 1.3, gx, gy, 0.72, 7.0, dark * smoothstep(0.42, 1.0, light)));

  // the ink round the side of anything round
  if (vInfo.z > 1.5) {
    // leaves: the outline breaks up into them, and a scribble of them runs over what's in shade
    vec2 p = vec2(vWorld.x + vWorld.z * 0.83, vWorld.y - vWorld.z * 0.31);
    // ivy is all edge
    float small = step(2.5, vInfo.z);
    float n = noise(p * mix(8.5, 13.0, small)) * 0.65 + noise(p * 19.0) * 0.35;
    n += 0.045 * sin(uTime * 2.3 + p.x * 5.0 + p.y * 3.0); // and the leaves turn in it
    float f = abs(dot(N, V)) - mix(n * 0.62, smoothstep(0.3, 0.72, n) * 1.25, small);
    if (f < 0.0) discard;
    float iso = abs(noise(p * 7.0 + 31.0) - 0.5);
    float w = fwidth(iso) * (0.7 + 0.8 * shade) * uPx;
    float curl = (1.0 - smoothstep(w * 0.6, w * 1.5, iso)) * smoothstep(0.12, 0.5, shade + 0.35 * noise(p * 1.7) - 0.1);
    col = mix(col, uInk, curl * 0.62);
    col = mix(uInk, col, smoothstep(0.035, 0.13, f));
  } else if (vInfo.z > 0.5) {
    float f = abs(dot(N, V));
    float w = fwidth(f);
    col = mix(uInk, col, smoothstep(w * 0.9 * uPx, w * 1.9 * uPx, f));
  }

  // washed in from the ground up, behind the lines
  if (uWash < 1.15) {
    float front = uWash * 1.5 - vWorld.y / uTall - 0.3 * noise(vWorld.xy * 1.3 + vWorld.z);
    col = mix(uPaper, col, smoothstep(0.0, 0.22, front));
  }
  outColor = vec4(col, 1.0);
}
`;

/* a shadow: nothing but hatching, on whatever is under it */
export const SHADOW_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uInk;
uniform float uPx;
uniform float uWash;
in vec3 vWorld;
in vec4 vUv4;
flat in vec3 vInfo;
out vec4 outColor;
${NOISE}
${FACE_FRAG.slice(FACE_FRAG.indexOf("// one set of pencil"), FACE_FRAG.indexOf("float edge("))}
void main() {
  vec2 e = min(vUv4.xy, vUv4.zw - vUv4.xy) / (0.5 * min(vUv4.z, vUv4.w));
  float soft = smoothstep(0.0, 0.9, e.x) * smoothstep(0.0, 0.9, e.y);
  soft *= 0.75 + 0.5 * noise(vUv4.xy * 2.3);
  float ink = strokes(vWorld.xz, dFdx(vWorld.xz), dFdy(vWorld.xz), 0.5, 6.0, soft * 0.95);
  outColor = vec4(uInk, (ink * 0.62 + soft * 0.12) * smoothstep(0.35, 1.0, uWash));
}
`;

export const LINE_VERT = /* glsl */ `
in vec3 iA;
in vec3 iB;
in vec4 iInfo; // weight, seed, room, when it's drawn
uniform vec2 uRes;
uniform float uPx;
uniform float uDraw;
uniform float uBoil;
uniform float uNear;
out float vSide;
out float vWide;
out float vAlong;
flat out float vSeed;
${NOISE}
void main() {
  float drawn = clamp((uDraw * 1.16 - iInfo.w) / 0.16, 0.0, 1.0);
  vec4 a = modelViewMatrix * vec4(iA, 1.0);
  vec4 b = modelViewMatrix * vec4(iB, 1.0);
  float n = -uNear * 1.05;
  if (drawn <= 0.0 || (a.z > n && b.z > n)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  // what's behind the lens is cut off at it
  if (a.z > n) a = mix(a, b, (a.z - n) / (a.z - b.z));
  if (b.z > n) b = mix(b, a, (b.z - n) / (b.z - a.z));
  float reach = distance(a.xyz, b.xyz);
  // a hair nearer than the face it's on
  a.xyz *= 0.9972;
  b.xyz *= 0.9972;
  b = mix(a, b, drawn);
  vec4 ca = projectionMatrix * a, cb = projectionMatrix * b;
  vec2 sa = ca.xy / ca.w * uRes * 0.5, sb = cb.xy / cb.w * uRes * 0.5;
  vec2 dir = sb - sa;
  float len = length(dir);
  dir /= max(len, 1e-3);
  vec2 nrm = vec2(-dir.y, dir.x);
  float t = position.x;
  vec4 c = mix(ca, cb, t);
  // heavier as you come close, but never fat
  float grow = clamp(pow(26.0 / c.w, 0.36), 0.8, 2.3);
  float seed = iInfo.y + uBoil * 13.7;
  float bend = noise(vec2(iInfo.y * 3.1 + t * reach * 1.9, iInfo.y)) + 0.35 * noise(vec2(seed + t * reach * 3.0, 5.0)) - 0.675;
  float amp = 1.5 * uPx * grow * min(1.0, len / (26.0 * uPx));
  vec2 off = nrm * bend * amp;
  // run on past the corner, as a ruled line does
  float over = (hash(vec2(iInfo.y, 2.0)) - 0.25) * 2.6 * uPx * grow * min(1.0, len / (40.0 * uPx)) * step(0.99, drawn);
  off += dir * over * (t * 2.0 - 1.0);
  float press = 0.72 + 0.56 * noise(vec2(iInfo.y * 9.0 + t * reach * 2.4, 8.0));
  float wide = 0.62 * uPx * iInfo.x * grow * press * smoothstep(1.0, 7.0, len / uPx + 2.0);
  vWide = wide;
  vSide = position.y * (wide + 1.0);
  vAlong = t * len / uPx;
  vSeed = iInfo.y;
  off += nrm * vSide;
  c.xy += off / (uRes * 0.5) * c.w;
  gl_Position = c;
}
`;

export const LINE_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uInk;
in float vSide;
in float vWide;
in float vAlong;
flat in float vSeed;
out vec4 outColor;
${NOISE}
void main() {
  float a = 1.0 - smoothstep(vWide - 0.5, vWide + 0.6, abs(vSide));
  a *= 0.8 + 0.2 * noise(vec2(vAlong * 0.12, vSeed));
  outColor = vec4(uInk, a * min(1.0, vWide * 1.7));
}
`;

/* the page behind the house: the site's graph paper, shaded in at its edges
   (the same picture as the stage's own, so the two can't be told apart) */
export const PAPER_VERT = /* glsl */ `
void main() { gl_Position = vec4(position.xy, 0.9999, 1.0); }
`;
export const PAPER_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uShade;
uniform vec4 uStage;   // where the stage is on the canvas, in device px from the top left
uniform vec2 uRes;
uniform float uPx;
uniform float uShaded;
uniform vec3 uPaper;
out vec4 outColor;
void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) - uStage.xy;
  vec2 g = mod(p / uPx + 1.0, 22.0);
  float line = max(step(g.x, 1.0), step(g.y, 1.0)) + step(g.x, 1.0) * step(g.y, 1.0);
  vec3 col = mix(uPaper, vec3(0.290, 0.047, 0.094), 0.11 * line);
  vec2 uv = p / uStage.zw;
  if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) {
    vec4 s = texture(uShade, vec2(uv.x, 1.0 - uv.y));
    col *= mix(vec3(1.0), s.rgb, s.a * uShaded);
  }
  outColor = vec4(col, 1.0);
}
`;

/* anything with a picture on it: names, the sign, the screens, me */
export const LABEL_VERT = /* glsl */ `
out vec2 vUv;
out float vY;
void main() {
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vY = w.y;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
export const LABEL_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uMap;
uniform vec4 uCrop;    // the part of the picture that's shown: x, y, width, height
uniform float uShown;
uniform float uGlow;
uniform vec3 uSolid;   // drawn in this instead of its own colours, when uOne is 1
uniform float uOne;
in vec2 vUv;
in float vY;
out vec4 outColor;
void main() {
  vec4 c = texture(uMap, uCrop.xy + vUv * uCrop.zw);
  float a = c.a * uShown;
  if (a < 0.02) discard;
  vec3 col = c.rgb / max(c.a, 1e-3);
  outColor = vec4(mix(col, uSolid, uOne) * uGlow, a);
}
`;

/* What moves by itself (alive.ts). The water is drawn as the rest is, in lines:
   long strokes running with it, broken where it's white, and an inked edge. */
export const FLOW_VERT = /* glsl */ `
in vec2 aUv;
in vec4 aInfo; // kind, half its width, its length, seed
uniform float uTime;
out vec2 vAt;
flat out vec4 vInfo;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  // clouds cross the sky, and come round again
  if (aInfo.x > 3.5 && aInfo.x < 4.5) w.x += mod(uTime * (0.12 + 0.06 * aInfo.w) + 15.0, 34.0) - 15.0;
  vAt = aUv;
  vInfo = aInfo;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
export const FLOW_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uInk;
uniform float uPx;
uniform float uWash;
uniform float uTime;
in vec2 vAt;
flat in vec4 vInfo;
out vec4 outColor;
${NOISE}
const vec3 LIGHT = vec3(1.0, 0.985, 0.95);
const vec3 SHADE = vec3(0.902, 0.745, 0.776);

// a line where \`v\` crosses \`at\`, about \`w\` px wide
float crossing(float v, float at, float w) {
  float d = abs(v - at) / max(fwidth(v), 1e-5);
  return 1.0 - smoothstep(w * uPx * 0.5, w * uPx * 0.5 + 1.0, d);
}

void main() {
  int kind = int(vInfo.x + 0.5);
  float half_ = vInfo.y, seed = vInfo.w;
  vec3 col = LIGHT;
  float alpha = 1.0;

  if (kind == 2) { // the pool: rings going out from where the water comes in
    float d = length(vAt * vec2(1.0, 1.5));
    float k = d * 3.1 - uTime * 0.75;
    float turn = atan(vAt.y, vAt.x);
    float broken = smoothstep(0.42, 0.6, noise(vec2(turn * 1.9 + 9.0, floor(k) * 5.3)));
    float ring = crossing(fract(k), 0.5, 1.3) * broken * (1.0 - smoothstep(0.5, 1.7, d));
    float foam = 1.0 - smoothstep(0.06, 0.34, d + 0.16 * noise(vAt * 9.0 + vec2(0.0, uTime * 1.6)));
    col = mix(SHADE, LIGHT, max(foam, 0.35 * noise(vAt * vec2(2.0, 6.0) + vec2(uTime * 0.15, 0.0))));
    col = mix(col, uInk, ring * 0.62);
  } else if (kind == 3) { // smoke: two threads of it, unwinding as they rise
    float v = vAt.y / vInfo.z;
    float ink = 0.0;
    for (int i = 0; i < 2; i++) {
      float f = float(i);
      float mid = v * v * half_ * 0.9 - half_ * 0.45 + f * 0.05 + half_ * (0.08 + 0.42 * v) * sin(v * (8.0 + f * 2.0) - uTime * (1.15 + f * 0.3) + f * 2.4);
      float d = (vAt.x - mid) / max(length(vec2(dFdx(vAt.x - mid), dFdy(vAt.x - mid))), 1e-5);
      float gap = smoothstep(0.3, 0.5, noise(vec2(v * 5.0 - uTime * 0.55, f * 9.0 + 2.0)));
      ink = max(ink, (1.0 - smoothstep(0.5 * uPx, 0.5 * uPx + 1.0, abs(d))) * gap);
    }
    col = uInk;
    alpha = ink * smoothstep(0.0, 0.06, v) * (1.0 - smoothstep(0.45, 1.0, v)) * 0.8;
  } else if (kind == 4) { // a cloud: a few rounds run together, flat underneath
    vec2 p = vAt - vec2(0.0, vInfo.z * 0.34);
    float r = vInfo.z * 0.3;
    float d = 1e3;
    for (int i = 0; i < 5; i++) {
      float f = float(i);
      float x = (f - 2.0) * half_ * 0.36;
      float big = r * (1.25 - 0.32 * abs(f - 2.0) + 0.3 * sin(f * 2.1 + seed * 9.0));
      d = min(d, length(p - vec2(x, big * 0.45)) - big);
    }
    d = max(d, -p.y - r * 0.2);
    d += (noise(vAt * 2.6 + seed * 20.0) - 0.5) * 0.1;
    float px = max(fwidth(vAt.x), 1e-5);
    float line = 1.0 - smoothstep(0.55 * uPx, 0.55 * uPx + 1.0, abs(d) / px);
    line *= smoothstep(0.3, 0.45, noise(vAt * 1.4 + seed * 7.0));
    float hatch = crossing(fract((vAt.x + vAt.y * 0.8) * 3.2), 0.5, 1.0) * (1.0 - smoothstep(-0.1, r * 0.75, p.y)) * smoothstep(0.35, 0.6, noise(vAt * 3.0));
    col = mix(mix(vec3(0.975, 0.95, 0.915), LIGHT, smoothstep(-r * 0.3, r, p.y)), uInk, max(line * 0.7, hatch * 0.3));
    alpha = 1.0 - smoothstep(-0.5, 0.5, d / px);
  } else { // running water
    float pace = kind == 1 ? 0.9 : 2.3;
    float along = vAt.y - uTime * pace;
    float edge = half_ - abs(vAt.x + (noise(vec2(along * 1.6, seed + 3.0)) - 0.5) * half_ * 0.34);
    if (edge < 0.0) discard;
    float broad = noise(vec2(vAt.x * 9.0 + seed, along * 1.15));
    float fine = noise(vec2(vAt.x * 22.0 + 5.0, along * 1.7));
    col = mix(SHADE, LIGHT, smoothstep(0.3, 0.6, broad));
    float strokes = crossing(fine, 0.5, 1.1) * smoothstep(0.66, 0.4, broad);
    col = mix(col, uInk, strokes * 0.62);
    float px = max(fwidth(vAt.x), 1e-5);
    col = mix(uInk, col, smoothstep(0.7 * uPx, 0.7 * uPx + 1.0, edge / px));
    // over the edge of the ground, and gone
    if (kind == 5) alpha = 1.0 - smoothstep(0.42, 0.95, vAt.y / vInfo.z + (noise(vec2(vAt.x * 13.0, along * 2.2)) - 0.5) * 0.62);
  }
  alpha *= smoothstep(0.75, 1.15, uWash);
  if (alpha < 0.004) discard;
  outColor = vec4(col, alpha);
}
`;

export const MOTE_VERT = /* glsl */ `
in vec3 aGo;
in vec4 aMote; // kind, seed, how long it lasts, size
uniform float uTime;
uniform vec2 uRes;
flat out vec4 vMote; // kind, seed, how far through its life, facing
void main() {
  float kind = aMote.x, seed = aMote.y, life = aMote.z;
  float t = fract(uTime / life + seed);
  float s = t * life;
  vec3 p = position;
  float size = aMote.w, facing = 1.0;
  if (kind < 0.5) {
    p += aGo * s - vec3(0.0, 2.6 * s * s, 0.0);
    size *= 1.0 - 0.5 * t;
  } else if (kind < 1.5) {
    // down, in long swings from side to side
    p += aGo * s;
    p.x += 0.34 * sin(s * 1.15 + seed * 40.0);
    p.z += 0.18 * sin(s * 0.9 + seed * 25.0);
    p.y += 0.09 * cos(s * 2.3 + seed * 80.0);
    size *= smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.9, 1.0, t));
    if (p.y < 0.03) p.y = 0.03;
  } else {
    float a = t * 6.28318;
    p += vec3(cos(a) * aGo.x, aGo.y * sin(a * 2.0 + seed * 9.0), sin(a) * aGo.z);
    facing = -sin(a);
  }
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  gl_PointSize = size * projectionMatrix[1][1] * uRes.y * 0.5 / gl_Position.w;
  vMote = vec4(kind, seed, t, facing);
}
`;
export const MOTE_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uInk;
uniform float uPx;
uniform float uWash;
uniform float uTime;
flat in vec4 vMote;
out vec4 outColor;
void main() {
  vec2 q = vec2(gl_PointCoord.x, 1.0 - gl_PointCoord.y) * 2.0 - 1.0;
  float px = max(fwidth(q.x), 1e-5);
  float wide = 0.6 * uPx + 0.5;
  float d;
  vec3 fill = vec3(1.0, 0.985, 0.95);
  float seed = vMote.y;
  if (vMote.x < 0.5) d = length(q) - 0.8;
  else if (vMote.x < 1.5) {
    float a = seed * 30.0 + sin(uTime * 0.8 + seed * 50.0) * 1.4 + uTime * 0.25;
    q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
    q.y /= 0.35 + 0.65 * abs(cos(uTime * 1.3 + seed * 20.0)); // turning over
    d = abs(q.y) - 0.46 * (1.0 - q.x * q.x * 1.25);
    fill = seed < 0.34 ? vec3(0.549, 0.184, 0.263) : seed < 0.67 ? vec3(0.71, 0.408, 0.478) : vec3(0.843, 0.659, 0.694);
    d = max(d, abs(q.x) - 0.9);
  } else {
    // two strokes of a pen, beating for a while and then held out
    float x = abs(q.x);
    float beat = sin(uTime * 8.5 + seed * 40.0) * smoothstep(-0.25, 0.35, sin(uTime * 0.9 + seed * 20.0));
    float y = x * (0.55 + 0.75 * beat) - x * x * (0.62 + 0.35 * beat);
    float ink = 1.0 - smoothstep(0.0, px * 1.4, abs(q.y - y) - (0.085 * (1.0 - x) + 0.02) );
    ink *= 1.0 - smoothstep(0.86, 0.98, x);
    if (ink < 0.01) discard;
    outColor = vec4(uInk, ink * smoothstep(0.75, 1.15, uWash));
    return;
  }
  float in_ = 1.0 - smoothstep(-px, px * 0.5, d);
  if (in_ < 0.01) discard;
  vec3 col = mix(uInk, fill, smoothstep(wide * px, (wide + 1.0) * px, -d));
  outColor = vec4(col, in_ * smoothstep(0.75, 1.15, uWash));
}
`;

/* the still parts of the picture, kept from the last time they were drawn: colour and depth */
export const KEPT_FRAG = /* glsl */ `
precision highp float;
precision highp sampler2D;
uniform sampler2D uKept;
uniform sampler2D uDepth;
out vec4 outColor;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  outColor = vec4(texelFetch(uKept, p, 0).rgb, 1.0);
  gl_FragDepth = texelFetch(uDepth, p, 0).r;
}
`;
