#!/usr/bin/env node
/* The drawings the "How this site was made" page (app/making) shows as they
   were before the site's scripts got to them: the sheet the intro's walk is cut
   from, and the education portrait before it was toned to the paper. Read from
   design/, written to public/making/ as WebP.

     npm run making:art */

import { mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const OUT = path.join(ROOT, "public", "making");
const JOBS = [
  { from: "design/crossroads/frames.png", to: "frames.webp", width: 1400 },
  { from: "design/education/education.png", to: "education-source.webp", width: 640 },
];

await mkdir(OUT, { recursive: true });
for (const j of JOBS) {
  const info = await sharp(path.join(ROOT, j.from))
    .resize({ width: j.width, withoutEnlargement: true })
    .webp({ quality: 80, effort: 6 })
    .toFile(path.join(OUT, j.to));
  console.log(`${j.from} → public/making/${j.to} (${info.width}×${info.height}, ${Math.round(info.size / 1024)} KB)`);
}
