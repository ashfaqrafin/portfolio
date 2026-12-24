import type { G, Ink } from "./burin";
import { TAU, clamp, ease, hash, lerp, out, seg, settle } from "./move";

/* ALL OF US: the drawing kit. Everything in the film is drawn from here, in
   code, in the site's own materials: burgundy ink on warm paper, tints of
   the two, and cloth. A shape is given a tone; the burin (burin.ts) cuts it
   as ruled pen lines, running the way the shape does and moving with it.
   Whatever moves here moves on every frame: a stroke of speed has somewhere
   it came from and somewhere it is going, and is never merely reshuffled.
   The one bright red is cloth (a headband, a flag), a woken eye, and a word
   said out loud. No pictures. */
export type { G, Ink };
export { TAU, clamp, ease, hash, lerp, out, seg };

export const C = {
  /** every line; and the big dark shapes: hair, the hat */
  ink: "#4a0c18", deep: "#2a0a12", paper: "#f8ead2", note: "#fdf4e3", thread: "#8c2f43",
  // the factory: pale tones, darker the further in
  wallHi: "#ecdccd", wall: "#dcc3b6", wallLo: "#bf9692", roof: "#94616a", floor: "#d1b2a7", steel: "#efe3d6", lamp: "#fffaf0",
  // the people: undyed; then dyed, when they stand
  grey: "#ead8cb", greyD: "#c3a29c", skin: "#f5e7da", skinD: "#dfc3b5", hair: "#2a0a12",
  dye: "#8c2f43", dyeD: "#5f1728", far: "#a4566a", farD: "#7c2f43", rim: "#f2c4cb",
  // the cloth; and money, which ends as light
  red: "#c8102e", redD: "#8a0b22", gold: "#cfa05a", goldHi: "#f6e6c4", goldD: "#8f5f33",
  // the wall they meet
  slate: "#5b2231", slateD: "#3a101c", slateHi: "#a86f7b",
};
/** the sky they break out under, in washes; and the morning after: top to horizon */
export const DUSK = ["#a8636c", "#bd817f", "#d1a093", "#e3bfa7", "#f0d6bb", "#f8e6cc"];
export const DAWN = ["#efd6b8", "#f4e0c5", "#f7e7d0", "#faeedb", "#fdf5e6"];
const channels = (c: string) => (c[0] === "#" ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : c.match(/[\d.]+/g)!.map(Number));
const tints = new Map<string, string>();
/** a colour between two others (hex, or what this gave back) */
export function tint(a: string, b: string, f: number) {
  const q = Math.round(clamp(f) * 255), key = a + b + q;
  let c = tints.get(key);
  if (!c) {
    const x = channels(a), y = channels(b);
    c = `rgb(${[0, 1, 2].map((i) => Math.round(lerp(x[i], y[i], q / 255))).join(",")})`;
    if (tints.size > 6000) tints.clear();
    tints.set(key, c);
  }
  return c;
}
// ── shapes ──────────────────────────────────────────────────────────────────
export function poly(g: G, p: ArrayLike<number>, fill?: Ink, stroke?: string, lw = 0) {
  if (fill !== undefined) g.shape(p, fill);
  if (stroke) {
    trace(g, p);
    g.closePath();
    g.strokeStyle = stroke;
    g.lineWidth = lw;
    g.lineJoin = "round";
    g.stroke();
  }
}
/** the points as a path */
export function trace(g: G, p: ArrayLike<number>) {
  g.beginPath();
  g.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
}
export function disc(g: G, x: number, y: number, r: number, fill: string) {
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fillStyle = fill;
  g.fill();
}
/** points along a cubic curve */
export function bez(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, n = 14) {
  const p: number[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, v = 1 - u;
    p.push(v * v * v * x0 + 3 * v * v * u * x1 + 3 * v * u * u * x2 + u * u * u * x3, v * v * v * y0 + 3 * v * v * u * y1 + 3 * v * u * u * y2 + u * u * u * y3);
  }
  return p;
}
/** a brush stroke along points: 0 swells in the middle, 1 starts thick and runs out, 2 is even, 3 comes in from nothing and is even after */
export const brush = (g: G, p: ArrayLike<number>, w: number, colour: Ink, shape: 0 | 1 | 2 | 3 = 0) => g.brush(p, w, colour, shape);
/** a sky, top colour first, down to the horizon at y1 */
export function sky(g: G, cols: string[], y0: number, y1: number) {
  g.bands(-4000, y0, 5600, y1, cols.map((c, i) => [Math.pow(i / (cols.length - 1), 0.8), c] as const));
}
/** a drop of watercolour, spread to `r`: an edge that creeps along the grain, and droplets thrown out ahead of it */
export function stain(g: G, x: number, y: number, r: number, colour: string, seed: number, t = 0, drops = 12, waver = 1) {
  if (r <= 0) return;
  const edge = (a: number) => r * (1 + waver * (0.07 * Math.sin(3 * a + 1.3 + seed + t * 0.9) + 0.05 * Math.sin(7 * a + 4.1 + seed * 2 - t * 1.3) + 0.028 * Math.sin(13 * a + seed * 3) + 0.014 * Math.sin(29 * a + t * 2.4)));
  g.beginPath();
  for (let k = 0; k <= 120; k++) {
    const a = (k / 120) * TAU, e = edge(a);
    g.lineTo(x + Math.cos(a) * e, y + Math.sin(a) * e);
  }
  g.closePath();
  for (let k = 0; k < drops; k++) {
    const a = k * 2.39996 + seed, d = edge(a) * (1.06 + 0.34 * hash(seed + k)), s = r * (0.008 + 0.03 * Math.pow(hash(seed + k * 3.1), 2)), cx = x + Math.cos(a) * d, cy = y + Math.sin(a) * d;
    g.moveTo(cx + s * 1.7, cy);
    g.ellipse(cx, cy, s * 1.7, s, a, 0, TAU);
  }
  g.fillStyle = colour;
  g.fill();
}
/** the first `f` of a line, by its length */
export function upTo(p: number[], f: number) {
  if (f >= 1) return p;
  let left = 0;
  for (let i = 2; i < p.length; i += 2) left += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
  left *= Math.max(0, f);
  const q = [p[0], p[1]];
  for (let i = 2; i < p.length; i += 2) {
    const l = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]), u = Math.min(1, left / (l || 1));
    q.push(lerp(p[i - 2], p[i], u), lerp(p[i - 1], p[i + 1], u));
    if ((left -= l) <= 0) break;
  }
  return q;
}
/** a running stitch along points: `on` and `off` in widths of the thread */
export function stitch(g: G, p: ArrayLike<number>, w: number, colour: Ink, on = 5, off = 3.4) {
  let left = w * (on + 1), down = true, x = p[0], y = p[1], cur = [x, y];
  for (let i = 2; i < p.length; i += 2) {
    let dx = p[i] - x, dy = p[i + 1] - y, l = Math.hypot(dx, dy);
    while (l > left) {
      x += (dx / l) * left;
      y += (dy / l) * left;
      if (down) g.brush([...cur, x, y], w, colour, 2);
      down = !down;
      cur = [x, y];
      left = w * (down ? on + 1 : off - 1);
      dx = p[i] - x;
      dy = p[i + 1] - y;
      l = Math.hypot(dx, dy);
    }
    left -= l;
    x = p[i];
    y = p[i + 1];
    if (down) cur.push(x, y);
  }
  if (down && cur.length > 2) g.brush(cur, w, colour, 2);
}

