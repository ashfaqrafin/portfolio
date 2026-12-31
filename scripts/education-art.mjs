#!/usr/bin/env node
/* Cuts the education avatar out of its white backdrop, so the orbiting
   particle balls can pass behind him, and saves a small WebP for the page.

   The backdrop is flood-filled from the image's edges (so the white shirt,
   enclosed by the suit, stays), and the pixels along the cut get a soft alpha
   with the white taken back out of their colour, so no pale halo shows on the
   cream paper. Then a little embroidery goes on the suit: a sprig up
   the lapel (two flowers and a bud, one for each subject), and a small flower at
   the points of the two long panels, and a flowering vine climbing the flat front
   of each trouser leg, tall on one and short on the other. Re-run after replacing the source:

     npm run education:art

   Source: design/education/education.png (kept out of public/, not deployed).
   Output: public/education/avatar.webp */

import { mkdirSync, statSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const SRC = path.join(ROOT, "design/education/education.png");
const OUT_DIR = path.join(ROOT, "public/education");
const HEIGHT = 1200; // px; shown up to ~560 css px tall at 2×

const { data, info } = await sharp(SRC).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: w, height: h } = info;
const n = w * h;

// backdrop: near-white and colourless
const pale = (i) => {
  const r = data[i * 4];
  const g = data[i * 4 + 1];
  const b = data[i * 4 + 2];
  return Math.min(r, g, b) > 228 && Math.max(r, g, b) - Math.min(r, g, b) < 14;
};
const out = new Uint8Array(n); // 1 = backdrop
const queue = new Int32Array(n);
let head = 0;
let tail = 0;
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
  const i = queue[head++];
  const x = i % w;
  if (x > 0) push(i - 1);
  if (x < w - 1) push(i + 1);
  if (i >= w) push(i - w);
  if (i < n - w) push(i + w);
}

