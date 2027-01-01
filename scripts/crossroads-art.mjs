#!/usr/bin/env node
/* The intro's drawings of me. Cuts the character frames out of their sheet, so they can be drawn on
   the page's paper, and packs them into one image for the page.

   The sheet (design/crossroads/frames.png) is one picture on a white ground:
   walking away (7 frames), walking towards us (6), turning round (5),
   shrugging (4), the shears (5) and a grin (2, head and shoulders). Each frame
   is cut out of its cell, its ground flood-filled from the edges (so the pale
   shirt, enclosed by its outline, stays) and the pixels along the cut given a
   soft alpha with the white taken back out of their colour, so no halo shows
   on the cream paper. The shrug and shears frames were drawn cut off across
   the trouser legs: they are stood on the rest of a turning frame's (from
   behind, or three quarters behind), at their own scale, its outline drawn in
   to meet the cut. Each frame's anchor is the point between its feet (the
   bottom of its soles, the middle of its hips), so it can be set down on the
   road; each sequence gets a scale that brings it to the walking frames'
   height (the sheet's rows weren't drawn quite to the same size). Packed at
   twice the size they were drawn, their lines sharpened, for screens that
   show them that big.

     npm run intro:art

   Source: design/crossroads/frames.png (kept out of public/, not deployed).
   Output: public/intro/crossroads.webp, and
   app/components/crossroads/frames.json (where each frame is in it, and its
   anchor). */

import { mkdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const SRC = path.join(ROOT, "design/crossroads/frames.png");
const OUT = path.join(ROOT, "public/intro/crossroads.webp");
const META = path.join(ROOT, "app/components/crossroads/frames.json");

// the cells: each sequence's band of rows and its frames' columns, in the sheet
const SETS = {
  walkAway: { y: [20, 304], x: [[45, 127], [150, 231], [253, 334], [355, 440], [454, 537], [552, 635], [652, 740]] },
  walkToward: { y: [20, 304], x: [[818, 903], [931, 1017], [1046, 1130], [1159, 1243], [1271, 1355], [1384, 1468]] },
  turn: { y: [346, 652], x: [[51, 140], [204, 281], [352, 413], [486, 562], [624, 715]] },
  shrug: { y: [346, 652], x: [[837, 941], [1010, 1107], [1146, 1331], [1361, 1483]], legs: [0, 0, 0, 0] },
  shears: { y: [682, 1000], x: [[41, 198], [223, 375], [401, 544], [562, 706], [734, 859]], legs: [1, 1, 1, 1, 1] },
  grin: { y: [682, 1022], x: [[942, 1165], [1226, 1496]], bust: true },
};
// whose legs to lend: a turning frame, from straight behind and from three quarters behind
const LEGS = [
  { set: "turn", i: 0 },
  { set: "turn", i: 1 },
];
const PAD = 4;

const sheet = await sharp(SRC).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const SW = sheet.info.width;

/** a cell cut out of the sheet, its ground keyed out: { w, h, data (rgba) } */
function cut([x0, x1], [y0, y1], pockets = true) {
  const ox = Math.max(0, x0 - PAD), w = Math.min(SW, x1 + PAD) - ox, oy = y0, h = Math.min(sheet.info.height, y1) - y0;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) data.set(sheet.data.subarray(((oy + y) * SW + ox) * 4, ((oy + y) * SW + ox + w) * 4), y * w * 4);
  key(data, w, h, pockets);
  return { w, h, data, ox, oy };
}

