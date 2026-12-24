import { AT, LZ, ON, TONE, type Tone, bent, cloth, edges, hang, more, read, shades, soft, sweep, tails, through } from "./cloth";
import { C, type G, type Ink, TAU, bez, brush, clamp, disc, hash, lerp, poly, tint } from "./draw";
import { lever } from "./kit";
import { APART, PAST, type Pose, ahead, drift, glide, hold, pitches, stance, trail } from "./move";

/* ALL OF US: its people. Drawn the way the figure on the home page's
   lookout is: about seven and a half heads tall, in a long coat whose cloth
   has weight. Every piece of cloth is a surface (`cloth`): it is lit as the
   round thing it lies on, its folds shade off smoothly, and it carries its
   own lines, which run along it and go where it goes. An outline is thin,
   and heavier on the side away from the light.

   How they move is in move.ts. What hangs from them (the skirts of the coat,
   the ends of the headband, their hair) trails behind the joints it hangs
   from, which is why someone who moves is handed over as a `Motion`: a
   place and a pose for any time asked about, past included. */

export type { Pose };
/** where someone is, and how they hold themselves, at any time */
export type Motion = (t: number) => { x: number; y: number; p: Pose };
/** `body` and `shade` are their clothes in the light and out of it; `skin` what isn't covered by them */
export type Look = { body: string; shade: string; skin?: string; skinD?: string; hair?: number; band?: number; wind?: number; smile?: number; ink?: string; seed?: number };

export const POSE = {
  stand: { lean: 0.02, head: 0.02, aF: [0.06, 0.2], aB: [-0.04, 0.22], lF: [0.07, -0.02], lB: [-0.08, -0.02] } as Pose,
  /** bent over the belt; `s` (-1 .. 1) is where the lever is, up to down */
  work: (s: number): Pose => ({ lean: 0.68 + 0.13 * s, head: 0.4 - 0.05 * s, curl: 0.12 + 0.07 * s, aF: [0.44 + 0.26 * s, 0.52 - 0.36 * s], aB: [0.36 + 0.24 * s, 0.5 - 0.34 * s], lF: [0.22 + 0.05 * s, -0.24 - 0.1 * s], lB: [-0.22 + 0.05 * s, -0.06 - 0.09 * s] }),
  /** a fist in the air; `s` (0..1) punches it higher */
  fist: (s: number): Pose => ({ lean: 0.05 - 0.03 * s, head: -0.16 - 0.08 * s, curl: -0.05 * s, aF: [2.05 + 0.55 * s, 0.72 - 0.44 * s], aB: [-0.38 - 0.12 * s, 0.2 + 0.08 * s], lF: [0.25, -0.1], lB: [-0.24, -0.02], twist: 0.3 + 0.3 * s }),
  /** feet planted wide, one fist high, the other clenched behind them */
  hero: { lean: -0.05, head: -0.14, curl: -0.08, aF: [2.5, 0.42], aB: [-0.54, 0.2], lF: [0.36, -0.1], lB: [-0.34, 0], twist: 0.5 } as Pose,
  /** wound up to jump: low, the arms thrown back */
  crouch: { lean: 0.72, head: -0.5, curl: 0.1, aF: [-0.9, 0.3], aB: [-0.7, 0.35], lF: [1.02, -1.42], lB: [0.1, -1.05], twist: -0.3 } as Pose,
  /** in the air, the fist drawn back */
  leap: { lean: 0.5, head: -0.38, curl: -0.12, aF: [-1.35, -1.15], aB: [1.5, 0.4], lF: [0.95, -1.5], lB: [-0.82, -0.62], twist: -1, tF: 0.5, tB: 1.35 } as Pose,
  /** the punch landed */
  punch: { lean: 0.72, head: -0.42, curl: 0, aF: [1.62, 0.04], aB: [-1.1, 0.9], lF: [0.45, -0.75], lB: [-1.05, -0.12], twist: 1 } as Pose,
  /** the knees gone */
  buckle: { lean: 0.55, head: 0.62, curl: 0.3, aF: [0.5, 0.3], aB: [0.2, 0.35], lF: [0.98, -1.86], lB: [0.52, -1.72] } as Pose,
  fallen: { lean: 1.5, head: 0.22, curl: 0.05, aF: [2.25, 0.42], aB: [1.2, 0.5], lF: [1.42, -0.24], lB: [1.3, -0.5], tF: -1.1, tB: -0.8 } as Pose,
  /** down on one knee: the hip as low as the other, that shin along the ground */
  kneel: { lean: 0.5, head: 0.62, curl: 0.18, aF: [0.75, 0.35], aB: [0.2, 0.35], lF: [1.55, -1.5], lB: [0.05, -1.58], tF: 0, tB: 2.85 } as Pose,
};

/** at a lever, `ph` pumps in, both feet planted: the back goes into it before the arms do, the hips sink with it, and the head comes after */
export function works(ph: number, own = 0): Pose {
  const s = lever(ph), a = lever(ph + 0.045), p = POSE.work(s), q = POSE.work(a);
  return { ...p, lean: q.lean + own, curl: q.curl, head: POSE.work(lever(ph - 0.06)).head - own * 0.7, ...stance(0.05, -0.12, 0.461 - 0.015 * a), twist: 0.15 * s };
}
/** shouting, a fist going up and down with it (`s`, 0 .. 1), the knees giving a little each time */
export const cheer = (s: number, own = 0): Pose => ({ ...POSE.fist(s), lean: 0.05 - 0.04 * s + own, ...stance(0.1, -0.12, 0.45 + 0.016 * s) });

/** a cloth's tones, from the bottom of a fold (0) to its crest (1) */
export const ramp = (k: Pick<Look, "body" | "shade" | "band">) =>
  shades(`${k.body}${k.shade}${k.band ? 1 : 0}`, () => [[0, tint(k.shade, C.deep, k.band ? 0.34 : 0.08)], [0.3, k.shade], [0.72, k.body], [1, tint(k.body, "#f6d9cc", k.band ? 0.36 : 0.5)]]);
const skins = (a: string, b: string) => shades(a + b, () => [[0, tint(b, C.ink, 0.3)], [0.42, b], [0.7, a], [1, a]]);


// ── the head ────────────────────────────────────────────────────────────────
/** a head from the side: `on` puts a point of it (facing right; crown at -1, chin at 1) in its place */
const FACE = [0.5, -0.84, 0.72, -0.62, 0.81, -0.36, 0.83, -0.2, 0.785, -0.07, 0.86, 0.09, 0.965, 0.24, 0.94, 0.32, 0.81, 0.36, 0.855, 0.45, 0.845, 0.51, 0.79, 0.54, 0.83, 0.59, 0.815, 0.65, 0.755, 0.71, 0.79, 0.8, 0.77, 0.92, 0.62, 1.0, 0.42, 0.95, 0.16, 0.78, -0.02, 0.6, -0.3, 0.5, -0.6, 0.3, -0.7, -0.3, -0.2, -0.8];
type On = (x: number, y: number) => [number, number];
const put = (on: On, q: number[]) => {
  const p: number[] = [];
  for (let i = 0; i < q.length; i += 2) p.push(...on(q[i], q[i + 1]));
  return p;
};
function head(g: G, on: On, r: number, k: Look, lw: number, fine: boolean) {
  const ink = k.ink ?? C.ink, skin = k.skin ?? C.skin, skinD = k.skinD ?? C.skinD, hairCol = k.ink ?? C.hair;
  const shape = fine ? through(put(on, FACE), 2, true) : put(on, FACE);
  g.lines(1.05);
  poly(g, shape, skin);
  if (fine) {
    // out of the light: under the cheekbone, the jaw, the socket of the eye, beside the nose
    poly(g, through(put(on, [0.2, 0.02, 0.38, 0.3, 0.5, 0.42, 0.52, 0.66, 0.64, 0.98, 0.42, 0.95, 0.16, 0.78, -0.02, 0.6, -0.3, 0.45, -0.1, 0.0]), 2, true), skinD);
    poly(g, through(put(on, [0.18, 0.4, 0.4, 0.66, 0.5, 0.97, 0.16, 0.78, -0.02, 0.6, -0.2, 0.4]), 2, true), tint(skinD, C.ink, 0.2));
    poly(g, through(put(on, [0.5, -0.14, 0.72, -0.18, 0.77, -0.04, 0.66, 0.08, 0.5, 0.04]), 2, true), skinD);
  }
  // the profile, from the brow round to under the chin
  brush(g, shape.slice(0, Math.floor(shape.length * 0.4) * 2), lw * 0.95, ink, 2);
  const w = Math.max(1.1, r * 0.055);
  // the brow, the lid and what is under it, the nostril, the mouth
  brush(g, put(on, k.band ? [0.46, -0.2, 0.62, -0.23, 0.82, -0.13] : [0.44, -0.2, 0.62, -0.27, 0.8, -0.2]), w * 1.7, hairCol, 1);
  brush(g, put(on, k.band ? [0.5, -0.03, 0.62, -0.09, 0.75, -0.05] : [0.5, 0.0, 0.62, 0.0, 0.74, 0.03]), w * 1.5, hairCol, 0);
  if (fine) {
    if (k.band) brush(g, put(on, [0.67, -0.07, 0.68, 0.0, 0.665, 0.05]), w * 1.9, hairCol, 0);
    brush(g, put(on, [0.52, 0.06, 0.62, 0.09, 0.72, 0.06]), w * 0.6, ink, 0);
    brush(g, put(on, [0.84, 0.31, 0.79, 0.27, 0.78, 0.34]), w * 0.9, ink, 0);
    brush(g, put(on, [0.68, 0.22, 0.62, 0.36, 0.62, 0.46]), w * 0.5, ink, 1);
  }
  brush(g, put(on, [0.85, 0.525, 0.75, 0.53, 0.64, k.band ? 0.52 : 0.57]), w * 1.05, ink, 1);
  hair(g, on, r, k.hair ?? 0, k.seed ?? 0, hairCol, fine);
  if (fine && k.hair !== 4) {
    // the ear
    poly(g, through(put(on, [-0.06, -0.12, 0.08, -0.16, 0.12, 0.0, 0.05, 0.16, -0.02, 0.26, -0.08, 0.1]), 3, true), skin, ink, lw * 0.7);
    brush(g, put(on, [-0.01, -0.06, 0.06, -0.06, 0.05, 0.06, 0.0, 0.12]), r * 0.05, ink, 0);
  }
  if (k.band) {
    const p: number[] = [], [kx, ky] = on(-1.08, -0.2);
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      p.push(...on(lerp(0.82, -1.08, u), lerp(-0.44, -0.2, u) - Math.sin(u * Math.PI) * 0.1));
    }
    brush(g, p, r * 0.34, ink, 2);
    brush(g, p, r * 0.34 - lw * 1.5, C.red, 2);
    if (fine) brush(g, p.map((v, i) => (i % 2 ? v + r * 0.06 : v)), r * 0.1, C.redD, 0);
    disc(g, kx, ky, r * 0.17, ink);
    disc(g, kx, ky, r * 0.17 - lw * 0.7, C.red);
  }
}
/** hair, `style` 0 loose curls, 1 cropped, 2 tied back, 3 a bun, 4 long: one dark mass, its edge broken by the locks that leave it. The locks are loose: whoever sets the head down says how they hang */
function hair(g: G, on: On, r: number, style: number, sd: number, col: string, fine: boolean) {
  const lit = tint(col, "#c98a8c", 0.36);
  const loose = style === 0 ? 1 : style === 1 ? 0.25 : 0.12;
  const rim = [0.7, -0.6, 0.62, -0.86, 0.3, -1.08, -0.12, -1.16, -0.54, -1.06, -0.9, -0.74, -1.04, -0.28, -0.98, 0.16, -0.78, 0.5, -0.5, 0.62];
  // the edge, lumpier the looser the hair
  const top: number[] = [];
  const line = through(rim, fine ? 4 : 2);
  for (let i = 0; i < line.length; i += 2) {
    const k = 1 + loose * (0.1 * Math.abs(Math.sin(i * 0.55 + sd)) + 0.05) - (1 - loose) * 0.03;
    top.push(line[i] * k, line[i + 1] * k);
  }
  const inner = style === 4 ? [-0.3, 0.9, -0.16, 0.4, 0.04, 0.2, 0.14, -0.16, 0.36, -0.46, 0.6, -0.68] : style === 0 ? [-0.3, 0.36, -0.16, 0.24, -0.1, 0.0, 0.06, -0.06, 0.12, 0.2, 0.2, 0.18, 0.2, -0.2, 0.4, -0.44, 0.64, -0.5] : [-0.4, 0.4, -0.2, 0.22, -0.12, -0.06, 0.04, -0.16, 0.12, 0.14, 0.19, 0.12, 0.2, -0.24, 0.34, -0.52, 0.58, -0.7];
  poly(g, put(on, [...top, ...inner]), col);
  if (style === 3) poly(g, put(on, through([-0.94, -0.42, -1.2, -0.44, -1.38, -0.2, -1.3, 0.08, -1.04, 0.14, -0.9, -0.08], 3, true)), col);
  // locks that have come away: each a hook, thick at the root
  const n = style === 0 ? (fine ? 17 : 8) : fine ? 6 : 0;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), at = Math.min(line.length / 2 - 1, Math.floor(u * (line.length / 2 - 1))), x = line[at * 2], y = line[at * 2 + 1], d = Math.hypot(x, y), nx = x / d, ny = y / d;
    const l = (style === 0 ? 0.38 : 0.2) * (0.7 + 0.7 * hash(sd + i * 1.7)), turn = (hash(sd + i * 4.1) > 0.4 ? -1 : 1) * (0.8 + 0.5 * hash(sd + i));
    g.loose((0.45 + 0.55 * hash(sd + i * 2.9)) * (style === 0 ? 1 : 0.6), hash(sd + i * 6.1));
    brush(g, put(on, through([x * 0.93, y * 0.93, x + nx * l * 0.5, y + ny * l * 0.5, x + nx * l * 0.8 - ny * turn * l * 0.4, y + ny * l * 0.8 + nx * turn * l * 0.4, x + nx * l * 0.6 - ny * turn * l * 0.85, y + ny * l * 0.6 + nx * turn * l * 0.85], fine ? 3 : 1)), r * (style === 0 ? 0.15 : 0.09), col, 1);
  }
  g.loose(0);
  if (!fine) return;
  // the light on it, a hair at a time: round each curl, or the way it is combed
  for (let i = 0; i < (style === 0 ? 20 : 12); i++) {
    if (style === 0) {
      const a = hash(sd + i * 3.7) * TAU, d = 0.72 * Math.sqrt(hash(sd + i * 5.1)), px = -0.2 + Math.cos(a) * d * 0.95, py = -0.48 + Math.sin(a) * d * 0.72, a0 = hash(sd + i) * TAU, q: number[] = [];
      for (let j = 0; j <= 5; j++) q.push(px + Math.cos(a0 + j * 0.48) * 0.17, py + Math.sin(a0 + j * 0.48) * 0.13);
      brush(g, put(on, q), r * 0.034, lit, 0);
    } else {
      // from the hairline, over, and down to where it is gathered at the back
      const u = (i + 0.6 * hash(sd + i)) / 12, held = style === 1 ? [-0.86 + 0.3 * (1 - u), 0.44 - 0.9 * u] : [-0.98, -0.12 - 0.12 * u];
      brush(g, put(on, bez(lerp(0.2, 0.6, u), lerp(-0.2, -0.86, u), lerp(-0.1, 0.1, u), lerp(-0.3, -1.12, u), lerp(-0.5, -0.66, u), lerp(-0.22, -0.98, u), held[0], held[1], 7)), r * (0.018 + 0.016 * hash(i + sd)), lit, 0);
    }
  }
}
type Box = readonly [number, number, number, number];
const HEADS: Box = [-2.1, -2.1, 1.5, 1.5];
/** hair that hangs or streams from the back of the head: tied back (2), or long (4) */
function fall(g: G, x: number, y: number, r: number, dir: number, style: number, sd: number, wind: number, now: number, col: string, fine: boolean, was?: ArrayLike<number>, at = 0) {
  if (style !== 2 && style !== 4) return;
  const lit = tint(col, "#c98a8c", 0.36), len = style === 2 ? 2.3 : 2.6, w0 = r * (style === 2 ? 0.5 : 1.1), p: number[] = [], n = fine ? 9 : 6;
  for (let j = 0; j <= n; j++) {
    const u = j / n;
    p.push(x - dir * r * len * u * lerp(0.14, 0.94, wind), y + r * len * u * lerp(0.95, 0.34, wind) + Math.sin(now * 5.4 - u * 4 + sd) * r * 0.26 * u * wind);
  }
  const q = hang(p, was, at, 12, 6.5);
  brush(g, q, w0, col, 1);
  if (fine) for (const o of [-0.2, 0.06, 0.26]) brush(g, q.map((v, i) => (i % 2 ? v + o * w0 * (1 - i / q.length) : v)), r * 0.035, lit, 0);
}

