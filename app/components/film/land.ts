import type { Live } from "./burin";
import { through } from "./cloth";
import { C, type G, brush, clamp, hash, lerp, poly, tint } from "./draw";
import { drift } from "./move";
import { speck } from "./people";

/* ALL OF US: the country it ends in. The same country the lookout on the
   home page looks out over: low hills hatched along their slopes, scrub,
   piled clouds, bare rock with grass in its cracks, and a valley with
   everyone in it. The land keeps its shape, so each piece of it is drawn
   once, on a plate of its own, and set down again for every frame; the wind
   goes through the grass, the clouds go over, the nearer ones quicker. */

/** pixels to a unit of the stage, where a plate has to be a picture (burin.ts keeps its own as lines) */
const FINE = 1.3;
function plate(g: G, key: string, x: number, y: number, w: number, h: number, dx: number, dy: number, draw: (g: G) => void, live?: Live, tall = 1) {
  const p = g.once(key, FINE, [x, y, x + w, y + h], (o) => {
    o.scale(FINE, FINE);
    draw(o);
  });
  g.save();
  g.translate(dx, dy);
  if (tall !== 1) g.scale(1, tall);
  g.set(p, 1, live);
  g.restore();
}
/** how the wind has the grass just now */
const breeze = (now: number, r = 1): Live => [-r * (2.5 + 3 * drift(now * 0.6, 4)), 0, 2.4 * r, now * 2.4];

/** a wandering line's height at x */
const rise = (x: number, s: number, amp: number) => amp * (0.55 * Math.sin(x * 0.0019 + s) + 0.3 * Math.sin(x * 0.0047 + s * 2.3) + 0.15 * Math.sin(x * 0.0113 + s * 4.1));
/** a patch of parallel pen strokes, `n` of them, leaning by `a` */
function patch(g: G, x: number, y: number, a: number, len: number, gap: number, n: number, w: number, colour: string, s: number) {
  const cx = Math.cos(a), sy = Math.sin(a);
  for (let i = 0; i < n; i++) {
    const o = (i - n / 2) * gap, l = len * (0.55 + 0.6 * hash(s + i * 1.7)) * (0.5 + 0.5 * Math.sin((Math.PI * (i + 0.5)) / n)), jx = (hash(s + i * 3.1) - 0.5) * len * 0.3, x0 = x - sy * o + jx * cx - (cx * l) / 2, y0 = y + cx * o * 0.5 + jx * sy - (sy * l) / 2;
    brush(g, [x0, y0, x0 + cx * l * 0.5 - sy * l * 0.04, y0 + sy * l * 0.5 + cx * l * 0.03, x0 + cx * l, y0 + sy * l], w * (0.7 + 0.6 * hash(s + i)), colour, 0);
  }
}
/** a bush, or a clump of trees far off: scalloped along the top, dark underneath */
export function bush(g: G, x: number, y: number, r: number, s: number, line: string, tone: string) {
  const edge: number[] = [], n = 9;
  for (let i = 0; i <= n; i++) {
    const a = Math.PI + (i / n) * Math.PI, k = 0.75 + 0.4 * hash(s + i * 2.3);
    edge.push(x + Math.cos(a) * r * 1.35 * k, y + Math.sin(a) * r * k);
  }
  poly(g, [...through(edge, 3), x + r * 1.1, y + r * 0.12, x - r * 1.1, y + r * 0.12], tone);
  const w = Math.max(0.9, r * 0.035);
  for (let i = 0; i < 26; i++) {
    const a = Math.PI * (1 + hash(s + i * 3.3)), d = Math.sqrt(hash(s + i * 5.9)), px = x + Math.cos(a) * r * 1.25 * d, py = y + Math.sin(a) * r * 0.9 * d, q = r * (0.1 + 0.1 * hash(s + i)), p: number[] = [];
    for (let j = 0; j <= 5; j++) p.push(px + Math.cos(Math.PI * (1.05 + j * 0.19)) * q, py + Math.sin(Math.PI * (1.05 + j * 0.19)) * q);
    brush(g, p, w * 1.5, line, 0);
  }
  patch(g, x + r * 0.15, y - r * 0.22, 0.9, r * 0.6, r * 0.09, 18, w * 1.3, line, s);
}
/** a tuft of grass, bent by the wind */
export function tuft(g: G, x: number, y: number, r: number, s: number, colour: string, wind = -0.3) {
  for (let i = 0; i < 13; i++) {
    const a = lerp(-1.0, 1.0, i / 12) + (hash(s + i) - 0.5) * 0.3 + wind, l = r * (0.55 + 0.6 * hash(s + i * 2.7)), x0 = x + (i - 6) * r * 0.05;
    g.loose(0.6 + 0.4 * hash(s + i * 1.1), x * 0.0013 + 0.1 * hash(s + i));
    brush(g, [x0, y, x0 + Math.sin(a) * l * 0.45, y - Math.cos(a * 0.7) * l * 0.55, x0 + Math.sin(a) * l + wind * l * 0.3, y - Math.cos(a) * l * 0.95], Math.max(1.1, r * 0.045), colour, 1);
  }
  g.loose(0);
}

