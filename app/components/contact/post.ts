import * as THREE from "three";
import { BAG, BODY_BOX, bodyBends, blend, clamp, CODER, coderBends, gait, HIP, LANTERN_BOX, LEG_BOX, legBends, legOrder, mix, Puppet, reach, RING, setLeg, smooth, SPREAD, STAND, stride, TAILOR, tailorBends, type XY } from "./cast";
import * as draw from "./country";
import type { Cue } from "./post-sound";

/* A letter on its way, in one unbroken shot. What was typed lifts off the form,
   folds itself up and goes to the tailor, who sews it shut; his needle leads on
   along the road, sewing the way as it goes; the coder types, and what's in the
   way tears; the postman comes by at a run, takes the letter in his bag and
   runs, for as long as the server takes to answer; and then there's the post
   box, and the thread ties a bow round it. A letter that's refused is stamped,
   and comes back and unfolds where it was written.

   Nothing here is a clip that's started: every frame everything's worked out
   from one clock (`t`, seconds) and drawn, and what follows something else
   (the camera, the lantern) is on a spring, so nothing stops dead or jumps.

   The scene is in units of about a pixel, y up; the road is y = 0, the cast
   stand at z = 0 and the country's behind, so it goes by slower the further off
   it is. Pipeline.tsx puts it on the page. */

export type Rect = { x: number; y: number; w: number; h: number };
export type Play = {
  words: string;
  /** where the words were typed: the box, from the stage's top-left corner (CSS px) */
  from: Rect;
  onAct: (act: number) => void;
  onHits: (hits: number) => void;
  /** it's been refused, and is on its way back */
  onRefused: () => void;
  onEnd: (ok: boolean) => void;
  /** it can't be shown, or can't be shown any longer */
  onLost: () => void;
  /** something that makes a sound: what, how much of it (0–1), and where (-1 left, 1 right) */
  onSound?: (cue: Cue, how: number, pan: number) => void;
  /** he's out on the road (1), or he isn't (0) */
  onOutside?: (how: number) => void;
};
export interface Post {
  readonly canvas: HTMLCanvasElement;
  /** its graphics are gone, or too slow to show it */
  lost: boolean;
  play(p: Play): void;
  /** what the server said */
  answer(ok: boolean): void;
  dispose(): void;
}

// ── when things happen (s) ───────────────────────────────────────────────────
const FOLD = [0.16, 0.98];
const FLY = [0.24, 1.3];
const SEW = [1.24, 2.44];
const PULLS = 4;
const HOP = [2.52, 3.32];
const FALL = 2.3;
const TYPE = 3.06;
const EACH = 0.37;
const HIT = 0.3;
const CLEAR = TYPE + EACH * 3 + HIT;
const START = 4.38;
const CATCH = [5.04, 5.54];
/** he runs at least until here, however quick the answer */
const RUN_ON = 6.25;

/** what's heard, as far as it's known beforehand: when, what, how much, and where in the scene (x) */
const HEARD: [at: number, cue: Cue, how: number, x: number][] = [];
{
  const say = (at: number, cue: Cue, how = 1, x = NaN) => HEARD.push([at, cue, how, x]);
  say(0.06, "lift");
  say(FLY[0], "glide");
  say(FOLD[0] + 0.38, "fold", 0.8);
  say(FOLD[1] - 0.14, "fold");
  for (let k = 0; k < PULLS; k++) say(SEW[0] + ((k + 0.3) / PULLS) * (SEW[1] - SEW[0]), "stitch");
  say(HOP[0], "hop");
  say(HOP[1], "tap", 0.5);
  for (let k = 0; k < 4; k++) say(FALL + k * 0.1 + 0.42, "drop", 0.7 + k * 0.1, 884);
  for (let k = 0; k < 4; k++) {
    const from = TYPE + EACH * k;
    for (let i = 0; i < 4; i++) say(from + 0.012 + i * 0.063 + 0.02 * Math.sin(k * 7 + i * 5), "key", 0.75 + 0.25 * Math.sin(k * 3 + i * 4), 620);
    say(from + HIT - 0.02, "enter", 1, 640);
    say(from + HIT, "rip", 1, 884);
  }
  say(CLEAR + 0.16, "clear", 1, 884);
  say(CATCH[0], "hop", 0.6);
  say(CATCH[1], "catch");
  HEARD.sort((a, b) => a[0] - b[0]);
}

// ── where things are ─────────────────────────────────────────────────────────
const BENCH: XY = [-35, -2];
const SEWN: XY = [106, 186];
const DOWN = 214; // the needle meets the road
const HELD = 744; // and stops
const WAITS: XY = [772, 62]; // the letter, at the errors
const ERRS = 884;
const SPEED = 520;
const BRAKE = 250;
const SHORT = 168; // how far short of the box he pulls up
const LETTER_W = 72;
const LETTER_H = 46;
const SLOT: XY = [15.5, 177];

const FOV = 24;
const TALL = 2 * Math.tan((FOV / 2) * (Math.PI / 180));

const io = (t: number) => t * t * (3 - 2 * t);
const soft = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const span = (t: number, [a, b]: number[], ease = soft) => ease(clamp((t - a) / (b - a)));
const wave = (x: number) => Math.sin(x * Math.PI * 2);

