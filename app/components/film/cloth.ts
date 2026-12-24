import { ink as packed } from "./burin";
import { C, type G, type Ink, TAU, brush, clamp, hash, lerp, stitch, tint } from "./draw";
import { drift, glide, trail } from "./move";

/* ALL OF US: cloth. Most of what is drawn in the film is made of it: coats,
   sleeves, headbands, flags. A piece of it is a surface laid over a line
   (`sweep`, `cloth`); it is lit as the round thing it lies on, and carries
   its own pen lines, so that they bend when it bends. What only hangs from
   somewhere (`hang`) follows the place it hangs from, each part of it later
   than the part before. */

// ── lines and lengths ───────────────────────────────────────────────────────
/** a smooth line through points, `k` steps between each two */
export function through(p: number[], k = 4, closed = false) {
  const n = p.length / 2, q: number[] = [], at = (i: number, o: number) => (closed ? p[((i + n) % n) * 2 + o] : p[clamp(i, 0, n - 1) * 2 + o]);
  for (let i = 0; i < (closed ? n : n - 1); i++)
    for (let j = 0; j < k; j++) {
      const u = j / k, u2 = u * u, u3 = u2 * u;
      for (const o of [0, 1]) q.push(0.5 * (2 * at(i, o) + (at(i + 1, o) - at(i - 1, o)) * u + (2 * at(i - 1, o) - 5 * at(i, o) + 4 * at(i + 1, o) - at(i + 2, o)) * u2 + (3 * at(i, o) - at(i - 1, o) - 3 * at(i + 1, o) + at(i + 2, o)) * u3));
    }
  if (!closed) q.push(p[n * 2 - 2], p[n * 2 - 1]);
  return q;
}
/** a value read off a list of [where, what], in between */
export function read(list: readonly (readonly [number, number])[], u: number) {
  let i = 0;
  while (i < list.length - 2 && list[i + 1][0] < u) i++;
  const [a, x] = list[i], [b, y] = list[i + 1], f = clamp((u - a) / (b - a));
  return lerp(x, y, f * f * (3 - 2 * f));
}
/** the greater of two, with the corner between them eased over `k` */
export const more = (a: number, b: number, k: number) => (a + b + Math.sqrt((a - b) * (a - b) + k * k)) / 2;
/** no further than `l`, however far it is asked */
export const soft = (v: number, l: number) => l * Math.tanh(v / l);
export type Sweep = { n: number; c: ArrayLike<number>; N: Float64Array; B: Float64Array; F: Float64Array; at: (i: number, v: number) => [number, number]; along: (v: number, i0?: number, i1?: number) => number[] };
/** a length with two sides: a centre line, and how far it reaches to each (`side` says which way is 1: the front) */
export function sweep(c: ArrayLike<number>, side: number, wide: (u: number) => readonly [number, number]): Sweep {
  const n = c.length / 2 - 1, N = new Float64Array(n * 2 + 2), B = new Float64Array(n + 1), F = new Float64Array(n + 1);
  for (let i = 0; i <= n; i++) {
    const a = Math.max(0, i - 1), b = Math.min(n, i + 1), dx = c[b * 2] - c[a * 2], dy = c[b * 2 + 1] - c[a * 2 + 1], d = Math.sqrt(dx * dx + dy * dy) || 1, w = wide(i / n);
    N[i * 2] = (dy / d) * side;
    N[i * 2 + 1] = (-dx / d) * side;
    B[i] = w[0];
    F[i] = w[1];
  }
  const at = (i: number, v: number): [number, number] => {
    const w = v < 0 ? v * B[i] : v * F[i];
    return [c[i * 2] + N[i * 2] * w, c[i * 2 + 1] + N[i * 2 + 1] * w];
  };
  /** the line along it at `v` (-1..1) */
  const along = (v: number, i0 = 0, i1 = n) => {
    const p: number[] = [];
    for (let i = i0; i <= i1; i++) p.push(...at(i, v));
    return p;
  };
  return { n, c, N, B, F, at, along };
}
/** the centre line of a limb: a, the joint m, b; the joint a curve, as cloth over it is */
export function bent(ax: number, ay: number, mx: number, my: number, bx: number, by: number, n = 10) {
  const p = new Float64Array(n * 2 + 2), k = 0.4, x0 = lerp(mx, ax, k), y0 = lerp(my, ay, k), x1 = lerp(mx, bx, k), y1 = lerp(my, by, k);
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    if (u < 0.32) {
      p[i * 2] = lerp(ax, x0, u / 0.32);
      p[i * 2 + 1] = lerp(ay, y0, u / 0.32);
    } else if (u > 0.68) {
      p[i * 2] = lerp(x1, bx, (u - 0.68) / 0.32);
      p[i * 2 + 1] = lerp(y1, by, (u - 0.68) / 0.32);
    } else {
      const f = (u - 0.32) / 0.36, v = 1 - f;
      p[i * 2] = v * v * x0 + 2 * v * f * mx + f * f * x1;
      p[i * 2 + 1] = v * v * y0 + 2 * v * f * my + f * f * y1;
    }
  }
  return p;
}