// ── someone, from the side ──────────────────────────────────────────────────
const UP = 0.242, LO = 0.243, TORSO = 0.3, ARM = 0.165, HEAD = 0.067;
const low = (a: [number, number]) => Math.cos(a[0]) * UP + Math.cos(a[0] + a[1]) * LO;
const stands = (p: Pose) => Math.max(0.08, low(p.lF), low(p.lB)) + 0.03 + (p.air ?? 0);
/** where a figure's joints are: feet at (x, y), `h` tall standing, facing `dir` */
export function rig(x: number, y: number, h: number, dir: number, p: Pose) {
  const hx = x, hy = y - stands(p) * h, sx = hx + Math.sin(p.lean) * TORSO * h * dir, sy = hy - Math.cos(p.lean) * TORSO * h;
  const tilt = p.lean + p.head, na = p.lean + p.head * 0.5 + (p.curl ?? 0) * 0.5, r = HEAD * h;
  const cx = sx + Math.sin(na) * 0.118 * h * dir, cy = sy - Math.cos(na) * 0.118 * h;
  const limb = (bx: number, by: number, a: [number, number], l1: number, l2: number) => {
    const mx = bx + Math.sin(a[0]) * l1 * h * dir, my = by + Math.cos(a[0]) * l1 * h;
    return [mx, my, mx + Math.sin(a[0] + a[1]) * l2 * h * dir, my + Math.cos(a[0] + a[1]) * l2 * h];
  };
  // an arm hangs from a shoulder that goes where the trunk is turned, and rises with it when it is raised
  const turn = (p.twist ?? 0) * 0.026 * h * dir, sway = (p.hips ?? 0) * 0.014 * h * dir;
  const root = (a: number, side: number) => {
    const up = glide((Math.abs(a) - 0.8) / 1.5) * (a > 0 ? 1 : 0.5);
    return [sx + side * turn + up * 0.006 * h * dir, sy + (0.03 - 0.02 * up) * h];
  };
  const rF = root(p.aF[0], 1), rB = root(p.aB[0], -1);
  const lF = limb(hx + sway, hy, p.lF, UP, LO), lB = limb(hx - sway, hy, p.lB, UP, LO), aF = limb(rF[0], rF[1], p.aF, ARM, ARM * 0.94), aB = limb(rB[0], rB[1], p.aB, ARM, ARM * 0.94), [tF, tB] = pitches(p);
  return { h, dir, y, lean: p.lean, curl: p.curl ?? 0, hx, hy, sx, sy, cx, cy, r, sway, lF, lB, aF, aB, rF, rB, tF, tB, tilt, hand: { x: aF[2], y: aF[3] }, hand2: { x: aB[2], y: aB[3] }, head: { x: cx, y: cy }, hip: { x: hx, y: hy }, sh: { x: sx, y: sy } };
}
export type Rig = ReturnType<typeof rig>;
/** the same pose with a hand kept where it is, at (tx, ty), whatever the body does: the near one, or the far one */
export function holding(x: number, y: number, h: number, dir: number, p: Pose, tx: number, ty: number, far = false): Pose {
  const q = rig(x, y, h, dir, p), [sx, sy] = far ? q.rB : q.rF, a = hold(((tx - sx) * dir) / h, (ty - sy) / h);
  return far ? { ...p, aB: a } : { ...p, aF: a };
}
/** where to put someone so that a foot stays where it was set down: the front one, or the back one */
export const rooted = (foot: number, h: number, dir: number, p: Pose, back = false) => foot - ahead(back ? p.lB : p.lF) * h * dir;
/** where their hips have been, and the back of their head, over the last half second: what their coat and their hair go by */
export function wake(m: Motion, t: number, h: number, dir: number) {
  const w = new Float64Array(PAST * 4);
  for (let i = 0; i < PAST; i++) {
    const { x, y, p } = m(t - i * APART), hy = y - stands(p) * h, na = p.lean + p.head * 0.5 + (p.curl ?? 0) * 0.5, a = p.lean + p.head;
    w[i * 2] = x;
    w[i * 2 + 1] = hy;
    w[PAST * 2 + i * 2] = x + (Math.sin(p.lean) * TORSO + Math.sin(na) * 0.118 - Math.cos(a) * 0.07) * h * dir;
    w[PAST * 2 + i * 2 + 1] = hy - (Math.cos(p.lean) * TORSO + Math.cos(na) * 0.118 + Math.sin(a) * 0.07) * h;
  }
  return w;
}

/** A figure standing where it is, in the pose it is given: feet at (x, y), `h` tall standing, facing `dir`. If they have woken, a strip of red cloth across the brow whose tails stream behind. */
export const figure = (g: G, x: number, y: number, h: number, dir: number, p: Pose, k: Look, now = 0) => drawRig(g, rig(x, y, h, dir, p), k, now);
/** Someone moving: at `t`, by `m` */
export function mover(g: G, m: Motion, t: number, h: number, dir: number, k: Look, now = t) {
  const { x, y, p } = m(t);
  return drawRig(g, rig(x, y, h, dir, p), k, now, wake(m, t, h, dir));
}

