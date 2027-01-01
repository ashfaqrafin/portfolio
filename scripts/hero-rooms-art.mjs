#!/usr/bin/env node
/* The furniture in the hero's rooms (app/components/hero/rooms.ts), drawn here
   in pen and watercolour and packed into one picture.

   Nothing is ruled. A line is a stroke of a pen: it wanders, presses harder
   here and lighter there, thins out at its ends, and is often gone over twice.
   A colour is a wash: laid a little off its outline, uneven, darker where it
   pooled at the edge. And every piece has been lived with: a leg that's short,
   a rail that sags, a mirror somebody carved.

   Pieces are drawn in metres, y up, standing on (0, 0) (or hanging from it).

     npm run hero:rooms

   Output: public/hero/rooms.webp, and app/components/hero/rooms.json: where
   each piece is in it, [x, y, w, h] in px, and the px from its left and its top
   to its (0, 0); `ppm` is px to a metre. */

import { statSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const PPM = 400, W = 2048;
const INK = "#54101f", PAPER = "#fbf6ec";
const C = { blush: "#f3d3d1", rose: "#e9aab4", dusk: "#cf94a0", clay: "#b0596d", thread: "#8c2f43", wine: "#7a1f38", page: "#ead9bb", ochre: "#b98a4e" };

// ── chance, the same every time ─────────────────────────────────────────────
let seed = 1;
const rnd = (a = 0, b = 1) => ((seed = (seed * 16807) % 2147483647), a + ((seed % 100000) / 100000) * (b - a));
const h1 = (i, s) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
/** -1 to 1, smooth */
const wave = (x, s) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return (h1(i, s) * (1 - u) + h1(i + 1, s) * u) * 2 - 1; };

// ── shapes ──────────────────────────────────────────────────────────────────
/** a smooth line through the points; a point with a third value is a corner */
function curve(p, closed = false, step = 0.008) {
  const n = p.length, out = [], at = (i) => (closed ? p[(i + n) % n] : p[Math.min(n - 1, Math.max(0, i))]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const b = at(i), c = at(i + 1), a = b[2] ? b : at(i - 1), d = c[2] ? c : at(i + 2);
    const len = Math.hypot(c[0] - b[0], c[1] - b[1]), k = Math.max(1, Math.ceil(len / step));
    // tangents kept to the length of the piece, so close points don't loop
    const t = (u, v, w) => { const L = Math.hypot(w[0] - u[0], w[1] - u[1]) || 1; return [((w[0] - u[0]) / L) * len, ((w[1] - u[1]) / L) * len]; };
    const m0 = t(a, b, c), m1 = t(b, c, d);
    for (let j = 0; j < k; j++) {
      const u = j / k, u2 = u * u, u3 = u2 * u;
      out.push([0, 1].map((q) => (2 * u3 - 3 * u2 + 1) * b[q] + (u3 - 2 * u2 + u) * m0[q] + (3 * u2 - 2 * u3) * c[q] + (u3 - u2) * m1[q]));
    }
  }
  if (!closed) out.push([p[n - 1][0], p[n - 1][1]]);
  return out;
}
const corner = (p) => p.map(([x, y]) => [x, y, 1]);
const flip = (p) => p.map(([x, y, c]) => [-x, y, c]).reverse();
const move = (p, dx, dy) => p.map(([x, y, c]) => [x + dx, y + dy, c]);

/** a piece being drawn: its layers, and how far they reach */
class Sheet {
  constructor(s) { seed = s * 7919 + 13; this.out = []; this.box = [9, 9, -9, -9]; this.ids = 0; }
  d(p, close = true) {
    for (const [x, y] of p) this.box = [Math.min(this.box[0], x), Math.min(this.box[1], y), Math.max(this.box[2], x), Math.max(this.box[3], y)];
    return "M" + p.map(([x, y]) => `${(x * PPM).toFixed(1)} ${(-y * PPM).toFixed(1)}`).join("L") + (close ? "Z" : "");
  }
  /** one stroke of the pen along points already run through curve() */
  nib(p, { w = 0.0062, c = INK, a = 0.92, wob = 1, taper = 0.05 } = {}) {
    const s = rnd(0, 99), L = [0];
    for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    const all = L[L.length - 1] || 1e-3, tp = Math.min(taper, all * 0.4), A = [], B = [];
    p.forEach(([x, y], i) => {
      const q = p[Math.min(p.length - 1, i + 1)], o = p[Math.max(0, i - 1)], len = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1;
      const nx = -(q[1] - o[1]) / len, ny = (q[0] - o[0]) / len, l = L[i];
      const off = wob * (wave(l * 4.5, s) * 0.0042 * Math.min(1, all * 3) + wave(l * 22, s + 3) * 0.0011);
      const ends = Math.min(1, 0.22 + 0.78 * Math.sqrt(Math.min(1, l / tp, (all - l) / tp)));
      const half = (w / 2) * ends * (0.92 + 0.42 * wave(l * 7, s + 7) + 0.14 * wave(l * 40, s + 9));
      A.push([x + nx * (off + half), y + ny * (off + half)]);
      B.push([x + nx * (off - half), y + ny * (off - half)]);
    });
    this.out.push(`<path d="${this.d([...A, ...B.reverse()])}" fill="${c}" fill-opacity="${a}"/>`);
  }
  /** a line, and then again, not quite in the same place */
  line(pts, o = {}) {
    const p = curve(pts, o.closed);
    if (o.closed) p.push(...p.slice(0, 5));
    this.nib(p, o);
    if (o.again === 0) return;
    const n = p.length, from = Math.floor(n * rnd(0, 0.22)), to = Math.ceil(n * rnd(0.7, 1)), dx = rnd(-0.0045, 0.0045), dy = rnd(-0.0045, 0.0045);
    if (to - from > 4) this.nib(p.slice(from, to).map(([x, y]) => [x + dx, y + dy]), { ...o, w: (o.w ?? 0.0062) * 0.55, a: (o.a ?? 0.92) * 0.55 });
  }
  /** paper, so that what's behind doesn't show through */
  blank(p) { this.out.push(`<path d="${this.d(p)}" fill="${PAPER}"/>`); }
  /** a wash of colour inside an outline: off register, uneven, darker at its edge */
  wash(p, c, { a = 0.8, dx = 0.007, dy = -0.006, pool = 0.5, bloom = 3 } = {}) {
    const id = `c${this.ids++}`, s = rnd(0, 99), loose = (amp, k) => p.map(([x, y], i) => [x + dx + wave(i * 0.11, s + k) * amp, y + dy + wave(i * 0.11, s + k + 40) * amp]);
    const base = loose(0.004, 0), bx = p.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [9, 9, -9, -9]);
    const w = bx[2] - bx[0], h = bx[3] - bx[1];
    this.out.push(`<clipPath id="${id}"><path d="${this.d(base)}"/></clipPath><g filter="url(#grain)"><path d="${this.d(base)}" fill="${c}" fill-opacity="${a * 0.62}"/>`);
    for (let k = 1; k < 4; k++) this.out.push(`<path d="${this.d(loose(0.005 + k * 0.003, k * 9))}" fill="${c}" fill-opacity="${a * 0.13}"/>`);
    this.out.push(`<g clip-path="url(#${id})">`);
    // where there was more water, and where there was more paint
    for (let k = 0; k < bloom; k++) {
      const cx = rnd(bx[0], bx[2]), cy = rnd(bx[1] + h * 0.3, bx[3]), r = Math.min(0.3, Math.max(w, h) * rnd(0.16, 0.34)), deep = k % 3 === 2;
      const blob = curve(Array.from({ length: 9 }, (_, i) => { const q = (i / 9) * 6.2832, e = r * rnd(0.7, 1.15); return [cx + Math.cos(q) * e, (deep ? bx[1] + h * 0.12 : cy) + Math.sin(q) * e * 0.8]; }), true, 0.02);
      this.out.push(`<path d="${this.d(blob)}" fill="${deep ? c : "#fff8ee"}" fill-opacity="${deep ? 0.22 : 0.2}" filter="url(#soft)"/>`);
    }
    this.out.push(`<path d="${this.d(base)}" fill="none" stroke="${c}" stroke-opacity="${pool * 0.7}" stroke-width="${0.012 * PPM}" filter="url(#pool)"/></g></g>`);
  }
  /** pencil in the shade: short strokes across an area, never quite even */
  hatch(p, { ang = 0.9, gap = 0.017, w = 0.0028, a = 0.5, c = INK } = {}) {
    const ca = Math.cos(ang), sa = Math.sin(ang), q = p.map(([x, y]) => [x * ca + y * sa, -x * sa + y * ca]);
    const lo = Math.min(...q.map((v) => v[1])), hi = Math.max(...q.map((v) => v[1]));
    for (let y = lo + gap * 0.5; y < hi; y += gap * rnd(0.7, 1.35)) {
      const xs = [];
      q.forEach(([x0, y0], i) => { const [x1, y1] = q[(i + 1) % q.length]; if (y0 > y !== y1 > y) xs.push(x0 + ((y - y0) / (y1 - y0)) * (x1 - x0)); });
      xs.sort((m, n) => m - n);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const l = xs[i + 1] - xs[i];
        if (l < 0.012) continue;
        const x0 = xs[i] + l * rnd(0, 0.14), x1 = xs[i + 1] - l * rnd(0, 0.2), b = rnd(-0.004, 0.004), back = (x, v) => [x * ca - v * sa, x * sa + v * ca];
        this.nib(curve([back(x0, y), back((x0 + x1) / 2, y + b), back(x1, y + rnd(-0.003, 0.003))]), { w, a, c, wob: 0.4, taper: 0.03 });
      }
    }
  }
  /** a few strokes of shade on the floor under something, from x0 to x1 */
  ground(x0, x1, n = 5) {
    for (let i = 0; i < n; i++) { const a = x0 + (x1 - x0) * rnd(0, 0.3), b = x1 - (x1 - x0) * rnd(0, 0.3), y = 0.02 - i * 0.011; this.nib(curve([[a, y], [(a + b) / 2, y + rnd(-0.004, 0.004)], [b, y + rnd(-0.003, 0.003)]]), { w: 0.0032, a: 0.34, taper: 0.2 }); }
  }
  /** a shape: paper, its wash, its shade, its outline */
  shape(pts, { c, closed = true, shade, line = {}, ...wash } = {}) {
    const p = curve(pts, closed);
    this.blank(p);
    if (c) this.wash(p, c, wash);
    if (shade) this.hatch(curve(shade, true), { a: 0.42 });
    this.line(pts, { closed, ...line });
  }
  /** a running stitch */
  stitch(pts, { dash = 0.02, gap = 0.014, ...o } = {}) {
    const p = curve(pts), n = Math.max(2, Math.round(dash / 0.008)), g = Math.max(1, Math.round(gap / 0.008));
    for (let i = 0; i + n < p.length; i += n + g) this.nib(p.slice(i, i + n + 1), { w: 0.0045, wob: 0.3, taper: 0.006, ...o });
  }
  dot(x, y, r, c = INK, a = 0.9) { this.out.push(`<path d="${this.d(curve(Array.from({ length: 7 }, (_, i) => [x + Math.cos(i * 0.8976) * r * rnd(0.8, 1.15), y + Math.sin(i * 0.8976) * r * rnd(0.8, 1.15)]), true, 0.003))}" fill="${c}" fill-opacity="${a}"/>`); }
  /** a scroll, as on the side of an old machine or the top of a mirror */
  scroll(x, y, r, dir = 1, turn = 0, o = {}) {
    const p = Array.from({ length: 15 }, (_, i) => { const u = i / 14, q = turn + dir * u * 8.2, e = r * (1 - u * 0.86); return [x + Math.cos(q) * e, y + Math.sin(q) * e]; });
    this.line(p, { w: 0.0055, again: 0, wob: 0.3, ...o });
  }
  leaf(x, y, l, ang, c, o = {}) {
    const q = (u, v) => [x + Math.cos(ang) * u * l - Math.sin(ang) * v * l, y + Math.sin(ang) * u * l + Math.cos(ang) * v * l];
    const p = [[...q(0, 0), 1], q(0.35, 0.24), [...q(1, 0.04), 1], q(0.5, -0.2)];
    if (c) { this.blank(curve(p, true, 0.004)); this.wash(curve(p, true, 0.004), c, { dx: 0.003, dy: -0.003, bloom: 1, ...o }); }
    this.line(p, { closed: true, w: 0.0042, again: 0, wob: 0.4 });
    this.line([q(0.05, 0.01), q(0.75, 0.03)], { w: 0.0026, again: 0, a: 0.6 });
  }
}