// ── shaders: everything's drawn premultiplied, back to front ─────────────────
const VERT = /* glsl */ `
varying vec2 vUv; varying vec2 vAt;
void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vAt = w.xy; gl_Position = projectionMatrix * viewMatrix * w; }`;
const NOISE = /* glsl */ `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;
/** a picture. uShow soaks it into the paper, along uGrain */
const PICTURE = /* glsl */ `
uniform sampler2D uMap, uGrain; uniform float uAlpha, uShow; varying vec2 vUv; varying vec2 vAt;
void main() {
  vec4 c = texture2D(uMap, vUv);
  if (uShow < 1.) c *= smoothstep(0., .5, uShow * 1.5 - texture2D(uGrain, vAt / 420.).r);
  gl_FragColor = c * uAlpha;
}`;
/** how paper takes up ink: clouds in clouds, tiling. Worked out once, rather than at every point of every frame */
const grain = () => {
  const N = 256;
  const seed = Float32Array.from({ length: 4096 }, (_, i) => Math.abs(Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1);
  const cloud = (x: number, y: number, n: number, k: number) => {
    const [i, j] = [Math.floor(x * n), Math.floor(y * n)];
    const [u, v] = [io(x * n - i), io(y * n - j)];
    const at = (a: number, b: number) => seed[((a % n) + (b % n) * n + k * 977) % 4096];
    return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v);
  };
  const data = new Uint8Array(N * N);
  let [lo, hi] = [9, -9];
  const all = Float32Array.from(data, (_, i) => {
    const [x, y] = [(i % N) / N, Math.floor(i / N) / N];
    // pushed about by a bigger cloud, so no grid shows through
    const [p, q] = [(x + cloud(x, y, 5, 1) * 0.16) % 1, (y + cloud(x, y, 5, 2) * 0.16) % 1];
    const v = cloud(p, q, 7, 0) * 0.5 + cloud(q, p, 15, 3) * 0.3 + cloud(p, q, 34, 4) * 0.2;
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
    return v;
  });
  all.forEach((v, i) => (data[i] = ((v - lo) / (hi - lo)) * 255));
  const t = new THREE.DataTexture(data, N, N, THREE.RedFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
};
/** half of an error: the picture up to a ragged line, a rim of torn paper along it */
const TORN = /* glsl */ `
uniform sampler2D uMap; uniform float uAlpha, uSide, uTorn, uSeed, uWide; varying vec2 vUv; ${NOISE}
void main() {
  vec4 c = texture2D(uMap, vUv);
  float jag = .5 + (abs(fract(vUv.y * 2.3 + uSeed) - .5) - .25) * 26. / uWide + (noise(vec2(vUv.y * 19., uSeed * 40.)) - .5) * 9. / uWide;
  float d = (vUv.x - jag) * uSide * uWide;
  float px = fwidth(d);
  c.rgb = mix(c.rgb, vec3(1., .98, .94) * c.a, uTorn * (1. - smoothstep(2.2, 3.2, d + noise(vUv * vec2(uWide, 33.) * .5) * 1.6)));
  // whole, one half carries all of it
  gl_FragColor = c * uAlpha * (uTorn > .5 ? smoothstep(-px, px, d) : step(0., uSide));
}`;
/** the letter: written on one side, an envelope on the other; darker as it turns from the light */
const PAPER_VERT = /* glsl */ `
attribute vec2 aBack; attribute float aShade; attribute float aTop; varying vec2 vUv; varying vec2 vBack; varying float vShade; varying float vTop;
void main() { vUv = uv; vBack = aBack; vShade = aShade; vTop = aTop; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const PAPER_FRAG = /* glsl */ `
uniform sampler2D uSheet, uEnvelope; uniform float uAlpha; varying vec2 vUv; varying vec2 vBack; varying float vShade; varying float vTop;
void main() {
  vec4 plain = vec4(1., .98, .941, 1.);
  vec4 c = gl_FrontFacing ? texture2D(uSheet, vUv) : (vTop > .5 ? texture2D(uEnvelope, vBack) : plain);
  gl_FragColor = vec4(c.rgb * vShade, c.a) * uAlpha;
}`;
/** thread: two plies wound round each other, lit from above */
const THREAD_VERT = /* glsl */ `
attribute vec2 aLay; varying vec2 vLay;
void main() { vLay = aLay; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const PLY = /* glsl */ `
vec4 ply(float along, float across) {
  float px = fwidth(across);
  float a = 1. - smoothstep(1. - px * 1.5, 1., abs(across));
  float turn = fract(along * .19 + across * .28);
  vec3 c = mix(vec3(.549, .184, .263), vec3(.29, .047, .094), smoothstep(.62, .95, turn) * .75 + smoothstep(.5, 1., -across) * .4);
  c = mix(c, vec3(.949, .769, .796), smoothstep(.1, .3, turn) * (1. - smoothstep(.3, .55, turn)) * (1. - smoothstep(.1, .75, abs(across - .25))) * .75);
  return vec4(c, 1.) * a;
}`;
const THREAD_FRAG = /* glsl */ `
uniform float uUpto, uAlpha, uPale; varying vec2 vLay; ${PLY}
void main() { if (vLay.x > uUpto) discard; vec4 c = ply(vLay.x, vLay.y); gl_FragColor = mix(c, vec4(1., .98, .941, 1.) * c.a, uPale) * uAlpha; }`;
/** the way, sewn along the road as far as the needle's got */
const ROUTE_FRAG = /* glsl */ `
uniform float uFrom, uTo, uAlpha; varying vec2 vUv; varying vec2 vAt; ${PLY}
void main() {
  float k = vAt.x / 21.; float u = (fract(k) - .5) * 21.; float at = (floor(k) + .5) * 21.;
  float across = (vUv.y - .5) * 2. * 2.4 / 1.9 - sin(u * .23) * .12;
  float end = 1. - smoothstep(6.2, 7.2, abs(u) + across * across * 1.4);
  float sewn = step(uFrom, vAt.x) * step(vAt.x, uTo);
  gl_FragColor = ply(vAt.x, across) * end * sewn * uAlpha;
}`;
const BITS_VERT = /* glsl */ `
attribute vec2 aCell; attribute float aFade; varying vec2 vUv; varying float vFade;
void main() { vUv = aCell; vFade = aFade; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const BITS_FRAG = /* glsl */ `
uniform sampler2D uMap; varying vec2 vUv; varying float vFade; void main() { gl_FragColor = texture2D(uMap, vUv) * vFade; }`;

// ── the pieces ───────────────────────────────────────────────────────────────
const material = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, vertexShader = VERT) => {
  const m = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  m.forceSinglePass = true;
  return m;
};
const ordered = <M extends THREE.Object3D>(m: M, order: number, z = 0) => {
  m.renderOrder = order;
  m.position.z = z;
  m.frustumCulled = false;
  return m;
};

/** a length of thread through some points */
class Thread {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  length = 0;
  private pos: THREE.BufferAttribute;
  private lay: THREE.BufferAttribute;
  constructor(
    private n: number,
    private half: number,
    order: number,
    pale = 0,
  ) {
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage) as THREE.BufferAttribute;
    this.lay = new THREE.BufferAttribute(new Float32Array(n * 4), 2).setUsage(THREE.DynamicDrawUsage) as THREE.BufferAttribute;
    g.setAttribute("position", this.pos);
    g.setAttribute("aLay", this.lay);
    const index: number[] = [];
    for (let i = 0; i < n - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
    g.setIndex(index);
    this.mesh = ordered(new THREE.Mesh(g, material(THREAD_FRAG, { uUpto: { value: 1e9 }, uAlpha: { value: 1 }, uPale: { value: pale } }, THREAD_VERT)), order);
  }
  lie(at: (u: number) => XY) {
    const { n, half, pos, lay } = this;
    const P = pos.array as Float32Array;
    const L = lay.array as Float32Array;
    let along = 0;
    let [px, py] = at(0);
    for (let i = 0; i < n; i++) {
      const [x, y] = at(i / (n - 1));
      const [ax, ay] = i ? [px, py] : [x, y];
      const [bx, by] = i < n - 1 ? at((i + 1) / (n - 1)) : [x, y];
      const d = Math.hypot(bx - ax, by - ay) || 1;
      const nx = (-(by - ay) / d) * half;
      const ny = ((bx - ax) / d) * half;
      along += Math.hypot(x - px, y - py);
      P.set([x + nx, y + ny, 0, x - nx, y - ny, 0], i * 6);
      L.set([along, 1, along, -1], i * 4);
      [px, py] = [x, y];
    }
    this.length = along;
    pos.needsUpdate = lay.needsUpdate = true;
  }
}

/** the sheet, in three panels that fold over each other */
class Letter {
  readonly group = new THREE.Group();
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  readonly stitches: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  readonly stamp: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private pos: THREE.BufferAttribute;
  private shade: THREE.BufferAttribute;
  private static ROWS = 10;
  constructor(env: THREE.Texture, stamp: THREE.Texture, order: number) {
    const R = Letter.ROWS;
    const n = 3 * (R + 1) * 2;
    const uv: number[] = [];
    const back: number[] = [];
    const top: number[] = [];
    const index: number[] = [];
    // the middle first, then the one from below, then the one from above: the way they lie when it's folded
    for (let p = 0; p < 3; p++)
      for (let i = 0; i <= R; i++) {
        const d = i / R;
        const v = p === 0 ? mix(1 / 3, 2 / 3, d) : p === 1 ? (1 - d) / 3 : (2 + d) / 3;
        uv.push(0, v, 1, v);
        back.push(0, 1 - d, 1, 1 - d);
        top.push(p === 2 ? 1 : 0, p === 2 ? 1 : 0);
        const k = (p * (R + 1) + i) * 2;
        if (i < R) index.push(...(p === 1 ? [k, k + 2, k + 1, k + 1, k + 2, k + 3] : [k, k + 1, k + 2, k + 1, k + 3, k + 2]));
      }
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage) as THREE.BufferAttribute;
    this.shade = new THREE.BufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage) as THREE.BufferAttribute;
    g.setAttribute("position", this.pos);
    g.setAttribute("aShade", this.shade);
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute("aBack", new THREE.Float32BufferAttribute(back, 2));
    g.setAttribute("aTop", new THREE.Float32BufferAttribute(top, 1));
    g.setIndex(index);
    this.mesh = ordered(new THREE.Mesh(g, material(PAPER_FRAG, { uSheet: { value: null }, uEnvelope: { value: env }, uAlpha: { value: 1 } }, PAPER_VERT)), order);
    // the stitches round its edge, each laid as the needle passes
    const s = new THREE.BufferGeometry();
    const P: number[] = [];
    const L: number[] = [];
    const I: number[] = [];
    const N = 34;
    for (let i = 0; i < N; i++) {
      const [x, y] = Letter.edge((i + 0.2) / N);
      const [u, v] = Letter.edge((i + 0.78) / N);
      const d = Math.hypot(u - x, v - y);
      const nx = (-(v - y) / d) * 0.95;
      const ny = ((u - x) / d) * 0.95;
      const k = P.length / 3;
      P.push(x + nx, y + ny, 0.5, x - nx, y - ny, 0.5, u + nx, v + ny, 0.5, u - nx, v - ny, 0.5);
      for (const w of [1, -1, 1, -1]) L.push(i / N, w);
      I.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
    }
    s.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
    s.setAttribute("aLay", new THREE.Float32BufferAttribute(L, 2));
    s.setIndex(I);
    this.stitches = ordered(new THREE.Mesh(s, material(THREAD_FRAG, { uUpto: { value: -1 }, uAlpha: { value: 1 }, uPale: { value: 0 } }, THREAD_VERT)), order + 0.1);
    this.stamp = ordered(new THREE.Mesh(new THREE.PlaneGeometry(62, 18.2), material(PICTURE, { uMap: { value: stamp }, uAlpha: { value: 0 }, uShow: { value: 2 }, uGrain: { value: null } })), order + 0.2, 1);
    this.group.add(this.mesh, this.stitches, this.stamp);
  }
  /** round the edge of the folded letter, from its bottom right-hand corner, along the bottom, and back to it */
  static edge(s: number): XY {
    const w = LETTER_W - 7;
    const h = LETTER_H - 7;
    let d = clamp(s, 0, 1) * 2 * (w + h);
    if (d < w) return [w / 2 - d, -h / 2];
    if ((d -= w) < h) return [-w / 2, -h / 2 + d];
    if ((d -= h) < w) return [-w / 2 + d, h / 2];
    return [w / 2, h / 2 - (d - w)];
  }
  /** its size, and how far each flap is over: 0 flat, 1 shut */
  shape(w: number, h: number, low: number, high: number, order: number) {
    const R = Letter.ROWS;
    const P = this.pos.array as Float32Array;
    const S = this.shade.array as Float32Array;
    for (let p = 0; p < 3; p++) {
      const f = p === 1 ? low : high;
      let y = p === 0 ? -h / 2 : p === 1 ? -h / 2 : h / 2;
      let z = 0;
      for (let i = 0; i <= R; i++) {
        const d = i / R;
        // bent along its length as it goes over, as paper is
        const a = p === 0 ? 0 : Math.PI * f + Math.sin(Math.PI * f) * (0.5 - d) * 1.5;
        if (i && p === 0) y += h / R;
        else if (i) {
          y += (p === 1 ? -1 : 1) * Math.cos(a) * (h / R);
          z += Math.sin(a) * (h / R);
        }
        const k = (p * (R + 1) + i) * 2;
        P.set([-w / 2, y, z, w / 2, y, z], k * 3);
        S[k] = S[k + 1] = 1 - 0.17 * Math.abs(Math.sin(a)) * (p === 1 ? 1.2 : 0.8) - (p === 0 ? 0.05 * low : 0);
      }
    }
    this.pos.needsUpdate = this.shade.needsUpdate = true;
    this.mesh.renderOrder = order;
    this.stitches.renderOrder = order + 0.1;
    this.stamp.renderOrder = order + 0.2;
  }
}

