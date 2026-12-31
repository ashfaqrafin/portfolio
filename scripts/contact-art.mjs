#!/usr/bin/env node
/* Pre-renders the contact section's illustrations (design/contact/contact*.svg)
   to small transparent WebPs. The sources are 0.7–3.9 MB each and carry a
   baked-in background (a flat rectangle, or a grey "transparency" checkerboard),
   which is dropped here so the paper shows through.

   Then the same four again as puppets for the moving scene (cast/): bigger, with
   their insides filled in so the country behind doesn't show through them, and
   the postman cut into the parts that move by themselves. app/components/contact/cast.ts
   knows where each part goes and where it bends. Re-run after editing them:

     npm run contact:art          (needs Chromium; CHROMIUM_PATH to override) */

import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium } from "playwright-core";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
// sources live outside public/ so they aren't deployed; only the WebPs are
const SRC = path.join(ROOT, "design/contact");
const DIR = path.join(ROOT, "public/contact");
const HEIGHT = 520; // drawn at most ~230px tall, so this covers 2× screens
// source → output, and which <path>s (by order) are background, not drawing
const ART = [
  { src: "contact1.svg", out: "tailor.webp", drop: [0] },
  { src: "contact2.svg", out: "coder.webp", drop: [0] },
  { src: "contact3.svg", out: "dakpion.webp", drop: [0, 1] },
  { src: "contact4.svg", out: "postbox.webp", drop: [] },
];

// the puppets are measured in a drawing 1200 tall, and saved at three quarters of that
const TALL = 1200;
const SAVED = 0.75;
const INK = "#540a09";
/** a pen stroke that comes to a point at both ends: from, by way of, to, and how thick in the middle */
const pen = (x0, y0, cx, cy, x1, y1, w) => {
  const d = Math.hypot(x1 - x0, y1 - y0) || 1;
  const [nx, ny] = [(-(y1 - y0) / d) * w, ((x1 - x0) / d) * w];
  return `<path d="M${x0} ${y0}Q${cx + nx} ${cy + ny} ${x1} ${y1}Q${cx - nx} ${cy - ny} ${x0} ${y0}Z" fill="${INK}"/>`;
};
/* His trousers, from the belt to where the drawing's own thigh takes over: in the
   drawing they're under his tunic, but it hung there like a pair of shorts once
   the legs moved. He's turned a little towards us, as his chest is, so the legs
   stand side by side: the near one comes from under the hand and the bag, and its
   front ends in the fold of the groin; the far one comes from the front of the
   belt. The fly between them is the body's, and goes with the belt. */