// ── pieces ──────────────────────────────────────────────────────────────────
/** a leg turned on a lathe by hand */
function turned(k, x, y0, y1, lean = 0, s = 1, c = C.dusk) {
  const prof = [[0, 0.018], [0.035, 0.03], [0.075, 0.017], [0.2, 0.02], [0.42, 0.034], [0.56, 0.041], [0.645, 0.021], [0.685, 0.036], [0.725, 0.022], [0.79, 0.039], [1, 0.039]];
  const at = (u) => x + lean * (1 - u), y = (u) => y0 + (y1 - y0) * u;
  const r = prof.map(([u, e]) => [at(u) + e * s * rnd(0.9, 1.12), y(u)]), l = prof.map(([u, e]) => [at(u) - e * s * rnd(0.9, 1.12), y(u)]);
  const out = curve([...r, ...l.reverse()], true);
  k.blank(out);
  k.wash(out, c, { a: 0.72, bloom: 1 });
  k.hatch(curve([...prof.slice(2, 7).map(([u, e]) => [at(u) + e * s, y(u)]), ...prof.slice(2, 7).reverse().map(([u]) => [at(u) + 0.004, y(u)])], true), { ang: 0.5, gap: 0.014, a: 0.45 });
  k.line(r); k.line(l);
  for (const u of [0.645, 0.685, 0.725, 0.075]) k.line([[at(u) - 0.024 * s, y(u) + 0.003], [at(u), y(u) - 0.005], [at(u) + 0.025 * s, y(u) + 0.002]], { w: 0.0045, again: 0 });
}
/** a plank seen a little from above, its front edge at y; not one of its edges straight */
function plank(k, x0, x1, y, { deep = 0.07, thick = 0.042, inset = 0.1, c = C.blush, edge = C.dusk } = {}) {
  const m = (x0 + x1) / 2;
  const top = [[x0, y, 1], [m - 0.2, y - 0.006], [m + 0.3, y + 0.004], [x1, y - 0.003, 1], [x1 - inset, y + deep + 0.004, 1], [m, y + deep - 0.004], [x0 + inset * 0.9, y + deep, 1]];
  const front = [[x0, y, 1], [m - 0.2, y - 0.006], [m + 0.3, y + 0.004], [x1, y - 0.003, 1], [x1 - 0.008, y - thick, 1], [m + 0.1, y - thick - 0.006], [x0 + 0.01, y - thick + 0.003, 1]];
  k.shape(top, { c, a: 0.75 });
  for (let i = 0; i < 3; i++) { const v = y + deep * (0.24 + i * 0.25), a = x0 + inset + rnd(0, 0.3), b = x1 - inset - rnd(0.05, 0.5); k.line([[a, v], [(a + b) / 2, v + rnd(-0.008, 0.008)], [b, v + rnd(-0.004, 0.004)]], { w: 0.0026, a: 0.45, again: 0 }); }
  k.shape(front, { c: edge, a: 0.85 });
}