// ── cloth ───────────────────────────────────────────────────────────────────
export type Tone = (u: number) => number;
const ramps = new Map<string, Uint32Array>();
/** a run of colours from the first to the last, 0 .. 1 */
export function shades(key: string, stops: () => [number, string][]): Tone {
  let r = ramps.get(key);
  if (!r) {
    const s = stops();
    r = Uint32Array.from({ length: 64 }, (_, i) => {
      const u = i / 63;
      let k = 0;
      while (k < s.length - 2 && s[k + 1][0] < u) k++;
      return packed(tint(s[k][1], s[k + 1][1], (u - s[k][0]) / (s[k + 1][0] - s[k][0])));
    });
    ramps.set(key, r);
  }
  const t = r;
  return (u) => t[u <= 0 ? 0 : u >= 1 ? 63 : (u * 63 + 0.5) | 0];
}

/** where the light is: before them, above, and on our side of them */
export const LX = 0.46, LY = -0.62, LZ = 0.64;
/** (somewhere to put a surface together) */
export const AT = new Float32Array(2400), ON = new Float32Array(2400), TONE = new Uint32Array(1200);
type Cloth = {
  dir: number; tone: Tone;
  /** its tone facing us, and how much the light makes of its roundness */
  base: number; round: number;
  /** how far its lines slant as they go along it; how close they are */
  slant?: number; gap: number;
  /** what the folds in it add: where along it, where across */
  fold?: (u: number, v: number) => number;
};
/** cloth over a length: a surface, `nv` points across */
export function cloth(g: G, s: Sweep, nv: number, o: Cloth) {
  const { n, c, N, B, F } = s, slant = o.slant ?? 0;
  let len = 0, wide = 0;
  for (let i = 0; i <= n; i++) wide += (B[i] + F[i]) / (2 * (n + 1));
  for (let i = 0; i <= n; i++) {
    const cx = c[i * 2], cy = c[i * 2 + 1], nx = N[i * 2], ny = N[i * 2 + 1], turn = nx * LX * o.dir + ny * LY;
    if (i) len += Math.sqrt((cx - c[i * 2 - 2]) ** 2 + (cy - c[i * 2 - 1]) ** 2);
    for (let j = 0; j < nv; j++) {
      const v = (j / (nv - 1)) * 2 - 1, w = v < 0 ? v * B[i] : v * F[i], q = i * nv + j, a = v * wide;
      AT[q * 2] = cx + nx * w;
      AT[q * 2 + 1] = cy + ny * w;
      ON[q * 2] = len - a * slant;
      ON[q * 2 + 1] = a + len * slant;
      TONE[q] = o.tone(o.base + o.round * (turn * v * 0.93 + LZ * Math.sqrt(1 - v * v * 0.86) - 0.5) + (o.fold ? o.fold(i / n, v) : 0));
    }
  }
  g.mesh(n + 1, nv, AT, ON, TONE, o.gap);
}
/** its two edges, in pen: heavier on the side out of the light */
export function edges(g: G, s: Sweep, dir: number, lw: number, colour: Ink, from = 0, to = s.n, how: 0 | 2 | 3 = 2) {
  const m = s.n >> 1, turn = s.N[m * 2] * LX * dir + s.N[m * 2 + 1] * LY;
  brush(g, s.along(-1, from, to), lw * (1.1 + 0.55 * turn), colour, how);
  brush(g, s.along(1, from, to), lw * (1.1 - 0.55 * turn), colour, how);
}