/** a hand closed, at (x, y), the arm coming in along `a`: the back of it, the fingers folded under, the thumb across them */
function fistAt(g: G, x: number, y: number, a: number, s: number, side: number, skin: string, skinD: string, ink: string, lw: number, fine: boolean) {
  const c = Math.cos(a), n = Math.sin(a), on: On = (u, v) => [x + (c * u - n * v * side) * s, y + (n * u + c * v * side) * s], near = s * g.px() > 17;
  const shape = near ? through(put(on, [-0.5, -0.36, -0.1, -0.44, 0.34, -0.54, 0.6, -0.57, 0.8, -0.46, 0.94, -0.4, 1.03, -0.18, 1.05, 0.08, 0.98, 0.32, 0.78, 0.51, 0.48, 0.55, 0.12, 0.5, -0.5, 0.36]), 3, true) : through(put(on, [-0.5, -0.4, 0.1, -0.52, 0.72, -0.5, 1.02, -0.16, 0.98, 0.28, 0.66, 0.54, 0.1, 0.52, -0.5, 0.4]), fine ? 3 : 1, true);
  poly(g, shape, skin);
  if (near) {
    poly(g, through(put(on, [-0.5, 0.36, 0.12, 0.5, 0.48, 0.55, 0.78, 0.51, 0.98, 0.32, 0.8, 0.26, 0.4, 0.3, 0.0, 0.22, -0.5, 0.12]), 2, true), skinD);
    // the first finger, bent double; the others behind it
    for (const [q, w] of [[[0.3, -0.36, 0.52, -0.2, 0.6, 0.06, 0.56, 0.26], 0.07], [[0.62, -0.55, 0.76, -0.24, 0.78, 0.04, 0.72, 0.24], 0.075], [[0.94, -0.4, 0.92, -0.12, 0.9, 0.1], 0.055], [[-0.36, -0.12, -0.1, -0.2, 0.1, -0.34], 0.04]] as const) brush(g, through([...put(on, [...q])], 3), s * w, ink, 0);
    brush(g, [...shape, shape[0], shape[1]], lw, ink, 2);
    const thumb = through(put(on, [-0.16, 0.2, 0.08, 0.04, 0.4, 0.08, 0.7, 0.1, 0.86, 0.17, 0.85, 0.29, 0.66, 0.36, 0.36, 0.34, 0.08, 0.42]), 3, true);
    poly(g, thumb, skin);
    poly(g, through(put(on, [-0.1, 0.3, 0.2, 0.25, 0.6, 0.25, 0.84, 0.27, 0.66, 0.35, 0.36, 0.33, 0.08, 0.41]), 2, true), skinD);
    brush(g, thumb, lw * 0.85, ink, 2);
    brush(g, put(on, [0.7, 0.13, 0.78, 0.15, 0.8, 0.22]), lw * 0.6, ink, 0);
    return;
  }
  if (fine) {
    poly(g, put(on, [-0.5, 0.4, 0.1, 0.52, 0.66, 0.54, 0.98, 0.28, 0.7, 0.22, 0.1, 0.24, -0.5, 0.14]), skinD);
    for (const v of [-0.26, 0.0, 0.25]) brush(g, put(on, [0.48, v, 0.78, v - 0.02, 1.0, v + 0.03]), s * 0.07, ink, 0);
    brush(g, put(on, [-0.05, -0.18, 0.3, -0.02, 0.56, 0.2, 0.5, 0.36]), s * 0.09, ink, 0);
  }
  brush(g, [...shape, shape[0], shape[1]], lw, ink, 2);
}
/** how close the lines are on someone this tall */
const pitchOf = (h: number) => clamp(h / 420, 0.62, 1.15);