const PIECES = {
  /** the tailor's table, a length of cloth over its edge */
  table(k) {
    k.ground(-0.78, -0.5, 4); k.ground(0.5, 0.82, 4);
    turned(k, -0.58, 0.07, 0.76, 0.015, 0.8, C.blush); turned(k, 0.56, 0.075, 0.76, -0.01, 0.8, C.blush);
    k.shape([[-0.72, 0.765, 1], [0.72, 0.76, 1], [0.7, 0.655, 1], [0.52, 0.668], [0.3, 0.7], [0.02, 0.672], [-0.28, 0.702], [-0.5, 0.664], [-0.71, 0.652, 1]], { c: C.dusk, a: 0.7, shade: [[-0.7, 0.76, 1], [0.7, 0.756, 1], [0.68, 0.715, 1], [-0.7, 0.72, 1]] });
    turned(k, -0.69, 0, 0.765, -0.022); turned(k, 0.69, 0.006, 0.76, 0.028);
    plank(k, -0.8, 0.805, 0.806);
  },
  cloth(k) {
    // on the table, over its edge, and down in folds
    const fall = [[-0.245, 0.0, 1], [-0.252, -0.16], [-0.262, -0.36], [-0.272, -0.475, 1], [-0.2, -0.5], [-0.14, -0.462], [-0.07, -0.505], [0.0, -0.47], [0.07, -0.515], [0.14, -0.475], [0.222, -0.5, 1], [0.212, -0.3], [0.235, -0.12], [0.232, 0.002, 1]];
    k.shape([[-0.245, 0, 1], [0.232, 0.002, 1], [0.205, 0.066, 1], [-0.19, 0.07, 1]], { c: C.rose, a: 0.55 });
    k.shape(fall, { c: C.rose, a: 0.85, bloom: 5 });
    for (const [x, d, b] of [[-0.15, 0.4, 0.02], [-0.045, 0.44, -0.018], [0.05, 0.36, 0.014], [0.15, 0.43, -0.02]]) k.line([[x, -0.01], [x + b, -d * 0.5], [x + b * 0.3, -d]], { w: 0.0048, a: 0.7, again: 0, taper: 0.16 });
    k.hatch(curve([[-0.045, -0.02], [-0.02, -0.2], [-0.045, -0.43], [-0.085, -0.43], [-0.07, -0.2]], true), { ang: 1.1, a: 0.38 });
    k.hatch(curve([[0.15, -0.03], [0.18, -0.22], [0.155, -0.42], [0.115, -0.4], [0.125, -0.2]], true), { ang: 1.1, a: 0.38 });
    k.stitch([[-0.262, -0.44], [-0.2, -0.463], [-0.14, -0.427], [-0.07, -0.468], [0, -0.434], [0.07, -0.478], [0.14, -0.44], [0.215, -0.462]], { c: C.wine });
  },
  /** an old machine, black once, with the gold flowers still on it */
  machine(k) {
    k.shape([[0.285, 0.375], [0.318, 0.345], [0.33, 0.285], [0.318, 0.22], [0.285, 0.195], [0.258, 0.225], [0.25, 0.285], [0.258, 0.345]], { c: C.clay, a: 0.9 });
    k.line([[0.289, 0.285], [0.285, 0.37]], { w: 0.0045, again: 0 }); k.line([[0.289, 0.285], [0.318, 0.24]], { w: 0.0045, again: 0 }); k.line([[0.289, 0.285], [0.262, 0.235]], { w: 0.0045, again: 0 });
    k.dot(0.289, 0.285, 0.011); k.shape([[0.33, 0.35], [0.362, 0.353], [0.364, 0.337], [0.332, 0.334]], { c: C.page, line: { again: 0 } });
    // the needle and its foot
    k.line([[-0.222, 0.19], [-0.2215, 0.062]], { w: 0.006, again: 0, wob: 0.3 }); k.line([[-0.25, 0.068], [-0.222, 0.082], [-0.196, 0.066]], { w: 0.006, again: 0 });
    const body = [[0.235, 0.05, 1], [0.228, 0.14], [0.232, 0.24], [0.226, 0.325], [0.19, 0.378], [0.1, 0.388], [-0.02, 0.37], [-0.12, 0.366], [-0.19, 0.388], [-0.25, 0.372], [-0.274, 0.315], [-0.268, 0.235], [-0.25, 0.178], [-0.2, 0.176], [-0.188, 0.222], [-0.15, 0.258], [-0.04, 0.262], [0.04, 0.252], [0.088, 0.205], [0.1, 0.13], [0.088, 0.05, 1]];
    k.shape(body, { c: C.wine, a: 0.95, bloom: 4, shade: [[0.1, 0.055], [0.108, 0.16], [0.07, 0.25], [-0.03, 0.285], [-0.14, 0.285], [-0.14, 0.262], [-0.03, 0.262], [0.04, 0.25], [0.09, 0.2], [0.098, 0.1]], line: { w: 0.0072 } });
    k.shape([[-0.33, 0.058, 1], [0, 0.064], [0.315, 0.058, 1], [0.334, 0.03], [0.326, 0.006, 1], [0, 0], [-0.34, 0.005, 1], [-0.346, 0.032]], { c: C.wine, a: 0.95, line: { w: 0.0072 } });
    // the flowers
    const g = { c: "#e6c48f", a: 0.95 };
    k.scroll(0.16, 0.315, 0.034, 1, 2.6, g); k.scroll(0.075, 0.326, 0.027, -1, 0.4, g); k.scroll(-0.2, 0.32, 0.03, 1, 3.4, g);
    k.line([[0.135, 0.3], [0.08, 0.3], [0.02, 0.325], [-0.06, 0.312], [-0.13, 0.325], [-0.17, 0.318]], { ...g, w: 0.0046, again: 0 });
    for (const [x, y] of [[0.02, 0.338], [-0.02, 0.303], [-0.07, 0.328], [-0.11, 0.303]]) k.dot(x, y, 0.0075, g.c, 0.95);
    k.line([[-0.29, 0.032], [-0.1, 0.037], [0.1, 0.03], [0.28, 0.034]], { ...g, w: 0.0042, again: 0 });
    k.line([[0.165, 0.09], [0.16, 0.2]], { ...g, w: 0.004, again: 0 });
    // the thread, from the spool to the needle
    k.shape([[0.045, 0.388, 1], [0.1, 0.39, 1], [0.096, 0.402], [0.088, 0.408], [0.09, 0.455], [0.1, 0.464], [0.044, 0.464], [0.055, 0.455], [0.056, 0.408], [0.048, 0.4]], { c: C.rose, a: 1, line: { w: 0.005, again: 0 } });
    for (const y of [0.418, 0.43, 0.442]) k.line([[0.054, y], [0.09, y + 0.004]], { w: 0.003, again: 0 });
    k.line([[0.054, 0.436], [-0.03, 0.428], [-0.12, 0.402], [-0.215, 0.402], [-0.262, 0.345], [-0.238, 0.25], [-0.222, 0.09]], { w: 0.0034, c: C.thread, again: 0, wob: 1.4 });
  },
  /** morning: a window, a curtain that's been tied back, something picked on the way */
  window(k) { casement(k, false); },
  /** night: the same, and the town */
  night(k) { casement(k, true); },
  /** the cat */
  cat(k) { sitting(k, true); },
  catback(k) { sitting(k, false); },
  /** its tail, from where it's joined on */
  tail(k) {
    const l = [[-0.018, 0.018], [0.03, 0.01], [0.062, -0.05], [0.052, -0.14], [0.05, -0.21], [0.085, -0.265], [0.102, -0.262]], r = [[0.112, -0.235], [0.088, -0.215], [0.09, -0.15], [0.105, -0.06], [0.075, 0.03], [0.0, 0.05]];
    k.shape([...l, ...r], { c: C.wine, a: 0.92, bloom: 1 });
    for (const y of [-0.08, -0.13, -0.18]) k.line([[0.062, y], [0.08, y - 0.01], [0.094, y]], { w: 0.0034, again: 0, c: "#efc9c4", a: 0.5 });
  },
  /** the cat, asleep */
  curled(k) {
    k.shape([[-0.27, 0.03], [-0.285, 0.1], [-0.235, 0.185], [-0.12, 0.235], [0.02, 0.23], [0.12, 0.196], [0.2, 0.14], [0.245, 0.06], [0.22, 0.004], [0, -0.004], [-0.2, 0]], { c: C.wine, a: 0.92, bloom: 4, shade: [[-0.24, 0.03], [-0.24, 0.1], [-0.12, 0.085], [0.02, 0.05], [0.02, 0.01], [-0.2, 0.005]] });
    k.shape([[0.075, 0.05], [0.07, 0.115], [0.085, 0.16], [0.092, 0.218, 1], [0.132, 0.186], [0.175, 0.186], [0.222, 0.212, 1], [0.225, 0.15], [0.242, 0.1], [0.222, 0.045], [0.15, 0.022]], { c: C.wine, a: 0.95, bloom: 2 });
    const pale = { c: "#f6dcd3", a: 0.95, w: 0.005, again: 0 };
    k.line([[0.108, 0.105], [0.122, 0.094], [0.138, 0.103]], pale); k.line([[0.178, 0.1], [0.194, 0.09], [0.208, 0.1]], pale); k.line([[0.15, 0.078], [0.158, 0.071], [0.166, 0.078]], pale);
    k.shape([[-0.278, 0.055], [-0.2, 0.05], [-0.05, 0.026], [0.06, 0.034], [0.118, 0.056], [0.13, 0.036], [0.08, -0.004], [-0.06, -0.014], [-0.22, -0.006]], { c: C.wine, a: 0.95, bloom: 1 });
    for (const x of [-0.16, -0.11, -0.05]) k.line([[x, 0.2], [x + 0.015, 0.17], [x + 0.012, 0.14]], { ...pale, w: 0.0034, a: 0.45 });
  },
  /** somewhere to sit while you make up your mind */
  ottoman(k) {
    const leg = (x, d) => k.shape(move([[-0.034 * d, 0.17, 1], [-0.046 * d, 0.115], [-0.02 * d, 0.06], [0.012 * d, 0.026], [0.02 * d, 0.0], [0.062 * d, -0.002], [0.07 * d, 0.018], [0.046 * d, 0.034], [0.022 * d, 0.07], [0.014 * d, 0.115], [0.034 * d, 0.17, 1]], x, 0), { c: C.clay, a: 0.8, line: { again: 0 } });
    k.ground(-0.5, 0.52);
    leg(-0.24, 1); leg(0.25, -1); leg(-0.41, -1); leg(0.42, 1);
    k.shape([[-0.47, 0.2, 1], [-0.2, 0.192], [0.2, 0.2], [0.47, 0.196, 1], [0.462, 0.15], [0.3, 0.162], [0.15, 0.142], [0, 0.16], [-0.16, 0.142], [-0.3, 0.162], [-0.465, 0.148]], { c: C.clay, a: 0.85 });
    k.shape([[-0.48, 0.2, 1], [-0.505, 0.27], [-0.49, 0.355], [-0.42, 0.408], [-0.26, 0.418], [-0.05, 0.43], [0.2, 0.416], [0.41, 0.412], [0.49, 0.35], [0.5, 0.265], [0.482, 0.196, 1], [0.2, 0.19], [-0.2, 0.194]], { c: C.rose, a: 0.8, bloom: 6, shade: [[-0.46, 0.21], [-0.2, 0.2], [0.2, 0.2], [0.47, 0.21], [0.48, 0.245], [0.2, 0.225], [-0.2, 0.228], [-0.48, 0.24]] });
    const b = [[-0.33, 0.325], [-0.11, 0.318], [0.11, 0.327], [0.33, 0.318]];
    b.forEach(([x, y], i) => {
      for (const s of [-1, 1]) { k.line([[x, y], [x + s * 0.05, y + 0.04], [x + s * 0.1, y + 0.092]], { w: 0.0042, a: 0.7, again: 0, taper: 0.09 }); k.line([[x, y], [x + s * 0.05, y - 0.046], [x + s * 0.09, y - 0.118]], { w: 0.0042, a: 0.7, again: 0, taper: 0.09 }); }
      k.dot(x, y, 0.0125, i === 2 ? "#e6c48f" : C.wine, 1);
    });
  },
  /** a rail that has had too much on it */
  rail(k) {
    for (const s of [-1, 1]) {
      const x = s * 0.45;
      k.ground(x - 0.2, x + 0.22, 4);
      k.shape([[x - 0.16, 0.055], [x - 0.08, 0.088], [x, 0.096], [x + 0.08, 0.086], [x + 0.17, 0.05], [x + 0.165, 0.032], [x + 0.07, 0.06], [x, 0.066], [x - 0.08, 0.06], [x - 0.155, 0.036]], { c: C.clay, a: 0.85, line: { again: 0 } });
      for (const q of [-0.155, 0.162]) k.shape(Array.from({ length: 8 }, (_, i) => [x + q + Math.cos(i * 0.785) * 0.024, 0.024 + Math.sin(i * 0.785) * 0.024]), { c: C.page, line: { again: 0 } });
      const post = (d) => [[x + d, 0.09], [x + d + s * 0.008, 0.5], [x + d + s * 0.016, 1.0], [x + d - s * 0.004, 1.57]];
      k.shape([...post(0.011), ...post(-0.011).reverse()], { c: C.clay, a: 0.9 });
      k.line([[x - 0.02, 0.62], [x + 0.022, 0.626]], { w: 0.008, again: 0 }); k.line([[x - 0.02, 0.64], [x + 0.022, 0.645]], { w: 0.005, again: 0 });
    }
    const bar = (d) => [[-0.52, 1.585 + d], [-0.25, 1.566 + d], [0.02, 1.552 + d], [0.28, 1.568 + d], [0.525, 1.592 + d]];
    k.shape([...bar(0.012), ...bar(-0.012).reverse()], { c: C.clay, a: 0.95 });
    for (const [x, y] of [[-0.54, 1.588], [0.546, 1.595]]) k.shape(Array.from({ length: 8 }, (_, i) => [x + Math.cos(i * 0.785) * 0.031, y + Math.sin(i * 0.785) * 0.031]), { c: C.ochre, a: 0.75 });
  },
  dress(k) {
    hook(k);
    k.shape([[-0.085, -0.075, 1], [-0.108, -0.08, 1], [-0.122, -0.2], [-0.108, -0.3], [-0.085, -0.42], [-0.15, -0.6], [-0.225, -0.84], [-0.3, -1.06, 1], [-0.22, -1.1], [-0.15, -1.068], [-0.06, -1.118], [0.04, -1.078], [0.13, -1.124], [0.21, -1.082], [0.292, -1.1, 1], [0.22, -0.82], [0.135, -0.58], [0.088, -0.42], [0.112, -0.3], [0.124, -0.2], [0.106, -0.08, 1], [0.084, -0.075, 1], [0.055, -0.17], [0, -0.2], [-0.055, -0.17]], { c: C.rose, a: 0.85, bloom: 5 });
    for (const [x, e] of [[-0.05, -0.17], [-0.012, -0.05], [0.025, 0.07], [0.055, 0.19]]) k.line([[x, -0.45], [x * 1.3 + e * 0.35, -0.72], [x + e, -1.04]], { w: 0.0045, a: 0.7, again: 0, taper: 0.2 });
    k.hatch(curve([[-0.03, -0.5], [-0.06, -0.8], [-0.12, -1.04], [-0.19, -1.04], [-0.12, -0.75]], true), { ang: 1.25, a: 0.36 });
    k.shape([[-0.09, -0.395], [0, -0.41], [0.09, -0.395], [0.093, -0.438], [0, -0.455], [-0.093, -0.436]], { c: C.thread, a: 0.95, line: { again: 0 } });
    k.line([[0.07, -0.43], [0.1, -0.52], [0.085, -0.62], [0.11, -0.7]], { w: 0.011, c: C.thread, again: 0 });
  },
  shirt(k) {
    hook(k);
    const sl = (s) => k.shape([[s * 0.17, -0.14], [s * 0.222, -0.25], [s * 0.252, -0.42], [s * 0.262, -0.6], [s * 0.232, -0.64, 1], [s * 0.178, -0.625, 1], [s * 0.172, -0.46], [s * 0.142, -0.28]], { c: C.page, a: 0.45 });
    sl(-1); sl(1);
    k.shape([[-0.06, -0.06, 1], [-0.17, -0.125], [-0.168, -0.3], [-0.16, -0.5], [-0.178, -0.73, 1], [-0.1, -0.765], [0, -0.742], [0.09, -0.772], [0.178, -0.735, 1], [0.162, -0.5], [0.168, -0.3], [0.172, -0.125], [0.062, -0.06, 1], [0, -0.1]], { c: C.page, a: 0.4 });
    for (const x of [-0.115, -0.065, 0.06, 0.11]) k.line([[x, -0.14], [x + 0.005, -0.42], [x - 0.004, -0.72]], { w: 0.0036, c: C.clay, a: 0.65, again: 0 });
    k.line([[0.002, -0.11], [0.006, -0.4], [0.0, -0.745]], { w: 0.0048 });
    for (const y of [-0.2, -0.32, -0.45, -0.58]) k.dot(0.014, y, 0.007, C.thread);
    for (const s of [-1, 1]) k.shape([[s * 0.06, -0.055, 1], [s * 0.078, -0.12], [s * 0.05, -0.165, 1], [s * 0.004, -0.105, 1]], { c: C.blush, line: { again: 0 } });
    k.line([[0.04, -0.27], [0.095, -0.272], [0.094, -0.335], [0.068, -0.35], [0.041, -0.334], [0.04, -0.27]], { w: 0.004, again: 0 });
  },
  coat(k) {
    hook(k);
    const sl = (s) => k.shape([[s * 0.18, -0.14], [s * 0.245, -0.26], [s * 0.278, -0.46], [s * 0.288, -0.67], [s * 0.25, -0.71, 1], [s * 0.192, -0.69, 1], [s * 0.18, -0.48], [s * 0.15, -0.28]], { c: C.clay, a: 0.85, shade: s > 0 ? [[0.25, -0.35], [0.278, -0.6], [0.24, -0.68], [0.225, -0.45]] : undefined });
    sl(-1); sl(1);
    k.shape([[-0.07, -0.055, 1], [-0.182, -0.125], [-0.178, -0.34], [-0.165, -0.52], [-0.2, -0.8], [-0.225, -1.02, 1], [-0.11, -1.05], [0.01, -1.03], [0.12, -1.056], [0.228, -1.025, 1], [0.2, -0.8], [0.168, -0.52], [0.18, -0.34], [0.184, -0.125], [0.07, -0.055, 1], [0, -0.09]], { c: C.clay, a: 0.9, bloom: 5 });
    k.hatch(curve([[0.05, -0.6], [0.06, -0.85], [0.04, -1.01], [0.13, -1.03], [0.14, -0.8], [0.12, -0.6]], true), { ang: 1.2, a: 0.36 });
    k.line([[0.01, -0.46], [0.02, -0.75], [0.008, -1.03]], { w: 0.0052 });
    for (const s of [-1, 1]) k.shape([[s * 0.068, -0.05, 1], [s * 0.118, -0.16], [s * 0.145, -0.235, 1], [s * 0.108, -0.262, 1], [s * 0.07, -0.35], [s * 0.008, -0.47, 1], [s * 0.03, -0.25], [s * 0.02, -0.1]], { c: C.thread, a: 0.75 });
    for (const y of [-0.56, -0.68]) k.dot(-0.03, y, 0.011, "#e6c48f", 1);
    k.line([[-0.172, -0.515], [-0.05, -0.53], [0.08, -0.522], [0.17, -0.515]], { w: 0.005 }); k.line([[-0.168, -0.555], [-0.05, -0.57], [0.08, -0.562], [0.172, -0.555]], { w: 0.005 });
    for (const s of [-1, 1]) k.line([[s * 0.075, -0.72], [s * 0.15, -0.735]], { w: 0.007, again: 0 });
  },
  /** a mirror somebody carved, and then got carried away at the top */
  mirror(k) {
    k.ground(-0.44, 0.46);
    for (const s of [-1, 1]) {
      k.shape([[s * 0.06, 0.18, 1], [s * 0.17, 0.13], [s * 0.3, 0.05], [s * 0.4, 0.026], [s * 0.41, 0.0], [s * 0.3, 0.004], [s * 0.16, 0.055], [s * 0.05, 0.08, 1]], { c: C.clay, a: 0.85 });
      k.scroll(s * 0.395, 0.032, 0.026, s, s > 0 ? -1.6 : -1.5);
    }
    k.shape([[-0.06, 0.05, 1], [0.06, 0.052, 1], [0.045, 0.14], [0.065, 0.2], [0.04, 0.26, 1], [-0.042, 0.26, 1], [-0.066, 0.2], [-0.044, 0.14]], { c: C.clay, a: 0.9 });
    const oval = (a, b, n = 18, j = 0) => Array.from({ length: n }, (_, i) => { const q = (i / n) * 6.2832; return [Math.cos(q) * a * (1 + rnd(-j, j)), 1.03 + Math.sin(q) * b * (1 + rnd(-j, j) * 0.6)]; });
    k.shape(oval(0.375, 0.79, 18, 0.012), { c: C.clay, a: 0.9, bloom: 6, line: { w: 0.0074 } });
    // carved all the way round, more or less evenly
    for (let i = 0; i < 46; i++) { const q = (i / 46) * 6.2832 + rnd(-0.02, 0.02), e = 0.33, f = 0.365; k.line([[Math.cos(q) * e, 1.03 + Math.sin(q) * 0.745], [Math.cos(q + 0.05) * (e + f) * 0.5, 1.03 + Math.sin(q + 0.05) * 0.765], [Math.cos(q + 0.035) * f, 1.03 + Math.sin(q + 0.035) * 0.78]], { w: 0.0042, a: 0.62, again: 0, wob: 0.3 }); }
    const glass = oval(0.315, 0.73, 18, 0.01);
    k.shape(glass, { c: C.blush, a: 0.5, bloom: 5 });
    for (const [x, y, l] of [[-0.13, 1.2, 0.3], [-0.07, 1.16, 0.38], [0.0, 1.34, 0.12]]) k.line([[x, y], [x + l * 0.3, y + l * 0.5], [x + l * 0.56, y + l]], { w: 0.0055, a: 0.5, again: 0, taper: 0.12 });
    // the top
    for (const s of [-1, 1]) { k.leaf(s * 0.03, 1.81, 0.16, s > 0 ? 0.25 : Math.PI - 0.25, C.ochre, { a: 0.55 }); k.leaf(s * 0.02, 1.83, 0.12, s > 0 ? 0.95 : Math.PI - 0.95, C.ochre, { a: 0.55 }); k.scroll(s * 0.19, 1.775, 0.032, -s, s > 0 ? 2.4 : 0.7); }
    k.shape(Array.from({ length: 8 }, (_, i) => [Math.cos(i * 0.785) * 0.034, 1.828 + Math.sin(i * 0.785) * 0.034]), { c: C.thread, a: 0.9 });
  },
  /** the desk: one leg's short, and there's always a book */
  desk(k) {
    const leg = (x, y0, lean, c) => k.shape([[x - 0.03, 0.72, 1], [x + 0.032, 0.72, 1], [x + 0.018 + lean, y0 + 0.01, 1], [x - 0.014 + lean, y0, 1]], { c, a: 0.7 });
    k.ground(-0.88, -0.5, 4); k.ground(0.24, 0.84);
    leg(-0.58, 0.075, 0.01, C.blush);
    // drawers, one of them never shut
    k.shape([[0.28, 0.72, 1], [0.735, 0.715, 1], [0.728, 0.09, 1], [0.5, 0.082], [0.288, 0.092, 1]], { c: C.dusk, a: 0.75, bloom: 5 });
    for (const x of [0.31, 0.7]) k.shape([[x - 0.018, 0.09, 1], [x + 0.02, 0.088, 1], [x + 0.01, 0, 1], [x - 0.012, 0.002, 1]], { c: C.clay, line: { again: 0 } });
    [[0.52, 0.69], [0.315, 0.495], [0.11, 0.29]].forEach(([a, b], i) => {
      const o = i === 1 ? 0.02 : 0;
      if (o) k.hatch(curve(corner([[0.31, b + 0.012], [0.712, b + 0.008], [0.712, b - 0.02], [0.31, b - 0.018]]), true), { ang: 0.5, gap: 0.011, a: 0.7 });
      k.shape(corner([[0.31 - o, a - o], [0.706 + o * 0.4, a + 0.006 - o], [0.71 + o * 0.4, b - o], [0.308 - o, b + 0.004 - o]]), { c: o ? C.rose : C.blush, a: 0.8 });
      k.shape(Array.from({ length: 7 }, (_, j) => [0.508 - o + Math.cos(j * 0.898) * 0.019, (a + b) / 2 - o + Math.sin(j * 0.898) * 0.019]), { c: C.ochre, line: { again: 0 } });
    });
    leg(-0.7, 0.105, -0.02, C.dusk);
    // the books
    [[-0.84, -0.59, 0, 0.038, C.thread], [-0.815, -0.6, 0.038, 0.072, C.page], [-0.83, -0.62, 0.072, 0.104, C.rose]].forEach(([a, b, y0, y1, c]) => { k.shape(corner([[a, y0], [b, y0 + 0.003], [b + 0.004, y1], [a + 0.003, y1 - 0.002]]), { c, a: 0.9, line: { again: 0 } }); k.line([[a + 0.03, y0 + 0.004], [a + 0.032, y1 - 0.004]], { w: 0.004, again: 0 }); });
    plank(k, -0.8, 0.8, 0.752, { c: C.rose, edge: C.clay });
  },
  /** a good heavy screen, with a note stuck to it */
  screen(k) {
    k.shape([[-0.13, 0.0, 1], [0.135, 0.004, 1], [0.1, 0.05], [0.085, 0.09, 1], [-0.085, 0.09, 1], [-0.1, 0.045]], { c: C.dusk, a: 0.85 });
    k.shape([[-0.27, 0.088], [-0.1, 0.078], [0.12, 0.084], [0.27, 0.09], [0.292, 0.16], [0.286, 0.34], [0.282, 0.47], [0.25, 0.502], [0.05, 0.51], [-0.15, 0.504], [-0.262, 0.498], [-0.288, 0.44], [-0.284, 0.25], [-0.292, 0.13]], { c: C.dusk, a: 0.9, bloom: 4, line: { w: 0.0074 } });
    const glass = [[-0.22, 0.142], [0, 0.128], [0.212, 0.144], [0.232, 0.19], [0.238, 0.32], [0.226, 0.43], [0.19, 0.456], [0, 0.466], [-0.2, 0.454], [-0.234, 0.42], [-0.24, 0.3], [-0.234, 0.18]];
    k.shape(glass, { c: C.wine, a: 1, bloom: 3 });
    const row = (y, parts) => parts.forEach(([a, b, c]) => k.line([[a, y], [(a + b) / 2, y + rnd(-0.004, 0.004)], [b, y + rnd(-0.003, 0.003)]], { w: 0.0115, c, a: 0.95, again: 0, wob: 0.5, taper: 0.014 }));
    const p = "#f6dcd3", o = "#e6c48f", r = "#e2909f";
    row(0.415, [[-0.19, -0.12, o], [-0.095, 0.03, p]]); row(0.37, [[-0.15, -0.06, r], [-0.035, 0.09, p], [0.115, 0.16, o]]); row(0.325, [[-0.15, 0.0, p]]); row(0.28, [[-0.11, -0.045, o], [-0.02, 0.12, r]]); row(0.235, [[-0.15, -0.09, p]]);
    k.shape(corner([[0.19, 0.475], [0.302, 0.462], [0.314, 0.56], [0.205, 0.575]]), { c: C.ochre, a: 0.5, line: { again: 0 } });
    k.line([[0.222, 0.54], [0.255, 0.53], [0.29, 0.534]], { w: 0.0036, again: 0 }); k.line([[0.218, 0.512], [0.27, 0.507]], { w: 0.0036, again: 0 });
  },
  keys(k) {
    k.shape([[-0.215, 0.004, 1], [0.21, 0, 1], [0.188, 0.05, 1], [-0.19, 0.054, 1]], { c: C.page, a: 0.7 });
    for (const [y, a] of [[0.016, 0.18], [0.028, 0.176], [0.04, 0.17]]) k.stitch([[-a, y + 0.002], [0, y - 0.001], [a, y]], { dash: 0.018, gap: 0.009, w: 0.0058 });
  },
  /** small and dependable, and dressed for it */
  penguin(k) {
    for (const s of [-1, 1]) k.shape([[s * 0.01, 0.012], [s * 0.04, 0.028], [s * 0.088, 0.014], [s * 0.092, -0.002], [s * 0.03, -0.004]], { c: C.ochre, a: 0.8, line: { again: 0 } });
    k.shape([[-0.085, 0.02], [-0.118, 0.08], [-0.112, 0.16], [-0.078, 0.225], [-0.072, 0.29], [-0.04, 0.34], [0.006, 0.352], [0.05, 0.336], [0.076, 0.29], [0.078, 0.228], [0.114, 0.16], [0.12, 0.08], [0.086, 0.02], [0, 0.01]], { c: C.wine, a: 0.95, bloom: 2 });
    k.shape([[-0.058, 0.03], [-0.08, 0.09], [-0.066, 0.165], [-0.028, 0.2], [0.03, 0.2], [0.068, 0.165], [0.082, 0.09], [0.06, 0.03], [0, 0.02]], { c: C.blush, a: 0.35, line: { w: 0.0045, again: 0 } });
    for (const s of [-1, 1]) { k.dot(s * 0.03, 0.296, 0.014, PAPER, 1); k.dot(s * 0.028, 0.295, 0.0065, INK, 1); }
    k.shape([[-0.024, 0.272, 1], [0, 0.283], [0.025, 0.271, 1], [0.002, 0.244, 1]], { c: C.ochre, a: 1, line: { w: 0.0042, again: 0 } });
    k.shape([[-0.084, 0.232], [0, 0.216], [0.084, 0.234], [0.088, 0.206], [0, 0.184], [-0.088, 0.202]], { c: C.rose, a: 1, line: { again: 0 } });
    k.shape([[0.03, 0.198, 1], [0.064, 0.204, 1], [0.082, 0.13], [0.07, 0.096, 1], [0.034, 0.104, 1], [0.044, 0.15]], { c: C.rose, a: 1, line: { again: 0 } });
    for (const x of [0.042, 0.054, 0.064]) k.line([[x, 0.1], [x + 0.001, 0.082]], { w: 0.0036, again: 0 });
  },
  /** the machines, stacked by somebody in a hurry */
  rack(k) {
    k.ground(-0.44, 0.44, 6);
    k.shape(corner([[-0.36, 0.045], [-0.27, 0.0], [-0.235, 1.15], [-0.315, 1.17]]), { c: C.thread, a: 0.85, shade: corner([[-0.35, 0.05], [-0.28, 0.02], [-0.25, 1.12], [-0.31, 1.15]]) });
    k.shape(corner([[-0.315, 1.17], [-0.235, 1.15], [0.355, 1.165], [0.262, 1.19]]), { c: C.dusk, a: 0.9 });
    k.shape([[-0.27, 0, 1], [0.05, -0.006], [0.33, 0.004, 1], [0.345, 0.55], [0.355, 1.165, 1], [0.05, 1.158], [-0.235, 1.15, 1], [-0.258, 0.6]], { c: C.clay, a: 0.9, bloom: 7, line: { w: 0.0074 } });
    for (let i = 0; i < 6; i++) {
      const y = 0.055 + i * 0.182, sk = [0.004, -0.006, 0.008, -0.012, 0.005, -0.004][i], x0 = -0.222 + i * 0.006, x1 = 0.292 + i * 0.004, out = i === 3 ? 0.022 : 0;
      k.shape(corner([[x0 - out, y - sk - out], [x1 - out * 0.3, y + sk - out], [x1 - out * 0.3, y + 0.14 + sk - out], [x0 - out, y + 0.14 - sk - out]]), { c: out ? C.rose : C.blush, a: 0.75 });
      for (let j = 0; j < 3; j++) k.dot(x0 - out + 0.045 + j * 0.042, y + 0.073 - out + rnd(-0.004, 0.004), 0.0115, [C.thread, C.ochre, C.thread][(i + j) % 3], 1);
      if (i % 3 === 1) for (let j = 0; j < 3; j++) k.line([[0.06, y + 0.04 + j * 0.03], [0.16, y + 0.038 + j * 0.03], [0.25, y + 0.043 + j * 0.03]], { w: 0.0046, again: 0 });
      else for (let j = 0; j < 7; j++) k.line([[0.04 + j * 0.032, y + 0.036 - out], [0.045 + j * 0.032 + rnd(-0.004, 0.004), y + 0.105 - out]], { w: 0.0048, again: 0 });
    }
    // what's plugged in, what's plugged into nothing
    k.line([[0.34, 0.86], [0.43, 0.82], [0.45, 0.62], [0.39, 0.5], [0.44, 0.36], [0.47, 0.2], [0.4, 0.06], [0.48, 0.006], [0.58, 0.012]], { w: 0.0115, c: C.thread, again: 0, wob: 2 });
    k.line([[0.345, 0.5], [0.41, 0.44], [0.4, 0.3], [0.345, 0.22]], { w: 0.0095, c: C.ochre, again: 0, wob: 2 });
    k.shape(corner([[0.575, 0.0], [0.62, 0.0], [0.622, 0.032], [0.577, 0.03]]), { c: C.wine, line: { again: 0 } });
    for (const y of [0.008, 0.023]) k.line([[0.622, y], [0.648, y]], { w: 0.005, again: 0 });
  },
  /** what comes out of the machine at night: cloth, with the code already in it */
  codecloth(k) {
    k.shape([[-0.2, 0, 1], [0.19, 0.002, 1], [0.165, 0.066, 1], [-0.155, 0.068, 1]], { c: C.blush, a: 0.35 });
    k.shape([[-0.2, 0, 1], [-0.204, -0.2], [-0.19, -0.42], [-0.212, -0.64], [-0.25, -0.745], [-0.2, -0.79], [-0.06, -0.776], [0.08, -0.796], [0.19, -0.77], [0.225, -0.735], [0.196, -0.62], [0.204, -0.4], [0.186, -0.2], [0.19, 0.002, 1]], { c: C.blush, a: 0.5, bloom: 5 });
    k.line([[-0.21, -0.7], [-0.07, -0.715], [0.08, -0.7], [0.2, -0.712]], { w: 0.0045, a: 0.7, again: 0 });
    k.hatch(curve([[-0.22, -0.72], [0, -0.735], [0.2, -0.725], [0.19, -0.77], [0, -0.78], [-0.21, -0.775]], true), { ang: 0.5, a: 0.4 });
    const R = [[-0.06, [[-0.15, -0.06, C.thread], [-0.03, 0.08, C.clay]]], [-0.125, [[-0.11, 0.0, C.ochre], [0.03, 0.13, C.thread]]], [-0.19, [[-0.11, 0.05, C.clay]]], [-0.255, [[-0.07, -0.01, C.thread], [0.02, 0.12, C.ochre]]], [-0.32, [[-0.07, 0.06, C.clay]]], [-0.385, [[-0.11, -0.03, C.ochre], [0, 0.11, C.thread]]], [-0.45, [[-0.15, -0.05, C.thread]]], [-0.515, [[-0.15, -0.1, C.clay], [-0.07, 0.06, C.thread]]], [-0.58, [[-0.11, 0.02, C.ochre]]]];
    for (const [y, parts] of R) for (const [a, b, c] of parts) k.stitch([[a, y], [(a + b) / 2, y - 0.004], [b, y + 0.001]], { dash: 0.022, gap: 0.01, w: 0.0105, c });
  },
};
function hook(k) {
  k.line([[0.0, -0.05], [0.002, -0.015], [0.026, 0.004], [0.024, 0.034], [-0.002, 0.04], [-0.02, 0.024]], { w: 0.0075, again: 0 });
  k.line([[-0.17, -0.125], [-0.05, -0.062], [0, -0.05], [0.06, -0.064], [0.172, -0.125]], { w: 0.0095, c: C.ochre, again: 0 });
}
function sitting(k, facing) {
  const half = [[0.0, 0.0], [0.07, -0.002], [0.135, 0.008], [0.158, 0.05], [0.152, 0.12], [0.128, 0.19], [0.112, 0.25], [0.101, 0.295], [0.106, 0.335], [0.122, 0.375], [0.122, 0.42], [0.108, 0.452], [0.118, 0.54, 1], [0.05, 0.494], [0, 0.488]];
  const other = flip(half.slice(1, -1)).map(([x, y, c]) => [x * 1.05 - 0.004, y * (c ? 0.98 : 1), c]);
  k.shape([...half, ...other], { c: C.wine, a: 0.94, bloom: 3, line: { w: 0.0068 }, shade: [[0.14, 0.03], [0.148, 0.09], [0.12, 0.19], [0.1, 0.27], [0.085, 0.22], [0.1, 0.11], [0.105, 0.03]] });
  const pale = { c: "#f6dcd3", a: 0.9, w: 0.0042, again: 0 };
  // fur, where the light catches it
  for (const [x, y, l] of facing ? [[-0.022, 0.282, 0.04], [0.0, 0.272, 0.055], [0.024, 0.284, 0.038], [-0.118, 0.1, 0.035], [-0.126, 0.07, 0.035]] : [[-0.1, 0.2, 0.05], [-0.114, 0.14, 0.05], [-0.118, 0.085, 0.045], [0, 0.3, 0.06], [0.004, 0.21, 0.06]]) k.line([[x, y], [x + 0.004, y - l * 0.5], [x - 0.002, y - l]], { ...pale, a: 0.55 });
  for (const s of [-1, 1]) {
    // the insides of its ears; its haunches
    k.line([[s * 0.108, 0.512], [s * 0.1, 0.47], [s * 0.074, 0.498]], { ...pale, a: 0.45, w: 0.0036 });
    k.line([[s * 0.078, 0.01], [s * 0.074, 0.06], [s * 0.098, 0.115], [s * 0.128, 0.13]], { ...pale, a: facing ? 0.45 : 0.3 });
  }
  if (!facing) return;
  for (const s of [-1, 1]) {
    k.out.push(`<path d="${k.d(curve([[s * 0.024, 0.404, 1], [s * 0.046, 0.424], [s * 0.074, 0.413, 1], [s * 0.05, 0.397]], true, 0.003))}" fill="#fbeed6"/>`);
    k.line([[s * 0.049, 0.421], [s * 0.049, 0.4]], { w: 0.0068, again: 0, wob: 0 });
    for (const d of [0, 1]) k.line([[s * 0.066, 0.374 - d * 0.01], [s * 0.125, 0.376 - d * 0.02], [s * 0.178, 0.368 - d * 0.03]], { w: 0.003, again: 0, a: 0.7 });
    k.line([[s * 0.046, 0.2], [s * 0.042, 0.1], [s * 0.05, 0.028], [s * 0.03, 0.006]], { ...pale, a: 0.5 });
  }
  k.line([[0, 0.17], [0.001, 0.08], [0, 0.012]], { ...pale, a: 0.5 });
  k.line([[-0.01, 0.384], [0, 0.375], [0.01, 0.385]], { ...pale, w: 0.0065 }); k.line([[-0.02, 0.362], [-0.008, 0.358], [0, 0.368], [0.009, 0.357], [0.02, 0.361]], pale);
}
function casement(k, night) {
  const outer = corner([[-0.475, -0.03], [0.468, -0.022], [0.482, 1.142], [-0.462, 1.13]]), glass = corner([[-0.392, 0.045], [0.392, 0.05], [0.402, 1.062], [-0.384, 1.055]]);
  k.shape(outer, { c: C.page, a: 0.5, line: { w: 0.0072 } });
  for (const [a, b] of [[[-0.475, -0.03], [-0.392, 0.045]], [[0.468, -0.022], [0.392, 0.05]], [[0.482, 1.142], [0.402, 1.062]], [[-0.462, 1.13], [-0.384, 1.055]]]) k.line([a, b], { w: 0.0042, again: 0 });
  k.shape(glass, night ? { c: C.thread, a: 0.95, bloom: 7 } : { c: C.blush, a: 0.5, bloom: 6 });
  if (night) {
    // a thin moon, and the roofs
    k.out.push(`<path d="${k.d(curve([[0.2, 0.975, 1], [0.13, 0.95], [0.1, 0.885], [0.126, 0.82], [0.196, 0.79, 1], [0.158, 0.835], [0.15, 0.885], [0.164, 0.94]], true, 0.004))}" fill="#fbeed6"/>`);
    for (const [x, y, r] of [[-0.3, 0.97, 0.009], [-0.16, 0.86, 0.006], [-0.06, 0.985, 0.007], [-0.31, 0.74, 0.006], [0.31, 0.86, 0.006], [0.3, 0.7, 0.008], [0.06, 0.73, 0.005], [-0.1, 0.71, 0.007]]) { k.dot(x, y, r, "#fbeed6", 0.95); if (r > 0.0075) { k.line([[x - r * 2.4, y], [x + r * 2.4, y]], { w: 0.003, c: "#fbeed6", again: 0, wob: 0 }); k.line([[x, y - r * 2.4], [x, y + r * 2.4]], { w: 0.003, c: "#fbeed6", again: 0, wob: 0 }); } }
    const town = corner([[-0.392, 0.045], [-0.392, 0.3], [-0.31, 0.39], [-0.235, 0.31], [-0.228, 0.22], [-0.14, 0.225], [-0.14, 0.42], [-0.02, 0.43], [-0.016, 0.28], [0.06, 0.345], [0.13, 0.27], [0.136, 0.36], [0.16, 0.36], [0.165, 0.46], [0.19, 0.46], [0.192, 0.365], [0.28, 0.36], [0.284, 0.25], [0.345, 0.3], [0.393, 0.25], [0.392, 0.05]]);
    k.out.push(`<path d="${k.d(curve(town, true))}" fill="#4a0c18" fill-opacity="0.72"/>`);
    k.line(town, { w: 0.0046, again: 0 });
    for (const [x, y] of [[-0.31, 0.27], [-0.1, 0.36], [-0.06, 0.29], [0.06, 0.25], [0.23, 0.3], [0.335, 0.19]]) k.out.push(`<path d="${k.d(curve(corner([[x - 0.013, y - 0.018], [x + 0.014, y - 0.017], [x + 0.013, y + 0.019], [x - 0.014, y + 0.018]]), true))}" fill="#f0cf96"/>`);
  } else for (const [x, y, l] of [[0.1, 0.72, 0.2], [0.15, 0.7, 0.27], [-0.02, 0.2, 0.16]]) k.line([[x, y], [x + l * 0.35, y + l * 0.5], [x + l * 0.6, y + l]], { w: 0.0048, a: 0.4, again: 0, taper: 0.1 });
  // the bars
  k.shape(corner([[-0.018, 0.045], [0.014, 0.046], [0.024, 1.058], [-0.01, 1.057]]), { c: C.page, a: 0.35 });
  k.shape([[-0.39, 0.645, 1], [0, 0.652], [0.398, 0.642, 1], [0.398, 0.61, 1], [0, 0.62], [-0.39, 0.612, 1]], { c: C.page, a: 0.35 });
  // the sill
  k.shape(corner([[-0.57, -0.055], [0.565, -0.045], [0.5, -0.012], [-0.5, -0.02]]), { c: C.blush, a: 0.4 });
  k.shape([[-0.572, -0.055, 1], [0, -0.062], [0.568, -0.045, 1], [0.56, -0.1, 1], [0.02, -0.112], [-0.562, -0.102, 1]], { c: C.page, a: 0.6, line: { w: 0.0068 } });
  k.hatch(curve([[-0.52, -0.112], [0, -0.122], [0.52, -0.11], [0.49, -0.135], [0, -0.15], [-0.49, -0.135]], true), { ang: 0.45, gap: 0.014, a: 0.35 });
  if (night) return;
  // a jar, and something picked on the way
  k.shape([[-0.155, -0.035, 1], [-0.165, 0.03], [-0.158, 0.09], [-0.13, 0.11], [-0.128, 0.135, 1], [-0.076, 0.136, 1], [-0.076, 0.11], [-0.05, 0.088], [-0.042, 0.03], [-0.052, -0.035, 1]], { c: C.dusk, a: 0.45 });
  k.line([[-0.158, 0.05], [-0.1, 0.042], [-0.046, 0.05]], { w: 0.0036, a: 0.6, again: 0 });
  const stem = [[-0.1, 0.05], [-0.095, 0.2], [-0.12, 0.33], [-0.09, 0.47]];
  k.line(stem, { w: 0.005, again: 0 }); k.line([[-0.1, 0.16], [-0.04, 0.27], [-0.035, 0.37]], { w: 0.0045, again: 0 });
  for (const [x, y, a] of [[-0.098, 0.22, 2.5], [-0.11, 0.3, 0.5], [-0.115, 0.36, 2.3], [-0.092, 0.46, 1.5], [-0.065, 0.24, 0.1], [-0.036, 0.35, 1.2], [-0.038, 0.31, 2.3]]) k.leaf(x, y, 0.085, a, C.clay, { a: 0.7 });
  // the curtain
  k.line([[-0.7, 1.222], [-0.2, 1.212], [0.3, 1.222], [0.64, 1.208]], { w: 0.014, c: C.thread, again: 0 });
  for (const [x, y] of [[-0.715, 1.222], [0.655, 1.208]]) k.dot(x, y, 0.024, C.ochre, 1);
  k.shape([[-0.67, 1.225, 1], [-0.55, 1.2], [-0.44, 1.228], [-0.33, 1.2], [-0.22, 1.222, 1], [-0.24, 1.0], [-0.34, 0.74], [-0.47, 0.545], [-0.46, 0.5], [-0.39, 0.3], [-0.37, 0.05], [-0.385, -0.22, 1], [-0.46, -0.25], [-0.53, -0.222], [-0.6, -0.252], [-0.672, -0.225, 1], [-0.665, 0.1], [-0.61, 0.38], [-0.565, 0.52], [-0.58, 0.6], [-0.655, 0.85]], { c: C.rose, a: 0.75, bloom: 7 });
  for (const q of [[[-0.56, 1.18], [-0.56, 0.9], [-0.53, 0.58]], [[-0.44, 1.2], [-0.44, 0.94], [-0.51, 0.58]], [[-0.33, 1.18], [-0.36, 0.92], [-0.49, 0.57]], [[-0.53, 0.47], [-0.58, 0.2], [-0.6, -0.2]], [[-0.51, 0.47], [-0.51, 0.18], [-0.53, -0.18]], [[-0.49, 0.47], [-0.45, 0.2], [-0.455, -0.2]]]) k.line(q, { w: 0.0046, a: 0.7, again: 0, taper: 0.18 });
  k.hatch(curve([[-0.44, 1.1], [-0.46, 0.85], [-0.51, 0.62], [-0.49, 0.6], [-0.4, 0.82], [-0.38, 1.05]], true), { ang: 1.2, a: 0.34 });
  k.shape([[-0.575, 0.545], [-0.515, 0.522], [-0.455, 0.55], [-0.452, 0.512], [-0.515, 0.482], [-0.578, 0.508]], { c: C.ochre, a: 0.8, line: { again: 0 } });
}

