import { getPublishedArticle } from "@/lib/blog/data";
import { readerMarkdown } from "@/lib/blog/export";

/* A published article as a Markdown file. Drafts and unknown slugs are a 404,
   exactly like the page itself. */
export async function GET(req: Request, { params }: RouteContext<"/blog/[slug]/download">) {
  const { slug } = await params;
  const data = await getPublishedArticle(slug);
  if (!data) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  const md = readerMarkdown(data.article, new URL(req.url).origin, "Ashfaq");
  return new Response(md, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="${data.article.slug}.md"`,
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  });
}