/** someone, from their joints. `was`: where those have been (`wake`), if they are moving */
export function drawRig(g: G, q: Rig, k: Look, now = 0, was?: ArrayLike<number>) {
  const { h, dir, hx, hy, sx, sy, cx, cy, r, lF, lB, aF, aB } = q, big = h * g.px(), fine = big > 190, rich = big > 430;
  const wind = (k.wind ?? 0) * (1 + 0.14 * drift(now * 0.8, k.seed ?? 0)), sd = k.seed ?? 0, ink = k.ink ?? C.ink, skin = k.skin ?? C.skin, skinD = k.skinD ?? C.skinD, tone = ramp(k), hairCol = k.ink ?? C.hair;
  const lw = Math.max(1.05, h * 0.0056), gap = pitchOf(h);
  g.save();

  // ── the legs: trousers, dark, breaking over the boot
  const leg = (l: number[], hip: number, pitch: number, far: boolean) => {
    const s = sweep(bent(hip, hy, l[0], l[1], l[2], l[3] - 0.012 * h, rich ? 14 : fine ? 10 : 5), dir, (u) => {
      const w = read([[0, 0.052], [0.3, 0.046], [0.55, 0.036], [0.85, 0.031], [1, 0.034]], u) * h;
      return [w, w];
    });
    const n = s.n, co = Math.cos(pitch), si = Math.sin(pitch), on: On = (x, y) => [l[2] + (co * x - si * y) * h * dir, l[3] + (si * x + co * y) * h];
    const boot = through(put(on, [-0.03, -0.03, 0.024, -0.034, 0.034, -0.012, 0.062, 0.002, 0.084, 0.014, 0.084, 0.028, -0.034, 0.03, -0.037, 0.008]), fine ? 3 : 1, true);
    g.lines(pitch + 0.1, l[2], l[3]);
    poly(g, boot, tone(far ? 0.02 : 0.12));
    if (fine) {
      brush(g, put(on, [0.03, -0.006, 0.058, 0.008, 0.078, 0.018]), h * 0.007, tone(0.55), 0);
      brush(g, put(on, [-0.035, 0.022, 0.02, 0.0215, 0.084, 0.023]), lw * 0.8, tone(0.4), 2);
    }
    brush(g, [...boot, boot[0], boot[1]], lw * 0.9, ink, 2);
    const bend = Math.atan2((l[0] - hip) * (l[3] - l[1]) - (l[1] - hy) * (l[2] - l[0]), (l[0] - hip) * (l[2] - l[0]) + (l[1] - hy) * (l[3] - l[1])) * dir, pinch = clamp(Math.abs(bend) / 1.3), in_ = bend < 0 ? -1 : 1;
    cloth(g, s, rich ? 7 : fine ? 5 : 3, { dir, tone, base: far ? 0.07 : 0.24, round: far ? 0.26 : 0.46, slant: 0.12, gap, fold: (u, v) => -0.16 * pinch * Math.exp(-Math.pow((u - 0.5) / 0.1, 2)) * (0.5 + 0.5 * v * in_) });
    if (fine) {
      // where the cloth gathers: over the boot, and behind a bent knee
      for (const [v, w] of [[0.95, 0.95], [0.87, -0.9], [0.8, 0.9]]) {
        const i = Math.round(v * n), [x0, y0] = s.at(i, w), [x1, y1] = s.at(i, w * 0.1);
        brush(g, [x0, y0, lerp(x0, x1, 0.5), y0 + 0.005 * h, x1, y1 + 0.003 * h], h * 0.005, ink, 1);
      }
      if (pinch > 0.05)
        for (let i = -1; i <= 1; i++) {
          const [x0, y0] = s.at(clamp((n >> 1) + i, 0, n), in_ * 0.96), [x1, y1] = s.at(clamp((n >> 1) + i * 2, 0, n), -in_ * 0.2);
          brush(g, [x0, y0, lerp(x0, x1, 0.5), lerp(y0, y1, 0.5), x1, y1], h * 0.0075 * pinch, ink, 1);
        }
    }
    edges(g, s, dir, lw, ink);
  };

  // ── an arm in its sleeve
  const arm = (a: number[], root: number[], far: boolean) => {
    const s = sweep(bent(root[0], root[1] + 0.004 * h, a[0], a[1], lerp(a[0], a[2], 0.86), lerp(a[1], a[3], 0.86), rich ? 16 : fine ? 11 : 5), dir, (u) => {
      const w = read([[0, 0.034], [0.14, 0.043], [0.36, 0.0365], [0.52, 0.0355], [0.85, 0.028], [1, 0.0305]], u) * h;
      return [w, w];
    });
    const n = s.n, ux = a[0] - root[0], uy = a[1] - root[1], fx = a[2] - a[0], fy = a[3] - a[1], bend = Math.atan2(ux * fy - uy * fx, ux * fx + uy * fy) * dir, side = bend < 0 ? -1 : 1, pinch = clamp(Math.abs(bend) / 1.15);
    fistAt(g, lerp(a[0], a[2], 0.93), lerp(a[1], a[3], 0.93), Math.atan2(fy, fx), 0.036 * h, dir, far ? skinD : skin, far ? tint(skinD, C.ink, 0.25) : skinD, ink, lw * 0.9, fine);
    cloth(g, s, rich ? 9 : fine ? 6 : 3, {
      dir, tone, base: far ? 0.2 : 0.52, round: far ? 0.36 : 0.72, slant: 0.2, gap,
      // pinched inside the bend and pulled smooth outside it; a little dark above the cuff
      fold: (u, v) => pinch * 0.34 * Math.exp(-Math.pow((u - 0.5) / 0.13, 2)) * v * side - 0.07 * Math.exp(-Math.pow((u - 0.93) / 0.06, 2)),
    });
    if (fine) {
      const e = n * 0.5, inside = -side;
      if (pinch > 0.04)
        for (let i = 0; i < 5; i++) {
          const o = (i - 2) * (rich ? 1.2 : 0.8), [x0, y0] = s.at(clamp(Math.round(e + o), 0, n), inside * 0.98), [x1, y1] = s.at(clamp(Math.round(e + o * 2.1), 0, n), -inside * (0.05 + 0.4 * hash(sd + i)));
          brush(g, [x0, y0, lerp(x0, x1, 0.55) + (hash(i + sd) - 0.5) * 0.008 * h, lerp(y0, y1, 0.5), x1, y1], h * 0.009 * pinch, i % 2 ? tone(0.04) : ink, 1);
        }
      // the pull of it from the shoulder, and the slack above the cuff
      for (const [u, v0, v1, l] of [[0.16, -0.95, 0.25, 0.12], [0.27, -0.95, 0.1, 0.12], [0.76, 0.95, -0.2, 0.1], [0.84, -0.95, 0.3, 0.05]]) {
        const [x0, y0] = s.at(Math.round(u * n), v0), [x1, y1] = s.at(Math.min(n, Math.round((u + l) * n)), v1);
        brush(g, [x0, y0, lerp(x0, x1, 0.5), lerp(y0, y1, 0.42), x1, y1], h * 0.006, tone(far ? 0 : 0.08), 1);
      }
      // the cuff, turned back
      const c = [...s.at(n - 1, -1.12), ...s.at(n, -1.16), ...s.at(n, 1.16), ...s.at(n - 1, 1.12)];
      g.lines(Math.atan2(fy, fx), a[2], a[3]);
      poly(g, c, tone(far ? 0.24 : 0.64));
      brush(g, [c[0], c[1], c[6], c[7]], lw, ink, 0);
      brush(g, [c[2], c[3], c[4], c[5]], lw * 1.2, ink, 2);
    }
    edges(g, s, dir, lw * 1.05, ink, 1, n, 3);
  };

  // ── the trunk, along a back that bends
  const bow = q.lean * 0.42 - q.curl * 0.9, bx = hx + Math.sin(bow) * 0.16 * h * dir, by = hy - Math.cos(bow) * 0.16 * h, sn = rich ? 14 : fine ? 10 : 5, spine = new Float64Array(sn * 2 + 2);
  for (let i = 0; i <= sn; i++) {
    const u = i / sn, v = 1 - u;
    spine[i * 2] = v * v * hx + 2 * v * u * bx + u * u * sx;
    spine[i * 2 + 1] = v * v * hy + 2 * v * u * by + u * u * (sy - 0.012 * h);
  }
  const trunk = sweep(spine, -dir, (u) => [read([[0, 0.074], [0.22, 0.063], [0.45, 0.067], [0.75, 0.079], [0.92, 0.062], [1, 0.034]], u) * h, read([[0, 0.066], [0.22, 0.06], [0.5, 0.068], [0.76, 0.072], [0.93, 0.05], [1, 0.03]], u) * h]);

  // ── the skirts of the coat: pleats, from the waist to below the knee. It is open down the front: a knee that comes up comes out of it
  const N = rich ? 30 : fine ? 20 : 9, M = rich ? 8 : fine ? 6 : 3, waist = 1, drop = 0.292 * h, floor = q.y - 0.012 * h;
  const past = (l: number[]) => (lerp(l[0], l[2], 0.2) - hx) * dir, knee = (l: number[]) => ((l[0] - hx) * dir) / (UP * h), kF = knee(lF), kB = knee(lB), lead = kF > kB ? lF : lB, up = more(kF, kB, 0.05);
  const thigh = clamp(up - 0.45) * 1.6, most = more(past(lF), past(lB), 0.04 * h), open = 1 - (1 - wind * clamp((most / h - 0.09) / 0.09) * (1 - 0.4 * thigh)) * (1 - 0.94 * glide((up - 0.6) / 0.36));
  const front = lerp(more(0.07 * h, most + 0.03 * h, 0.03 * h), 0.05 * h, open), rear = more(0.074 * h, more(-past(lF), -past(lB), 0.04 * h) + 0.02 * h * (1 - wind), 0.03 * h);
  // how far they are behind the hips: carried back, lifted as the body drops, dragged a little as it rises
  const [dx, dy] = was ? trail(was, 0, 8.6, 0.34) : [0, 0], carried = soft(dx, 0.26 * h), lift = soft(Math.max(0, -dy), 0.09 * h), sag = soft(Math.max(0, dy), 0.02 * h);
  const [tbx, tby] = trunk.at(waist, -1), [tfx, tfy] = trunk.at(waist, 1), PLEATS = TAU * 2.7, ph0 = sd * 1.7 + now * 1.5 * wind;
  const hem = (u: number, far = 0): [number, number] => {
    // (on the far side the folds are the other way about, but for the two edges, where it is the same cloth)
    const w = wind * Math.pow(1 - u, 1.25), f = u * PLEATS + ph0 + far * Math.PI * clamp(Math.min(u, 1 - u) * 7), wave = Math.sin(now * 5.1 - (1 - u) * 3.4 + sd), free = 1 - 0.45 * u;
    const x = lerp(-rear, front, u) - w * (0.27 + 0.034 * wave) * h + Math.cos(f) * 0.009 * h + (u - 0.45) * lift * 1.3;
    const y = drop - w * (0.1 + 0.05 * wave) * h - thigh * u * 0.03 * h + Math.sin(f) * 0.0085 * h * (0.35 + 0.9 * wind * (1 - u)) - 0.012 * h * Math.sin(u * Math.PI) - (lift + Math.abs(carried) * 0.22) * free + sag;
    return [hx + x * dir + carried * free, Math.min(floor, hy + y)];
  };
  const rib = (u: number) => {
    const x0 = lerp(tbx, tfx, u), y0 = lerp(tby, tfy, u), [x2, y2] = hem(u), w = wind * (1 - u), over = clamp(thigh) * u * u * (1 - open * 0.8);
    // blown cloth leaves the back late and sweeps out; cloth over a raised thigh lies along it, and falls from the knee
    const kx = lerp(lerp(x0, x2, 0.5 - 0.22 * w) - carried * 0.16, lead[0] + dir * 0.045 * h, over), ky = lerp(lerp(y0, y2, 0.52 + 0.1 * w), lead[1] - 0.05 * h, over), p: number[] = [];
    for (let j = 0; j <= M; j++) {
      const t = j / M, v = 1 - t;
      p.push(v * v * x0 + 2 * v * t * kx + t * t * x2, v * v * y0 + 2 * v * t * ky + t * t * y2);
    }
    return p;
  };
  const skirt = () => {
    // the far side of it, seen under the hem: the lining
    const back = rib(0), hemline: number[] = [], inner: number[] = [];
    for (let j = 0; j <= M; j++) {
      const t = j / M, k = 0.55 * clamp(wind);
      inner.push(lerp(back[j * 2], lerp(tbx, back[M * 2], t), k), lerp(back[j * 2 + 1], lerp(tby, back[M * 2 + 1], t), k));
    }
    for (let i = 1; i <= N; i++) inner.push(...hem(i / N, 1));
    inner.push(tfx, tfy);
    g.lines(1.4, hx, hy);
    poly(g, inner, tone(0));
    brush(g, inner.slice(0, -2), lw, ink, 2);
    for (let i = 0; i <= N; i++) {
      const u = i / N, p = rib(u), crest = 0.1 + 0.62 * Math.pow(0.5 + 0.5 * Math.sin(u * PLEATS + ph0 + 0.6), 1.2) + 0.05 * (hash(sd + i) - 0.5);
      hemline.push(p[M * 2], p[M * 2 + 1]);
      for (let j = 0; j <= M; j++) {
        const t = j / M, o = i * (M + 1) + j;
        AT[o * 2] = p[j * 2];
        AT[o * 2 + 1] = p[j * 2 + 1];
        ON[o * 2] = t * drop;
        ON[o * 2 + 1] = u * 0.2 * h + t * drop * 0.1;
        // the folds are shut at the belt, and open toward the hem
        TONE[o] = tone(lerp(0.4, crest, 0.5 + 0.5 * t) + 0.22 * u - 0.06 * wind * (1 - u) - 0.16 * Math.exp(-t * 5));
      }
    }
    g.mesh(N + 1, M + 1, AT, ON, TONE, gap);
    if (fine)
      // the bottom of each fold, a line that gives out as it climbs, wherever the fold has got to
      for (let i = Math.ceil((ph0 + 0.6 + Math.PI / 2) / TAU); ; i++) {
        const u = (i * TAU - Math.PI / 2 - 0.6 - ph0) / PLEATS;
        if (u >= 1) break;
        const w = clamp(u / 0.09) * clamp((1 - u) / 0.09), p = rib(u), line: number[] = [];
        for (let j = M; j >= 1; j--) line.push(p[j * 2], p[j * 2 + 1]);
        if (w > 0.03) brush(g, line, h * (0.005 + 0.004 * clamp(wind) + (k.band ? 0.002 : 0)) * w, ink, 1);
      }
    brush(g, hemline, lw * 1.3, ink, 2);
    brush(g, back, lw * 1.2, ink, 2);
    brush(g, rib(1), lw, ink, 2);
  };

  const body = () => {
    const n = trunk.n, bowed = clamp(q.lean / 0.7);
    cloth(g, trunk, rich ? 11 : fine ? 7 : 4, {
      dir, tone, base: 0.42, round: 0.7, slant: 0.34, gap,
      fold: (u, v) => -0.16 * Math.exp(-u * 8) - 0.1 * bowed * Math.exp(-Math.pow((u - 0.3) / 0.14, 2)) * clamp(v + 0.2) + 0.05 * Math.sin(u * 7 + v * 3 + sd),
    });
    if (fine) {
      // drawn from the shoulder down to the waist, and up out of the skirts
      for (let i = 0; i < 6; i++) {
        const v = lerp(-0.7, 0.55, i / 5) + 0.14 * (hash(sd + i * 2) - 0.5), i0 = Math.round(n * (0.86 - 0.12 * hash(sd + i))), p: number[] = [];
        for (let j = 0; j <= 4; j++) p.push(...trunk.at(Math.round(lerp(i0, i % 2 ? n * 0.36 : waist, j / 4)), v + lerp(0.34, 0, j / 4) * (i % 2 ? 1 : -1) * 0.6));
        brush(g, through(p, 2), h * (0.005 + 0.0035 * hash(sd + i * 5)), i % 2 ? tone(0.06) : ink, 0);
      }
      // what a bent waist does to the front of it
      if (bowed > 0.05)
        for (let i = 0; i < 3; i++) brush(g, [...trunk.at(Math.round(n * (0.2 + 0.1 * i)), 0.98), ...trunk.at(Math.round(n * (0.22 + 0.1 * i)), 0.5), ...trunk.at(Math.round(n * (0.17 + 0.12 * i)), 0.02)], h * 0.0075 * bowed, ink, 1);
      for (let i = 0; i < 3; i++) disc(g, ...trunk.at(Math.round(n * (0.3 + 0.2 * i)), 0.74), h * 0.0058, ink);
      brush(g, trunk.along(0.86, waist, n - 2), lw * 0.8, ink, 0);
    }
    // at the line, a belt, where the skirts are gathered in
    if (!k.band) {
      const [b0, b1] = [trunk.at(waist, -1.05), trunk.at(waist, 1.05)], [u0, u1] = [trunk.at(waist + 1, -1.05), trunk.at(waist + 1, 1.05)], f = (fine ? 0.09 : 0.055) * n;
      poly(g, [...b0, ...b1, lerp(b1[0], u1[0], f), lerp(b1[1], u1[1], f), lerp(b0[0], u0[0], f), lerp(b0[1], u0[1], f)], tone(0.1), ink, lw * 0.9);
      if (fine) brush(g, [lerp(b0[0], u0[0], f * 0.6), lerp(b0[1], u0[1], f * 0.6), lerp(b1[0], u1[0], f * 0.6), lerp(b1[1], u1[1], f * 0.6)], h * 0.004, tone(0.6), 0);
    }
    brush(g, trunk.along(-1, waist), lw * 1.2, ink, 2);
    brush(g, trunk.along(1, waist), lw, ink, 2);
  };

  // ── the head
  const held = clamp(q.tilt, -0.62, 1.4) * 0.9, co = Math.cos(held), si = Math.sin(held);
  const on: On = (x, y) => [cx + dir * (co * x - si * y) * r, cy + (si * x + co * y) * r];
  const headOn = () => {
    // the neck
    const [nx, ny] = on(-0.14, 0.56), neck = sweep([sx, sy + 0.02 * h, lerp(sx, nx, 0.5), lerp(sy, ny, 0.5), nx, ny], -dir, () => [0.029 * h, 0.027 * h]);
    cloth(g, neck, 4, { dir, tone: skins(skin, skinD), base: 0.42, round: 0.5, gap });
    brush(g, neck.along(1), lw, ink, 2);
    const [fx, fy] = on(-0.86, k.hair === 2 ? -0.3 : 0.1);
    fall(g, fx, fy, r, dir, k.hair ?? 0, sd, Math.min(1.1, wind), now, hairCol, fine, was, PAST * 2);
    if (k.band) tails(g, ...on(-1.08, -0.2), h * 0.27 * k.band, dir, now, sd, wind, C.red, was, PAST * 2, true);
    // the head keeps its shape, and is kept; the locks on it blow about, and fall behind it when it moves
    const R = g.flat ? ([11, 22, 46].find((v) => v >= r * g.px() * 0.98) ?? 60) : fine ? 32 : 12;
    const kept = g.once(`head|${skin}|${skinD}|${ink}|${hairCol}|${k.hair ?? 0}|${sd}|${k.band ? 1 : 0}|${R}`, R, HEADS, (o) => head(o, (x, y) => [x * R, y * R], R, k, Math.max(1.1, R * (fine ? 0.084 : 0.12)), R > 14));
    const [tx, ty] = was ? trail(was, PAST * 2, 13, 0.4) : [0, 0], wx = soft((tx * dir) / r, 0.6) - 0.3 * wind, wy = soft(ty / r, 0.5);
    g.save();
    g.translate(cx, cy);
    g.scale(dir, 1);
    g.rotate(held);
    g.set(kept, r, [co * wx + si * wy, co * wy - si * wx, 0.035 + 0.06 * wind, now * 6 + sd]);
    g.restore();
  };
  const collar = () => {
    // turned up against the weather
    const a = q.lean * 1.05, ux = Math.sin(a) * dir, uy = -Math.cos(a), at = (f: number, u: number): [number, number] => [sx + (-uy * f * dir + ux * u) * h, sy + (ux * dir * f + uy * u) * h];
    const c = (p: number[]) => put(at, p);
    const back = through(c([-0.05, -0.022, -0.056, 0.03, -0.044, 0.062, -0.008, 0.054, 0.034, 0.028, 0.054, 0.002, 0.05, -0.03]), fine ? 3 : 1);
    g.lines(a + 0.5, sx, sy);
    poly(g, back, tone(0.3));
    if (fine) {
      poly(g, through(c([-0.022, -0.012, -0.012, 0.03, 0.014, 0.036, 0.04, 0.022, 0.058, -0.006, 0.056, -0.052, 0.03, -0.03]), 2, true), tone(0.7));
      brush(g, c([0.034, 0.028, 0.05, -0.012, 0.056, -0.055]), h * 0.0065, ink, 0);
      brush(g, c([-0.046, 0.0, -0.05, 0.03, -0.04, 0.054]), h * 0.01, tone(0.05), 0);
    }
    brush(g, back, lw * 1.05, ink, 2);
  };

  arm(aB, q.rB, true);
  leg(lB, hx - q.sway, q.tB, true);
  leg(lF, hx + q.sway, q.tF, false);
  skirt();
  body();
  headOn();
  collar();
  arm(aF, q.rF, false);
  g.restore();
  return q;
}