// ── packed ──────────────────────────────────────────────────────────────────
const PAD = 8;
const DEFS = `<defs><filter id="grain" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.035 0.045" numOctaves="4" seed="4" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0.55 0.35 0 0 0.52" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter><filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter><filter id="pool" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="1.5"/></filter></defs>`;
const only = process.argv[2];
const drawn = await Promise.all(Object.entries(PIECES).map(([name, draw], i) => {
  const k = new Sheet(i + 1);
  draw(k);
  const [x0, y0, x1, y1] = k.box, left = Math.floor(x0 * PPM) - PAD, top = Math.floor(-y1 * PPM) - PAD, w = Math.ceil(x1 * PPM) + PAD - left, h = Math.ceil(-y0 * PPM) + PAD - top;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${left} ${top} ${w} ${h}">${DEFS}${k.out.join("")}</svg>`;
  return sharp(Buffer.from(svg), { unlimited: true }).png().toBuffer().then((input) => ({ name, input, w, h, ax: -left, ay: -top }));
}));
const where = { ppm: PPM, size: [W, 0] }, put = [];
let px = 0, py = 0, row = 0;
for (const p of drawn.sort((a, b) => b.h - a.h)) {
  if (px + p.w > W) [px, py, row] = [0, py + row, 0];
  put.push({ input: p.input, left: px, top: py });
  where[p.name] = [px, py, p.w, p.h, p.ax, p.ay];
  px += p.w;
  row = Math.max(row, p.h);
}
where.size[1] = py + row;
const OUT = path.join(ROOT, "public/hero/rooms.webp");
const sheet = sharp({ create: { width: W, height: py + row, channels: 4, background: "#0000" } }).composite(put);
await sheet.clone().webp({ quality: 62, alphaQuality: 80, effort: 6, smartSubsample: true }).toFile(OUT);
if (only) await sharp(await sheet.png().toBuffer()).flatten({ background: "#f8f3ea" }).png().toFile(only);
writeFileSync(path.join(ROOT, "app/components/hero/rooms.json"), JSON.stringify(where) + "\n");
console.log(`  rooms.webp  ${W}×${py + row}  ${Math.round(statSync(OUT).size / 1024)} KB, ${put.length} pieces`);