/** scraps, dust and snips of thread, thrown and left to fall */
class Bits {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private all: { x: number; y: number; vx: number; vy: number; g: number; a: number; w: number; size: number; grow: number; age: number; life: number; kind: number }[] = [];
  private pos: THREE.BufferAttribute;
  private cell: THREE.BufferAttribute;
  private fade: THREE.BufferAttribute;
  static MAX = 120;
  constructor(map: THREE.Texture, order: number) {
    const n = Bits.MAX * 4;
    const dyn = (size: number) => new THREE.BufferAttribute(new Float32Array(n * size), size).setUsage(THREE.DynamicDrawUsage) as THREE.BufferAttribute;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", (this.pos = dyn(3)));
    g.setAttribute("aCell", (this.cell = dyn(2)));
    g.setAttribute("aFade", (this.fade = dyn(1)));
    const index: number[] = [];
    for (let i = 0; i < Bits.MAX; i++) index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
    g.setIndex(index);
    this.mesh = ordered(new THREE.Mesh(g, material(BITS_FRAG, { uMap: { value: map } }, BITS_VERT)), order);
  }
  clear() {
    this.all.length = 0;
  }
  /** kind: 0 paper, 1 an error's, 2 dust, 3 thread */
  toss(n: number, kind: number, x: number, y: number, spread: number, up: number, size: number, drift = 0) {
    for (let i = 0; i < n && this.all.length < Bits.MAX; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = spread * (0.35 + Math.random() * 0.65);
      const dust = kind === 2;
      this.all.push({
        x: x + Math.cos(a) * 6,
        y: y + Math.sin(a) * (dust ? 2 : 6),
        vx: Math.cos(a) * v + drift,
        vy: Math.sin(a) * v * 0.6 + up * (0.6 + Math.random() * 0.6),
        g: dust ? -8 : 620,
        a: Math.random() * 6,
        w: (Math.random() - 0.5) * (dust ? 2 : 14),
        size: size * (0.7 + Math.random() * 0.6),
        grow: dust ? 26 : 0,
        age: 0,
        life: dust ? 0.6 + Math.random() * 0.3 : 0.7 + Math.random() * 0.5,
        kind,
      });
    }
  }
  step(dt: number) {
    const P = this.pos.array as Float32Array;
    const C = this.cell.array as Float32Array;
    const F = this.fade.array as Float32Array;
    this.all = this.all.filter((b) => (b.age += dt) < b.life);
    this.all.forEach((b, i) => {
      const drag = Math.exp(-dt * (b.kind === 2 ? 3.4 : 1.1));
      b.vx *= drag;
      b.vy = b.vy * drag - b.g * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.a += b.w * dt;
      const r = (b.size + b.grow * b.age) / 2;
      const c = Math.cos(b.a) * r;
      const s = Math.sin(b.a) * r;
      P.set([b.x - c + s, b.y - s - c, 0, b.x + c + s, b.y + s - c, 0, b.x - c - s, b.y - s + c, 0, b.x + c - s, b.y + s + c, 0], i * 12);
      const u = b.kind / 4;
      C.set([u, 0, u + 0.25, 0, u, 1, u + 0.25, 1], i * 8);
      F.fill((b.kind === 2 ? 0.8 : 1) * (1 - smooth(0.55, 1, b.age / b.life)) * smooth(0, 0.06, b.age), i * 4, i * 4 + 4);
    });
    this.mesh.geometry.setDrawRange(0, this.all.length * 6);
    this.pos.needsUpdate = this.cell.needsUpdate = this.fade.needsUpdate = true;
  }
}

/** the bow, from the box's right side, across its front and tied there (from the box's foot, on its middle) */
const BOW: XY[] = [
  [6, 2], [40, 14], [62, 52], [58, 100], [45, 119], [20, 113], [-8, 109], [-30, 107], [-44, 108], [-30, 107], [-6, 110],
  [6, 112], [-14, 128], [-34, 132], [-40, 118], [-24, 106], [4, 111], [24, 128], [46, 134], [50, 120], [32, 108], [8, 110],
  [-2, 98], [-12, 84], [-22, 72],
]; // prettier-ignore
function along(pts: XY[], u: number): XY {
  const k = clamp(u, 0, 0.99999) * (pts.length - 1);
  const i = Math.floor(k);
  const t = k - i;
  const p = (j: number) => pts[clamp(j, 0, pts.length - 1)];
  const f = (d: 0 | 1) => {
    const [a, b, c, e] = [p(i - 1)[d], p(i)[d], p(i + 1)[d], p(i + 2)[d]];
    return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - e) * t * t + (3 * b - a - 3 * c + e) * t * t * t);
  };
  return [f(0), f(1)];
}