const LEG = [440, 490, 660, 710];
const THIGH = "550,718 570,700 582,674 608,654 640,650 676,656 706,674 744,672 815,745 950,1030 1100,1005 1100,1070 965,1175 905,1200 850,1125 822,1128 780,1050 716,935 688,850 600,775";
const line = (d, w) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round"/>`;
/** folds the drawing left out of the front of the leg: over the knee, and where the cloth breaks on the shoe */
const CLOTH = `${pen(792, 758, 774, 774, 746, 780, 3.2)}${pen(802, 784, 786, 800, 760, 808, 2.6)}${pen(892, 964, 874, 978, 846, 982, 3)}${pen(906, 992, 892, 1002, 870, 1008, 2.4)}`;
const NEAR = {
  under: `<path d="M528 498H646L650 560C664 590 690 622 716 652L730 720L566 730L532 706C508 690 490 646 492 600C494 560 508 526 528 498Z" fill="#f5e7d8"/>`,
  over: `<path d="M725.4 673.5C700 640 672 606 636 582C662 612 692 646 718.6 678.5Z" fill="${INK}"/>
    ${line("M528 500C508 530 494 562 492 600C490 640 506 684 532 706C540 713 548 717 554 720L570 733", 8)}
    ${pen(690, 640, 672, 642, 652, 634, 2)}${pen(712, 668, 688, 675, 660, 667, 2.4)}
    ${pen(508, 616, 512, 652, 536, 678, 4)}${pen(520, 618, 526, 644, 546, 664, 2.8)}${pen(530, 688, 546, 696, 568, 694, 4.5)}${CLOTH}`,
};
const FAR = {
  under: `<path d="M474 498H632C633 540 631 575 643 603C655 630 690 648 722 680L730 720L566 730L532 706C498 690 474 640 470 588C468 552 470 522 474 498Z" fill="#f5e7d8"/>`,
  over: `${line("M631 500C632 540 630 575 642 603C654 630 696 643 727 683", 8.2)}${line("M554 720L570 733", 8)}${CLOTH}`,
};
/** and what's sewn on the front of them */
const FLY = `${pen(590, 540, 602, 590, 598, 640, 3.6)}${pen(612, 541, 624, 580, 606, 622, 2)}${pen(540, 552, 528, 580, 502, 600, 3.4)}`;
/** the leg on his far side is in the near one's shadow: hatched along its back, as the drawing does its shadows */
const SHADE = [[566, 588], [752, 822], [880, 1092]];
const hatched = () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let s = "";
  SHADE.slice(1).forEach(([x1, y1], i) => {
    const [x0, y0] = SHADE[i];
    const far = Math.hypot(x1 - x0, y1 - y0);
    const [ux, uy] = [(x1 - x0) / far, (y1 - y0) / far];
    // across the leg, not down it, or they'd be pinstripes
    for (let k = i ? 0 : 60; k < far - (i ? 26 : 0); k += 9.5) {
      const at = (d, on = 0) => [x0 + ux * (k + on) + uy * d, y0 + uy * (k + on) - ux * d];
      const to = -8 + rnd() * 34;
      const slope = 16 + rnd() * 5;
      s += pen(...at(-120, slope), ...at((to - 120) / 2, slope / 2 + 4), ...at(to, 0), 2 + rnd() * 1.1);
    }
  });
  return s;
};
/** the parts: [left, top, width, height] of what's kept, the outline it's cut along, what's painted under and over it, and whether it's in shadow */
const CAST = [
  { from: "tailor.webp", out: "tailor.webp" },
  // the desk's top is only a few strokes: paper under them
  { from: "coder.webp", out: "coder.webp", under: `<path d="M0 1010L330 976L1110 934L1244 992V1200H60Z" fill="#f8f3ea"/>` },
  { from: "postbox.webp", out: "postbox.webp" },
  { from: "dakpion.webp", out: "postman.webp", box: [0, 0, 1188, 760], cut: "0,0 1190,0 1190,190 1112,200 1106,236 1064,240 1018,266 960,330 700,470 654,500 632,516 628,541 600,547 562,540 500,538 490,556 470,563 463,600 456,640 438,677 412,684 398,722 378,752 345,752 300,730 86,612 0,560", over: FLY },
  // his front leg serves for both, each with its own top drawn on
  { from: "dakpion.webp", out: "leg.webp", box: LEG, cut: THIGH, ...NEAR },
  { from: "dakpion.webp", out: "leg-far.webp", box: LEG, cut: THIGH, ...FAR, shadow: true },
  { from: "dakpion.webp", out: "lantern.webp", box: [1000, 225, 185, 360], cut: "1020,262 1062,238 1108,230 1137,285 1148,322 1165,400 1172,500 1165,576 1030,580 1011,510 1018,340 1024,328" },
];

/** a drawing with its inside filled: whatever the outside can't reach without crossing a line */
async function filled(png) {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const R = 3; // lines this far apart still close a shape
  const wall = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] <= 90) continue;
      for (let v = Math.max(0, y - R); v <= Math.min(h - 1, y + R); v++) wall.fill(1, v * w + Math.max(0, x - R), v * w + Math.min(w - 1, x + R) + 1);
    }
  const out = new Uint8Array(w * h);
  const stack = [];
  const go = (i) => {
    if (wall[i] || out[i]) return;
    out[i] = 1;
    stack.push(i);
  };
  for (let x = 0; x < w; x++) [x, (h - 1) * w + x].forEach(go);
  for (let y = 0; y < h; y++) [y * w, y * w + w - 1].forEach(go);
  while (stack.length) {
    const i = stack.pop();
    const x = i % w;
    if (x) go(i - 1);
    if (x < w - 1) go(i + 1);
    if (i >= w) go(i - w);
    if (i < w * (h - 1)) go(i + w);
  }
  const paper = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const x = i % w;
    const y = (i / w) | 0;
    const D = R + 1;
    const inside = x >= D && y >= D && x < w - D && y < h - D && !out[i] && !out[i - D] && !out[i + D] && !out[i - D * w] && !out[i + D * w];
    paper.set([0xf8, 0xf3, 0xea, inside ? 255 : 0], i * 4);
  }
  return sharp(paper, { raw: { width: w, height: h, channels: 4 } }).composite([{ input: png }]).png().toBuffer();
}