// ── a hand, close to ────────────────────────────────────────────────────────
/** a shape with its corners eased, not rounded away: bone under skin */
function eased(p: number[], ease: number) {
  const q: number[] = [], n = p.length / 2;
  for (let i = 0; i < n; i++) {
    const [ax, ay, bx, by, cx, cy] = [p[((i + n - 1) % n) * 2], p[((i + n - 1) % n) * 2 + 1], p[i * 2], p[i * 2 + 1], p[((i + 1) % n) * 2], p[((i + 1) % n) * 2 + 1]];
    const [sx, sy, ex, ey] = [lerp(bx, ax, ease), lerp(by, ay, ease), lerp(bx, cx, ease), lerp(by, cy, ease)];
    for (let k = 0; k <= 3; k++) {
      const u = k / 3, v = 1 - u;
      q.push(v * v * sx + 2 * v * u * bx + u * u * ex, v * v * sy + 2 * v * u * by + u * u * ey);
    }
  }
  return q;
}
/** A hand, `s` wide, the palm toward us and the fingers off to the right: open (`curl` 0), or closed into a fist (1) one finger after another. Its forearm runs off to the left, in a sleeve (`cloth`) if there is one, whose folds `flex` works. `part`: only what is behind something it holds (1), or only the fingers that go round it (2) */
export function fist(g: G, x: number, y: number, s: number, rot: number, col: string, shade: string, o: { rim?: string; cloth?: [string, string]; curl?: number; part?: 1 | 2; flex?: number } = {}) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(s, s);
  const m = g.getTransform(), w0 = clamp(4.4 / Math.hypot(m.a, m.b), 0.01, 0.03), ink = C.ink, core = tint(shade, ink, 0.34), lit = o.rim ?? tint(col, "#fffaf0", 0.6), half = tint(col, shade, 0.5), curl = o.curl ?? 1, gap = clamp(s / 330, 0.55, 1);
  g.lines(-0.5);
  const crease = (p: number[], w = 1, c: Ink = ink) => brush(g, through(p, 4), w0 * w, c, 0);
  const block = (p: number[], fill: Ink, line = 1, ease = 0.32) => {
    const q = eased(p, ease);
    poly(g, q, fill);
    if (line) brush(g, [...q, q[0], q[1]], w0 * line, ink, 2);
  };
  if (o.part !== 2) {
    // the wrist and the forearm: one length, round in the light
    const arm = sweep([-0.25, 0.02, -0.8, 0.005, -1.3, 0.005, -2.2, 0.0, -4.2, 0.0], 1, (u) => {
      const w = read([[0, 0.38], [0.14, 0.335], [0.28, 0.335], [1, 0.5]], u);
      return [w, w];
    });
    cloth(g, arm, 9, { dir: 1, tone: skins(col, shade), base: 0.62, round: 0.7, gap });
    edges(g, arm, 1, w0 * 1.2, ink);
    for (const [v, l] of [[-0.16, 0.34], [-0.02, 0.5], [0.1, 0.3]]) crease([-0.5, v, -0.5 - l * 0.5, v + 0.015, -0.5 - l, v - 0.01], 0.8);
    if (o.cloth) sleeve(g, w0, ramp({ body: o.cloth[0], shade: o.cloth[1], band: 1 }), gap, o.flex ?? 0);
    // the hand itself: the palm of it, and the ball of the thumb underneath
    block([-0.5, -0.36, -0.24, -0.47, 0.1, -0.52, 0.42, -0.5, 0.5, 0.0, 0.46, 0.44, 0.16, 0.54, -0.22, 0.52, -0.46, 0.42, -0.52, 0.05], col, 1.3);
    poly(g, eased([-0.5, 0.12, -0.2, 0.06, 0.1, 0.1, 0.16, 0.5, -0.22, 0.5, -0.45, 0.4], 0.3), shade);
    poly(g, eased([-0.44, 0.34, -0.1, 0.36, 0.3, 0.38, 0.4, 0.45, 0.16, 0.53, -0.22, 0.51], 0.3), core);
    poly(g, [-0.4, -0.35, -0.26, -0.43, -0.14, -0.46, -0.16, -0.36, -0.3, -0.3], lit);
    // its lines, for as long as it is open enough to read
    if (curl < 0.8) {
      const w = 1 - curl / 0.8;
      crease([0.4, -0.2, 0.12, -0.12, -0.14, -0.16, -0.3, -0.3], 1.1 * w, core);
      crease([0.42, -0.02, 0.16, 0.02, -0.1, -0.02, -0.34, -0.1], 1.1 * w, core);
      crease([0.3, 0.16, 0.08, 0.14, -0.14, 0.2, -0.24, 0.4], 1.3 * w, core);
    }
    for (const [y0, y1] of [[-0.25, -0.38], [-0.14, -0.2], [-0.04, -0.02]]) crease([-0.48, y0, -0.3, lerp(y0, y1, 0.5) - 0.012, -0.15, y1], 0.8, core);
    crease([-0.47, 0.1, -0.36, 0.02, -0.2, 0.02], 0.9);
  }
  if (o.part !== 1) {
    // Four fingers, the little one on top and first to close. Each goes from its knuckle to the joint, and from the joint on; seen from here, a finger that bends comes toward us, and then points back the way it came.
    const F = [[-0.53, -0.3, 0.447, 0.34, 0.473], [-0.312, -0.06, 0.497, 0.43, 0.558], [-0.072, 0.18, 0.512, 0.46, 0.576], [0.168, 0.43, 0.489, 0.42, 0.522]];
    F.forEach(([a, b, base, l1, l2], i) => {
      const c = glide(clamp(curl * 1.45 - i * 0.15)), a1 = lerp(0.12, 1.4, c), h = b - a, slope = (1 - c) * (i - 1.5) * 0.085;
      const joint = base + l1 * Math.cos(a1), tip = joint + l2 * Math.cos(a1 + lerp(0.1, 1.72, c)) * lerp(1, 1.12, c), x1 = more(joint + 0.045, tip + 0.03, 0.03) + 0.01, x0 = -more(0.08 - base, 0.06 - tip, 0.03), at = (p: number[]) => p.map((v, q) => (q % 2 ? v + (p[q - 1] - base) * slope : v));
      if (i) poly(g, at([x0 + 0.05, a - 0.03, x1 - 0.14, a - 0.03, x1 - 0.14, a + h * 0.2, x0 + 0.05, a + h * 0.2]), ink);
      block(at([x0, a + h * 0.12, x1 - 0.15, a - 0.004, x1 - 0.02, a + h * 0.14, x1, a + h * 0.55, x1 - 0.035, b - h * 0.06, x1 - 0.17, b, x0 + 0.01, b - h * 0.03]), i === 3 ? half : col, 1.15, 0.26);
      poly(g, at([x0 + 0.02, b - h * 0.36, x1 - 0.18, b - h * 0.3, x1 - 0.01, b - h * 0.42, x1 - 0.045, b - h * 0.08, x1 - 0.17, b - h * 0.03, x0 + 0.02, b - h * 0.05]), i > 1 ? core : shade);
      poly(g, at([x0 + 0.06, a + h * 0.2, x1 - 0.16, a + h * 0.09, x1 - 0.06, a + h * 0.2, x1 - 0.17, a + h * 0.3, x0 + 0.08, a + h * 0.36]), i === 3 ? col : lit);
      // the joint: skin gathered over bone; and the crease of the last one, on a finger held out
      const jx = lerp(joint, x1 - 0.14, c);
      crease(at([jx - 0.015, a + h * 0.06, jx + 0.015, a + h * 0.36, jx - 0.01, a + h * 0.66]), 0.85);
      crease(at([jx - 0.05, a + h * 0.16, jx - 0.03, a + h * 0.38, jx - 0.045, a + h * 0.56]), 0.55, core);
      const jy = lerp(joint, tip, 0.5);
      if (c < 0.6) crease(at([jy, a + h * 0.1, jy + 0.012, a + h * 0.4, jy, a + h * 0.7]), 0.7 * clamp((tip - joint) / 0.3) * (1 - c / 0.6), core);
      else crease(at([x0 + 0.055, a + h * 0.12, x0 + 0.02, a + h * 0.5, x0 + 0.055, a + h * 0.92]), 1.1 * ((c - 0.6) / 0.4));
    });
    // the thumb, last of all: from the wrist side, over the first two
    const c = glide(clamp(curl * 1.7 - 0.7)), th = (1 - c) * 0.82, co = Math.cos(th), si = Math.sin(th), at = (p: number[]) => {
      const q: number[] = [];
      for (let i = 0; i < p.length; i += 2) {
        const dx = (p[i] + 0.42) * (1 + 0.1 * (1 - c)), dy = p[i + 1] - 0.27;
        q.push(-0.42 + co * dx - si * dy, 0.27 + si * dx + co * dy);
      }
      return q;
    };
    if (c > 0.5) poly(g, at([0.0, 0.3, 0.44, 0.27, 0.5, 0.3, 0.3, 0.36, 0.0, 0.37]), core);
    block(at([-0.46, 0.22, -0.36, 0.08, -0.2, 0.05, -0.04, 0.09, 0.16, 0.11, 0.36, 0.1, 0.46, 0.16, 0.455, 0.25, 0.36, 0.3, 0.14, 0.31, -0.06, 0.34, -0.26, 0.43, -0.42, 0.4]), col, 1.3, 0.36);
    poly(g, at([-0.41, 0.3, -0.22, 0.29, -0.02, 0.24, 0.18, 0.225, 0.44, 0.215, 0.44, 0.25, 0.36, 0.288, 0.14, 0.298, -0.06, 0.328, -0.26, 0.418, -0.4, 0.385]), shade);
    poly(g, at([-0.24, 0.16, -0.08, 0.1, 0.06, 0.11, 0.18, 0.15, 0.04, 0.17, -0.12, 0.18]), lit);
    crease(at([0.05, 0.1, 0.09, 0.16, 0.07, 0.24]), 0.9);
    crease(at([0.1, 0.11, 0.13, 0.16, 0.11, 0.21]), 0.55, core);
    block(at([0.31, 0.118, 0.42, 0.135, 0.435, 0.205, 0.32, 0.205]), lit, 0.7, 0.34);
  }
  g.restore();
}
/** the sleeve of a hand close to: folds pushed up behind the cuff, and dragged along the arm. It goes on well past where a wide screen would see the end of it: a tall one sees further down */
function sleeve(g: G, w0: number, tone: Tone, gap: number, flex: number) {
  const up = -0.5, dn = 0.54, s = sweep([-1.0, 0.02, -1.5, 0.02, -2.2, 0.02, -3.2, 0.02, -4.2, 0.02, -6.4, 0.02, -9.4, 0.02], 1, (u) => {
    const w = 0.52 + 0.45 * u + 0.02 * flex * Math.sin(u * 21);
    return [w, w];
  });
  cloth(g, s, 11, { dir: 1, tone, base: 0.44, round: 0.95, slant: 0.05, gap, fold: (u, v) => 0.08 * Math.sin(v * 8 + u * 7.5) + 0.05 * flex * Math.sin(v * 5 - u * 13.5) });
  for (let i = 0; i < 11; i++) {
    const a = (i + 0.5) / 11, x0 = -1.08 - 0.12 * hash(i), y0 = lerp(up, dn, a), l = (0.5 + 1.1 * hash(i * 2.3)) * (1 + 0.12 * flex), b = clamp(a + 0.3 * (hash(i * 3.1) - 0.5) + 0.03 * flex);
    const p = through([x0, y0, x0 - l * 0.4, lerp(up - 0.1, dn + 0.1, lerp(a, b, 0.2)), x0 - l * 0.75, lerp(up - 0.2, dn + 0.2, lerp(a, b, 0.7)), x0 - l, lerp(up - 0.25, dn + 0.25, b)], 4);
    brush(g, p, w0 * (2.2 + 2.4 * hash(i)), i % 3 ? tone(0.04) : tone(0.16), 1);
    if (i % 2) brush(g, p.map((v, q) => (q % 2 ? v + w0 * 3.4 : v)), w0 * 2, tone(0.86), 1);
  }
  edges(g, s, 1, w0 * 1.5, C.ink);
  const cuff = sweep([-0.84, 0.02, -1.02, 0.02, -1.22, 0.02], 1, (u) => [0.555 + 0.03 * u, 0.555 + 0.03 * u]), crease = (p: number[], w: number) => brush(g, through(p, 4), w0 * w, C.ink, 0);
  cloth(g, cuff, 11, { dir: 1, tone, base: 0.56, round: 0.9, slant: 1.2, gap });
  crease([-0.86, up - 0.05, -0.82, 0, -0.86, dn + 0.05], 1.5);
  crease([-1.2, up - 0.08, -1.25, 0, -1.2, dn + 0.08], 1.3);
  crease([-0.86, up - 0.05, -1.2, up - 0.08], 1.2);
  crease([-0.86, dn + 0.05, -1.2, dn + 0.08], 1.6);
}

