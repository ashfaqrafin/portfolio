import { requireOwner } from "@/lib/auth/guard";
import { assetStore } from "@/lib/assets";
import { ASSET_ID_RE, ASSET_MAX_BYTES, assetUrl } from "@/lib/assets/limits";
import { assetName, NotAnImageError, toWebp } from "@/lib/assets/process";
import { store } from "@/lib/store";

/* The studio's image shelf: POST uploads one image, DELETE removes one.
   Owner-only, three times over: proxy.ts (gate 1) covers /studio/*, every
   handler starts with `await requireOwner()` (gate 3, checked by
   scripts/check-owner-guards.mjs), and a request from another site is refused. */

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  return origin === null || origin === new URL(req.url).origin;
}

export async function POST(req: Request) {
  await requireOwner();

  if (!sameOrigin(req)) return json({ error: "Cross-site upload refused." }, 403);
  const declared = Number(req.headers.get("content-length") ?? "0");
  if (declared > ASSET_MAX_BYTES + 64_000) return json({ error: "Larger than 4 MB." }, 413);

  let file: FormDataEntryValue | null;
  try {
    file = (await req.formData()).get("file");
  } catch {
    return json({ error: "Send the image as multipart form data, in a field named “file”." }, 400);
  }
  if (!(file instanceof File) || file.size === 0) return json({ error: "Choose an image." }, 400);
  if (file.size > ASSET_MAX_BYTES) return json({ error: "Larger than 4 MB." }, 413);

  let img: Awaited<ReturnType<typeof toWebp>>;
  try {
    img = await toWebp(Buffer.from(await file.arrayBuffer()));
  } catch (err) {
    if (err instanceof NotAnImageError) return json({ error: err.message }, 415);
    throw err;
  }
  const asset = { id: img.id, name: assetName(file.name), width: img.width, height: img.height, size: img.data.length, createdAt: new Date().toISOString() };
  await assetStore.put(asset, img.data);
  return json({ asset: { ...asset, url: assetUrl(asset.id) } }, 201);
}

export async function DELETE(req: Request) {
  await requireOwner();

  if (!sameOrigin(req)) return json({ error: "Cross-site delete refused." }, 403);
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!ASSET_ID_RE.test(id)) return json({ error: "Unknown image." }, 400);
  // an image still shown in a saved article stays: deleting it would break that page
  const usedBy = (await store.list({ includeDrafts: true })).filter((a) => a.body.includes(id)).map((a) => a.title);
  if (usedBy.length) return json({ error: `Still used in ${usedBy.map((t) => `“${t}”`).join(", ")}. Take it out of the text and save first.`, usedBy }, 409);
  await assetStore.remove(id);
  return json({ ok: true });
}
