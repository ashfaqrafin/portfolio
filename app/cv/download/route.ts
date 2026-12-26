import { connection } from "next/server";
import { cvStore } from "@/lib/cv";
import { cvDownloadName } from "@/lib/cv/limits";
import { getProfile } from "@/lib/site/data";

/* My CV as a PDF, public: the file I uploaded in the studio (/studio/cv), as it
   was uploaded. A 404 while there isn't one. Always handed over as a download,
   never opened as a page of this site. */
export async function GET() {
  await connection();
  const found = await cvStore.read();
  if (!found) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  const { name } = await getProfile();
  return new Response(new Uint8Array(found.data), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(found.data.length),
      "Content-Disposition": `attachment; filename="${cvDownloadName(name)}"`,
      "Cache-Control": "public, max-age=0, must-revalidate",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