/** the ground: near-white, colourless, and reached from the edge; the cut along it softened */
function key(data, w, h, pockets) {
  const n = w * h, out = new Uint8Array(n), queue = new Int32Array(n);
  let head = 0, tail = 0;
  const pale = (i) => {
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
    return Math.min(r, g, b) > 236 && Math.max(r, g, b) - Math.min(r, g, b) < 12;
  };
  const push = (i) => {
    if (!out[i] && pale(i)) {
      out[i] = 1;
      queue[tail++] = i;
    }
  };
  for (let x = 0; x < w; x++) {
    push(x);
    push((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    push(y * w);
    push(y * w + w - 1);
  }
  while (head < tail) {
    const i = queue[head++], x = i % w;
    if (x > 0) push(i - 1);
    if (x < w - 1) push(i + 1);
    if (i >= w) push(i - w);
    if (i < n - w) push(i + w);
  }
  // and where it shows through, closed in: between an arm and the side, through the shears' handles (my shirt and
  // my skin are both tinted, so what is white and has no colour at all is the sheet; a fleck of it is a highlight)
  if (pockets) {
    const seen = Uint8Array.from(out), pure = (i) => pale(i) && Math.min(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]) > 243;
    for (let s = 0; s < n; s++) {
      if (seen[s] || !pure(s)) continue;
      const patch = [s];
      seen[s] = 1;
      for (let at = 0; at < patch.length; at++) {
        const i = patch[at], x = i % w;
        for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w])
          if (j >= 0 && j < n && !seen[j] && pale(j)) {
            seen[j] = 1;
            patch.push(j);
          }
      }
      if (patch.length >= 14) for (const i of patch) out[i] = 1;
    }
  }
  for (let i = 0; i < n; i++) {
    if (out[i]) {
      data[i * 4 + 3] = 0;
      continue;
    }
    const x = i % w;
    const edge = (x > 0 && out[i - 1]) || (x < w - 1 && out[i + 1]) || (i >= w && out[i - w]) || (i < n - w && out[i + w]);
    if (!edge) continue;
    const m = Math.min(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
    const a = Math.min(1, Math.max(0.05, (255 - m) / 110));
    for (let c = 0; c < 3; c++) data[i * 4 + c] = Math.round(Math.max(0, Math.min(255, (data[i * 4 + c] - 255 * (1 - a)) / a)));
    data[i * 4 + 3] = Math.round(a * 255);
  }
}

const opaque = (f, x, y) => f.data[(y * f.w + x) * 4 + 3] > 96;
/** the first and last opaque columns along a row */
function span(f, y) {
  let a = -1, b = -1;
  for (let x = 0; x < f.w; x++)
    if (opaque(f, x, y)) {
      if (a < 0) a = x;
      b = x;
    }
  return [a, b];
}
function rows(f) {
  let top = -1, bot = -1;
  for (let y = 0; y < f.h; y++)
    for (let x = 0; x < f.w; x++)
      if (opaque(f, x, y)) {
        if (top < 0) top = y;
        bot = y;
        break;
      }
  return [top, bot];
}

/** the waist: down the middle of the hips, where the pale shirt gives way to the dark trousers */
function waist(f) {
  const [top, bot] = rows(f);
  let sum = 0, cnt = 0;
  for (let y = Math.round(top + (bot - top) * 0.62); y < top + (bot - top) * 0.7; y++)
    for (let x = 0; x < f.w; x++)
      if (opaque(f, x, y)) {
        sum += x;
        cnt++;
      }
  const cx = Math.round(sum / cnt);
  const dark = (y) => {
    let v = 0;
    for (let d = -3; d <= 3; d++) {
      const i = (y * f.w + cx + d) * 4;
      v += Math.min(f.data[i], f.data[i + 1], f.data[i + 2]);
    }
    return v / 7 < 150;
  };
  for (let y = Math.round(top + (bot - top) * 0.3); y < bot - 4; y++) if (dark(y) && dark(y + 1) && dark(y + 2) && dark(y + 4)) return y;
  return -1;
}

/** a frame drawn cut off across the trouser legs, stood on the rest of a turning frame's: from the cut down, its
    legs and shoes at k times their size, their outline drawn in (or out) to meet the cut and easing back to
    their own below it, the two drawings crossing over in a dozen rows of pencil */
