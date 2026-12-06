import { formatDate } from "./format.ts";
import { fullBody } from "./quickread.ts";
import { TOPIC_LABEL } from "./topics.ts";
import type { Article } from "./types";

/* An article as a Markdown file a reader can keep: title, byline, the full
   body and its numbered references. Site links become absolute, so images and
   cross-links still work away from the site; citations become plain [n], and
   an image's placement (#left, #wide …) is dropped: elsewhere it means nothing. */

const escLink = (t: string) => t.replace(/([[\]\\])/g, "\\$1");

export function readerMarkdown(a: Article, origin: string, author: string): string {
  const site = origin.replace(/\/$/, "");
  const body = fullBody(a.body)
    .replace(/\[[^\]\n]*\]\(#src-(\d{1,3})\)/g, "[$1]")
    .replace(/\]\((\/(?!\/)[^\s)]*)/g, (_, path: string) => `](${site}${path}`)
    .replace(/(!\[[^\]\n]*\]\([^\s)#]+)#(?:wide|left|right|small)(?=[\s)])/g, "$1");

  const out = [`# ${a.title}`, "", `*${author} · ${TOPIC_LABEL[a.topic]} · ${formatDate(a.date)} · ${a.readMins} min read*  `, `<${site}/blog/${a.slug}>`];
  if (a.excerpt) out.push("", `> ${a.excerpt}`);
  out.push("", body);
  if (a.sources.length) {
    out.push("", "## References", "");
    a.sources.forEach((s, i) => {
      const title = s.url ? `[${escLink(s.title)}](${s.url})` : `*${s.title}*`;
      const rest = [s.by, s.note].filter(Boolean).join(". ");
      out.push(`${i + 1}. ${title}${rest ? ` — ${rest}` : ""}`);
    });
  }
  if (a.tags.length) out.push("", "---", "", a.tags.map((t) => `#${t.replace(/ /g, "-")}`).join(" "));
  return out.join("\n") + "\n";
}
