import { revalidateTag } from "next/cache";
import { requireOwner } from "@/lib/auth/guard";
import { CV_TAG, cvStore, CvTableMissingError } from "@/lib/cv";
import { CV_MAX_BYTES, cvLabel, pdfProblem } from "@/lib/cv/limits";

/* The CV visitors download: POST puts one up (in place of the one before),
   DELETE takes it down. Owner-only, as the image shelf is (../../assets/route.ts):
   proxy.ts (gate 1) covers /studio/*, every handler starts with
   `await requireOwner()` (gate 3, checked by scripts/check-owner-guards.mjs),
   and a request from another site is refused. */

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  return origin === null || origin === new URL(req.url).origin;
}

export async function POST(req: Request) {
  await requireOwner();

  if (!sameOrigin(req)) return json({ error: "Cross-site upload refused." }, 403);
  const declared = Number(req.headers.get("content-length") ?? "0");
  if (declared > CV_MAX_BYTES + 64_000) return json({ error: "Larger than 4 MB." }, 413);

  let sent: FormDataEntryValue | null;
  try {
    sent = (await req.formData()).get("file");
  } catch {
    return json({ error: "Send the PDF as multipart form data, in a field named “file”." }, 400);
  }
  if (!(sent instanceof File) || sent.size === 0) return json({ error: "Choose a PDF." }, 400);
  if (sent.size > CV_MAX_BYTES) return json({ error: "Larger than 4 MB." }, 413);

  const data = Buffer.from(await sent.arrayBuffer());
  const problem = pdfProblem(data);
  if (problem) return json({ error: problem }, 415);

  const file = { name: cvLabel(sent.name), size: data.length, uploadedAt: new Date().toISOString() };
  try {
    await cvStore.put(file, data);
  } catch (err) {
    if (err instanceof CvTableMissingError) return json({ error: err.message }, 503);
    throw err;
  }
  revalidateTag(CV_TAG, { expire: 0 }); // the next visitor to /cv sees it, not the one after
  return json({ file }, 201);
}

export async function DELETE(req: Request) {
  await requireOwner();

  if (!sameOrigin(req)) return json({ error: "Cross-site delete refused." }, 403);
  await cvStore.remove();
  revalidateTag(CV_TAG, { expire: 0 });
  return json({ ok: true });
}