// ── face on ─────────────────────────────────────────────────────────────────
const FACES: Box = [-1.6, -1.7, 1.6, 2.2];
export type Face = {
  behind?: boolean; now?: number;
  /** turned to one side (-1 .. 1), and tipped */
  turn?: number; tilt?: number;
  /** the eyes shut, 0 .. 1; a laugh, how wide */
  blink?: number; laugh?: number;
};
/** a head from the front (or, `behind`, from the back) */
export function headFront(g: G, x: number, y: number, r: number, k: Look, o: Face = {}) {
  const fine = r * g.px() > 15, ink = k.ink ?? C.ink, skin = k.skin ?? C.skin, skinD = k.skinD ?? C.skinD, style = k.hair ?? 0, sd = k.seed ?? 0, t = o.turn ?? 0, now = o.now ?? 0;
  const R = g.flat ? ([12, 24, 48].find((v) => v >= r * g.px() * 0.98) ?? 90) : fine ? 32 : 12;
  const ca = Math.cos(o.tilt ?? 0), sa = Math.sin(o.tilt ?? 0), on: On = (a, b) => [x + (ca * a - sa * b) * r, y + (sa * a + ca * b) * r];
  // what doesn't change (the skull, the hair, the band) is kept; what does (the eyes, the mouth) is drawn over it
  const down = (what: "back" | "over") => {
    if (g.keeping) return skull(g, on, r, k, what, !!o.behind, fine);
    const c = g.once(`face|${what}|${skin}|${skinD}|${ink}|${style}|${sd}|${k.band ? 1 : 0}|${o.behind ? 1 : 0}|${R}`, R, FACES, (p) => skull(p, (a, b) => [a * R, b * R], R, k, what, !!o.behind, fine));
    g.save();
    g.translate(x, y);
    g.rotate(o.tilt ?? 0);
    g.set(c, r, [0, 0, 0.03, now * 3 + sd]);
    g.restore();
  };
  down("back");
  if (o.behind) {
    if (k.band) tails(g, ...on(0.14, -0.06), r * 2.5, 1, now, sd, 0.22);
  } else if (r * g.px() > 5) {
    const w = Math.max(1, r * 0.066), dx = t * 0.13, laugh = o.laugh ?? k.smile ?? 0, shut = clamp(Math.max(o.blink ?? 0, laugh * 1.2 - 0.3)), glad = clamp(laugh * 2 - 0.5);
    for (const s of [-1, 1]) {
      brush(g, put(on, [s * 0.16 + dx, -0.24 - 0.05 * laugh, s * 0.36 + dx, -0.33 - 0.05 * laugh, s * 0.58 + dx, -0.24]), w * 1.35, C.hair, 0);
      // the lids: open, down, or pushed up from below by a laugh
      const end = lerp(-0.05, 0.01 - 0.01 * glad, shut), mid = lerp(-0.105, lerp(0.03, -0.12, glad), shut);
      brush(g, put(on, [s * 0.17 + dx, end, s * 0.36 + dx, mid, s * 0.55 + dx, end]), w * 1.25, C.hair, 0);
      if (fine && shut < 0.9) {
        disc(g, ...on(s * 0.355 + dx * 1.3, lerp(-0.062, -0.02, shut)), r * 0.055 * (1 - shut), C.hair);
        brush(g, put(on, [s * 0.24 + dx, 0.0, s * 0.36 + dx, 0.025, s * 0.48 + dx, 0.0]), w * 0.45 * (1 - shut), ink, 0);
      }
    }
    brush(g, put(on, [-0.04 + dx * 1.4, -0.02, -0.09 + dx * 1.5, 0.24, -0.02 + dx * 1.4, 0.33, 0.08 + dx * 1.4, 0.31]), w * 0.75, ink, 0);
    if (laugh > 0.05) {
      const W = 0.2 + 0.13 * laugh;
      poly(g, through(put(on, [-W + dx, 0.5 - 0.04 * laugh, 0 + dx, 0.53 - 0.02 * laugh, W + dx, 0.5 - 0.04 * laugh, W * 0.62 + dx, 0.55 + 0.13 * laugh, 0 + dx, 0.56 + 0.19 * laugh, -W * 0.62 + dx, 0.55 + 0.13 * laugh]), 2, true), C.dyeD, ink, w * 0.7);
      if (fine && laugh > 0.4) poly(g, put(on, [-W * 0.72 + dx, 0.5 - 0.01 * laugh, 0 + dx, 0.53, W * 0.72 + dx, 0.5 - 0.01 * laugh, W * 0.6 + dx, 0.56, 0 + dx, 0.59, -W * 0.6 + dx, 0.56]), C.note);
      if (fine) for (const s of [-1, 1]) brush(g, put(on, [s * 0.26 + dx, 0.26, s * 0.42 + dx, 0.38, s * 0.42 + dx, 0.54]), w * 0.6 * laugh, ink, 0);
    } else brush(g, put(on, [-0.22 + dx, 0.55, 0 + dx, 0.57, 0.22 + dx, 0.54]), w, ink, 0);
  }
  down("over");
}
function skull(g: G, on: On, r: number, k: Look, what: "back" | "over", behind: boolean, fine: boolean) {
  const ink = k.ink ?? C.ink, skin = k.skin ?? C.skin, skinD = k.skinD ?? C.skinD, style = k.hair ?? 0, sd = k.seed ?? 0, lw = Math.max(1.1, r * (fine ? 0.075 : 0.1)), loose = style === 0 ? 1 : 0.2;
  const mass = (from: number, to: number, w: number) => {
    const p: number[] = [], n = fine ? 22 : 11;
    for (let i = 0; i <= n; i++) {
      const a = lerp(from, to, i / n), k2 = 1 + loose * (0.05 + 0.1 * Math.abs(Math.sin((i * 27.5) / n + sd)));
      p.push(Math.cos(a) * w * k2, -0.12 + Math.sin(a) * 1.04 * k2);
    }
    return p;
  };
  g.lines(1.1);
  if (what === "back") {
    if ((style === 2 || style === 4) && behind) poly(g, through(put(on, style === 2 ? [-0.2, 0.2, 0.2, 0.2, 0.3, 0.9, 0.16, 1.7, 0, 1.95, -0.16, 1.7, -0.3, 0.9] : [-0.8, -0.5, 0.8, -0.5, 0.92, 0.5, 0.8, 1.6, 0.3, 1.8, -0.3, 1.8, -0.8, 1.6, -0.92, 0.5]), 2, true), C.hair);
    else if (style === 4) for (const s of [-1, 1]) poly(g, through(put(on, [s * 0.5, -0.6, s * 0.86, -0.5, s * 0.96, 0.3, s * 1.0, 1.0, s * 0.86, 1.55, s * 0.62, 1.7, s * 0.6, 1.1, s * 0.66, 0.4]), 2, true), C.hair);
    if (behind) return;
    for (const s of [-1, 1]) poly(g, put(on, [s * 0.7, -0.12, s * 0.84, -0.14, s * 0.82, 0.14, s * 0.7, 0.24]), skinD, ink, lw * 0.6);
    const jaw = through(put(on, [0.0, 0.98, 0.24, 0.92, 0.5, 0.64, 0.68, 0.2, 0.74, -0.24, 0.6, -0.7, 0, -0.92, -0.6, -0.7, -0.74, -0.24, -0.68, 0.2, -0.5, 0.64, -0.24, 0.92]), fine ? 3 : 1, true);
    poly(g, jaw, skin);
    if (fine) {
      poly(g, through(put(on, [-0.74, -0.24, -0.68, 0.2, -0.5, 0.64, -0.24, 0.92, 0, 0.98, -0.12, 0.8, -0.34, 0.5, -0.46, 0.14, -0.5, -0.3]), 2, true), skinD);
      for (const s of [-1, 1]) poly(g, through(put(on, [s * 0.14, -0.16, s * 0.36, -0.24, s * 0.56, -0.14, s * 0.5, 0.02, s * 0.2, 0.02]), 2, true), tint(skin, skinD, 0.7));
      poly(g, put(on, [0.04, -0.1, -0.12, 0.26, 0.0, 0.34, 0.1, 0.3]), tint(skin, skinD, 0.85));
    }
    brush(g, [...jaw, jaw[0], jaw[1]], lw, ink, 2);
    return;
  }
  // the hair, down to the brow
  if (!behind) poly(g, put(on, [...mass(Math.PI * 0.97, Math.PI * 2.03, 0.84), 0.78, 0.02, 0.68, -0.16, 0.6, -0.42, 0.34, -0.62, 0.06, -0.72, -0.28, -0.6, -0.58, -0.4, -0.68, -0.14, -0.78, 0.04]), C.hair);
  else {
    poly(g, put(on, [...mass(Math.PI * 0.86, Math.PI * 2.14, 0.84), 0.52, 0.62, 0.2, 0.72, -0.2, 0.72, -0.52, 0.62]), C.hair);
    for (const s of [-1, 1]) if (style === 1) poly(g, put(on, [s * 0.76, -0.1, s * 0.88, -0.1, s * 0.84, 0.16, s * 0.74, 0.2]), skinD, ink, lw * 0.6);
  }
  if (style === 3) poly(g, through(put(on, [-0.3, -1.04, -0.32, -1.26, 0.0, -1.4, 0.34, -1.26, 0.32, -1.04]), 3, true), C.hair);
  if (fine) {
    const lit = tint(C.hair, "#c98a8c", 0.45);
    for (let i = 0; i < (style === 0 ? 14 : 9); i++) {
      if (style === 0) {
        const a = Math.PI * (1.08 + 0.84 * hash(sd + i * 3.7)), d = 0.62 + 0.34 * hash(sd + i * 5.1), a0 = hash(sd + i) * TAU, q: number[] = [];
        for (let j = 0; j <= 5; j++) q.push(Math.cos(a) * d * 0.84 + Math.cos(a0 + j * 0.5) * 0.15, -0.16 + Math.sin(a) * d + Math.sin(a0 + j * 0.5) * 0.12);
        brush(g, put(on, q), r * 0.036, lit, 0);
        const b = Math.PI * (1.02 + (0.96 * i) / 13), bx = Math.cos(b) * 0.88, byy = -0.12 + Math.sin(b) * 1.04;
        g.loose(1, hash(sd + i));
        brush(g, put(on, [bx, byy, bx * 1.16, byy * 1.12, bx * 1.24 + 0.1 * Math.sin(i * 3 + sd), byy * 1.12 + 0.12, bx * 1.12 + 0.14 * Math.sin(i * 3 + sd), byy + 0.12]), r * 0.13, C.hair, 1);
        g.loose(0);
      } else {
        // from the parting, down each side
        const s = i % 2 ? 1 : -1, u = (Math.floor(i / 2) + 1) / 5;
        brush(g, put(on, bez(0.05, -1.08 + 0.3 * (1 - u) * (behind ? 0 : 1), s * 0.4 * u, -1.06 + 0.1 * (1 - u), s * (0.5 + 0.34 * u), -0.8 + 0.2 * (1 - u), s * (0.56 + 0.26 * u), behind ? 0.4 : -0.3 + 0.2 * u, 6)), r * 0.026, lit, 0);
      }
    }
  }
  if (k.band) {
    const y0 = behind ? -0.14 : -0.42, p = put(on, [-0.82, y0 + 0.02, -0.4, y0 - 0.06 + (behind ? 0.1 : 0), 0, y0 - 0.08 + (behind ? 0.14 : 0), 0.4, y0 - 0.06 + (behind ? 0.1 : 0), 0.82, y0 + 0.02]), wide = fine ? 0.32 : 0.42;
    brush(g, p, r * wide, ink, 2);
    brush(g, p, r * wide - lw * 1.2, C.red, 2);
    if (behind) disc(g, ...on(0.12, y0 + 0.06), r * 0.15, C.redD);
  }
}