/** a strip of torn cloth streaming along `p`: it turns as it flies, so it shows its dark side and its light one, and its end is frayed */
function ribbon(g: G, p: number[], w: number, now: number, sd: number, wind: number, tone: Tone, ink: string, lw: number, gap: number) {
  const n = p.length / 2 - 1, face = (u: number) => Math.cos(now * 4.6 * wind - u * 6.2 + sd);
  const s = sweep(p, 1, (u) => {
    const h = (w / 2) * (0.6 + 0.4 * Math.abs(face(u))) * (0.62 + 0.5 * u);
    return [h, h];
  });
  let len = 0;
  for (let i = 0; i <= n; i++) {
    if (i) len += Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]);
    const f = face(i / n);
    for (let j = 0; j < 4; j++) {
      const v = (j / 3) * 2 - 1, [x, y] = s.at(i, v), q = i * 4 + j;
      AT[q * 2] = x;
      AT[q * 2 + 1] = y;
      ON[q * 2] = len;
      ON[q * 2 + 1] = v * w * 0.5;
      TONE[q] = tone(0.5 + 0.42 * f + 0.16 * v * f);
    }
  }
  g.mesh(n + 1, 4, AT, ON, TONE, gap);
  brush(g, s.along(-1), lw, ink, 2);
  brush(g, s.along(1), lw, ink, 2);
  const [ex, ey] = [p[n * 2], p[n * 2 + 1]], dx = ex - p[n * 2 - 2], dy = ey - p[n * 2 - 1], d = Math.hypot(dx, dy) || 1;
  for (let i = 0; i < 6; i++) {
    const [bx, by] = s.at(n, lerp(-0.9, 0.9, i / 5)), l = w * (0.5 + 0.6 * hash(sd + i)), a = (hash(sd + i * 3) - 0.5) * 0.7 + Math.sin(now * 7 + i * 1.3) * 0.2 * wind;
    brush(g, [bx - (dx / d) * w * 0.1, by - (dy / d) * w * 0.1, bx + ((dx - dy * a) / d) * l * 0.5, by + ((dy + dx * a) / d) * l * 0.5, bx + ((dx - dy * a * 1.6) / d) * l, by + ((dy + dx * a * 1.6) / d) * l], w * 0.17, tone(i % 2 ? 0.2 : 0.8), 1);
  }
}
/** something light hung from a moving point: each joint of it further behind than the one before, and none of it any longer for that. `was`: where the point has been (move.ts), from `at` on */
export function hang(p: number[], was: ArrayLike<number> | undefined, at: number, quick: number, slow: number, much = 1) {
  if (!was) return p;
  const n = p.length / 2 - 1, L: number[] = [];
  for (let j = 1; j <= n; j++) L.push(Math.hypot(p[j * 2] - p[j * 2 - 2], p[j * 2 + 1] - p[j * 2 - 1]));
  const A = trail(was, at, quick, 0.5), B = trail(was, at, (quick + slow) / 2, 0.42), D = trail(was, at, slow, 0.34), q = p.slice();
  for (let j = 1; j <= n; j++) {
    const u = j / n, f = Math.min(1, u * 1.35) * much, a = u < 0.5 ? A : B, b = u < 0.5 ? B : D, k = u < 0.5 ? u * 2 : u * 2 - 1;
    const x = p[j * 2] + lerp(a[0], b[0], k) * f, y = p[j * 2 + 1] + lerp(a[1], b[1], k) * f;
    const dx = x - q[j * 2 - 2], dy = y - q[j * 2 - 1], d = Math.hypot(dx, dy) || 1;
    q[j * 2] = q[j * 2 - 2] + (dx / d) * L[j - 1];
    q[j * 2 + 1] = q[j * 2 - 1] + (dy / d) * L[j - 1];
  }
  return q;
}
/** the tails of a headband: two of them, one over the other. `back`: they are tied behind a head, and however it is thrown about, they don't go through it */
export function tails(g: G, x: number, y: number, len: number, dir: number, now: number, seed: number, wind = 1, colour: string = C.red, was?: ArrayLike<number>, at = 0, back = false) {
  if (len <= 1) return;
  const n = len * g.px() > 90 ? 16 : 10, tone = shades(`tail${colour}`, () => [[0, tint(colour, C.deep, 0.5)], [0.42, tint(colour, C.deep, 0.3)], [0.62, colour], [1, tint(colour, "#f0a0a4", 0.22)]]), lw = Math.max(1, len * 0.0085);
  const gust = wind * (1 + 0.16 * drift(now * 0.9, seed));
  for (const k of [1, 0]) {
    const p: number[] = [];
    for (let j = 0; j <= n; j++) {
      const u = j / n, sway = (Math.sin(now * 5.6 + seed - u * 4.6 + k * 1.9) * 0.09 + Math.sin(now * 9.3 + seed * 2 - u * 8 + k) * 0.024 * u) * len * u * gust;
      p.push(x - dir * len * u * lerp(0.16, 1, Math.min(1, gust)) * (1 - k * 0.24), y + sway + lerp(len * 0.95 * u, (k ? 0.2 : -0.06) * len * u, Math.min(1, gust)));
    }
    const q = hang(p, was, at, 12 - k, 5.2 + k * 0.7);
    if (back)
      for (let j = 1; j <= n; j++) {
        const least = len * 0.2 * Math.min(1, (j / n) * 2.5), d = (x - q[j * 2]) * dir - least;
        q[j * 2] = x - dir * (least + 0.5 * (d + Math.sqrt(d * d + len * len * 0.006)));
      }
    ribbon(g, q, len * 0.115, now, seed + k * 2.2, Math.max(0.15, wind), tone, C.ink, lw, 0.7);
  }
}