for (let i = 0; i < n; i++) {
  if (out[i]) {
    data[i * 4 + 3] = 0;
    continue;
  }
  // along the cut: as transparent as it is white, with the white taken out
  const x = i % w;
  const edge = (x > 0 && out[i - 1]) || (x < w - 1 && out[i + 1]) || (i >= w && out[i - w]) || (i < n - w && out[i + w]);
  if (!edge) continue;
  const m = Math.min(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
  const a = Math.min(1, Math.max(0.05, (255 - m) / 110));
  for (let c = 0; c < 3; c++) data[i * 4 + c] = Math.round(Math.max(0, Math.min(255, (data[i * 4 + c] - 255 * (1 - a)) / a)));
  data[i * 4 + 3] = Math.round(a * 255);
}

// ── the embroidery, in the source's own pixels, a thread at a time ───────────
let seed = 12;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const PALE = ["#f3dfd2", "#e7cabd", "#f8ebe0", "#dcb8ac"]; // the flowers' threads
const ROSE = ["#c98a86", "#b87572", "#d49d97"]; // the leaves' and the stem's
const thread = (d, w, of) => `<path d="${d}" fill="none" stroke="${of[Math.floor(rnd() * of.length)]}" stroke-width="${w}" stroke-linecap="round"/>`;
const placed = (x, y, turn, body) => `<g transform="translate(${x} ${y}) rotate(${turn})">${body}</g>`;
/** satin stitch: threads side by side, fanning out from the middle of the flower */
const petal = (long, wide) =>
  Array.from({ length: 7 }, (_, k) => {
    const u = (k - 3) / 3;
    return thread(`M${(u * wide * 0.2).toFixed(2)} ${(-long * 0.22).toFixed(2)}Q${(u * wide * 0.95).toFixed(2)} ${(-long * 0.55).toFixed(2)} ${(u * wide * 0.78).toFixed(2)} ${(-long * (1 - 0.3 * u * u) + rnd() * 1.2).toFixed(2)}`, (wide / 3.1).toFixed(2), PALE);
  }).join("");
const flower = (x, y, r, turn = 0) =>
  placed(x, y, turn, [0, 1, 2, 3, 4].map((k) => placed(0, 0, k * 72 + (rnd() - 0.5) * 10, petal(r * (0.94 + rnd() * 0.12), r * 0.46))).join("") + Array.from({ length: 6 }, (_, k) => `<circle cx="${(Math.sin(k * 1.05) * r * 0.13).toFixed(2)}" cy="${(Math.cos(k * 1.05) * r * 0.13).toFixed(2)}" r="${(r * 0.075).toFixed(2)}" fill="${ROSE[k % 3]}"/>`).join(""));
/** a bud, not open yet */
const bud = (x, y, r, turn) => placed(x, y, turn, petal(r, r * 0.42) + thread(`M${-r * 0.3} ${-r * 0.36}Q0 ${r * 0.1} ${r * 0.3} ${-r * 0.36}`, 1.6, ROSE));
/** fishbone stitch: slanting in to the vein from either side */
const leaf = (x, y, long, turn) =>
  placed(x, y, turn, Array.from({ length: 7 }, (_, k) => {
    const v = 0.1 + (k / 6) * 0.8;
    const half = Math.sin(Math.PI * v ** 0.8) * long * 0.27;
    return [-1, 1].map((side) => thread(`M0 ${(-long * v).toFixed(2)}L${(side * half).toFixed(2)} ${(-long * (v + 0.17)).toFixed(2)}`, (long * 0.1).toFixed(2), ROSE)).join("");
  }).join(""));
const stem = (d, w = 1.9) => `<path d="${d}" fill="none" stroke="${ROSE[1]}" stroke-width="${w}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${ROSE[2]}" stroke-width="${w * 0.55}" stroke-dasharray="3 2.2"/>`;
/** a running stitch along an edge */
const stitch = (d) => `<path d="${d}" fill="none" stroke="${PALE[1]}" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="4 4.6"/>`;
/** a big open flower: long and short stitch, rose at the heart, pale at the rim, a ring of knots in the middle */
const bloom = (x, y, r, turn = 0) => {
  const n = Math.round(r / 2.2);
  const rows = (long, wide, from, of) =>
    Array.from({ length: n }, (_, k) => {
      const u = (k / (n - 1)) * 2 - 1;
      const tip = long * (1 - 0.26 * u * u - (Math.abs(u) < 0.2 ? 0.05 : 0)) - rnd() * r * 0.05;
      return thread(`M${(u * wide * 0.24).toFixed(2)} ${(-from).toFixed(2)}Q${(u * wide * 1.02).toFixed(2)} ${(-long * 0.52).toFixed(2)} ${(u * wide * (long / r) * 0.84).toFixed(2)} ${(-tip).toFixed(2)}`, ((wide * (long / r) * 2.4) / (n - 1)).toFixed(2), of);
    }).join("");
  const petals = [0, 1, 2, 3, 4].map((k) => placed(0, 0, k * 72 + (rnd() - 0.5) * 8, rows(r * (0.95 + rnd() * 0.1), r * 0.5, r * 0.2, PALE) + rows(r * 0.56, r * 0.34, r * 0.16, ROSE)));
  const knots = Array.from({ length: 9 }, (_, k) => `<circle cx="${(Math.sin(k * 0.7) * r * 0.15).toFixed(2)}" cy="${(Math.cos(k * 0.7) * r * 0.15).toFixed(2)}" r="${(r * 0.055).toFixed(2)}" fill="${PALE[2]}"/>`);
  return placed(x, y, turn, petals.join("") + `<circle r="${(r * 0.2).toFixed(2)}" fill="#6d1a2a"/>` + knots.join(""));
};
const SPRIGS = [
  // up the lapel: three of them, one for each subject
  stem("M495 478C486 452 474 430 462 408C452 390 446 378 437 362") + stem("M479 441C482 428 482 418 478 408", 1.6) + stem("M456 398C462 390 464 384 464 377", 1.5) + stem("M466 416C458 412 450 412 445 416C442 419 444 423 447 422", 1.3),
  leaf(490, 465, 17, -62) + leaf(486, 454, 14, 26) + leaf(475, 432, 16, -70) + leaf(471, 424, 12, 48) + leaf(451, 389, 15, -74) + leaf(446, 379, 12, 44),
  flower(433, 353, 15, 10) + flower(477, 399, 11.5, -14) + bud(464, 379, 12, 6),
  // at the points of the long panels
  stem("M384 887C386 868 397 850 401 828") + leaf(386, 876, 15, -48) + leaf(388, 868, 16, 62) + leaf(394, 852, 12, -42) + leaf(397, 844, 13, 60) + flower(403, 820, 10.5, 6),
  stem("M652 885C650 866 656 846 654 828") + leaf(651, 872, 15, -60) + leaf(652, 866, 16, 54) + leaf(654, 849, 12, -56) + leaf(654, 844, 13, 50) + flower(654, 820, 10.5, -8),
  stitch("M365 887L382 896L432 879") + stitch("M636 886L652 892L700 862"),
  // climbing one leg from the hem, up the flat front of it, smaller as it goes
  stem("M722 1382C694 1346 690 1304 712 1262C734 1218 690 1192 684 1148C679 1108 698 1088 690 1048C684 1014 658 994 662 948", 3.4),
  stem("M699 1336C716 1334 738 1336 750 1322", 2.6) + stem("M722 1226C734 1216 738 1202 734 1186", 2.4) + stem("M684 1130C674 1118 668 1104 670 1090", 2.2) + stem("M688 1040C698 1032 700 1020 696 1008", 2) + stem("M692 1310C684 1304 680 1292 684 1282", 2.2),
  leaf(708, 1360, 34, -58) + leaf(712, 1368, 30, 70) + leaf(694, 1322, 32, -44) + leaf(724, 1335, 24, 150) + leaf(720, 1234, 32, -78) + leaf(724, 1224, 23, 98) + leaf(703, 1196, 30, -64) + leaf(700, 1190, 28, 52),
  leaf(685, 1124, 24, 58) + leaf(690, 1108, 26, 34) + leaf(692, 1078, 22, -66) + leaf(686, 1030, 22, -72) + leaf(672, 1000, 20, 50) + leaf(669, 994, 20, -58) + leaf(663, 974, 18, 46) + leaf(662, 966, 15, -44),
  bloom(712, 1268, 33, 8) + bloom(747, 1318, 21, -20) + bloom(684, 1152, 26, -12) + bloom(689, 1054, 18, 14) + bloom(662, 942, 14, 0) + bud(734, 1190, 18, -8) + bud(670, 1094, 17, 6) + bud(696, 1012, 13, -8),
  // and a short one beside it, on the other
  stem("M388 1378C414 1350 424 1322 412 1288C402 1256 430 1238 434 1196", 3.2) + stem("M420 1246C412 1236 408 1224 412 1212", 2.2),
  leaf(404, 1360, 30, 62) + leaf(400, 1366, 26, -64) + leaf(418, 1322, 26, 56) + leaf(411, 1262, 26, -56) + leaf(418, 1248, 26, 74) + leaf(431, 1222, 22, 48) + leaf(433, 1212, 18, -48),
  bloom(413, 1292, 26, -6) + bloom(434, 1188, 17, 10) + bud(412, 1216, 14, 4),
].join("");

mkdirSync(OUT_DIR, { recursive: true });
const file = path.join(OUT_DIR, "avatar.webp");
const { data: him, info: at } = await sharp(Buffer.from(data.buffer), { raw: { width: w, height: h, channels: 4 } })
  .trim({ threshold: 0 })
  .png()
  .toBuffer({ resolveWithObject: true });
const width = Math.round((at.width / at.height) * HEIGHT);
const sewn = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${HEIGHT}" viewBox="${-at.trimOffsetLeft} ${-at.trimOffsetTop} ${at.width} ${at.height}" preserveAspectRatio="none">
  <g transform="translate(0.9 1.3)" opacity="0.5">${SPRIGS.replace(/#[0-9a-f]{6}/g, "#2a050c")}</g><g opacity="0.94">${SPRIGS}</g></svg>`;
await sharp(him)
  .resize({ width, height: HEIGHT, fit: "fill" })
  .composite([{ input: Buffer.from(sewn) }])
  .webp({ quality: 84, alphaQuality: 90, effort: 6 })
  .toFile(file);
const meta = await sharp(file).metadata();
console.log(`  avatar.webp  ${meta.width}×${meta.height}  ${Math.round(statSync(file).size / 1024)} KB`);