/** the country, its horizon at `hz`; `dark`: in the evening */
export function country(g: G, hz: number, dark: 0 | 1, now = 0) {
  const paper = dark ? "#eccdb4" : "#f6e5cb", far = dark ? "#b98083" : "#cfa094", near = dark ? "#7b3141" : "#a0585c", ground = dark ? "#c08d86" : "#ecd2b6";
  g.fillStyle = ground;
  g.fillRect(-4000, hz + 30, 9600, 5000);
  plate(g, `country${dark}`, -500, -170, 2600, 760, 0, hz, (p) => {
    // three lines of hills, each nearer, darker and lower than the last
    for (let k = 0; k < 3; k++) {
      const s = 3 + k * 5.7, base = -34 + k * 22, amp = 62 - k * 15, top: number[] = [], col = tint(far, near, k * 0.42), fill = tint(paper, far, 0.1 + k * 0.1 + dark * 0.12);
      for (let x = -520; x <= 2120; x += 20) top.push(x, base + rise(x, s, amp) - Math.abs(rise(x * 1.7, s + 1, amp * 0.3)));
      poly(p, [...top, 2120, 620, -520, 620], fill);
      brush(p, top, 2.2 + k * 0.7, col, 2);
      for (let i = 0; i < 74; i++) {
        const j = Math.floor(hash(s + i * 1.3) * (top.length / 2 - 2)), x = top[j * 2], y = top[j * 2 + 1], sl = Math.atan2(top[j * 2 + 3] - y, 20), dn = 8 + 52 * hash(s + i * 2.9);
        patch(p, x, y + dn, sl * 1.6 + 0.35 + 0.25 * hash(s + i), 34 + 34 * hash(s + i * 4.3), 5.4, 7 + Math.floor(9 * hash(s + i * 5.1)), 1.5 + k * 0.3, col, s + i * 9);
      }
      for (let i = 0; i < 11 + k * 7; i++) {
        const j = Math.floor(hash(s + i * 7.9) * (top.length / 2 - 2)), r = (9 + 14 * hash(s + i * 3.7)) * (0.7 + k * 0.55);
        bush(p, top[j * 2], top[j * 2 + 1] + 14 + 32 * hash(s + i * 6.1), r, s + i, tint(col, near, 0.35), tint(fill, col, 0.45));
      }
    }
    // the plain: long loose strokes, closer together toward us
    poly(p, [-520, 56, 2120, 56, 2120, 620, -520, 620], ground);
    for (let i = 0; i < 150; i++) {
      const f = Math.pow(hash(i * 3.7 + 1), 0.8), y = 60 + 500 * f, x = -500 + 2600 * hash(i * 1.9 + 4);
      patch(p, x, y, -0.05 + 0.24 * (hash(i * 2.3) - 0.5), 70 + 160 * f, 7 + 8 * f, 4 + Math.floor(5 * hash(i)), 1.5 + 1.5 * f, tint(ground, near, 0.45 + 0.35 * f), i * 5);
    }
    for (let i = 0; i < 34; i++) {
      const f = hash(i * 4.9 + 2), x = -500 + 2600 * hash(i * 2.7 + 7);
      if (i % 3) tuft(p, x, 74 + 470 * f, 16 + 46 * f, i * 3, tint(ground, near, 0.9));
      else bush(p, x, 72 + 120 * f, 13 + 34 * f, i * 4, near, tint(ground, near, 0.42));
    }
  }, breeze(now));
}
/** clouds, piled and hatched, going slowly over; `y` is where the lowest of them hang */
export function clouds(g: G, y: number, now: number, dark: 0 | 1) {
  const line = dark ? "#8a4350" : "#c08a84";
  for (let far = 2; far >= 0; far--)
    plate(g, `clouds${dark}${far}`, -700, -640, 3000, 700, (105 - far * 30) * Math.sin(now * 0.07 + far * 0.6), y, (q) => {
      for (let k = far; k < 9; k += 3) {
        const s = k * 6.3 + 2, x = -520 + ((k * 0.618) % 1) * 2640, cy = -560 + 520 * ((k * 0.382 + 0.1) % 1), w = 190 + 230 * hash(s), n = 5 + Math.floor(hash(s + 1) * 4);
        // the heads: arcs heaped on one another
        for (let i = 0; i < n * 3; i++) {
          const u = (i + 0.5) / (n * 3), hx = x + (u - 0.5) * w * 1.1, hh = Math.sin(Math.PI * u) * w * 0.17, r = w * (0.035 + 0.05 * hash(s + i * 3.3)), hy = cy - hh * (0.35 + 0.75 * hash(s + i * 2.1)), a0 = Math.PI * (0.92 + 0.2 * hash(s + i)), pts: number[] = [];
          for (let j = 0; j <= 7; j++) {
            const a = a0 + (j / 7) * Math.PI * (0.8 + 0.4 * hash(s + i * 5.3));
            pts.push(hx + Math.cos(a) * r * 1.35, hy + Math.sin(a) * r);
          }
          brush(q, pts, 2.6, line, 0);
        }
        // their shaded undersides, and the long flat streaks they trail
        for (let i = 0; i < 6; i++) patch(q, x + (i / 5 - 0.5) * w * 0.95, cy - w * 0.03 * hash(s + i), -0.42, w * 0.13, 5.6, 13, 1.7, line, s + i * 4);
        for (let i = 0; i < 7; i++) {
          const l = w * (0.5 + 0.9 * hash(s + i * 2.9)), lx = x + (hash(s + i * 4.7) - 0.5) * w * 0.9, ly = cy + 7 + i * 6;
          brush(q, [lx - l / 2, ly + 3, lx - l * 0.15, ly - 2, lx + l * 0.2, ly + 1, lx + l / 2, ly - 5], 1.9, line, 0);
        }
      }
    });
}