/** hurry.on: it's wanted now */
export async function createPost(hurry: { on: boolean } = { on: false }): Promise<Post> {

  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production"; // asking stalls the page while they compile
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.className = "pl-gl";
  const css = getComputedStyle(document.documentElement);
  const face = (v: string, or: string) => css.getPropertyValue(v).trim() || or;
  const faces: draw.Faces = { hand: face("--font-hand", "cursive"), mono: face("--font-mono", "monospace"), read: face("--font-read", "Georgia, serif"), display: face("--font-display", "Georgia, serif") };
  await Promise.all([`17px ${faces.read}`, `15px ${faces.hand}`, `14px ${faces.mono}`, `700 14px ${faces.mono}`].map((f) => document.fonts.load(f))).catch(() => {});

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 10, 6000);
  const trash: { dispose(): void }[] = [];

  // ── pictures ───────────────────────────────────────────────────────────────
  const texture = (image: TexImageSource) => {
    const t = new THREE.Texture(image as HTMLImageElement);
    t.colorSpace = THREE.NoColorSpace;
    t.premultiplyAlpha = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.anisotropy = 4;
    t.needsUpdate = true;
    trash.push(t);
    return t;
  };
  const paper = grain();
  trash.push(paper);
  const picture = (map: THREE.Texture, alpha = 1) =>
    material(PICTURE, { uMap: { value: map }, uAlpha: { value: alpha }, uShow: { value: 1.2 }, uGrain: { value: paper } });
  const load = async (name: string) => {
    const img = new Image();
    img.src = `/contact/cast/${name}.webp`;
    await img.decode();
    return texture(img);
  };
  /** a flat picture, its (ax, ay) at the mesh's own position: 0, 0 is bottom left */
  const card = (p: draw.Picture, order: number, z: number, ax: number, ay: number, alpha = 1) => {
    const g = new THREE.PlaneGeometry(p.w, p.h);
    g.translate((0.5 - ax) * p.w, (0.5 - ay) * p.h, 0);
    const m = ordered(new THREE.Mesh(g, picture(texture(p.canvas), alpha)), order, z);
    scene.add(m);
    return m;
  };
  const [tTailor, tCoder, tBox, tMan, tLeg, tShaded, tLantern] = await Promise.all(["tailor", "coder", "postbox", "postman", "leg", "leg-far", "lantern"].map(load));
  // drawn a few at a time, between frames: whoever's writing the letter shouldn't feel it
  // (once it's sent there's no one to disturb, and no time to lose)
  const breathe = () => (hurry.on ? null : new Promise<void>((r) => ("requestIdleCallback" in window ? requestIdleCallback(() => r(), { timeout: 60 }) : setTimeout(r, 8))));

  // ── the country ────────────────────────────────────────────────────────────
  type Card = ReturnType<typeof card>;
  const country: Card[] = [];
  /** a strip that never ends: enough of it to fill the view, moved along with the camera */
  const strips: { w: number; of: Card[] }[] = [];
  const strip = (p: draw.Picture[], n: number, order: number, z: number, y: number, ay: number, alpha: number) => {
    const maps = p.map((q) => card(q, order, z, 0, ay, alpha));
    const of = Array.from({ length: n }, (_, i) => {
      const base = maps[i % maps.length];
      const m = i < maps.length ? base : ordered(new THREE.Mesh(base.geometry, base.material), order, z);
      m.position.y = y;
      scene.add(m);
      return m;
    });
    country.push(...maps);
    strips.push({ w: p[0].w, of });
  };
  const disc = card(draw.sun(), 0, -1100, 0.5, 0.5, 0.95);
  disc.scale.setScalar(1.55);
  const clouds = [3, 12, 17].map((s, i) => Object.assign(card(draw.cloud(s), 1, -900, 0.5, 0.5, 0.95), { at: [-700, 120, 900][i], up: [330, 390, 300][i] }));
  clouds.forEach((c, i) => c.scale.setScalar([1.5, 1.15, 1.8][i]));
  await breathe();
  strip([draw.farSide()], 3, 2, -620, 0, 1 - 196 / 230, 0.95);
  await breathe();
  strip([draw.pole(false), draw.pole(true)], 6, 4, -90, -4, 0, 0.62);
  await breathe();
  strip([draw.road()], 3, 6, 0, 0, 1 - 30 / 86, 1);
  await breathe();
  const kinds: Card[] = [];
  for (const [seed, lean] of [[7, 0.9], [15, -0.7], [28, 0.3]]) {
    kinds.push(card(draw.palm(seed, lean), 3, -200, 0.5, 0, 0.62));
    await breathe();
  }
  const palms = Array.from({ length: 9 }, (_, i) => {
    const base = kinds[i % 3];
    const m = i < 3 ? base : ordered(new THREE.Mesh(base.geometry, base.material), 3, -200);
    scene.add(m);
    return m;
  });
  const washing = card(draw.washing(), 5, -50, 0.5, 0, 0.8);
  washing.position.set(-300, -2, -50);
  country.push(...kinds, washing, disc, ...clouds);
  const route = ordered(new THREE.Mesh(new THREE.PlaneGeometry(2600, 4.8), material(ROUTE_FRAG, { uFrom: { value: 0 }, uTo: { value: 0 }, uAlpha: { value: 1 } })), 8);
  route.position.y = -3;
  scene.add(route);
  await breathe();

  // ── the cast ───────────────────────────────────────────────────────────────
  const tb = tailorBends();
  const tailor = new Puppet(picture(tTailor), [0, 0, TAILOR.w, TAILOR.h], [430, 1190], 0.2, [tb.hand, tb.head, tb.chest], 24);
  tailor.mesh.position.set(...BENCH, 0);
  ordered(tailor.mesh, 12);
  const cb = coderBends();
  const coder = new Puppet(picture(tCoder), [0, 0, CODER.w, CODER.h], [620, 1200], 0.235, [...cb.taps, cb.left, cb.right, cb.head, cb.chest], 26);
  coder.mesh.position.set(572, -44, 0);
  ordered(coder.mesh, 40, 40);
  const MAN = 0.2;
  const [farB, nearB] = [legBends(), legBends()];
  const legs = [farB, nearB].map((b, i) => new Puppet(picture(i ? tLeg : tShaded), LEG_BOX, HIP, MAN, legOrder(b), 20));
  legs.forEach((l, i) => ordered(l.mesh, 20 + i));
  const bb = bodyBends();
  const man = new Puppet(picture(tMan), BODY_BOX, HIP, MAN, [bb.bag, bb.arm, bb.head, bb.lean], 28);
  ordered(man.mesh, 24);
  const lantern = new Puppet(picture(tLantern), LANTERN_BOX, RING, MAN, [], 180);
  ordered(lantern.mesh, 23);
  const shine = card(draw.glow(), 22, 0, 0.5, 0.5, 0);
  const under = card(draw.shade(), 7, 0, 0.5, 0.5, 0.75);
  const box = new Puppet(picture(tBox), [0, 0, 450, 1200], [225, 1190], 0.225, [], 120);
  ordered(box.mesh, 10);
  const boxShade = card(draw.shade(), 7, 0, 0.5, 0.5, 0.8);
  boxShade.scale.set(1.25, 1, 1);
  scene.add(tailor.mesh, coder.mesh, legs[0].mesh, legs[1].mesh, man.mesh, lantern.mesh, box.mesh);
  const cast = [tailor.mesh, coder.mesh];
  const running = [legs[0].mesh, legs[1].mesh, man.mesh, lantern.mesh, shine, under];
  const { far: strideLength, ride } = gait();
  const standing = Math.max(reach(STAND[0])[1], reach(STAND[1])[1]);
  await breathe();

  // ── the letter, the thread, the errors ─────────────────────────────────────
  const letter = new Letter(texture(draw.envelope(faces).canvas), texture(draw.returned(faces).canvas), 30);
  scene.add(letter.group);
  const lead = new Thread(40, 1.25, 31);
  // the bow has a pale edge, or it wouldn't show on the box
  const bow = [new Thread(180, 3.6, 30.8, 1), new Thread(180, 2.1, 31)];
  bow.forEach((b) => b.lie((u) => along(BOW, u)));
  const pin = card(draw.needle(), 32, 0, 0.86, 0.5);
  const bits = new Bits(texture(draw.bits().canvas), 33);
  scene.add(lead.mesh, ...bow.map((b) => b.mesh), bits.mesh);
  const slabs = draw.ERRORS.map((text, i) => {
    const p = draw.slab(text, faces);
    const map = texture(p.canvas);
    const halves = [-1, 1].map((side) => {
      const m = ordered(
        new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.h), material(TORN, { uMap: { value: map }, uAlpha: { value: 0 }, uSide: { value: side }, uTorn: { value: 0 }, uSeed: { value: i * 0.31 }, uWide: { value: p.w } })),
        27 - i * 0.1,
      );
      scene.add(m);
      return m;
    });
    return { halves, w: p.w, x: ERRS + [-10, 12, -16, 4][i], y: draw.SLAB * (3 - i) + draw.SLAB / 2 + 1, r: [-0.045, 0.03, -0.022, 0.012][i], hit: false };
  });
  // last of all, the country runs off into the paper at either side
  const edge = material("varying vec2 vUv; void main() { gl_FragColor = vec4(0., 0., 0., smoothstep(0., .055, min(vUv.x, 1. - vUv.x))); }", {}, "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy * 2., 0., 1.); }");
  edge.blendSrc = THREE.ZeroFactor;
  edge.blendDst = THREE.SrcAlphaFactor;
  scene.add(ordered(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), edge), 99));
  const typed = draw.terminal(faces);
  const term = ordered(
    new THREE.Mesh(
      new THREE.PlaneGeometry(typed.w, typed.h),
      material(
        /* glsl */ `
uniform sampler2D uMap; uniform float uAlpha, uTyped[5], uCaret; varying vec2 vUv;
void main() {
  vec2 p = vec2(vUv.x * ${draw.TERM.w.toFixed(1)}, (1. - vUv.y) * ${draw.TERM.h.toFixed(1)});
  vec4 c = texture2D(uMap, vUv);
  float row = floor((p.y - ${(draw.TERM.top - 7).toFixed(1)}) / ${draw.TERM.line.toFixed(1)});
  float col = (p.x - ${draw.TERM.left.toFixed(1)}) / ${draw.TERM.char.toFixed(1)};
  vec4 night = vec4(.165, .039, .071, 1.);
  if (row >= 0. && row < 5. && p.x > 9. && p.x < ${(draw.TERM.w - 9).toFixed(1)}) {
    float n = 0.; float on = 0.;
    for (int i = 0; i < 5; i++) { if (float(i) == row) n = floor(uTyped[i]); if (uTyped[i] > 0.) on = float(i); }
    if (col > n) c = night;
    float y = fract((p.y - ${(draw.TERM.top - 7).toFixed(1)}) / ${draw.TERM.line.toFixed(1)});
    if (row == on && col > n + .12 && col < n + .95 && y > .16 && y < .92) c = mix(night, vec4(.949, .769, .796, 1.), uCaret);
  }
  gl_FragColor = c * uAlpha;
}`,
        { uMap: { value: texture(typed.canvas) }, uAlpha: { value: 0 }, uTyped: { value: [0, 0, 0, 0, 0] }, uCaret: { value: 1 } },
      ),
    ),
    36,
  );
  scene.add(term);
  await breathe();

  // ── the play ───────────────────────────────────────────────────────────────
  let W = 1;
  let H = 1;
  let ratio = Math.min(2, window.devicePixelRatio || 1);
  let show: Play | null = null;
  let t = 0;
  let raf = 0;
  let last = 0;
  let held = 0;
  let heard = 0;
  let skidded = false;
  let act = 0;
  let hits = 0;
  let said: boolean | null = null;
  /** when he knows where he's going: the answer's in, and he's run a while */
  let settled = 0;
  let refused = false;
  let ended = false;
  let settledX = 0;
  let boxAt = Infinity;
  /** when the letter leaves the bag, and when it lands */
  let leaves = Infinity;
  let lands = Infinity;
  let leftFrom: XY = [0, 0];
  const run = { x: 0, v: 0, p: 0, foot: 0, sway: 0, swing: 0 };
  let turned: XY = [0, 0]; // the lantern: how far, how fast
  const eye = { x: 0, y: 0, h: 1, vx: 0, vy: 0, vh: 0 };
  let pace = { n: 0, ms: 0 };
  let pinWas: XY = [0, 0];
  let pinTurn = 0;

  // the bow's laid by the needle: how much thread has gone by, at each point on its way
  const laid = (() => {
    const n = 200;
    let sum = 0;
    let p = along(BOW, 0);
    return Array.from({ length: n + 1 }, (_, i) => {
      const q = along(BOW, i / n);
      sum += Math.hypot(q[0] - p[0], q[1] - p[1]);
      p = q;
      return sum;
    });
  })();
  const bowAt = (u: number) => {
    const k = clamp(u) * 200;
    const i = Math.min(199, Math.floor(k));
    return mix(laid[i], laid[i + 1], k - i) - (u < 1 ? 14 : -5);
  };

  const size = () => {
    const host = canvas.parentElement;
    if (!host) return;
    W = Math.max(1, host.clientWidth);
    H = Math.max(1, host.clientHeight);
    renderer.setPixelRatio(ratio);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(() => {
    size();
    if (show) view();
  });

  /** the letter's own place on the page, in the scene, wherever the camera is */
  const onPage = (r: Rect) => {
    const u = eye.h / H;
    return { x: eye.x + (r.x + r.w / 2 - W / 2) * u, y: eye.y - (r.y + r.h / 2 - H / 2) * u, w: r.w * u, h: r.h * u };
  };

  /** where the camera would like to be: the middle, how much it sees from top to bottom, and at least how wide */
  function wants(): [x: number, y: number, h: number, w: number] {
    const slim = W / H < 1.9;
    if (t < 2.42) return [mix(36, 56, span(t, [0.6, 2.4])), 124, mix(272, 250, span(t, [0.8, 2.3])), slim ? 300 : 0];
    if (t < START + 0.42) return slim ? [764, 160, 282, 512] : [712, 128, 282, 0];
    if (settled && !refused) return slim ? [boxAt - 88, 198, 416, 0] : [boxAt - 128, 138, 302, 0];
    return [run.x + (slim ? 18 : 60) + run.v * (slim ? 0.03 : 0.08), slim ? 140 : 130, 288, slim ? 330 : 0];
  }
  const spring = (at: "x" | "y" | "h", v: "vx" | "vy" | "vh", to: number, feed: number, k: number, dt: number) => {
    // critically damped: it's there as soon as it can be without going past
    const d = eye[at] - to + feed * dt; // from where it was going when the step began
    const e = Math.exp(-k * dt);
    const w = eye[v] - feed + k * d;
    eye[at] = to + (d + w * dt) * e;
    eye[v] = feed + (eye[v] - feed - k * w * dt) * e;
  };

  /** what's still to be heard, once it's known how it ends */
  const after: [at: number, cue: Cue, how: number][] = [];
  const sound = (cue: Cue, how = 1, x = letter.group.position.x) => show?.onSound?.(cue, how, ((x - eye.x) / ((eye.h * W) / H / 2)) * 0.6);
  const tell = (a: number) => {
    if (a > act) show?.onAct((act = a));
  };

  function reset(p: Play) {
    show = p;
    t = act = hits = settled = held = heard = 0;
    skidded = false;
    after.length = 0;
    p.onOutside?.(0);
    said = null;
    refused = ended = false;
    boxAt = leaves = lands = Infinity;
    Object.assign(run, { x: 240, v: SPEED, p: 0.3, foot: 0, sway: 0, swing: 0 });
    turned = [0, 0];
    pace = { n: 0, ms: 0 };
    bits.clear();
    slabs.forEach((s) => (s.hit = false));
    size();
    const [x, y, h, w] = wants();
    Object.assign(eye, { x: x - 14, y, h: Math.max(h, w / (W / H)) * 1.06, vx: 0, vy: 0, vh: 0 });
    const old = letter.mesh.material.uniforms.uSheet.value as THREE.Texture | null;
    if (old) trash.splice(trash.indexOf(old), 1)[0].dispose();
    const sheet = texture(draw.sheetOf(p.words, p.from.w, p.from.h, faces).canvas);
    renderer.initTexture(sheet);
    letter.mesh.material.uniforms.uSheet.value = sheet;
    pinTurn = 0;
    tell(1);
  }

  /** the needle's point */
  function pinAt(): XY {
    if (t < SEW[1]) {
      const s = sewn();
      const [x, y] = Letter.edge(s);
      const i = t < SEW[0] ? 1 - span(t, [SEW[0] - 0.5, SEW[0]]) : 0;
      const g = letter.group;
      const out = 1.6 * wave(s * 17);
      const k = g.scale.x;
      return [g.position.x + (x + (Math.abs(x) > 30 ? out : 0)) * k + i * 90, g.position.y + (y + (Math.abs(x) > 30 ? 0 : out)) * k - i * 70];
    }
    const from: XY = [SEWN[0] + ((LETTER_W - 7) / 2) * 1.5, SEWN[1] - ((LETTER_H - 7) / 2) * 1.5];
    const u = clamp((t - SEW[1]) / 0.42);
    if (u < 1) {
      const e = io(u);
      const b = [from[0] + 14, 40];
      return [(1 - e) ** 2 * from[0] + 2 * e * (1 - e) * b[0] + e * e * DOWN, (1 - e) ** 2 * from[1] + 2 * e * (1 - e) * b[1] + e * e * -3];
    }
    const on = span(t, [CLEAR - 0.05, CATCH[1] + 0.2]);
    const x = mix(mix(DOWN, HELD, span(t, [SEW[1] + 0.4, HOP[1] + 0.02], io)), run.x + SHORT + 4, on);
    if (settled && !refused && t > leaves) {
      const [bx, by] = along(BOW, tying());
      return [boxAt + bx, by];
    }
    const still = smooth(HOP[1] - 0.1, HOP[1], t) * (1 - smooth(CLEAR - 0.1, CLEAR + 0.1, t));
    return [x + still * wave(t * 9) * 1.2, -3 + 4.6 * Math.sin(x * 0.149) * (1 - still * 0.6)];
  }
  /** how far round the letter he's sewn: quick on the pull, slow as the needle goes in */
  const sewn = () => {
    const u = clamp((t - SEW[0]) / (SEW[1] - SEW[0]));
    return u - (Math.sin(u * PULLS * Math.PI * 2) / (PULLS * Math.PI * 2)) * 0.8;
  };
  const tying = () => clamp((t - lands + 0.42) / 1.25) ** 0.85;

  function step(dt: number) {
    t += dt;
    if (!show) return;
    const { from } = show;
    for (; heard < HEARD.length && HEARD[heard][0] <= t; heard++) {
      const [, cue, how, x] = HEARD[heard];
      sound(cue, how, Number.isNaN(x) ? undefined : x);
    }
    while (after.length && after[0][0] <= t) {
      const [, cue, how] = after.shift()!;
      sound(cue, how);
    }

    // ── the acts ─────────────────────────────────────────────────────────────
    if (t > HOP[0]) tell(2);
    if (t > START + 0.2 && act < 3) {
      tell(3);
      show.onOutside?.(1);
    }
    if (said !== null && !settled && t > RUN_ON) {
      settled = t;
      refused = !said;
      // the box is just out of sight, ahead
      boxAt = refused ? Infinity : Math.max(eye.x + (eye.h * W) / H / 2 + 90, run.x + SHORT + BRAKE + 40);
      if (refused) show.onRefused();
    }

    // ── him, running ─────────────────────────────────────────────────────────
    const goal = refused ? settledX + 330 : boxAt - SHORT;
    if (t > START) {
      const left = settled ? goal - run.x : Infinity;
      const v = left > BRAKE ? SPEED : SPEED * Math.max(0, left / BRAKE) ** 0.62;
      const slowing = (run.v - v) / Math.max(dt, 1e-3);
      run.v = v;
      run.x += Math.min(v * dt, Math.max(0, left));
      if (!settled) settledX = run.x;
      run.p += (v * dt) / (strideLength * MAN);
      run.sway = mix(run.sway, clamp(slowing / 900), 1 - Math.exp(-dt * 7));
      if (settled && leaves === Infinity && left < 74) {
        leaves = t;
        lands = t + (refused ? 0.55 : 0.62);
        leftFrom = [letter.group.position.x, letter.group.position.y];
        if (!refused) tell(4);
        const then = (d: number, cue: Cue, how = 1) => after.push([lands + d, cue, how]);
        sound("hop", 0.7);
        if (refused) {
          then(0.12, "stamp");
          then(0.62, "glide");
          then(0.98, "fold", 0.7);
          then(1.3, "fold", 0.8);
        } else {
          then(-0.36, "tie");
          then(0, "slot");
          then(0.8, "done");
        }
      }
      if (settled && !skidded && left < BRAKE * 0.62) {
        skidded = true;
        sound("skid", 1, run.x);
        show.onOutside?.(0);
      }
    }
    const going = clamp(run.v / SPEED);
    const q = smooth(0.42, 0.04, going); // from running to standing
    const beat = run.p * Math.PI * 4;
    const rest = Math.sin(t * 2.1);
    setLeg(nearB, blend(stride(run.p), STAND[0], q));
    setLeg(farB, blend(stride(run.p + 0.5), STAND[1], q));
    const hip = mix(ride(run.p), standing, q) * MAN + q * rest * 0.35;
    // he runs bent forward; when he stops he straightens up, and his arm and his eyes come down with it
    bb.lean.a = nearB.waist.a = farB.waist.a = mix(0.035 * Math.sin(beat + 0.6), -0.36 + 0.006 * rest, q) - run.sway * 0.15 * (1 - q);
    bb.bag.a = 0.06 * Math.sin(beat - 0.9) * (1 - q) - run.sway * 0.13 + q * 0.14;
    bb.bag.dy = 7 * Math.sin(beat - 0.5) * (1 - q);
    bb.arm.a = -0.055 * Math.sin(beat - 0.3) * (1 - q) + q * 0.34 + run.sway * 0.1;
    bb.head.a = -0.028 * Math.sin(beat + 0.4) * (1 - q) + q * 0.24;
    for (const m of [man, ...legs]) m.mesh.position.set(run.x, hip, 0);
    legs[0].mesh.position.x += SPREAD[1] * MAN;
    legs[1].mesh.position.x += SPREAD[0] * MAN;
    for (const l of legs) l.pose();
    man.pose();
    const [lx, ly] = man.where(...RING);
    lantern.mesh.position.set(lx, ly, 0);
    // it hangs: pushed by his step, thrown forward when he pulls up
    const push = 9 * Math.sin(beat - 0.8) * going - 3 * going + run.sway * 46;
    turned[1] += (-52 * turned[0] - 2.6 * turned[1] + push) * dt;
    turned[0] += turned[1] * dt;
    lantern.mesh.rotation.z = turned[0];
    const [gx, gy] = [lx + Math.sin(turned[0]) * 40, ly - Math.cos(turned[0]) * 40];
    shine.position.set(gx, gy, 0);
    shine.material.uniforms.uAlpha.value = 0.62 + 0.1 * Math.sin(t * 5.3) * Math.sin(t * 3.1);
    under.position.set(run.x + 4, -6, 0);
    under.scale.x = 1.35 - (hip - standing * MAN) * 0.012;
    const foot = Math.floor(run.p * 2);
    if (foot !== run.foot && going > 0.25) {
      bits.toss(3, 2, run.x + 30, 3, 30, 16, 9, run.v * 0.12);
      // heard coming before he's seen
      const off = Math.abs(run.x - eye.x) / ((eye.h * W) / H / 2);
      sound("step", (0.4 + 0.6 * going) * (1 - 0.75 * smooth(0.8, 1.9, off)), run.x);
    }
    run.foot = foot;
    for (const m of running) m.visible = t > START;

    // ── the tailor ───────────────────────────────────────────────────────────
    const at = clamp((t - SEW[0]) / (SEW[1] - SEW[0]));
    const pull = at > 0 && at < 1 ? 0.5 - 0.5 * Math.cos(at * PULLS * Math.PI * 2 - 0.5) : 0;
    const sewing = smooth(SEW[0] - 0.2, SEW[0] + 0.1, t) * (1 - smooth(SEW[1] - 0.05, SEW[1] + 0.3, t));
    tb.hand.a = -0.33 * pull * sewing;
    tb.head.a = 0.05 * smooth(0.5, 1.2, t) - 0.055 * pull * sewing + 0.012 * Math.sin(t * 1.7) - 0.07 * smooth(SEW[1], SEW[1] + 0.5, t);
    tb.head.dy = -3 * pull * sewing;
    tb.chest.dy = -2.5 * Math.sin(t * 1.9) - 3 * pull * sewing;
    if (eye.x < 700) tailor.pose();

    // ── the coder ────────────────────────────────────────────────────────────
    const typing = smooth(TYPE - 0.25, TYPE, t) * (1 - smooth(CLEAR + 0.2, CLEAR + 0.45, t));
    cb.taps.forEach((b, i) => {
      b.dy = -17 * typing * Math.max(0, wave(t * [5.3, 6.1, 5.7, 6.6][i] + i * 0.31));
    });
    cb.left.dy = -5 * typing * (0.5 + 0.5 * wave(t * 2.7));
    cb.right.dy = -5 * typing * (0.5 + 0.5 * wave(t * 3.1 + 0.4));
    cb.left.dx = 6 * typing * Math.sin(t * 5.1);
    cb.right.dx = 7 * typing * Math.sin(t * 4.3 + 1);
    const pleased = smooth(CLEAR, CLEAR + 0.5, t);
    cb.head.a = 0.014 * Math.sin(t * 1.6) + 0.02 * typing * wave(t * 2.7) - 0.05 * pleased + 0.045 * smooth(HOP[0], TYPE, t);
    cb.head.dy = 2 * typing * wave(t * 5.4) - 4 * pleased;
    cb.chest.dy = -3 * Math.sin(t * 1.8);
    if (t > 1.6 && eye.x < 1500) coder.pose();

    // ── the errors ───────────────────────────────────────────────────────────
    slabs.forEach((s, i) => {
      const fallAt = FALL + (3 - i) * 0.1;
      const f = clamp((t - fallAt) / 0.42);
      const b = clamp((t - fallAt - 0.42) / 0.3);
      const drop = 250 * (1 - f * f) + (f >= 1 ? 9 * 4 * b * (1 - b) : 0);
      const hitAt = TYPE + EACH * i + HIT;
      const since = t - hitAt;
      const swell = 1 + 0.05 * smooth(-0.07, 0, since);
      s.halves.forEach((m, k) => {
        const side = k ? 1 : -1;
        const u = m.material.uniforms;
        const go = Math.max(0, since);
        m.position.set(s.x + side * go * (k ? 215 : 170), s.y + drop + (k ? 215 : 265) * go - 520 * go * go, 0);
        m.rotation.z = mix(s.r + 0.24, s.r, f) - side * go * (2.1 + i * 0.35);
        m.scale.setScalar(swell);
        u.uTorn.value = since > 0 ? 1 : 0;
        u.uAlpha.value = smooth(0, 0.25, f) * (1 - smooth(0.42, 0.72, since));
      });
      if (since > 0 && !s.hit) {
        s.hit = true;
        bits.toss(7, 1, s.x, s.y, 190, 130, 11);
        bits.toss(4, 0, s.x, s.y, 170, 150, 9);
        show?.onHits((hits = Math.max(hits, i + 1)));
      }
    });
    const up = span(t, [TYPE - 0.42, TYPE - 0.05]) * (1 - span(t, [START + 0.3, START + 0.75]));
    term.position.set(ERRS + 2, 203 + 14 * (up - 1) + 1.2 * Math.sin(t * 1.4), 0);
    term.scale.setScalar(0.9 + 0.1 * up);
    term.material.uniforms.uAlpha.value = up;
    const line = term.material.uniforms.uTyped.value as number[];
    typed.chars.forEach((n, i) => (line[i] = i < 4 ? n * clamp((t - TYPE - EACH * i) / (HIT - 0.04)) : n * clamp((t - CLEAR - 0.02) / 0.2)));
    term.material.uniforms.uCaret.value = smooth(-0.2, 0.2, wave(t * 1.8));

    // ── the camera ───────────────────────────────────────────────────────────
    const [cx, cy, ch, cw] = wants();
    const fast = t < START + 0.42 ? 0 : run.v;
    const k = t < START + 0.42 ? 4.4 : settled && !refused ? 3 : 4.2;
    spring("x", "vx", cx, settled && !refused ? 0 : fast, k, dt);
    spring("y", "vy", cy, 0, 3.4, dt);
    spring("h", "vh", Math.max(ch, cw / (W / H)), 0, 3.2, dt);

    // ── the letter ───────────────────────────────────────────────────────────
    const g = letter.group;
    let order = 30;
    let shape: [number, number, number, number] = [LETTER_W, LETTER_H, 1, 1];
    let scale = 1.5;
    let [x, y] = SEWN;
    let [rx, ry, rz] = [0, 0, 0];
    let alpha = 1;
    const home = (e: number, turnBack: boolean) => {
      // between the page and the letter's size: off the paper, over in thirds, and away
      const p = onPage(from);
      const d = smooth(0.05, 0.8, e);
      const fold = turnBack ? e : 0;
      shape = [mix(p.w, LETTER_W * scale, d) / scale, mix(p.h / 3, LETTER_H * scale, d) / scale, fold, fold];
      return p;
    };
    if (t < FLY[1]) {
      const e = span(t, FLY);
      const p = home(e, false);
      shape[2] = span(t, [FOLD[0], FOLD[0] + 0.52], io);
      shape[3] = span(t, [FOLD[0] + 0.26, FOLD[1]], io);
      x = mix(p.x, x, e);
      y = mix(p.y, y, e) + 12 * Math.sin(Math.PI * e);
      const lift = Math.sin(Math.PI * clamp(t / FLY[1]));
      rx = -0.42 * lift;
      ry = 0.3 * Math.sin(Math.PI * 2 * e) * lift;
      rz = -0.13 * Math.sin(Math.PI * e);
    } else if (t < HOP[0]) {
      // it's tugged each time he pulls
      y += 1.6 * Math.sin(t * 2.6) + 1.8 * pull * sewing;
      x -= 2.4 * pull * sewing;
      rz = 0.02 * Math.sin(t * 2.2) + 0.03 * pull * sewing;
      const tight = clamp((t - SEW[1]) / (HOP[0] - SEW[1] + 0.12));
      scale *= 1 - 0.1 * Math.sin(Math.PI * tight);
    } else if (t < CATCH[0]) {
      const e = clamp((t - HOP[0]) / (HOP[1] - HOP[0]));
      const s = io(e);
      x = mix(x, WAITS[0], s);
      y = mix(y, WAITS[1], s) + 118 * 4 * s * (1 - s) * 0.55;
      scale = mix(1.5, 1, s) + 0.45 * Math.sin(Math.PI * s);
      order = e < 1 ? 42 : 30;
      rz = -Math.PI * 2 * soft(e);
      ry = 0.6 * Math.sin(Math.PI * e);
      // it waits, bobbing; and gathers itself as he comes
      const idle = smooth(HOP[1] - 0.05, HOP[1] + 0.3, t);
      y += idle * 3 * Math.sin((t - HOP[1]) * 5);
      rz += idle * 0.05 * Math.sin((t - HOP[1]) * 3.7);
      y -= 9 * smooth(CATCH[0] - 0.24, CATCH[0] - 0.02, t);
    } else {
      const [bx, by] = man.where(...BAG);
      const inBag: XY = [bx, by + 2];
      if (t < CATCH[1]) {
        const e = clamp((t - CATCH[0]) / (CATCH[1] - CATCH[0]));
        x = mix(WAITS[0], inBag[0], io(e));
        y = mix(WAITS[1] - 9, inBag[1], e) + 128 * 4 * e * (1 - e) * 0.9;
        scale = mix(1, 0.72, e);
        rz = 0.42 * e - Math.PI * 2 * io(e) + Math.PI * 2 * (e >= 1 ? 1 : 0);
        order = e > 0.62 ? 23.5 : 30;
      } else if (t < leaves) {
        [x, y] = inBag;
        scale = 0.72;
        rz = 0.42 - bb.bag.a - bb.lean.a;
        order = 23.5;
      } else if (!refused) {
        const e = clamp((t - leaves) / (lands - leaves));
        const s = io(e);
        const [sx, sy] = [boxAt + SLOT[0], SLOT[1]];
        x = mix(leftFrom[0], sx, s);
        y = mix(leftFrom[1], sy, s) + 74 * 4 * e * (1 - e);
        scale = mix(0.72, 0.8, smooth(0, 0.5, e)) * mix(1, 0.62, smooth(0.72, 1, e));
        rz = mix(0.42, 0, s) - Math.PI * 2 * soft(e);
        // flat to the slot, and in
        const into = smooth(0.86, 1, e) + clamp((t - lands) / 0.12);
        rx = -1.25 * smooth(0.6, 0.98, e);
        y -= 3 * into;
        alpha = 1 - clamp((t - lands) / 0.12);
        order = e < 0.16 ? 23.5 : 30;
      } else {
        // out in front, to be stamped; then home
        const e = clamp((t - leaves) / (lands - leaves));
        const [mx, my] = [eye.x, eye.y + 14];
        const back = span(t, [lands + 0.62, lands + 1.62]);
        scale = mix(0.72, 2.1, io(e));
        x = mix(leftFrom[0], mx, io(e));
        y = mix(leftFrom[1], my, io(e)) + 60 * 4 * e * (1 - e);
        rz = mix(0.42, -0.06, io(e)) - Math.PI * 2 * soft(e);
        y -= 5 * Math.sin(Math.PI * clamp((t - lands - 0.1) / 0.16));
        order = e < 0.2 ? 23.5 : 38;
        if (back > 0) {
          const p = home(1 - back, true);
          shape[2] = 1 - span(t, [lands + 1.08, lands + 1.62], io);
          shape[3] = 1 - span(t, [lands + 0.82, lands + 1.4], io);
          x = mix(x, p.x, back);
          y = mix(y, p.y, back) + 40 * Math.sin(Math.PI * back);
          rz *= 1 - back;
          rx = -0.4 * Math.sin(Math.PI * back);
        }
      }
    }
    g.position.set(x, y, 0);
    g.rotation.set(rx, ry, rz);
    g.scale.setScalar(scale);
    letter.shape(...shape, order);
    letter.mesh.material.uniforms.uAlpha.value = alpha;
    const flat = smooth(0.9, 1, Math.min(shape[2], shape[3]));
    letter.stitches.material.uniforms.uUpto.value = sewn() - 0.012;
    letter.stitches.material.uniforms.uAlpha.value = alpha * (t < SEW[0] ? 0 : flat);
    const hit = clamp((t - lands - 0.1) / 0.16);
    letter.stamp.material.uniforms.uAlpha.value = refused ? hit * flat : 0;
    letter.stamp.scale.setScalar(mix(2.4, 1, io(hit)));
    letter.stamp.rotation.z = -0.16;

    // ── the needle and its thread ────────────────────────────────────────────
    const point = pinAt();
    const moved = Math.hypot(point[0] - pinWas[0], point[1] - pinWas[1]);
    if (moved > 0.25) {
      const to = Math.atan2(point[1] - pinWas[1], point[0] - pinWas[0]);
      const by = Math.atan2(Math.sin(to - pinTurn), Math.cos(to - pinTurn));
      pinTurn += by * (1 - Math.exp(-dt * 26));
    }
    pinWas = point;
    pin.position.set(point[0], point[1], 0);
    pin.rotation.z = pinTurn;
    const tied = settled && !refused ? tying() : 0;
    pin.material.uniforms.uAlpha.value = smooth(SEW[0] - 0.5, SEW[0] - 0.2, t) * (1 - smooth(0.93, 1, tied)) * (refused ? 1 - smooth(0, 0.4, t - settled) : 1);
    const hole: XY = [point[0] - Math.cos(pinTurn) * 42, point[1] - Math.sin(pinTurn) * 42];
    const hand = tailor.where(...TAILOR.hand);
    const landed = t > SEW[1] + 0.42;
    const tail: XY = landed ? [DOWN, -3] : hole;
    const reachOut = smooth(SEW[0] - 0.45, SEW[0], t);
    const slack = mix(30, 7, pull * sewing) + 22 * smooth(SEW[1], SEW[1] + 0.8, t);
    lead.lie((u) => {
      const sag = 4 * u * (1 - u);
      return [mix(hand[0], tail[0], u) + Math.sin(u * 9 + t * 3) * sag * 1.4, mix(hand[1], tail[1], u) - sag * slack + Math.sin(u * 7 - t * 2.4) * sag * 1.6];
    });
    lead.mesh.material.uniforms.uAlpha.value = reachOut;
    route.position.x = eye.x;
    route.material.uniforms.uFrom.value = DOWN - 6;
    route.material.uniforms.uTo.value = landed ? (tied ? Math.min(hole[0] + 60, boxAt + 6) : hole[0]) : 0;
    for (const { mesh } of bow) {
      mesh.visible = tied > 0;
      if (!tied) continue;
      mesh.position.set(boxAt, 0, 0);
      mesh.material.uniforms.uUpto.value = bowAt(tied);
    }

    // ── the post box ─────────────────────────────────────────────────────────
    box.mesh.visible = boxShade.visible = boxAt < 1e9;
    if (box.mesh.visible) {
      const s = t - lands;
      const gulp = s > 0 ? Math.exp(-5.5 * s) * Math.sin(s * 21) : 0;
      box.mesh.position.set(boxAt, 0, 0);
      box.mesh.scale.set(1 + gulp * 0.055, 1 - gulp * 0.075, 1);
      boxShade.position.set(boxAt + 6, -6, 0);
      if (s > 0 && !ended) {
        bits.toss(9, 0, boxAt + SLOT[0], SLOT[1], 120, 150, 8);
        bits.toss(8, 3, boxAt + SLOT[0], SLOT[1], 130, 170, 11);
      }
    }
    bits.step(dt);
    if (!ended && t > (refused ? lands + 1.66 : lands)) {
      ended = true;
      if (!refused) tell(5);
      show.onEnd(!refused);
    }

    // ── the country ──────────────────────────────────────────────────────────
    const soak = smooth(0.1, 1.15, t) * 1.2 * (refused ? 1 - smooth(0.7, 1.5, t - lands) : 1);
    for (const m of country) m.material.uniforms.uShow.value = soak;
    for (const m of cast) (m.material as THREE.ShaderMaterial).uniforms.uShow.value = soak;
    // he runs in from the side, but if it's refused he goes with the rest
    for (const m of running) (m.material as THREE.ShaderMaterial).uniforms.uShow.value = refused ? soak : 1.2;
    route.material.uniforms.uAlpha.value = refused ? soak / 1.2 : 1;
    for (const { w, of } of strips) {
      const first = Math.floor(eye.x / w - of.length / 2 + 0.5);
      // each length keeps its own place, so which pictures are where never changes
      of.forEach((m, i) => {
        const n = of.length;
        m.position.x = (first + ((((i - first) % n) + n) % n)) * w;
      });
    }
    const first = Math.floor(eye.x / 310) - 4;
    palms.forEach((m, i) => {
      const n = palms.length;
      const j = first + ((((i - first) % n) + n) % n);
      const r = (Math.sin(j * 91.7) * 43758.5) % 1;
      m.position.set(j * 310 + r * 90 + 60, -2, -200 - Math.abs(r) * 90);
      m.scale.setScalar(0.92 + Math.abs(r) * 0.34);
      m.rotation.z = 0.012 * Math.sin(t * 1.3 + j * 1.7);
    });
    disc.position.set(eye.x + 330 - eye.x * 0.07, 205, -1100);
    clouds.forEach((c) => {
      const wide = 2400;
      const u = c.at + t * 9 - eye.x * 0.35;
      c.position.set(eye.x + ((((u + wide / 2) % wide) + wide) % wide) - wide / 2, c.up, -900);
    });
  }
  function view() {
    camera.position.set(eye.x, eye.y, eye.h / TALL);
    camera.updateMatrixWorld();
    renderer.render(scene, camera);
  }
  const inSight = (r: Rect) => {
    const top = canvas.getBoundingClientRect().top + r.y;
    return top > 56 && top + r.h * 0.7 < window.innerHeight;
  };
  function tick(now: number) {
    raf = 0;
    if (!show) return;
    const ms = last ? now - last : 16.7;
    last = now;
    // a hitch is taken up over a few frames, not jumped; a slow machine isn't made slower still
    const dt = Math.min(ms, 100) / 1000;
    // the page may still be gliding up to it: the letter waits till it can be seen
    if (held < 1.4 && !inSight(show.from)) {
      held += dt;
      raf = requestAnimationFrame(tick);
      return view();
    }
    held = 9;
    const n = Math.ceil(dt * 40);
    for (let i = 0; i < n; i++) step(dt / n);
    view();
    if (++pace.n > 4) pace.ms += Math.min(ms, 400);
    // no graphics card to speak of: the still pictures tell it better
    if (pace.n === 14 && pace.ms / 10 > 95) return lost();
    if (pace.n === 34) {
      const mean = pace.ms / 30;
      if (mean > 23 && ratio > 1) {
        ratio = Math.max(1, ratio * clamp(17 / mean, 0.5, 0.8));
        size();
      }
      pace = { n: 0, ms: 0 };
    }
    // once it's all come to rest it's left as a picture
    if (!ended || t < lands + 14) raf = requestAnimationFrame(tick);
  }

  const post: Post = {
    canvas,
    lost: false,
    play(p) {
      ro.disconnect();
      if (canvas.parentElement) ro.observe(canvas.parentElement);
      reset(p);
      step(1e-4);
      view();
      last = 0;
      if (!raf) raf = requestAnimationFrame(tick);
    },
    answer(ok) {
      said ??= ok;
    },
    dispose() {
      cancelAnimationFrame(raf);
      show = null;
      ro.disconnect();
      canvas.removeEventListener("webglcontextlost", lost);
      scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      });
      trash.forEach((x) => x.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
  const lost = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    post.lost = true;
    show?.onLost();
  };
  canvas.addEventListener("webglcontextlost", lost);

  // Everything's sent to the graphics card now, and drawn once where nobody sees it, a
  // few at a time: a driver puts off the real work until a thing's first in view, and
  // that would be a hitch each time someone new came into the shot.
  await renderer.compileAsync(scene, camera).catch(() => {});
  renderer.setSize(300, 100, false);
  bits.toss(1, 0, 450, 100, 1, 1, 1);
  bits.step(0.01);
  Object.assign(eye, { x: 450, y: 100, h: 900 });
  camera.aspect = 3;
  camera.updateProjectionMatrix();
  const all: THREE.Mesh[] = [];
  scene.traverse((o) => o instanceof THREE.Mesh && all.push(o));
  for (let i = 0; i < all.length; i += 4) {
    all.forEach((m, k) => (m.visible = k >= i && k < i + 4));
    view();
    await breathe();
  }
  all.forEach((m) => (m.visible = true));
  slabs.forEach((s) => s.halves.forEach((m) => (m.material.uniforms.uTorn.value = m.material.uniforms.uAlpha.value = 1)));
  view();
  return post;
}