function stand(f, hw, lend) {
  const [top, bot] = rows(f);
  const k = hw / lend.hw, over = 14;
  const row = (y) => lend.top + lend.hw + (y - (top + hw)) / k; // the lender's row for one of this frame's
  const cutY = bot - 3;
  const [fl, fr] = span(f, cutY), [rl, rr] = span(lend.f, Math.round(row(cutY)));
  const end = Math.round(top + hw + (lend.sole - lend.top - lend.hw) * k);
  const g = { w: f.w, h: end + 3, data: new Uint8ClampedArray(f.w * (end + 3) * 4), ox: f.ox, oy: f.oy };
  g.data.set(f.data.subarray(0, Math.min(f.data.length, (cutY + 1) * f.w * 4)));
  const wide = (fr - fl) / (rr - rl), mid = (fl + fr) / 2, from = (rl + rr) / 2;
  for (let y = cutY - over; y <= end; y++) {
    const ease = Math.min(1, Math.max(0, (y - cutY) / (end - cutY) / 0.7)), u = ease * ease * (3 - 2 * ease);
    const kx = wide + (k - wide) * u, a = Math.min(1, (y - (cutY - over)) / over), sy = row(y);
    for (let x = 0; x < g.w; x++) {
      const px = sample(lend.f, from + (x - mid) / kx, sy), d = (y * g.w + x) * 4;
      // over the crossing only the trousers themselves: a hand or the shears in front of them stay as drawn
      if (y <= cutY && (x < fl - 3 || x > fr + 3)) continue;
      const pa = (px[3] / 255) * a, qa = (g.data[d + 3] / 255) * (1 - a), sum = pa + qa;
      if (!sum) {
        g.data[d + 3] = 0;
        continue;
      }
      for (let c = 0; c < 3; c++) g.data[d + c] = Math.round((px[c] * pa + g.data[d + c] * qa) / sum);
      g.data[d + 3] = Math.round(sum * 255);
    }
  }
  // (drawn larger than they were, their pencil has softened: bring it back)
  const soft = Uint8ClampedArray.from(g.data);
  for (let y = cutY - 2; y < end; y++)
    for (let x = 1; x < g.w - 1; x++) {
      const d = (y * g.w + x) * 4;
      if (soft[d + 3] < 250) continue;
      for (let c = 0; c < 3; c++) g.data[d + c] = soft[d + c] + 0.9 * (soft[d + c] - (soft[d + c - 4] + soft[d + c + 4] + soft[d + c - g.w * 4] + soft[d + c + g.w * 4]) / 4);
    }
  return g;
}
/** a frame's colour between its pixels */
function sample(f, x, y) {
  const x0 = Math.floor(x), y0 = Math.floor(y), u = x - x0, v = y - y0, o = [0, 0, 0, 0];
  for (const [dx, dy, w] of [[0, 0, (1 - u) * (1 - v)], [1, 0, u * (1 - v)], [0, 1, (1 - u) * v], [1, 1, u * v]]) {
    const xx = x0 + dx, yy = y0 + dy;
    if (xx < 0 || yy < 0 || xx >= f.w || yy >= f.h) continue;
    const i = (yy * f.w + xx) * 4, a = f.data[i + 3] * w;
    for (let c = 0; c < 3; c++) o[c] += f.data[i + c] * a;
    o[3] += a;
  }
  return o[3] ? [o[0] / o[3], o[1] / o[3], o[2] / o[3], o[3]] : o;
}

const median = (v) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)];
/** the head to the waist, in each of a sequence's frames (the middle one of them: an arm across the waist can fool one) */
const headToWaist = (name) => median(SETS[name].x.map((cx) => {
  const f = cut(cx, SETS[name].y);
  return waist(f) - rows(f)[0];
}));
const lenders = LEGS.map((l) => {
  const f = cut(SETS[l.set].x[l.i], SETS[l.set].y), [top, sole] = rows(f);
  return { f, top, hw: waist(f) - top, sole };
});

