/* ALL OF US: how things move. The film is drawn afresh for every frame the
   screen can show, so nothing in it may step, snap to a grid or be
   reshuffled: everything here is a smooth function of time. What makes such
   movement look alive is older than computers, and it is all in this file:

   - a body is pulled into a pose and settles there, a little past it first
     (`act`); the trunk goes before the arm, the arm before the hand;
   - what hangs from it comes after, and swings on when it has stopped
     (`trail`): a coat's hem, the ends of a headband, a flag;
   - walking and running are done with the feet (`walk`, `run`): each is set
     down, stays where it was put while the body goes over it, and is brought
     through; the knees and the hips are worked out from that.

   Nothing is remembered between frames. To know how far a hem has fallen
   behind, it is worked out again where the hips were over the last half
   second. */

export const TAU = Math.PI * 2;
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, f: number) => a + (b - a) * f;
export const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export const ease = (f: number) => f * f * (3 - 2 * f);
export const out = (f: number) => 1 - (1 - f) * (1 - f);

/** angles from straight down, positive toward the way they face; the second of each pair bends the joint */
export type Pose = {
  lean: number; head: number;
  /** front (near) arm, back (far) arm, front leg, back leg */
  aF: [number, number]; aB: [number, number]; lF: [number, number]; lB: [number, number];
  /** how far off the ground, in their own heights */
  air?: number;
  /** the shoulders turned (1: the near one well forward), and the hips */
  twist?: number; hips?: number;
  /** each foot's pitch: 0 flat, more with the heel up. Left out, it is as the leg has it */
  tF?: number; tB?: number;
  /** the back rounded (more) or arched (less) than the lean alone would have it */
  curl?: number;
};

// ── curves ──────────────────────────────────────────────────────────────────
/** a slow wander, -1 .. 1: never the same, never sudden */
export function drift(x: number, seed = 0) {
  const i = Math.floor(x), f = x - i, u = f * f * f * (f * (f * 6 - 15) + 10);
  return lerp(hash(i * 1.3 + seed * 17.1), hash((i + 1) * 1.3 + seed * 17.1), u) * 2 - 1;
}
/** from rest to rest, with no edge at either end */
export const glide = (f: number) => {
  const u = clamp(f);
  return u * u * u * (u * (u * 6 - 15) + 10);
};
/** a rise and a fall: 0 at both ends, 1 in the middle */
export const swell = (f: number) => (f <= 0 || f >= 1 ? 0 : Math.pow(Math.sin(Math.PI * f), 2));
/** let go of at 0 and pulled to 1 by a spring: `w` is how quick (radians a second: 8 heavy, 14 easy, 26 a snap), `z` how soon it stops swinging (1: at once) */
export function settle(t: number, w: number, z = 0.7) {
  if (t <= 0) return 0;
  if (z >= 0.999) return 1 - Math.exp(-w * t) * (1 + w * t);
  const d = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * t) * (Math.cos(d * t) + ((z * w) / d) * Math.sin(d * t));
}
/** a knock at 0, ringing away to nothing */
export const ringing = (t: number, w: number, rest: number) => (t <= 0 ? 0 : Math.exp(-rest * t) * Math.sin(w * t));
/** let fall at 0, down at `d`: faster all the way, and up off the ground a little when it lands */
export function fall(t: number, d: number, bounce = 0.05) {
  if (t <= 0) return 0;
  if (t < d) return (t / d) ** 2;
  const long = 2 * d * Math.sqrt(bounce), a = (t - d) / long;
  if (a < 1) return 1 - 4 * bounce * a * (1 - a);
  const b = (a - 1) / 0.45;
  return b < 1 ? 1 - 0.8 * bounce * b * (1 - b) : 1;
}
/** time itself slowing: as it was until `from`, and then, over the next `over` seconds, down to `to` of its pace. How much of it has gone by at `t` */
export function slowed(t: number, from: number, over: number, to: number) {
  const f = clamp((t - from) / over);
  return Math.min(t, from) + over * (f - (1 - to) * f * f * f * f * (f * (f - 3) + 2.5)) + to * Math.max(0, t - from - over);
}
/** an eyelid, 0 .. 1: shut in a tenth of a second, open again in a quarter; `slow` times as long, when they are tired */
export function blink(t: number, slow = 1) {
  const a = t / slow;
  return a <= 0 || a >= 0.38 ? 0 : a < 0.1 ? glide(a / 0.1) : 1 - glide((a - 0.13) / 0.25);
}