export type Front = Face & {
  /** the trunk leaning to one side, and the shoulders tipped */
  sway?: number; tip?: number;
  /** where their hands are: [left x, y, right x, y]; and whether to draw the arms at all */
  hands?: number[]; arms?: boolean;
  /** the breath in them, 0 .. 1 */
  breath?: number;
};
/** where an elbow goes, between a shoulder and a hand: out to the side, and down */
function elbow(ax: number, ay: number, wx: number, wy: number, s: number, h: number) {
  const dx = wx - ax, dy = wy - ay, d = Math.max(1, Math.hypot(dx, dy)), l = Math.max(d * 0.505, 0.158 * h), out = Math.sqrt(Math.max(0, l * l - (d * d) / 4)), nx = -dy / d, ny = dx / d;
  // which side of the arm that is; as the hand comes over the shoulder it goes from one to the other, by way of straight
  const f = Math.tanh((nx * s + ny * 0.35) * 3.2);
  return [(ax + wx) / 2 + nx * soft(out, 0.05 * h) * f, (ay + wy) / 2 + ny * soft(out, 0.05 * h) * f];
}
/** Someone from the waist up, facing us or (`behind`) not: seat at (x, y), as tall as someone `h` tall */
export function bust(g: G, x: number, y: number, h: number, k: Look, o: Front = {}) {
  const fine = h * g.px() > 215, rich = h * g.px() > 430, tone = ramp(k), ink = k.ink ?? C.ink, sd = k.seed ?? 0, lw = Math.max(1, h * 0.0056), sway = o.sway ?? 0, tip = o.tip ?? 0, now = o.now ?? 0, skin = k.skin ?? C.skin, skinD = k.skinD ?? C.skinD, gap = pitchOf(h), full = 1 + 0.035 * (o.breath ?? 0);
  const sx = x + sway * h * 0.03, sy = y - (0.3 + 0.006 * (o.breath ?? 0)) * h, hx = sx + sway * h * 0.028, hy = sy - 0.102 * h, r = 0.068 * h;
  const at = (a: number, b: number): [number, number] => [lerp(x, sx, clamp(1 - b / 0.3)) + a * h, sy + (b + a * tip * clamp(1 - b / 0.25)) * h], line = (q: number[]) => put(at, q);
  // the neck
  poly(g, [...at(-0.027, -0.075), ...at(0.027, -0.075), ...at(0.034, 0.0), ...at(-0.034, 0.0)], o.behind ? tint(skinD, C.ink, 0.2) : skinD);
  // the coat, from the collar to the waist: rows down it, and the light across it
  const W: [number, number][] = [[-0.034, 0.03], [-0.014, 0.05], [0.012, 0.086], [0.045, 0.108 * full], [0.12, 0.104 * full], [0.2, 0.091], [0.32, 0.096]], rows = rich ? 11 : fine ? 8 : 5, nv = rich ? 11 : fine ? 8 : 4, left: number[] = [], right: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const b = lerp(-0.034, 0.32, Math.pow(i / rows, 1.25)), w = read(W, b), slope = clamp((w - read(W, b - 0.01)) * 100, 0, 2) * 0.1;
    left.push(...at(-w, b));
    right.push(...at(w, b));
    for (let j = 0; j < nv; j++) {
      const v = (j / (nv - 1)) * 2 - 1, q = i * nv + j, [px, py] = at(v * w, b);
      AT[q * 2] = px;
      AT[q * 2 + 1] = py;
      ON[q * 2] = b * h - v * 0.03 * h;
      ON[q * 2 + 1] = v * 0.11 * h + b * h * 0.3;
      TONE[q] = tone((o.behind ? 0.34 : 0.44) + 0.62 * (v * 0.5 + LZ * Math.sqrt(1 - v * v * 0.86) - 0.45) + slope - 0.14 * clamp((b - 0.12) / 0.2) + 0.07 * Math.sin(v * 7 + b * 14 + sd));
    }
  }
  g.mesh(rows + 1, nv, AT, ON, TONE, gap);
  if (fine) {
    for (let i = 0; i < 6; i++) {
      const u = lerp(-0.074, 0.08, i / 5);
      brush(g, line(bez(u * 1.05 + 0.01, 0.3, u * 0.9, 0.2, u * 1.1, 0.14, u * (0.9 + 0.3 * hash(sd + i)), 0.05 + 0.05 * hash(sd + i * 3), 6)), h * 0.0085, i % 2 ? tone(0.05) : ink, 1);
    }
    if (o.behind) brush(g, line([0.004, 0.02, 0.0, 0.14, 0.006, 0.3]), lw * 0.9, ink, 0);
    else {
      brush(g, line([0.0, 0.05, 0.006, 0.16, 0.004, 0.3]), lw, ink, 2);
      for (let i = 0; i < 3; i++) disc(g, ...at(0.016, 0.09 + i * 0.07), h * 0.0055, ink);
    }
  } else brush(g, line([0.0, 0.04, 0.004, 0.16, 0.002, 0.3]), lw, tone(0), 1);
  brush(g, left, lw * 1.25, ink, 2);
  brush(g, right, lw, ink, 2);
  if (o.arms !== false)
    for (const s of [-1, 1]) {
      const [ax, ay] = at(s * 0.086, 0.034), wx = o.hands ? o.hands[s > 0 ? 2 : 0] : sx + s * (o.behind ? 0.04 : 0.055) * h, wy = o.hands ? o.hands[s > 0 ? 3 : 1] : sy + (o.behind ? 0.16 : 0.225) * h, [ex, ey] = elbow(ax, ay, wx, wy, s, h);
      const c = sweep(bent(ax, ay, ex, ey, lerp(ex, wx, 0.86), lerp(ey, wy, 0.86), rich ? 14 : fine ? 9 : 5), -1, (u) => {
        const w = read([[0, 0.02], [0.12, 0.031], [0.26, 0.0325], [0.5, 0.0305], [0.85, 0.0265], [1, 0.029]], u) * h;
        return [w, w];
      }), n = c.n;
      if (!o.behind) fistAt(g, lerp(ex, wx, 0.95), lerp(ey, wy, 0.95), Math.atan2(wy - ey, wx - ex), 0.034 * h, s, skin, skinD, ink, lw * 0.9, fine);
      cloth(g, c, rich ? 8 : fine ? 5 : 3, { dir: 1, tone, base: s > 0 ? 0.5 : 0.34, round: 0.72, slant: 0.2 * s, gap });
      if (fine) {
        const turn = Math.atan2((ex - ax) * (wy - ey) - (ey - ay) * (wx - ex), (ex - ax) * (wx - ex) + (ey - ay) * (wy - ey)), side = turn < 0 ? -1 : 1, pinch = clamp(Math.abs(turn) / 1.1);
        for (let i = 0; i < 4; i++) {
          const j = Math.round(n * 0.5) + i - 1, [x0, y0] = c.at(clamp(j, 0, n), side * -0.95), [x1, y1] = c.at(clamp(j + (i - 1), 0, n), side * 0.2);
          brush(g, [x0, y0, lerp(x0, x1, 0.5), lerp(y0, y1, 0.4), x1, y1], h * 0.0095 * pinch, i % 2 ? tone(0.05) : ink, 1);
        }
        // and the pull of the cloth from the shoulder down
        for (const [u, v0, v1, l] of [[0.12, 0.75, -0.35, 0.2], [0.24, 0.8, 0.1, 0.16], [0.72, -0.7, 0.2, 0.14]]) {
          const [x0, y0] = c.at(Math.round(u * n), v0 * s), [x1, y1] = c.at(Math.min(n, Math.round((u + l) * n)), v1 * s);
          brush(g, [x0, y0, lerp(x0, x1, 0.5), lerp(y0, y1, 0.42), x1, y1], h * 0.006, tone(0.06), 1);
        }
        brush(g, [...c.at(n, -1.12), ...c.at(n, 1.12)], lw * 1.2, ink, 2);
      }
      edges(g, c, 1, lw * 1.05, ink, 1, n, 3);
    }
  // the collar
  if (o.behind) poly(g, through(line([-0.042, 0.006, -0.036, -0.042, 0, -0.052, 0.036, -0.042, 0.042, 0.006, 0, 0.016]), 2, true), tone(0.4), ink, lw);
  headFront(g, hx, hy, r, k, { ...o, now, turn: o.turn ?? sway * 0.5, tilt: o.tilt ?? sway * 0.05 });
  if (!o.behind) for (const s of [-1, 1]) poly(g, line([s * 0.034, -0.04, s * 0.05, -0.012, s * 0.034, 0.046, s * 0.002, 0.052, s * 0.016, 0.01]), tone(s > 0 ? 0.7 : 0.4), ink, lw * 0.9);
}
export type Stand = Front & {
  /** strides taken, and how much of a walk it is (0: standing still) */
  steps?: number; going?: number;
  /** 0 standing, 1 sitting on something as high as their knee */
  sit?: number;
  /** only their legs (1), or all the rest of them (2): someone with their back to us sits on the near side of what they sit on, and their legs are on the far side of it */
  part?: 1 | 2;
};
/** how high someone's hips are, standing or (`sit`) sitting, against their height */
export const seated = (sit = 0) => 0.524 - 0.139 * sit;
/** Someone facing us or not, head to foot: feet at (x, y), `h` tall. They can walk toward us (or away), and sit down */
export function facing(g: G, x: number, y: number, h: number, k: Look, o: Stand = {}) {
  const tone = ramp(k), sd = (k.seed ?? 0) * 0.62, lw = Math.max(1, h * 0.0056), fine = h * g.px() > 215, gap = pitchOf(h), go = o.going ?? 0, a = TAU * (o.steps ?? 0), sit = o.sit ?? 0, to = o.behind ? -1 : 1;
  // the weight goes over whichever foot is down, and the body is highest there
  const shift = -Math.cos(a) * 0.016 * h * go, hx = x + shift, seat = y - (seated(sit) + (Math.cos(2 * a) * 0.008 - 0.004) * go) * h;
  /** each foot: how far forward it is (1 .. -1), and how far off the ground, on its way there */
  const feet = [-1, 1].map((v) => {
    const b = a + (v > 0 ? Math.PI : 0), f = -Math.sin(b) * go, up = Math.max(0, -Math.cos(b)) * go;
    return { v, f, up, x: x + v * (0.05 + 0.012 * sit) * h + 0.01 * h * Math.sin(sd) * (1 - go), y: y + 0.02 * h * f * to - 0.05 * h * up };
  });
  if (o.part !== 2) for (const { v, x: fx, y: fy, up } of feet) {
    const y0 = seat + 0.06 * h, s = sweep(bent(hx + v * 0.045 * h, y0, lerp(hx + v * 0.05 * h, fx, 0.5) + v * 0.012 * h * (up + sit), lerp(y0, fy, 0.45) + 0.03 * h * up, fx, fy - 0.02 * h, fine ? 7 : 3), -1, (u) => [lerp(0.044, 0.03, u) * h, lerp(0.044, 0.03, u) * h]);
    cloth(g, s, fine ? 5 : 3, { dir: 1, tone, base: 0.18, round: 0.42, gap });
    edges(g, s, 1, lw * 0.9, k.ink ?? C.ink);
    poly(g, through([fx - 0.03 * h, fy - 0.03 * h, fx + 0.03 * h, fy - 0.03 * h, fx + v * 0.012 * h + 0.034 * h, fy + 0.008 * h * up, fx + v * 0.012 * h - 0.034 * h, fy + 0.008 * h * up], fine ? 2 : 1, true), tone(0), C.ink, lw * 0.7);
  }
  if (o.part === 1) return;
  // the coat, from the waist: it swings after the hips, and a knee that comes forward pushes it out; under someone who sits it is spread out
  const n = fine ? 18 : 8, m = fine ? 5 : 3, top = 0.096 * h, wide = (0.13 + 0.02 * hash(sd) + (o.behind ? 0.05 : 0.022) * sit) * h, y1 = seat + lerp(0.27, o.behind ? 0.062 : 0.15, sit) * h, swing = -Math.sin(a - 0.4) * 0.018 * h * go, hem: number[] = [], sides: number[][] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, f = u * TAU * 2.4 + sd, foot = feet[u < 0.5 ? 0 : 1], kick = Math.exp(-Math.pow((u - (foot.v < 0 ? 0.27 : 0.73)) / 0.2, 2)) * foot.f * to;
    const p = bez(hx + lerp(-top, top, u), seat - 0.06 * h, hx + lerp(-top, top, u) * 1.02, seat + 0.05 * h, hx + lerp(-wide, wide, u) * 0.95 + swing * 0.5, seat + 0.14 * h * (1 - 0.4 * sit), hx + lerp(-wide, wide, u) + Math.cos(f) * 0.006 * h + swing, y1 + Math.sin(f) * 0.009 * h + kick * 0.012 * h, m);
    hem.push(p[m * 2], p[m * 2 + 1]);
    if (i === 0 || i === n) sides.push(p);
    for (let j = 0; j <= m; j++) {
      const t = j / m, q = i * (m + 1) + j;
      AT[q * 2] = p[j * 2];
      AT[q * 2 + 1] = p[j * 2 + 1];
      ON[q * 2] = t * 0.33 * h;
      ON[q * 2 + 1] = u * 0.22 * h;
      TONE[q] = tone(0.12 + 0.5 * (0.5 + 0.5 * Math.sin(f + 0.6)) * (0.5 + 0.5 * t) + 0.24 * u + 0.1 * kick * t);
    }
  }
  g.mesh(n + 1, m + 1, AT, ON, TONE, gap);
  for (const p of sides) brush(g, p, lw * 1.1, C.ink, 2);
  brush(g, hem, lw * 1.2, C.ink, 2);
  // the arms go against the legs
  const hand = (i: number) => {
    const { v, f } = feet[1 - i];
    return [hx - v * (0.112 - 0.02 * f * to) * h, seat + (0.05 - 0.035 * f * to - 0.012 * Math.abs(f)) * h];
  };
  bust(g, hx, seat, h, k, { ...o, sway: (o.sway ?? 0) - (shift / h) * 14, tip: (o.tip ?? 0) + 0.06 * go * Math.cos(a), hands: o.hands ?? [...hand(0), ...hand(1)] });
}