// every frame: cut out, stood on whole legs where it was drawn without, trimmed, anchored
const frames = [];
for (const [name, set] of Object.entries(SETS)) {
  const hw = set.legs ? headToWaist(name) : 0;
  set.x.forEach((cx, i) => {
    let f = cut(cx, set.y, !set.bust);
    if (set.legs) f = stand(f, hw, lenders[set.legs[i]]);
    const [top, bot] = rows(f);
    let ax = f.w / 2;
    if (!set.bust) {
      // the middle of the hips (from the top of the trousers down a little): steady while the arms and legs move
      let sum = 0, cnt = 0;
      for (let y = Math.round(top + (bot - top) * 0.45); y < top + (bot - top) * 0.55; y++)
        for (let x = 0; x < f.w; x++)
          if (opaque(f, x, y)) {
            sum += x;
            cnt++;
          }
      ax = sum / cnt;
    }
    frames.push({ name, i, f, top, bot, ax, ay: bot + 1 });
  });
}

// each sequence brought to the walking frames' height
const height = (name) => {
  const hs = frames.filter((r) => r.name === name).map((r) => r.ay - r.top).sort((a, b) => a - b);
  return hs[Math.floor(hs.length / 2)];
};
const H = height("walkAway");

// pack them, row by row, trimmed to what they hold (a pixel of room each side)
const ATLAS_W = 1600;
let x = 0, y = 0, rowH = 0;
const placed = frames.map((r) => {
  const [top, bot] = [r.top, r.bot];
  let l = r.f.w, rt = 0;
  for (let yy = top; yy <= bot; yy++) {
    const [a, b] = span(r.f, yy);
    if (a >= 0) {
      l = Math.min(l, a);
      rt = Math.max(rt, b);
    }
  }
  const w = rt - l + 3, h = bot - top + 3;
  if (x + w > ATLAS_W) {
    x = 0;
    y += rowH;
    rowH = 0;
  }
  const p = { ...r, sx: l - 1, sy: top - 1, w, h, x, y };
  x += w;
  rowH = Math.max(rowH, h);
  return p;
});
const AH = y + rowH;
const atlas = new Uint8ClampedArray(ATLAS_W * AH * 4);
for (const p of placed)
  for (let yy = 0; yy < p.h; yy++)
    for (let xx = 0; xx < p.w; xx++) {
      const sx = p.sx + xx, sy = p.sy + yy;
      if (sx < 0 || sx >= p.f.w || sy < 0 || sy >= p.f.h) continue;
      atlas.set(p.f.data.subarray((sy * p.f.w + sx) * 4, (sy * p.f.w + sx) * 4 + 4), ((p.y + yy) * ATLAS_W + p.x + xx) * 4);
    }

const BIG = 1.75;
mkdirSync(path.dirname(OUT), { recursive: true });
await sharp(Buffer.from(atlas.buffer), { raw: { width: ATLAS_W, height: AH, channels: 4 } })
  .resize(ATLAS_W * BIG, AH * BIG, { kernel: "lanczos3" })
  .sharpen({ sigma: 1.1, m1: 0.4, m2: 1.5 })
  .webp({ quality: 46, alphaQuality: 60, effort: 6, smartSubsample: true })
  .toFile(OUT);

// how big it is; where each is: [x, y, w, h, anchor x, anchor y] in it; and each sequence's scale to the walking height
const meta = { height: H * BIG, size: [ATLAS_W * BIG, AH * BIG], sets: {} };
for (const name of Object.keys(SETS)) {
  const own = placed.filter((p) => p.name === name);
  meta.sets[name] = {
    scale: SETS[name].bust ? 1 : +(H / height(name)).toFixed(4),
    frames: own.map((p) => [p.x, p.y, p.w, p.h, +(p.ax - p.sx).toFixed(1), p.ay - p.sy].map((v) => Math.round(v * BIG * 10) / 10)),
  };
}
writeFileSync(META, JSON.stringify(meta) + "\n");
console.log(`  crossroads.webp  ${ATLAS_W * BIG}×${AH * BIG}  ${Math.round(statSync(OUT).size / 1024)} KB, ${placed.length} frames; walking height ${H * BIG} px`);
for (const [n, s] of Object.entries(meta.sets)) console.log(`    ${n}: ${s.frames.length} frames, scale ${s.scale}`);
