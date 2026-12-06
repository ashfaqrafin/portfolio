import assert from "node:assert/strict";
import { test } from "node:test";
import { mediaSize } from "../lib/assets/limits.ts";
import { afterRemoval, afterSwap, citation, citeCounts, imageMarkdown, renumberCites, splice } from "../lib/blog/cites.ts";
import { embeddedImages, replaceEmbeddedImages } from "../lib/blog/embedded.ts";
import { readerMarkdown } from "../lib/blog/export.ts";
import { parseImport } from "../lib/blog/import.ts";
import { articleSchema } from "../lib/blog/schema.ts";
import type { Article } from "../lib/blog/types.ts";
import { parseArticleFile, serializeArticle } from "../lib/store/markdown-file.ts";

/* Sources, citations, images in the body, and the article as a download. */

const base = { slug: "ok-slug", title: "T", excerpt: "", date: "2026-02-28", readMins: 3, topic: "linux", tags: [], connectsTo: [], featured: false, status: "draft", body: "" } as const;

const article = (extra: Partial<Article> = {}): Article => ({ ...base, tags: [], connectsTo: [], sources: [], ...extra });

test("sources: http(s) links only, a title required, empty extras dropped", () => {
  const ok = articleSchema.parse({ ...base, sources: [{ title: " Book ", url: "https://example.org/b", by: "", note: " p. 4 " }] });
  assert.deepEqual(ok.sources, [{ title: "Book", url: "https://example.org/b", note: "p. 4" }]);
  assert.deepEqual(articleSchema.parse(base).sources, [], "sources default to none");
  for (const bad of [
    [{ title: "x", url: "javascript:alert(1)" }],
    [{ title: "x", url: "data:text/html,hi" }],
    [{ title: "x", url: "not a link" }],
    [{ title: "", url: "https://example.org" }],
    [{ title: "x", extra: 1 }],
    Array.from({ length: 101 }, (_, i) => ({ title: `s${i}` })),
  ]) {
    assert.equal(articleSchema.safeParse({ ...base, sources: bad }).success, false, JSON.stringify(bad).slice(0, 60));
  }
});

test("sources survive the article file round trip, and old files without them still load", () => {
  const a = article({ body: "Text [1](#src-1).\n", sources: [{ title: "A: colon", url: "https://a.example/x?y=1", by: "Someone" }, { title: "Book" }] });
  const back = parseArticleFile(a.slug, serializeArticle(a));
  assert.deepEqual(back.sources, a.sources);
  const old = parseArticleFile("old", "---\ntitle: Old\ndate: 2026-01-01\nreadMins: 2\ntopic: linux\nstatus: published\n---\n\nBody\n");
  assert.deepEqual(old.sources, []);
  assert.ok(!serializeArticle(old).includes("sources"), "no empty sources key written");
});

test("import reads sources from frontmatter, bare links included", () => {
  const r = parseImport("x.md", "---\nsources:\n  - https://example.org/page\n  - title: A book\n    by: Author\n---\n# X\n\nBody\n", { topic: "linux", status: "draft", today: "2026-01-01" });
  assert.ok(r.ok, r.ok ? "" : r.error);
  if (r.ok) {
    assert.deepEqual(r.article.sources, [{ title: "https://example.org/page", url: "https://example.org/page" }, { title: "A book", by: "Author" }]);
    assert.deepEqual(r.ignored, []);
  }
});

test("citations: counted, renumbered when a source moves, dropped when it goes", () => {
  const body = `One${citation(1)}, two${citation(2)} and again${citation(1)}; three${citation(3)}.`;
  assert.deepEqual([...citeCounts(body)].sort(), [
    [1, 2],
    [2, 1],
    [3, 1],
  ]);
  assert.equal(renumberCites(body, afterRemoval(2)), `One${citation(1)}, two and again${citation(1)}; three${citation(2)}.`);
  assert.equal(renumberCites(body, afterSwap(1, 2)), `One${citation(2)}, two${citation(1)} and again${citation(2)}; three${citation(3)}.`);
  assert.equal(renumberCites("a [x](#src-9) b", (n) => n), "a [9](#src-9) b", "any link text is normalised to the number");
});

test("splice: a block gets its own paragraph, an inline insert a space before a word", () => {
  assert.deepEqual(splice("para", "IMG", "", true), { value: "para\n\nIMG\n", caret: 10 });
  assert.equal(splice("a\n", "IMG", "\nb", true).value, "a\n\nIMG\n\nb");
  assert.equal(splice("", "IMG", "", true).value, "IMG\n");
  assert.equal(splice("word", "[1](#src-1)", "next", false).value, "word[1](#src-1) next");
  assert.equal(splice("word", "[1](#src-1)", ".", false).value, "word[1](#src-1).");
});

