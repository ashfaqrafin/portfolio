import { assetStore } from "@/lib/assets";

/* Article images, public. The id is a content hash, so a URL always means the
   same bytes and can be cached for good. Nothing here is ever HTML or SVG. */
export async function GET(_req: Request, { params }: RouteContext<"/media/[file]">) {
  const { file } = await params;
  const m = /^([a-f0-9]{16}-\d{1,5}x\d{1,5})\.webp$/.exec(file);
  const found = m ? await assetStore.get(m[1]) : null;
  if (!found) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(new Uint8Array(found.data), {
    headers: {
      "Content-Type": "image/webp",
      "Content-Length": String(found.data.length),
      "Cache-Control": "public, max-age=31536000, immutable",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