/** the valley, and everyone in it: thousands, down to a mark each at the back. Their feet are on the plain below `hz`. `up` is how far they have got to their feet, by how far off they are (0: the nearest, 1: the furthest) and how late each of them is (0 .. 1) */
export function multitude(g: G, hz: number, now: number, up: (far: number, late: number) => number) {
  const ROWS = 30, BANDS = 10, SETS = 3, ink = "#a4525c", place = (r: number) => 16 + 350 * Math.pow(r / (ROWS - 1), 1.3);
  for (let b = 0; b < BANDS; b++)
    for (let k = 0; k < SETS; k++) {
      const r0 = (b * ROWS) / BANDS, y0 = place(r0 + 1), stood = up(1 - b / (BANDS - 1), k / SETS);
      if (stood <= 0.02) continue;
      const was = g.globalAlpha;
      g.globalAlpha = was * clamp(stood * 4);
      // they are on their knees; then on their feet, and never quite still again
      plate(g, `many${b}${k}`, -500, -130, 2600, 220, 0, hz + 40 + y0, (q) => {
        for (let r = r0; r < r0 + ROWS / BANDS; r++) {
          const f = r / (ROWS - 1), h = 12 + 84 * Math.pow(f, 1.5), y = place(r) - y0, step = h * 0.44, col = tint(tint(ink, "#f6e5cb", 0.5), ink, Math.min(1, f * 1.6));
          for (let x = -500, i = 0; x < 2100; x += step * (0.7 + 0.7 * hash(r * 71 + i)), i++) {
            const s = r * 97 + i * 1.3;
            // they come from all over: gaps, and paths through them
            if (Math.floor(hash(s + 9) * SETS) !== k || hash(s) < 0.16 || Math.sin(x * 0.006 + r * 0.21) + Math.sin(x * 0.0023 - r * 0.33 + 2) < -0.95) continue;
            const yy = y + (hash(s + 2) - 0.5) * h * 0.3, hh = h * (0.88 + 0.24 * hash(s + 3)), c = hash(s + 6) < 0.3 ? tint(col, "#f6e5cb", 0.3) : tint(col, "#c98a8c", 0.3 * hash(s + 5));
            if (h > 21) speck(q, x, yy, hh, c, s);
            else {
              const w = hh * 0.13, d = tint(c, C.ink, 0.5);
              q.shape([x - w * 0.7, yy - hh * 0.32, x + w * 0.7, yy - hh * 0.32, x + w * 0.5, yy, x - w * 0.5, yy], d);
              q.shape([x - w * 0.5, yy - hh * 0.84, x + w * 0.5, yy - hh * 0.84, x + w, yy - hh * 0.7, x + w, yy - hh * 0.28, x - w, yy - hh * 0.28, x - w, yy - hh * 0.7], c);
              q.shape([x - hh * 0.07, yy - hh * 0.97, x, yy - hh, x + hh * 0.07, yy - hh * 0.97, x + hh * 0.07, yy - hh * 0.87, x, yy - hh * 0.83, x - hh * 0.07, yy - hh * 0.87], d);
            }
          }
        }
      }, undefined, lerp(0.42, 1, stood) * (1 + 0.035 * clamp(stood) * Math.sin(now * (4.4 + 0.8 * hash(b * 3 + k)) + b * 1.9 + k * 2.1)));
      g.globalAlpha = was;
    }
}