test("images: Markdown with alt and caption; a studio URL carries its size", () => {
  assert.equal(imageMarkdown("a [b]", "/media/x.webp", 'say "hi"'), "![a \\[b\\]](/media/x.webp \"say 'hi'\")");
  assert.equal(imageMarkdown("alt", "/media/x.webp"), "![alt](/media/x.webp)");
  assert.deepEqual(mediaSize("/media/0123456789abcdef-1600x900.webp"), { width: 1600, height: 900 });
  assert.equal(mediaSize("https://elsewhere.example/0123456789abcdef-1600x900.webp"), null);
  assert.equal(mediaSize("/media/../etc-1x1.webp"), null);
});

test("download: a reader's Markdown file with absolute links and numbered sources", () => {
  const md = readerMarkdown(
    article({
      title: "Seams",
      excerpt: "On seams.",
      tags: ["sewing", "hand tools"],
      body: `Intro[1](#src-1).\n\n<!--more-->\n\n![Seam](/media/0123456789abcdef-10x10.webp "A seam")\n\n![Edge](/media/0123456789abcdef-10x10.webp#left)\n\nSee [the other](/blog/other) and [far](https://x.example/a).`,
      sources: [{ title: "Book [2e]", url: "https://example.org/b", by: "Author", note: "ch. 3" }, { title: "Talk" }],
    }),
    "https://site.example",
    "Ashfaq",
  );
  assert.ok(md.startsWith("# Seams\n"));
  assert.ok(md.includes("<https://site.example/blog/ok-slug>"));
  assert.ok(md.includes("Intro[1]."), "citation is a plain [1]");
  assert.ok(!md.includes("<!--more-->"));
  assert.ok(md.includes("](https://site.example/media/0123456789abcdef-10x10.webp \"A seam\")"));
  assert.ok(md.includes("[the other](https://site.example/blog/other)"));
  assert.ok(md.includes("[far](https://x.example/a)"));
  assert.ok(md.includes("![Edge](https://site.example/media/0123456789abcdef-10x10.webp)"), "an image's placement is dropped");
  assert.ok(md.includes("## References\n\n1. [Book \\[2e\\]](https://example.org/b) — Author. ch. 3\n2. *Talk*"));
  assert.ok(md.trimEnd().endsWith("#sewing #hand-tools"));
});

const PNG = "data:image/png;base64,iVBORw0KGgo=";
const JPG = "data:image/jpg;base64,/9j/4AAQ+/=";

test("embedded images: inline ones are found once each and swapped for their links", () => {
  const md = `# T\n\n![A train](${PNG} "Caption")\n\nText ![](${JPG}) and ![again](${PNG}).\n\n![remote](https://x.example/a.png)\n`;
  assert.deepEqual(embeddedImages(md), [
    { uri: PNG, mime: "image/png", alt: "A train" },
    { uri: JPG, mime: "image/jpeg", alt: "" },
  ]);
  const out = replaceEmbeddedImages(md, (u) => (u === PNG ? "/media/p.webp" : "/media/j.webp"));
  assert.equal(out, `# T\n\n![A train](/media/p.webp "Caption")\n\nText ![](/media/j.webp) and ![again](/media/p.webp).\n\n![remote](https://x.example/a.png)\n`);
  assert.equal(replaceEmbeddedImages(md, (u) => (u === PNG ? null : "/media/j.webp")).includes("data:"), false, "a dropped image leaves no data behind");
});

test("embedded images: Google Docs' reference style becomes inline, its definitions go", () => {
  const md = `Intro\n\n![][image1]\n\nMore ![Chart][Image2] and ![image1]\n\n[image1]: <${PNG}>\n\n[image2]: ${JPG}\n`;
  assert.deepEqual(
    embeddedImages(md).map((i) => [i.mime, i.alt]),
    [
      ["image/png", ""],
      ["image/jpeg", "Chart"],
    ],
  );
  const out = replaceEmbeddedImages(md, (u) => (u === PNG ? "/media/p.webp" : "/media/j.webp"));
  assert.equal(out.includes("data:"), false);
  assert.ok(out.includes("![](/media/p.webp)") && out.includes("![Chart](/media/j.webp)") && out.includes("![image1](/media/p.webp)"), out);
  assert.equal(replaceEmbeddedImages("![x][nope]\n\n[nope]: https://a.example/i.png\n", () => "/z"), "![x][nope]\n\n[nope]: https://a.example/i.png\n", "ordinary references are left alone");
});

test("import refuses images still embedded as data", () => {
  for (const body of [`![a](${PNG})`, `![a][i]\n\n[i]: <${PNG}>`]) {
    const r = parseImport("x.md", `# X\n\n${body}\n`, { topic: "linux", status: "draft", today: "2026-01-01" });
    assert.equal(r.ok, false, body);
  }
  assert.ok(parseImport("x.md", "# X\n\nThe `data:image/png` prefix, in prose.\n", { topic: "linux", status: "draft", today: "2026-01-01" }).ok);
});