// ── what follows ────────────────────────────────────────────────────────────
/** how many moments back, and how far apart, a thing's past is looked at */
export const PAST = 14, APART = 0.036;
const kernels = new Map<number, Float64Array>();
function kernel(w: number, z: number) {
  const key = Math.round(w * 10) * 1000 + Math.round(z * 100);
  let k = kernels.get(key);
  if (!k) {
    k = new Float64Array(PAST);
    const d = w * Math.sqrt(1 - z * z);
    let sum = 0;
    for (let i = 0; i < PAST; i++) sum += k[i] = Math.exp(-z * w * i * APART) * Math.sin(d * i * APART) * (1 - i / PAST);
    for (let i = 0; i < PAST; i++) k[i] /= sum;
    kernels.set(key, k);
  }
  return k;
}
/** how far something hung from a point is behind it (or, swinging on, ahead). `past` is where the point has been, x and y, now first; `w` how quick it is to follow, `z` how soon it hangs still */
export function trail(past: ArrayLike<number>, at: number, w: number, z = 0.4): [number, number] {
  const k = kernel(w, z);
  let x = 0, y = 0;
  for (let i = 0; i < PAST; i++) {
    x += k[i] * past[at + i * 2];
    y += k[i] * past[at + i * 2 + 1];
  }
  return [x - past[at], y - past[at + 1]];
}
/** where a point has been: x and y, now first */
export function past(at: (t: number) => readonly [number, number], t: number) {
  const p = new Float64Array(PAST * 2);
  for (let i = 0; i < PAST; i++) [p[i * 2], p[i * 2 + 1]] = at(t - i * APART);
  return p;
}

// ── poses ───────────────────────────────────────────────────────────────────
const UP = 0.242, LO = 0.243;
/** how a boot lies when nobody says: flat on the ground, or following the shin as the leg leaves it */
const pitch = (l: [number, number], other: [number, number]) => {
  const down = (a: [number, number]) => Math.cos(a[0]) * UP + Math.cos(a[0] + a[1]) * LO, up = clamp((Math.max(down(l), down(other)) - down(l)) / 0.1), sh = l[0] + l[1];
  return -sh * Math.max(up * 0.75, clamp((Math.abs(Math.sin(sh)) - 0.7) * 4));
};
export const pitches = (p: Pose): [number, number] => [p.tF ?? pitch(p.lF, p.lB), p.tB ?? pitch(p.lB, p.lF)];
type Shares = { body: number; arm: number; hand: number; head: number };
/** adds to `p` the way from `a` to `b`, each part of the body by its own share of it */
function shift(p: Required<Pose>, a: Required<Pose>, b: Required<Pose>, f: Shares) {
  p.lean += (b.lean - a.lean) * f.body;
  p.curl += (b.curl - a.curl) * f.arm;
  p.air += (b.air - a.air) * f.body;
  p.hips += (b.hips - a.hips) * f.body;
  p.tF += (b.tF - a.tF) * f.body;
  p.tB += (b.tB - a.tB) * f.body;
  p.twist += (b.twist - a.twist) * f.arm;
  p.head += (b.head - a.head) * f.head;
  for (const j of [0, 1] as const) {
    p.lF[j] += (b.lF[j] - a.lF[j]) * f.body;
    p.lB[j] += (b.lB[j] - a.lB[j]) * f.body;
    const g = j ? f.hand : f.arm;
    p.aF[j] += (b.aF[j] - a.aF[j]) * g;
    p.aB[j] += (b.aB[j] - a.aB[j]) * g;
  }
}
/** a pose with nothing left out */
export function whole(p: Pose): Required<Pose> {
  const [tF, tB] = pitches(p);
  return { lean: p.lean, head: p.head, aF: [p.aF[0], p.aF[1]], aB: [p.aB[0], p.aB[1]], lF: [p.lF[0], p.lF[1]], lB: [p.lB[0], p.lB[1]], air: p.air ?? 0, twist: p.twist ?? 0, hips: p.hips ?? 0, tF, tB, curl: p.curl ?? 0 };
}
export function mix(a: Pose, b: Pose, f: number): Pose {
  if (f <= 0) return a;
  const p = whole(a);
  shift(p, whole(a), whole(b), { body: f, arm: f, hand: f, head: f });
  return p;
}
/** a pose to be in: from when, how quickly they get there and how soon they stop swinging (as `settle`), or a way of their own to go about it */
export type Key = readonly [at: number, to: Pose, w?: number | ((t: number) => number), z?: number];
/** Someone going from pose to pose. Each pulls the whole body, but not all at once: the trunk and legs go, then the arms, then the head, then the hands; and each part goes a little past, and comes back. */
export function act(first: Pose, keys: readonly Key[], t: number): Pose {
  let from = whole(first);
  const p = whole(first);
  for (const [at, to, w = 13, z = 0.72] of keys) {
    const a = t - at;
    if (a <= 0) break;
    const b = whole(to);
    if (typeof w === "function") shift(p, from, b, { body: w(a), arm: w(a - 0.035), head: w(a - 0.06), hand: w(a - 0.08) });
    else shift(p, from, b, { body: settle(a, w, Math.min(1, z * 1.12)), arm: settle(a - 0.35 / w, w, z), head: settle(a - 0.6 / w, w * 0.9, z), hand: settle(a - 0.85 / w, w * 1.05, z * 0.88) });
    from = b;
  }
  return p;
}
/** how far in front of the hips a foot is, in their own heights: what to stand someone back by so that a planted foot stays put */
export const ahead = (l: [number, number]) => Math.sin(l[0]) * UP + Math.sin(l[0] + l[1]) * LO;
/** a leg bent so that its ankle is at (x, y) from the hip, y down; the knee goes forward. A leg almost straight gives a little, so the knee never snaps */
export function reach(x: number, y: number): [number, number] {
  const full = UP + LO, give = 0.014;
  let d = Math.hypot(x, y);
  if (d > full - give) d = full - give + give * (1 - Math.exp(-(d - full + give) / give));
  d = Math.max(d, 0.03);
  const knee = Math.acos(clamp((d * d - UP * UP - LO * LO) / (2 * UP * LO), -1, 1)), a = Math.acos(clamp((UP * UP + d * d - LO * LO) / (2 * UP * d), -1, 1));
  return [Math.atan2(x, y) + a, -knee];
}
/** an arm bent so that its hand is at (x, y) from the shoulder, y down; the elbow goes back */
export function hold(x: number, y: number): [number, number] {
  const a = 0.165, b = 0.1551, d = clamp(Math.hypot(x, y), 0.04, a + b - 0.002), bend = Math.acos(clamp((d * d - a * a - b * b) / (2 * a * b), -1, 1));
  return [Math.atan2(x, y) - Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1)), bend];
}
/** both feet on the ground: the front one `f` ahead of the hips, the back one at `b` (less than 0: behind them), the hips `high` over the ankles */
export const stance = (f: number, b: number, high: number) => ({ lF: reach(f, high), lB: reach(b, high) });

