/* Image upload limits and the asset URL shape, shared by the studio (browser)
   and the server. Kept free of runtime imports. */

/** what one upload request may carry; under Vercel's 4.5 MB request cap */
export const ASSET_MAX_BYTES = 4_000_000;
/** longest side of a stored image, in pixels */
export const ASSET_MAX_SIDE = 2000;
export const ASSET_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif", "image/svg+xml"];

/** `<16 hex of the content hash>-<width>x<height>` */
export const ASSET_ID_RE = /^[a-f0-9]{16}-\d{1,5}x\d{1,5}$/;
const MEDIA_RE = /^\/media\/([a-f0-9]{16})-(\d{1,5})x(\d{1,5})\.webp$/;

export const assetUrl = (id: string) => `/media/${id}.webp`;

/** the pixel size written into a /media URL, so an image can reserve its space before it loads */
export function mediaSize(src: string): { width: number; height: number } | null {
  const m = MEDIA_RE.exec(src);
  return m ? { width: Number(m[2]), height: Number(m[3]) } : null;
}