// ── a flag ──────────────────────────────────────────────────────────────────
export type Flying = {
  /** how far the wind has it: 0 hanging down its pole, 1 streaming; for a moment a little more, as it snaps out */
  open?: number;
  /** how fast its folds go along it */
  quick?: number;
  /** where the top of its pole has been (move.ts), if that moves */
  was?: ArrayLike<number>;
};
/** a flag flying from the top of its pole at (x, y): its folds start at the pole, travel out along it, and grow as they go */
export function flag(g: G, x: number, y: number, w: number, h: number, dir: number, now: number, seed: number, o: Flying = {}) {
  const px = w * g.px(), n = px > 330 ? 40 : px > 110 ? 26 : 14, m = px > 330 ? 6 : 4, open = o.open ?? 1, K = 5.5 * (o.quick ?? 1), LONG = 10.5, LEAN = 1.5;
  const tone = shades("flag", () => [[0, "#7c1024"], [0.42, C.redD], [0.76, C.red], [1, tint(C.red, "#e8707c", 0.55)]]), gust = 1 + 0.22 * drift(now * 0.8, seed);
  // the middle of it, from the pole out: hanging, then taken by the wind, the end by the pole first
  const line = [x, y];
  for (let i = 1; i <= n; i++) {
    const u = i / n, up = glide(open * 1.6 - 0.6 * u) + Math.max(0, open - 1) * u * 0.7 - 0.05 * u * drift(now * 0.55, seed + 3), a = lerp(0.24, Math.PI / 2, up);
    line.push(line[i * 2 - 2] + (dir * w * Math.sin(a)) / n, line[i * 2 - 1] + (w * Math.cos(a)) / n);
  }
  const mid = hang(line, o.was, 0, 10, 4.6), P = new Float64Array((n + 1) * (m + 1) * 2);
  const wave = (u: number, v: number) => u * LONG - now * K + seed - v * LEAN;
  for (let i = 0; i <= n; i++) {
    const u = i / n, a = Math.max(0, i - 1), b = Math.min(n, i + 1), dx = mid[b * 2] - mid[a * 2], dy = mid[b * 2 + 1] - mid[a * 2 + 1], d = Math.hypot(dx, dy) || 1, amp = h * 0.105 * (0.1 + 0.9 * u) * gust;
    for (let j = 0; j <= m; j++) {
      const v = j / m, q = wave(u, v), k = (Math.sin(q) + 0.22 * Math.sin(q * 1.9 + seed)) * amp, along = -0.03 * w * u * (Math.sin(q + 1) + v), r = (i * (m + 1) + j) * 2;
      P[r] = mid[i * 2] + (-dy / d) * dir * k + (dx / d) * along;
      P[r + 1] = mid[i * 2 + 1] + (dx / d) * dir * k + (dy / d) * along + h * v * (1 - 0.06 * u) + h * 0.03 * u;
      AT[r] = P[r];
      AT[r + 1] = P[r + 1];
      ON[r] = u * w;
      ON[r + 1] = v * h + u * w * 0.06;
      TONE[r / 2] = tone(0.52 + 0.36 * Math.sin(q - 0.2) + 0.12 * Math.sin(q * 2.3 + seed * 2));
    }
  }
  g.mesh(n + 1, m + 1, AT, ON, TONE, clamp(h / 150, 0.6, 1));
  /** any point of it */
  const at = (u: number, v: number): [number, number] => {
    const a = clamp(u) * n, b = clamp(v) * m, i = Math.min(n - 1, Math.floor(a)), j = Math.min(m - 1, Math.floor(b)), p = a - i, q = b - j, e = (i * (m + 1) + j) * 2, f = e + (m + 1) * 2;
    return [lerp(lerp(P[e], P[f], p), lerp(P[e + 2], P[f + 2], p), q), lerp(lerp(P[e + 1], P[f + 1], p), lerp(P[e + 3], P[f + 3], p), q)];
  };
  const row = (v: number) => {
    const p: number[] = [];
    for (let i = 0; i <= n; i++) p.push(...at(i / n, v));
    return p;
  };
  const lw = clamp(w * 0.006, 1.3, 5), top = row(0), low = row(1);
  if (px > 150) {
    // the bottom of each fold, wherever it has got to; and the pull of the cloth at the two corners it hangs from
    for (let k = Math.ceil((wave(0, 1) - 0.2 + Math.PI / 2) / TAU); ; k++) {
      const u0 = (k * TAU - Math.PI / 2 + 0.2 + now * K - seed) / LONG, p: number[] = [];
      if (u0 >= 1) break;
      for (let j = 0; j <= 5; j++) p.push(...at(u0 + ((j / 5) * LEAN) / LONG, j / 5));
      const f = clamp((u0 + LEAN / LONG) * 6) * clamp((1 - u0) * 6);
      brush(g, p.slice(0, 10), lw * 1.6 * f, "#4a0613", 1);
      brush(g, p.slice(4).map((c, i) => (i % 2 ? c : c - dir * w * 0.035)), lw * 1.1 * f, "#4a0613", 0);
    }
    for (const [v, r] of [[0, 0.9], [0, 0.5], [1, -0.6], [1, -0.95]] as const) {
      const [ax, ay] = at(0, v), [bx, by] = at(0.12, v), [cx, cy] = at(0.24, v);
      brush(g, [ax, ay, bx, by + r * h * 0.14, cx, cy + r * h * 0.34], lw * 1.1, "#5e0818", 1);
    }
    stitch(g, row(0.05), Math.max(1, w * 0.0036), "#ee9aa0", 4, 3);
    stitch(g, row(0.95), Math.max(1, w * 0.0036), "#ee9aa0", 4, 3);
  }
  brush(g, top, lw, C.ink, 2);
  brush(g, low, lw * 1.3, C.ink, 2);
  // the free end, worn to threads
  const [e0, e1] = [mid[n * 2] - mid[n * 2 - 4], mid[n * 2 + 1] - mid[n * 2 - 3]], ed = Math.hypot(e0, e1) || 1, ex = e0 / ed, ey = e1 / ed, end: number[] = [];
  for (let j = 0; j <= 8; j++) {
    const [px0, py0] = at(1, j / 8), l = w * (0.018 + 0.03 * hash(seed + j * 3)), s1 = (hash(seed + j) - 0.5) * h * 0.04, s2 = (hash(seed + j * 2) - 0.4 + 0.25 * Math.sin(now * K * 1.6 + j)) * h * 0.07;
    brush(g, [px0 - ex * l * 0.4, py0 - ey * l * 0.4, px0 + ex * l * 0.5 - ey * s1, py0 + ey * l * 0.5 + ex * s1, px0 + ex * l - ey * s2, py0 + ey * l + ex * s2], Math.max(1.3, h * 0.022), j % 2 ? C.redD : C.red, 1);
    end.push(px0, py0);
  }
  brush(g, end, lw * 0.8, C.ink, 0);
}
