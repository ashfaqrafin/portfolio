import "server-only";
import { createHash } from "node:crypto";
import sharp, { type Metadata } from "sharp";
import { ASSET_MAX_SIDE } from "./limits";

/* Every upload is decoded and re-encoded: what is stored is always a WebP no
   larger than ASSET_MAX_SIDE, with EXIF (GPS, camera) dropped and the photo
   turned upright. Animated GIF and WebP stay animated; SVG is drawn at 2x. */

const READABLE = new Set(["jpeg", "png", "webp", "gif", "avif", "heif", "tiff", "svg"]);
const PIXELS = 80_000_000;

export class NotAnImageError extends Error {}

export async function toWebp(input: Buffer): Promise<{ id: string; width: number; height: number; data: Buffer }> {
  let meta: Metadata;
  try {
    meta = await sharp(input, { limitInputPixels: PIXELS }).metadata();
  } catch {
    throw new NotAnImageError("That file isn’t an image this site can read.");
  }
  if (!meta.format || !READABLE.has(meta.format)) throw new NotAnImageError(`A ${meta.format ?? "file"} can’t be used as an image here.`);

  const animated = (meta.pages ?? 1) > 1 && (meta.format === "gif" || meta.format === "webp");
  let img = sharp(input, { animated, limitInputPixels: PIXELS, ...(meta.format === "svg" ? { density: 144 } : {}) });
  if (!animated) img = img.rotate();
  const { data, info } = await img
    .resize({ width: ASSET_MAX_SIDE, height: ASSET_MAX_SIDE, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82, effort: 5 })
    .toBuffer({ resolveWithObject: true });
  const width = info.width;
  const height = animated && info.pageHeight ? info.pageHeight : info.height;
  const hash = createHash("sha256").update(data).digest("hex").slice(0, 16);
  return { id: `${hash}-${width}x${height}`, width, height, data };
}

/** a label from a file name: no extension, no control characters, at most 120 chars */
export function assetName(filename: string): string {
  return (
    filename
      .replace(/\.[a-z0-9]{1,5}$/i, "")
      .replace(/[\u0000-\u001f\u007f]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 120) || "image"
  );
}
