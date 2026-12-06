import { ASSET_MAX_BYTES, ASSET_MAX_SIDE, ASSET_TYPES, assetUrl } from "@/lib/assets/limits";
import type { Asset } from "@/lib/assets/types";

/* The studio's image shelf, browser side: send one image to /studio/assets
   (app/studio/assets/route.ts), which resizes it and stores it as WebP. */

export type ShelfAsset = Asset & { url: string };

export const withUrl = (a: Asset): ShelfAsset => ({ ...a, url: assetUrl(a.id) });

export const isImageFile = (f: File) => ASSET_TYPES.includes(f.type) || (!f.type && /\.(png|jpe?g|webp|gif|avif|svg)$/i.test(f.name));

/** a still photo over the limit is scaled down here first; the server makes the final WebP */
async function shrink(file: File): Promise<Blob> {
  if (file.size <= ASSET_MAX_BYTES || !/^image\/(png|jpeg|webp|avif)$/.test(file.type)) return file;
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, ASSET_MAX_SIDE / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")?.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return (await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.92))) ?? file;
}

async function send(url: string, init: RequestInit) {
  // manual: an expired session is redirected to /signin, which must not read as success
  const res = await fetch(url, { ...init, redirect: "manual" });
  if (res.type === "opaqueredirect") throw new Error("Your session has ended. Sign in again in another tab, then retry.");
  const data = (await res.json().catch(() => null)) as { error?: string; asset?: Asset } | null;
  if (!res.ok) throw new Error(data?.error ?? `The server said ${res.status}.`);
  return data;
}

/** why one image didn't upload; the message names the file, `reason` doesn't */
export class UploadError extends Error {
  readonly reason: string;
  constructor(file: string, reason: string) {
    super(`${file}: ${reason}`);
    this.reason = reason;
  }
}

export async function uploadImage(file: File): Promise<ShelfAsset> {
  if (!isImageFile(file)) throw new UploadError(file.name, "not a PNG, JPEG, WebP, GIF, AVIF or SVG image.");
  const blob = await shrink(file);
  if (blob.size > ASSET_MAX_BYTES) throw new UploadError(file.name, "larger than 4 MB.");
  const fd = new FormData();
  fd.append("file", blob, file.name);
  try {
    const data = await send("/studio/assets", { method: "POST", body: fd });
    if (!data?.asset) throw new Error("The server sent nothing back.");
    return withUrl(data.asset);
  } catch (err) {
    throw new UploadError(file.name, (err as Error).message);
  }
}

const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/avif": "avif", "image/svg+xml": "svg" };

/** a base64 data: URI as a file uploadImage can send */
export function dataUriFile(uri: string, mime: string, name: string): File {
  const bin = atob(uri.slice(uri.indexOf(",") + 1));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new File([bytes], `${name}.${EXT[mime] ?? "img"}`, { type: mime });
}

export async function deleteImage(id: string): Promise<void> {
  await send(`/studio/assets?id=${encodeURIComponent(id)}`, { method: "DELETE" });
}