// ── close-ups ───────────────────────────────────────────────────────────────
/** an eye, `w` wide. `open` 0..1 (a little more is wide with shock); `brow` -1 worn out .. 1 fierce; `lit` makes the iris burn */
export function eye(g: G, x: number, y: number, w: number, o: { open: number; iris: string; lit?: number; brow?: number; dir?: number; look?: number; tired?: number }) {
  const d = o.dir ?? 1, op = Math.max(0, o.open), up = w * 0.3 * op, dn = w * 0.12 * op, brow = o.brow ?? 0, lit = o.lit ?? 0, fine = w * g.px() > 330;
  const ix = x - d * w * 0.5, iy = y + w * 0.045, ox = x + d * w * 0.5, oy = y - w * 0.05;
  const top = bez(ix, iy, x - d * w * 0.3, y - up * 1.5, x + d * w * 0.26, y - up * 1.55 - w * 0.02, ox, oy, 16);
  const bot = bez(ox, oy, x + d * w * 0.3, y + dn * 1.9 + w * 0.02, x - d * w * 0.24, y + dn * 1.8 + w * 0.03, ix, iy, 12);
  g.save();
  if (op > 0.04) {
    g.save();
    poly(g, [...top, ...bot], C.note);
    trace(g, [...top, ...bot]);
    g.closePath();
    g.clip();
    // the lid's shadow on the white
    poly(g, [...top, ox, oy - w * 0.02, x, y - up * 0.72, ix, iy], "#e3cdc3");
    const ex = x + (o.look ?? 0) * w * 0.1, ey = y - up * 0.26 + dn * 0.3, ir = w * 0.2;
    // when it wakes, the colour is wet: it comes up from the middle, and runs out past the iris it was meant for
    if (lit > 0) stain(g, ex, ey, ir * (0.8 + 0.5 * lit), "#e58d95", 3, 0, 9);
    disc(g, ex, ey, ir, C.ink);
    disc(g, ex, ey, ir * 0.92, o.iris);
    if (lit > 0) {
      disc(g, ex, ey, ir * 0.92 * clamp(lit * 2), C.red);
      // paler where it's wettest
      g.globalAlpha = 0.5 * lit;
      stain(g, ex + d * ir * 0.1, ey + ir * 0.3, ir * 0.42, "#ee6a78", 5, 0, 0);
      g.globalAlpha = 1;
    }
    // the iris's rays, the pupil, the light in it
    g.strokeStyle = "rgba(74,12,24,0.7)";
    g.lineWidth = w * 0.0042;
    g.beginPath();
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * TAU + hash(i) * 0.09, r0 = 0.4 + 0.3 * hash(i + 3);
      g.moveTo(ex + Math.cos(a) * ir * r0, ey + Math.sin(a) * ir * r0);
      g.lineTo(ex + Math.cos(a) * ir * 0.88, ey + Math.sin(a) * ir * 0.88);
    }
    g.stroke();
    disc(g, ex, ey, ir * lerp(0.42, 0.32, lit), C.deep);
    disc(g, ex - d * ir * 0.38, ey - ir * 0.4, ir * 0.22, C.note);
    disc(g, ex + d * ir * 0.34, ey + ir * 0.36, ir * 0.09, C.note);
    g.restore();
  }
  // the lids: a heavy brushed upper line with a flick at the outer corner; a light lower one
  brush(g, top, w * 0.044, C.deep, 0);
  brush(g, top.map((v, i) => (i % 2 ? v + w * 0.022 : v)), w * 0.012, C.thread, 0);
  // lashes, a stroke each
  for (let i = 0; i < 26; i += fine ? 1 : 2) {
    const f = 2.5 + (i / 25) * 13, j = Math.min(15, Math.floor(f)), q = f - j, lx = lerp(top[j * 2], top[j * 2 + 2], q), ly = lerp(top[j * 2 + 1], top[j * 2 + 3], q), l = w * (0.03 + 0.055 * (i / 25)) * (0.75 + 0.5 * hash(i * 2.3)), lean = d * (-0.25 + i * 0.06 + 0.2 * hash(i));
    brush(g, [lx, ly, lx + lean * l * 0.6, ly - l * 0.7, lx + lean * l * 1.5, ly - l * 0.98], w * 0.0085, C.deep, 1);
  }
  for (let i = 0; i < 14; i += fine ? 1 : 3) {
    const j = 1 + Math.floor((i / 14) * 9), lx = bot[j * 2] + hash(i) * w * 0.05 * -d, ly = bot[j * 2 + 1], l = w * 0.028 * (0.7 + 0.6 * hash(i * 3));
    brush(g, [lx, ly, lx + d * l * 0.35, ly + l * 0.6, lx + d * l * 0.8, ly + l], w * 0.0055, C.ink, 1);
  }
  brush(g, [ox - d * w * 0.05, oy + w * 0.01, ox + d * w * 0.05, oy - w * 0.035, ox + d * w * 0.08, oy - w * 0.065], w * 0.026, C.deep, 1);
  brush(g, bot.slice(4, 18), w * 0.018, C.ink, 0);
  brush(g, bez(ix + d * w * 0.1, y - up * 1.5 - w * 0.07, x - d * w * 0.1, y - up * 1.9 - w * 0.09, x + d * w * 0.2, y - up * 1.9 - w * 0.1, ox - d * w * 0.06, oy - w * 0.12, 10), w * 0.014, C.ink, 0);
  if (o.tired) {
    g.globalAlpha = o.tired;
    brush(g, bez(ix + d * w * 0.12, y + dn + w * 0.13, x - d * w * 0.1, y + dn + w * 0.2, x + d * w * 0.15, y + dn + w * 0.2, ox - d * w * 0.12, y + dn + w * 0.1, 10), w * 0.02, C.thread, 0);
    brush(g, bez(ix + d * w * 0.2, y + dn + w * 0.2, x - d * w * 0.05, y + dn + w * 0.26, x + d * w * 0.1, y + dn + w * 0.26, ox - d * w * 0.2, y + dn + w * 0.18, 8), w * 0.012, C.thread, 0);
    g.globalAlpha = 1;
  }
  // the brow: low at the nose when fierce, sagging outward when worn out
  const by = y - w * 0.37 - up * 0.25;
  const line = bez(x - d * w * 0.56, by + brow * w * 0.13, x - d * w * 0.2, by - w * 0.02 + brow * w * 0.04, x + d * w * 0.2, by - w * 0.05 - brow * w * 0.04, x + d * w * 0.62, by - brow * w * 0.1 + w * 0.02, 22);
  brush(g, line, w * (fine ? 0.026 : 0.058), C.deep, 0);
  for (let i = 0; i < 96; i += fine ? 1 : 4) {
    // combed along it: up at the nose, flat by the tail; every hair comes to a point
    const u = i / 96, at = u * 21, j = Math.floor(at), f = at - j, hx = lerp(line[j * 2], line[j * 2 + 2], f), hy = lerp(line[j * 2 + 1], line[j * 2 + 3], f) + w * 0.052 * (hash(i * 3.3) - 0.4) * (1 - u * 0.7), l = w * (0.13 - 0.05 * u) * (0.8 + 0.4 * hash(i));
    const a = Math.atan2(line[j * 2 + 3] - line[j * 2 + 1], (line[j * 2 + 2] - line[j * 2]) * d) - lerp(0.75, 0.12, Math.sqrt(u));
    brush(g, [hx, hy, hx + d * Math.cos(a) * l * 0.55, hy + Math.sin(a) * l * 0.6, hx + d * Math.cos(a + 0.3) * l, hy + Math.sin(a + 0.22) * l], w * 0.0165, C.deep, 0);
  }
  g.restore();
}