/** bare rock: its top at `y` between x0 and x1, falling away to the right; grass in the cracks */
export function outcrop(g: G, x0: number, x1: number, y: number, tone: 0 | 1 = 0, now = 0) {
  const w = x1 - x0;
  plate(g, `rock${Math.round(w)}${tone}`, -60, -120, w + 160, 900, x0, y, (p) => {
    const lit = tone ? "#c79a8f" : "#d9b3a1", mid = "#a4606a", low = "#5f1b2b", ink = C.ink;
    const top = [-40, 60, w * 0.1, 26, w * 0.22, 34, w * 0.34, 4, w * 0.5, -6, w * 0.64, 6, w * 0.78, 12, w * 0.9, 34, w * 0.97, 60, w + 14, 170, w + 26, 330, w + 60, 520, w + 90, 800, -40, 800];
    poly(p, through(top, 3, true), mid);
    // the faces of it: light along the top, dark where it breaks
    for (let i = 0; i < 26; i++) {
      const u = hash(i * 2.7 + 1), v = Math.pow(hash(i * 4.1 + 2), 1.5), x = u * w * 0.96, yy = 20 + rise(x, 2, 18) + v * 560, r = 60 + 130 * hash(i * 3.3), a = 0.28 + 0.35 * v + 0.2 * (hash(i) - 0.5), c = Math.cos(a), s = Math.sin(a);
      const q = (px: number, py: number) => [x + (c * px - s * py) * r, yy + (s * px + c * py) * r];
      poly(p, through([...q(-1, -0.1), ...q(-0.3, -0.34), ...q(0.6, -0.26), ...q(1.05, 0.02), ...q(0.4, 0.2), ...q(-0.5, 0.16)], 2, true), v < 0.22 ? lit : i % 3 ? low : tint(mid, lit, 0.4));
      brush(p, through([...q(-1, -0.1), ...q(-0.3, -0.34), ...q(0.6, -0.26), ...q(1.05, 0.02)], 3), 3.4, ink, 0);
    }
    for (let i = 0; i < 130; i++) {
      const v = Math.pow(hash(i * 5.3), 1.2), x = hash(i * 1.7 + 3) * w, yy = 26 + rise(x, 2, 14) + v * 600, light = hash(i * 7.7) > 0.45 + v * 0.35;
      patch(p, x, yy, 0.42 + v * 0.5 + 0.3 * (hash(i) - 0.5), 60 + 70 * hash(i * 2.1), 6, 6 + Math.floor(8 * hash(i * 3.9)), 2.1, light ? "#ecd0bb" : ink, i * 3);
    }
    brush(p, through(top.slice(0, 26), 5), 5, ink, 0);
    for (let i = 0; i < 9; i++) tuft(p, w * (0.02 + 0.3 * hash(i * 2.2)) + (i > 6 ? w * 0.6 : 0), 42 + 14 * hash(i), 44 + 46 * hash(i * 3), i * 7, ink, -0.38);
  }, breeze(now, 1.6));
}
/** a broken stone, `r` across */
export function stone(g: G, x: number, y: number, r: number, s: number, face: string) {
  const j = (i: number) => 0.85 + 0.3 * hash(s + i), T = [-1 * j(1), 0.02, -0.72 * j(2), -0.62 * j(3), -0.12, -0.92 * j(4), 0.52 * j(5), -0.7 * j(6), 0.98 * j(7), 0.0], at = (p: number[]) => p.map((v, i) => (i % 2 ? y : x) + v * r);
  poly(g, at([...T, 0.6, 0.14, -0.6, 0.16]), face);
  poly(g, at([T[4], T[5], T[6], T[7], T[8], T[9], 0.6, 0.14, 0.1, 0.1, 0.06, -0.34]), tint(face, C.ink, 0.5));
  poly(g, at([T[2], T[3], T[4], T[5], 0.06, -0.34, -0.5, -0.24]), tint(face, "#fbeeda", 0.55));
  brush(g, at([T[4], T[5], 0.06, -0.34, 0.1, 0.1]), Math.max(1.4, r * 0.04), C.ink, 0);
  brush(g, at([...T, 0.6, 0.14, -0.6, 0.16, T[0], T[1]]), Math.max(1.5, r * 0.045), C.ink, 2);
}
