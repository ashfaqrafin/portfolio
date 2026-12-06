/* Citations and inserted snippets in an article body. A citation is a Markdown
   link to `#src-<n>`, n counting the article's sources from 1; the renderer
   draws it as a superscript [n] (app/components/threadboard/Markdown.tsx). */

const CITE_RE = /\[([^\]\n]*)\]\(#src-(\d{1,3})\)/g;

export const citation = (n: number) => `[${n}](#src-${n})`;

/** how many times the body cites each source number */
export function citeCounts(body: string): Map<number, number> {
  const counts = new Map<number, number>();
  for (const m of body.matchAll(CITE_RE)) counts.set(Number(m[2]), (counts.get(Number(m[2])) ?? 0) + 1);
  return counts;
}

/** renumber every citation; `to` returns the new number, or null to drop the citation */
export function renumberCites(body: string, to: (n: number) => number | null): string {
  return body.replace(CITE_RE, (_m, _t, n: string) => {
    const k = to(Number(n));
    return k === null ? "" : citation(k);
  });
}

/** after removing source `removed` (1-based): later ones move up, its citations go */
export const afterRemoval = (removed: number) => (n: number) => (n < removed ? n : n === removed ? null : n - 1);
/** after swapping sources a and b (1-based) */
export const afterSwap = (a: number, b: number) => (n: number) => (n === a ? b : n === b ? a : n);

const escAlt = (t: string) => t.replace(/[[\]\\]/g, "\\$&");

/** `![alt](url)`, or `![alt](url "caption")` */
export function imageMarkdown(alt: string, url: string, caption?: string) {
  const cap = caption?.trim() ? ` "${caption.trim().replace(/"/g, "'")}"` : "";
  return `![${escAlt(alt.trim())}](${url}${cap})`;
}

/** put `text` between `before` and `after`; a block gets a blank line on each
    side so it stands as its own paragraph. Returns the new text and where the
    caret goes (just after the insertion). */
export function splice(before: string, text: string, after: string, block: boolean): { value: string; caret: number } {
  let t = text;
  if (block) {
    const pre = before === "" || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
    const post = after === "" ? "\n" : after.startsWith("\n\n") ? "" : after.startsWith("\n") ? "\n" : "\n\n";
    t = pre + text + post;
  } else if (/\S$/.test(before) && !/^[\s.,;:!?)]/.test(after) && after !== "") {
    t = text + " ";
  }
  return { value: before + t + after, caret: before.length + t.length };
}