// ── marks ───────────────────────────────────────────────────────────────────
/** strokes of the pen streaming through a box from right to left, as the air does past someone running: `flow` is how far it has gone by */
export function speed(g: G, x0: number, y0: number, x1: number, y1: number, n: number, colour: Ink, seed: number, len = 0.5, flow = 0) {
  for (let i = 0; i < n; i++) {
    const w = (x1 - x0) * len * (0.3 + hash(seed + i * 3.1)), all = x1 - x0 + w, f = hash(seed + i * 5.3) - (flow * (0.7 + 0.6 * hash(seed + i * 2.7))) / all, turn = Math.floor(f);
    // each time one comes round again it is another stroke
    const k = seed + i * 1.7 + turn * 7.31, x = x0 - w + (f - turn) * all, y = lerp(y0, y1, hash(k)), th = 1.5 + 6 * Math.pow(hash(k * 1.3 + 4), 2), b = (hash(k + 9.1) - 0.5) * 8;
    g.brush([x, y, x + w * 0.3, y + b * 0.8, x + w * 0.62, y + b, x + w, y], th, colour, 0);
  }
}
/** strokes rushing out from a point all round (or, as `flow` falls, in on it), leaving it clear to `r0` */
export function focus(g: G, cx: number, cy: number, r0: number, R: number, n: number, colour: Ink, seed: number, flow = 0) {
  const was = g.globalAlpha;
  for (let i = 0; i < n * 1.5; i++) {
    const f = hash(seed + i * 4.7) + flow * (0.7 + 0.6 * hash(seed + i * 1.9)), turn = Math.floor(f), u = f - turn, k = seed + i + turn * 5.77;
    const a = ((i + hash(k) * 0.9) / (n * 1.5)) * TAU, from = r0 * (0.75 + 0.75 * hash(k * 1.7 + 4)), r = from + (R - from) * Math.pow(u, 2.2) * 0.8, l = (R - from) * (0.12 + 0.75 * u), w = (r + l) * (0.004 + 0.018 * Math.pow(hash(k * 2.3), 2)), c = Math.cos(a), s = Math.sin(a);
    g.globalAlpha = was * Math.min(1, u * 7, (1 - u) * 5);
    g.brush([cx + c * (r + l), cy + s * (r + l), cx + c * r, cy + s * r], w, colour, 1);
  }
  g.globalAlpha = was;
}
/** a jagged star */
export function burst(g: G, x: number, y: number, r0: number, r1: number, n: number, fill: string, seed: number, stroke?: string, lw = 0) {
  const p: number[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * TAU + hash(seed) * 3, r = i % 2 ? r0 * (0.8 + 0.4 * hash(seed + i)) : r1 * (0.7 + 0.6 * hash(seed + i * 1.3));
    p.push(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  poly(g, p, fill, stroke, lw);
}
export function ring(g: G, x: number, y: number, r: number, w: number, colour: string) {
  if (r <= 0 || w <= 0) return;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.lineWidth = w;
  g.strokeStyle = colour;
  g.stroke();
}
/** a glint, as a pen draws one: a small star left white, and a few dashes round it */
export function flare(g: G, x: number, y: number, r: number, colour: string) {
  if (r <= 2) return;
  const k = 0.11, a = r * 0.62;
  poly(g, [x - a, y, x - a * k, y - a * k, x, y - a, x + a * k, y - a * k, x + a, y, x + a * k, y + a * k, x, y + a, x - a * k, y + a * k], C.note, C.ink, Math.max(1.6, r * 0.018));
  for (let i = 0; i < 4; i++) {
    const th = Math.PI / 4 + (i * Math.PI) / 2, c = Math.cos(th), s = Math.sin(th);
    brush(g, [x + c * r * 0.3, y + s * r * 0.3, x + c * r * 0.62, y + s * r * 0.62], Math.max(2, r * 0.035), colour, 1);
  }
}
/** sparks thrown from a point, `age` seconds ago: each slows, falls, and burns away */
export function sparks(g: G, x: number, y: number, n: number, age: number, seed: number, colour: string, power = 600, grav = 900) {
  if (age <= 0) return;
  for (let i = 0; i < n; i++) {
    const life = 0.35 + 0.5 * hash(seed + i * 3.3), f = age / life;
    if (f >= 1) continue;
    const a = hash(seed + i) * TAU, sp = power * (0.3 + hash(seed + i * 2.1)), go = (q: number) => (1 - Math.exp(-2.2 * q)) / 2.2, at = (q: number): [number, number] => [x + Math.cos(a) * sp * go(q), y + Math.sin(a) * sp * go(q) + grav * q * q], back = Math.max(0, age - 0.05 * (1 - f) - 0.012);
    g.brush([...at(age), ...at((age + back) / 2), ...at(back)], 7 * Math.sqrt(1 - f), colour, 1);
  }
}
/** a puff of dust: a few loose curls of the pen round something pale */
export function dust(g: G, x: number, y: number, r: number, age: number, seed: number, colour: string, shade: string) {
  const life = 0.9;
  if (age < 0 || age > life) return;
  const k = out(age / life), a0 = g.globalAlpha, fade = 1 - seg(age, life * 0.4, life);
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * hash(seed + i), d = r * k, px = x + Math.cos(a) * d * 1.7, py = y - Math.sin(a) * d * 0.7 - r * 0.24 * k, rr = r * (0.26 + 0.3 * hash(seed + i * 2)) * (0.5 + 0.6 * k);
    g.globalAlpha = a0 * fade * 0.42;
    disc(g, px, py, rr, colour);
    g.globalAlpha = a0 * fade;
    for (let q = 0; q < 3; q++) {
      const p: number[] = [], s0 = Math.PI * (0.95 + 0.7 * hash(seed + i * 5 + q)), m = 1 - q * 0.26, turn = k * (hash(seed + i * 7) - 0.3) * 1.6;
      for (let j = 0; j <= 7; j++) p.push(px + Math.cos(s0 + turn + (j / 7) * 2.1) * rr * m, py + Math.sin(s0 + turn + (j / 7) * 2.1) * rr * m * 0.86);
      brush(g, p, Math.max(1.4, r * 0.022), shade, 0);
    }
  }
  g.globalAlpha = a0;
}
/** light, as an engraver draws it: long strokes fanning from a point, in bundles */
export function rays(g: G, x: number, y: number, R: number, spin: number, colour: Ink, n = 18, width = 0.5) {
  for (let i = 0; i < n; i++)
    for (let j = 0; j < 5; j++) {
      const s = i * 7 + j, a = spin + ((i + (j - 2) * 0.17 * width * 2) / n) * TAU, w = (TAU / n) * width * 0.017 * (0.35 + Math.pow(hash(s * 3.1), 2) * 1.5), r0 = R * (0.05 + 0.12 * hash(s * 1.9)), r1 = R * (0.55 + 0.45 * hash(s * 2.7));
      g.brush([x + Math.cos(a) * r0, y + Math.sin(a) * r0, x + Math.cos(a) * lerp(r0, r1, 0.55), y + Math.sin(a) * lerp(r0, r1, 0.55), x + Math.cos(a) * r1 * 0.9, y + Math.sin(a) * r1 * 0.9, x + Math.cos(a) * r1, y + Math.sin(a) * r1], w * r1 * 1.7, colour, 0);
    }
}
// ── things ──────────────────────────────────────────────────────────────────
/** the boss: a top hat, its band gold, a cigar under the brim. (x, y) is the middle of the brim */
export function hat(g: G, x: number, y: number, s: number, rot: number, now: number, o: { ember?: number; glint?: number; smoke?: number; col?: string } = {}) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(s, s);
  const col = o.col ?? C.deep;
  if (o.smoke) {
    // the smoke, in three loose lines
    g.globalAlpha = 0.8 * o.smoke;
    for (let k = 0; k < 3; k++) {
      const p: number[] = [];
      for (let j = 0; j <= 14; j++) p.push(-156 - j * 4 + Math.sin(now * 1.6 - j * 0.55 + k * 0.7) * (3 + j * (1.6 + k * 0.5)), 32 - j * 13);
      brush(g, p, 3.4 - k * 0.7, C.thread, 0);
    }
    g.globalAlpha = 1;
  }
  poly(g, [-74, 22, -150, 34, -152, 48, -72, 38], "#a9786b", C.ink, 2);
  disc(g, -152, 41, 7.5, "#e9a08f");
  if (o.ember)
    for (let i = 0; i < 6; i++) {
      const a = 1.9 + i * 0.5, r0 = 13, r1 = 13 + 11 * o.ember * (0.7 + 0.5 * hash(i));
      brush(g, [-152 + Math.cos(a) * r0, 41 + Math.sin(a) * r0, -152 + Math.cos(a) * r1, 41 + Math.sin(a) * r1], 2.4, C.thread, 1);
    }
  poly(g, [-58, 2, -63, -60, -70, -118, -44, -129, 0, -133, 44, -129, 70, -118, 63, -60, 58, 2], col);
  g.beginPath();
  g.ellipse(0, 2, 112, 18, 0, 0, TAU);
  g.fillStyle = col;
  g.fill();
  brush(g, [-104, 1, -60, 12, 0, 15, 60, 12, 104, 1], 2.4, C.slateHi, 0);
  poly(g, [-59, -8, -61, -32, 61, -32, 59, -8], C.gold);
  poly(g, [-59, -8, -60, -16, 60, -16, 59, -8], C.goldD);
  // the light down its silk, stroke by stroke
  for (let i = 0; i < 7; i++) {
    const hx = 26 + i * 4.6, l = 60 + 24 * hash(i * 3.3);
    brush(g, [hx, -38 - 6 * hash(i), hx + 1.5, -38 - l * 0.6, hx + 5, -38 - l], 2.2, i < 5 ? C.slateHi : "#7c3a4a", 0);
  }
  for (let i = 0; i < 3; i++) brush(g, [-48 + i * 5, -40, -51 + i * 5, -72, -55 + i * 5, -100 + i * 8], 1.6, "#7c3a4a", 0);
  if (o.glint) flare(g, -18, 26, 44 * o.glint, C.rim);
  g.restore();
}
/** a riot shield standing on (x, y): a slab with a slit to look through */
export function shield(g: G, x: number, y: number, w: number, h: number, o: { rot?: number; flare?: number } = {}) {
  g.save();
  g.translate(x, y);
  g.rotate(o.rot ?? 0);
  const a = w / 2, c = w * 0.16;
  poly(g, [-a + c, -h, a - c, -h, a, -h + c, a, 0, -a, 0, -a, -h + c], C.slate, C.ink, Math.max(2.4, w * 0.024));
  poly(g, [w * 0.08, -h, a - c, -h, a, -h + c, a, 0, w * 0.08, 0], C.slateD);
  poly(g, [-a + c, -h + w * 0.04, -a + c * 1.5, -h + w * 0.04, -a + w * 0.09, 0, -a + w * 0.04, 0, -a + w * 0.04, -h + c], C.slateHi);
  // its rivets, and the slit
  for (const [rx, ry] of [[-0.78, 0.06], [0.78, 0.06], [-0.78, 0.6], [0.78, 0.6]]) disc(g, a * rx, -h * ry, Math.max(1.4, w * 0.018), C.slateHi);
  poly(g, [-a * 0.7, -h * 0.76, a * 0.7, -h * 0.76, a * 0.7, -h * 0.69, -a * 0.7, -h * 0.69], C.paper, C.deep, Math.max(2, w * 0.02));
  if (o.flare) flare(g, -a * 0.3, -h * 0.725, w * 0.9 * o.flare, C.rim);
  g.restore();
}
export function gear(g: G, x: number, y: number, r: number, a: number, colour: string = C.steel) {
  const teeth = 9, p: number[] = [];
  for (let i = 0; i < teeth * 4; i++) {
    const th = a + (i / (teeth * 4)) * TAU, rr = i % 4 < 2 ? r : r * 0.78;
    p.push(x + Math.cos(th) * rr, y + Math.sin(th) * rr);
  }
  poly(g, p, colour, C.ink, Math.max(2.4, r * 0.045));
  disc(g, x, y, r * 0.34, C.ink);
  disc(g, x, y, r * 0.2, C.wallLo);
}
export function coin(g: G, x: number, y: number, r: number, turn = 1) {
  const w = Math.max(0.18, Math.abs(turn)) * r;
  g.beginPath();
  g.ellipse(x, y, w, r, 0, 0, TAU);
  g.fillStyle = C.gold;
  g.fill();
  g.lineWidth = Math.max(1.4, r * 0.09);
  g.strokeStyle = C.ink;
  g.stroke();
  if (r < 9) return;
  g.beginPath();
  g.ellipse(x, y, w * 0.7, r * 0.7, 0, 0, TAU);
  g.lineWidth = Math.max(1, r * 0.05);
  g.strokeStyle = C.goldD;
  g.stroke();
  g.beginPath();
  g.ellipse(x - w * 0.2, y - r * 0.22, w * 0.24, r * 0.26, 0, 0, TAU);
  g.fillStyle = C.goldHi;
  g.fill();
}
// ── type ────────────────────────────────────────────────────────────────────
/** a word painted onto the picture, `age` seconds ago: it lands big and settles, its shadow a step behind it, and the brush flicks as it goes down. `fit` scales it, letters and all */
export function slam(g: G, text: string, x: number, y: number, size: number, age: number, font: string, colour: string, rot = -0.05, fit = 1) {
  if (age <= 0) return;
  const s = fit * lerp(2.6, 1, settle(age, 30, 0.62)), wet = settle(age - 0.05, 22, 0.8);
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(s, s);
  g.font = `400 ${size}px ${font}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineJoin = "round";
  const w = g.measureText(text).width;
  if (wet > 0)
    for (let i = 0; i < 16; i++) {
      const a = hash(i * 1.7 + size) * TAU, d = (0.9 + 0.5 * hash(i * 2.9)) * lerp(0.6, 1, wet), r = wet * size * (0.008 + 0.034 * Math.pow(hash(i * 4.3), 2));
      g.beginPath();
      g.ellipse(Math.cos(a) * (w * 0.5 + size * 0.1) * d, Math.sin(a) * size * 0.56 * d, r * 1.6, r, a, 0, TAU);
      g.fillStyle = colour;
      g.fill();
    }
  g.fillStyle = C.wallLo;
  g.fillText(text, size * 0.045, size * 0.05);
  g.lineWidth = size * 0.05;
  g.strokeStyle = C.paper;
  g.strokeText(text, 0, 0);
  g.lineWidth = size * 0.022;
  g.strokeStyle = C.ink;
  g.strokeText(text, 0, 0);
  g.fillStyle = colour;
  g.fillText(text, 0, 0);
  g.restore();
}
/** what the factory has to say, in a comic's narration box (as on the home page's panel: site/lookout.css) */
export function stamp(g: G, text: string, x: number, y: number, size: number, p: number, font: string, colour: string) {
  if (p <= 0) return;
  g.save();
  g.translate(x, y);
  g.rotate(-0.03);
  const sc = lerp(1.6, 1, settle(p, 32, 0.62));
  g.scale(sc, sc);
  g.font = `700 ${size}px ${font}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  const tw = g.measureText(text).width, bx = -tw / 2 - size * 0.42, by = -size * 0.78, bw = tw + size * 0.84, bh = size * 1.5;
  g.fillStyle = colour;
  g.fillRect(bx + size * 0.13, by + size * 0.13, bw, bh);
  g.fillStyle = C.note;
  g.fillRect(bx, by, bw, bh);
  g.lineWidth = size * 0.06;
  g.strokeStyle = C.ink;
  g.strokeRect(bx, by, bw, bh);
  g.fillStyle = C.ink;
  g.fillText(text, 0, size * 0.03);
  g.restore();
}
/** a line written out by hand, left to right (`p` 0..1), and sewn under if `sewn` (0..1) says so; the site's headline is made the same way (hero.css) */
export function written(g: G, text: string, x: number, y: number, font: string, size: number, p: number, colour: string, o: { rot?: number; sewn?: number; thread?: string; ground?: string } = {}) {
  if (p <= 0) return;
  g.save();
  g.translate(x, y);
  g.rotate(o.rot ?? 0);
  g.font = font;
  g.textAlign = "left";
  g.textBaseline = "alphabetic";
  const w = g.measureText(text).width;
  g.save();
  g.beginPath();
  g.rect(-size * 0.2, -size * 1.2, (w + size * 0.4) * clamp(p), size * 1.8);
  g.clip();
  g.lineJoin = "round";
  g.lineWidth = size * 0.13;
  g.strokeStyle = o.ground ?? C.note;
  g.strokeText(text, 0, 0);
  g.fillStyle = colour;
  g.fillText(text, 0, 0);
  g.restore();
  if (o.sewn) {
    const pts: number[] = [];
    for (let i = 0; i <= 16; i++) pts.push((i / 16) * w * 1.04 - w * 0.02, size * 0.2 - Math.sin((i / 16) * Math.PI) * size * 0.05);
    stitch(g, upTo(pts, o.sewn), size * 0.04, o.thread ?? colour, 3.6, 3);
  }
  g.restore();
}