// ── a crowd ─────────────────────────────────────────────────────────────────
/* Someone in a crowd: drawn once, with all the care of the rest (facing us,
   or with their back to us), kept, and set down again for every head in it;
   each of them in a bounce, a sway and a time of their own. */
const KINDS = 12, ARMS = 2;
const SKINS = ["#f5e2d0", "#ecd0bb", "#ddb49f", "#c9978a"];
/** how tall someone is, against the crowd's `h` */
const TALL = 1.46;
function person(g: G, colour: string, px: number, which: number) {
  const look: Look = { body: colour, shade: tint(colour, C.deep, 0.5), skin: SKINS[which % 4], skinD: tint(SKINS[which % 4], C.thread, 0.3), hair: which % 5, band: 1, seed: which * 3.7 }, tone = ramp(look), was = g.unit, near = px > 200;
  // as fine as it will be seen, whatever it is drawn at
  g.unit = near ? 0.8 : 0.55;
  if (which >= KINDS) {
    // an arm, from the shoulder at (0, 0) up to its fist
    const s = sweep(bent(0, 0.12 * px, 0.05 * px, -0.2 * px, 0, -0.54 * px, near ? 8 : 5), -1, (u) => [lerp(0.06, 0.034, u) * px, lerp(0.06, 0.034, u) * px]), n = s.n, a = SKINS[(which * 2 + 1) % 4];
    fistAt(g, 0, -0.56 * px, -Math.PI / 2, 0.07 * px, 1, a, tint(a, C.thread, 0.3), C.ink, px * 0.009, near);
    cloth(g, s, near ? 5 : 3, { dir: 1, tone, base: 0.5, round: 0.8, slant: 0.2, gap: 1 });
    if (near)
      for (let i = 0; i < 4; i++) {
        const [x0, y0] = s.at(2 + i, -0.95), [x1, y1] = s.at(3 + i, 0.4);
        brush(g, [x0, y0, lerp(x0, x1, 0.5), lerp(y0, y1, 0.3), x1, y1], px * 0.012, C.ink, 1);
      }
    edges(g, s, 1, px * 0.009, C.ink);
    brush(g, [...s.at(n, -1.15), ...s.at(n, 1.15)], px * 0.012, C.ink, 2);
  } else facing(g, 0, 0.56 * px, TALL * px, look, { behind: which % 3 === 2, sway: (hash(which * 2.3) - 0.5) * 0.7, turn: (hash(which * 6.9) - 0.5) * 1.6 });
  g.unit = was;
}
const someone = (g: G, colour: string, px: number, which: number) => g.once(`some|${colour}|${px}|${which}`, px, which >= KINDS ? [-0.2, -0.7, 0.2, 0.2] : [-0.34, -1.02, 0.34, 0.64], (o) => person(o, colour, px, which));
/** a row of a crowd: people, fists that go up on `punch` (0 .. 1, or how far up they are for someone who is so late), a strip of red on every brow. `stir` is how much they jump about */
export function crowd(g: G, x0: number, x1: number, y: number, n: number, h: number, colour: string, seed: number, punch: number | ((late: number) => number) = 0, now = 0, stir = 1) {
  const px = g.flat ? Math.min(512, Math.max(64, 2 ** Math.ceil(Math.log2(h * g.px())))) : h * g.px() > 190 ? 256 : 128, N = Math.round(n * 1.4);
  for (let i = 0; i < N; i++) {
    const a = hash(seed + i * 7.7), b = hash(seed + i * 2.1), c = hash(seed + i * 5.3), x = lerp(x0, x1, (i + hash(seed + i) * 0.7) / N), hh = h * (0.9 + 0.2 * b), up = typeof punch === "function" ? punch(c * 0.12) : punch, own = now * (2.1 + 1.3 * c) + a * 40;
    // they bounce as they shout, and lean with it; the arm goes a little after
    const hop = (0.022 * up + 0.012 * stir * (0.5 + 0.5 * Math.sin(own))) * hh, yy = y + (hash(seed + i * 9.1) - 0.5) * h * 0.12 - hop, lean = (0.025 * Math.sin(own * 0.5 + 2) + 0.012 * up) * stir;
    const down = (which: number, dx: number, dy: number, turn: number) => {
      g.save();
      g.translate(x + hh * dx, yy + hh * dy);
      g.transform(1, 0, -lean, 1, 0, 0);
      if (turn) g.rotate(turn);
      g.set(someone(g, colour, px, which), hh, [0, 0, 0.012, own * 2]);
      g.restore();
    };
    if (a < 0.6) down(KINDS + (i % ARMS), 0.13, -0.58 + 0.36 * (1 - up) * (0.6 + 0.4 * c), 0.06 + 0.3 * (c - 0.5) + (0.12 * Math.sin(own * 0.7 + 1) + 0.1) * (1 - up));
    down(Math.floor(hash(seed + i * 3.7) * KINDS), 0, 0, 0);
  }
}
/** someone a long way off, in a handful of strokes: feet at (x, y), `h` tall */
export function speck(g: G, x: number, y: number, h: number, colour: string, seed: number) {
  const dark = tint(colour, C.deep, 0.4), w = 0.12 + 0.03 * hash(seed), step = 0.02 * (hash(seed + 1) - 0.5), at = (p: number[]) => p.map((v, i) => (i % 2 ? y : x) + v * h);
  g.shape(at([-0.07, -0.32, -0.015, -0.32, -0.02 + step, 0, -0.065 + step, 0]), dark);
  g.shape(at([0.015, -0.32, 0.07, -0.32, 0.065 - step, 0, 0.02 - step, 0]), dark);
  g.shape(at([-0.05, -0.85, 0.05, -0.85, w, -0.79, w * 1.02, -0.5, w * 0.96, -0.27, -w * 0.96, -0.27, -w * 1.02, -0.5, -w, -0.79]), colour);
  g.shape(at([-0.05, -0.85, -0.02, -0.85, -0.035, -0.27, -w * 0.96, -0.27, -w * 1.02, -0.5, -w, -0.79]), dark);
  const r = 0.068, skin = SKINS[Math.floor(hash(seed + 2) * 4)], back = hash(seed + 3) < 0.4, p: number[] = [], q: number[] = [];
  for (let i = 0; i < 8; i++) p.push(Math.cos((i / 8) * TAU) * r * 0.85, -0.925 + Math.sin((i / 8) * TAU) * r * 1.05);
  for (let i = 0; i <= 5; i++) q.push(Math.cos(Math.PI * (0.94 + i * 0.224)) * r * 0.98, -0.925 + Math.sin(Math.PI * (0.94 + i * 0.224)) * r * 1.16);
  g.shape(at(p), back ? C.hair : skin);
  if (!back) g.shape(at(q), C.hair);
  if (hash(seed + 4) < 0.8) g.brush(at([-r * 0.9, -0.925 - r * 0.3, r * 0.9, -0.925 - r * 0.3]), r * 0.5 * h, C.red, 2);
}