// ── on foot ─────────────────────────────────────────────────────────────────
type Way = {
  /** how much of a stride a foot is on the ground; where it comes down in front of the hips, and leaves behind them */
  duty: number; front: number; back: number;
  /** how high the ankle has been levered by the time it leaves, and the pitch of the foot over the stride [when, how much] */
  heel: number; pitch: [number, number][];
  /** its way through the air: [how far through, x, y] */
  air: [number, number, number][];
  /** the hips: how high, how much they rise and fall, and when they are lowest */
  high: number; bob: number; low: number;
};
const WALK: Way = {
  duty: 0.61, front: 0.15, back: 0.185, heel: 0.05,
  pitch: [[0, -0.3], [0.09, 0], [0.34, 0], [0.61, 0.72], [0.7, 0.62], [0.82, 0.05], [0.94, -0.3]],
  air: [[0.24, -0.135, 0.088], [0.52, 0.02, 0.05], [0.8, 0.168, 0.034]],
  high: 0.466, bob: 0.011, low: 0.05,
};
const RUN: Way = {
  duty: 0.35, front: 0.135, back: 0.25, heel: 0.055,
  pitch: [[0, -0.16], [0.06, 0], [0.18, 0.02], [0.35, 0.95], [0.46, 1.35], [0.62, 1.05], [0.8, 0.2], [0.93, -0.2]],
  air: [[0.17, -0.315, 0.175], [0.36, -0.215, 0.27], [0.56, 0.035, 0.205], [0.77, 0.255, 0.125], [0.91, 0.225, 0.045]],
  high: 0.455, bob: 0.017, low: 0.15,
};
/** a smooth line through [when, what], round and round a stride */
function round(keys: [number, number][], u: number) {
  const n = keys.length;
  let i = n - 1;
  for (let k = 0; k < n; k++) if (keys[k][0] <= u) i = k;
  const at = (k: number): [number, number] => {
    const w = Math.floor(k / n), q = keys[k - w * n];
    return [q[0] + w, q[1]];
  };
  if (u < keys[0][0]) i = -1;
  const [t0, a] = at(i), [t1, b] = at(i + 1), [tp, p] = at(i - 1), [tn, q] = at(i + 2), d = t1 - t0, f = (u - t0) / d, m0 = ((b - p) / (t1 - tp)) * d, m1 = ((q - a) / (tn - t0)) * d, f2 = f * f, f3 = f2 * f;
  return (2 * f3 - 3 * f2 + 1) * a + (f3 - 2 * f2 + f) * m0 + (3 * f2 - 2 * f3) * b + (f3 - f2) * m1;
}
/** where an ankle is, `u` (0..1) through its own stride: ahead of the hips, and above the ground */
function step(w: Way, u: number, long: number): [number, number] {
  const gone = (w.front + w.back) / w.duty;
  if (u < w.duty) {
    const f = u / w.duty, lift = clamp((f - 0.5) / 0.5);
    return [(w.front - gone * u) * long, w.heel * lift * lift];
  }
  const f = (u - w.duty) / (1 - w.duty), pts: [number, number, number][] = [[0, -w.back, w.heel], ...w.air, [1, w.front, 0]];
  let i = 0;
  while (i < pts.length - 2 && pts[i + 1][0] <= f) i++;
  const [t0, ax, ay] = pts[i], [t1, bx, by] = pts[i + 1], d = t1 - t0, q = (f - t0) / d, q2 = q * q, q3 = q2 * q, off = -gone * (1 - w.duty), rise = ((w.heel * 4) / w.duty) * (1 - w.duty);
  // it leaves the ground as fast as the ground was taking it, and comes down on it the same way
  const sx = (k: number) => (k === 0 || k === pts.length - 1 ? off : (pts[k + 1][1] - pts[k - 1][1]) / (pts[k + 1][0] - pts[k - 1][0])), sy = (k: number) => (k === 0 ? rise * 0.6 : k === pts.length - 1 ? -0.3 : (pts[k + 1][2] - pts[k - 1][2]) / (pts[k + 1][0] - pts[k - 1][0]));
  const h0 = 2 * q3 - 3 * q2 + 1, h1 = q3 - 2 * q2 + q, h2 = 3 * q2 - 2 * q3, h3 = q3 - q2;
  return [(h0 * ax + h1 * sx(i) * d + h2 * bx + h3 * sx(i + 1) * d) * long, Math.max(0, h0 * ay + h1 * sy(i) * d + h2 * by + h3 * sy(i + 1) * d)];
}
const wrap = (u: number) => u - Math.floor(u);
/** how far a stride carries them, in their own heights */
export const stride = (kind: "walk" | "run", long = 1) => {
  const w = kind === "walk" ? WALK : RUN;
  return ((w.front + w.back) / w.duty) * long;
};
function legs(w: Way, ph: number, long: number, low = 0) {
  const uF = wrap(ph), uB = wrap(ph + 0.5), hip = w.high - low - w.bob * Math.cos(2 * TAU * (ph - w.low)), [fx, fy] = step(w, uF, long), [bx, by] = step(w, uB, long), lF = reach(fx, hip - fy), lB = reach(bx, hip - by);
  const down = (l: [number, number]) => Math.cos(l[0]) * UP + Math.cos(l[0] + l[1]) * LO;
  return { lF, lB, air: hip - Math.max(down(lF), down(lB)), tF: round(w.pitch, uF), tB: round(w.pitch, uB) };
}
/** walking, `ph` strides into it (a stride is two steps); `long` is how long a stride they take */
export function walk(ph: number, o: { long?: number; lean?: number; swing?: number } = {}): Pose {
  const a = TAU * ph, s = o.swing ?? 1, long = o.long ?? 1, c = Math.cos(a - 0.25);
  return {
    ...legs(WALK, ph, long), lean: (o.lean ?? 0.06) + 0.012 * Math.cos(2 * a - 0.9), head: -0.04 - 0.02 * Math.cos(2 * a - 1.8),
    aF: [0.02 - 0.42 * s * long * c, 0.26 - 0.17 * s * Math.cos(a - 0.7)], aB: [0.02 + 0.42 * s * long * c, 0.26 + 0.17 * s * Math.cos(a - 0.7)],
    twist: -0.55 * s * long * c, hips: 0.4 * long * Math.cos(a),
  };
}
/** running flat out; `back` (0..1) throws both arms out behind */
export function run(ph: number, o: { back?: number; long?: number; lean?: number } = {}): Pose {
  const a = TAU * ph, b = o.back ?? 0, long = o.long ?? 1, c = Math.cos(a - 0.2), d = Math.cos(a - 0.65), lean = o.lean ?? 0.34;
  return {
    ...legs(RUN, ph, long), lean: lean + 0.035 * Math.cos(2 * a - 1.2), head: -0.62 * lean - 0.03 * Math.cos(2 * a - 2.1),
    aF: [lerp(-0.12 - 0.92 * c, -1.02 + 0.1 * Math.cos(2 * a - 1.6), b), lerp(1.42 - 0.3 * d, -0.12 + 0.12 * Math.cos(2 * a - 2.4), b)],
    aB: [lerp(-0.12 + 0.92 * c, -0.84 + 0.1 * Math.cos(2 * a - 1.9), b), lerp(1.42 + 0.3 * d, -0.18 + 0.12 * Math.cos(2 * a - 2.7), b)],
    twist: lerp(-0.9 * c, 0, b), hips: 0.6 * Math.cos(a),
  };
}