/** each drawing, large and filled in, by the name it was saved under */
const whole = new Map();
const tmp = mkdtempSync(path.join(tmpdir(), "contact-art-"));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? "/usr/bin/chromium", args: ["--no-sandbox"] });
try {
  const page = await browser.newPage();
  for (const { src, out, drop } of ART) {
    let i = -1;
    const svg = readFileSync(path.join(SRC, src), "utf8").replace(/<path\b[^>]*?\/?>/gs, (m) => (drop.includes(++i) ? "" : m));
    const vb = /viewBox="\s*[\d.-]+\s+[\d.-]+\s+([\d.]+)\s+([\d.]+)\s*"/.exec(svg);
    if (!vb) throw new Error(`${src} has no viewBox`);
    const h = HEIGHT;
    const w = Math.round((Number(vb[1]) / Number(vb[2])) * h);
    await page.setViewportSize({ width: w, height: h });
    await page.setContent(
      `<html><body style="margin:0;background:transparent"><img id="a" style="display:block;width:${w}px;height:${h}px" src="data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}"></body></html>`,
    );
    await page.evaluate(() => document.getElementById("a").decode());
    const png = path.join(tmp, `${out}.png`);
    await page.screenshot({ path: png, omitBackground: true, clip: { x: 0, y: 0, width: w, height: h } });
    const dest = path.join(DIR, out);
    execFileSync("magick", [png, "-trim", "+repage", "-quality", "84", "-define", "webp:method=6", "-define", "webp:alpha-quality=90", dest]);
    const dims = execFileSync("magick", ["identify", "-format", "%wx%h", dest], { encoding: "utf8" });
    console.log(`  ${out}  ${dims}  ${Math.round(statSync(dest).size / 1024)} KB  (svg ${Math.round(statSync(path.join(SRC, src)).size / 1024)} KB)`);

    // and large, for the puppets
    const W = Math.round((w / h) * 2000);
    await page.setViewportSize({ width: W, height: 2000 });
    await page.evaluate((W) => Object.assign(document.getElementById("a").style, { width: `${W}px`, height: "2000px" }), W);
    const large = await sharp(await page.screenshot({ omitBackground: true }))
      .trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 8 })
      .resize({ height: TALL })
      .png()
      .toBuffer();
    whole.set(out, await filled(large));
  }
  mkdirSync(path.join(DIR, "cast"), { recursive: true });
  for (const { from, out, box, cut, under, over, shadow } of CAST) {
    const { width, height } = await sharp(whole.get(from)).metadata();
    const svg = (body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${body}</svg>`);
    let png = whole.get(from);
    if (cut) png = await sharp(png).composite([{ input: svg(`<polygon points="${cut}" fill="#fff"/>`), blend: "dest-in" }]).png().toBuffer();
    if (under) png = await sharp(png).composite([{ input: svg(under), blend: "dest-over" }]).png().toBuffer();
    if (over) png = await sharp(png).composite([{ input: svg(over), blend: "over" }]).png().toBuffer();
    if (shadow) png = await sharp(png).composite([{ input: svg(hatched()), blend: "atop" }]).png().toBuffer();
    const [left, top, w, h] = box ?? [0, 0, width, height];
    const part = await sharp(png).extract({ left, top, width: w, height: h }).png().toBuffer();
    const { size } = await sharp(part).resize({ width: Math.round(w * SAVED) }).webp({ quality: 82, alphaQuality: 90, effort: 6 }).toFile(path.join(DIR, "cast", out));
    console.log(`  cast/${out}  ${w}x${h}  ${Math.round(size / 1024)} KB`);
  }
} finally {
  await browser.close();
  rmSync(tmp, { recursive: true, force: true });
}
