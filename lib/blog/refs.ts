import { citation, renumberCites } from "./cites.ts";
import type { Source } from "./types";

/* References, the way a paper keeps them: the text carries only numbers, [n],
   and the links live in the numbered list (the article's `sources`). Used by
   the importer, the editor's "Move links into references" and the save action:

   - numberByCitation: numbers references in the order the text first cites
     them. References the text doesn't cite keep their order after those it does.
   - takeReferenceList: a closing "Sources", "References", "Further reading"
     (and the like) section that lists links leaves the text and becomes
     references.
   - linksToCitations: a link in the text keeps its words, gives its address
     to the reference list, and gains a [n] pointing there. */

const CITE_RE = /\[[^\]\n]*\]\(#src-(\d{1,3})\)/g;

/** reorder `items` (the references, in any shape) by first citation and renumber the text to match */
export function numberByCitation<T>(body: string, items: readonly T[]): { body: string; items: T[] } {
  const first: number[] = [];
  for (const m of body.matchAll(CITE_RE)) {
    const n = Number(m[1]);
    if (n >= 1 && n <= items.length && !first.includes(n)) first.push(n);
  }
  const order = [...first, ...items.map((_, i) => i + 1).filter((n) => !first.includes(n))];
  if (order.every((n, i) => n === i + 1)) return { body, items: [...items] };
  const to = new Map(order.map((old, i) => [old, i + 1]));
  return { body: renumberCites(body, (n) => to.get(n) ?? n), items: order.map((n) => items[n - 1]) };
}

const LIST_HEAD =
  /^(#{1,6})[ \t]+(?:sources|references|reference list|further reading|reading list|bibliography|works cited|citations|notes and sources|links)\b[^\n]*$/gim;
const ITEM = /^[ \t]*(?:[-*+]|\d{1,3}[.)])[ \t]+(.+)$/;
const LINK_SRC = String.raw`\[((?:[^\]\n]|\](?!\())+)\]\((https?:\/\/[^\s)]+)(?:[ \t]+"[^"\n]*")?\)`;

const plain = (md: string) =>
  md
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/(?<!\w)__(.+?)__(?!\w)/g, "$1")
    .replace(/\*(.+?)\*/g, "$1")
    .replace(/(?<!\w)_(.+?)_(?!\w)/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\\([\\`*_{}[\]()#+\-.!])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
const clip = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);
const lead = /^[\s.,;:–—-]+/;
const isUrlText = (words: string, url: string) => {
  const w = plain(words).replace(/^<|>$/g, "");
  return /^https?:\/\//i.test(w) || w.replace(/\/+$/, "") === url.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
};
/** a link with no words of its own is named by where it goes */
const urlTitle = (url: string) => clip(url.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/+$/, ""), 200);

/** the references in one list item: "[Title](url) (Publisher)", "Author, [Title](url), Journal",
    "[Title](url) — note", several links, or plain text */
export function referencesFromItem(item: string): Source[] {
  const links = [...item.matchAll(new RegExp(LINK_SRC, "g"))];
  if (!links.length) {
    const title = plain(item);
    return title ? [{ title: clip(title, 200) }] : [];
  }
  const titled = (m: RegExpMatchArray): Source => ({ title: isUrlText(m[1], m[2]) ? urlTitle(m[2]) : clip(plain(m[1]), 200) || urlTitle(m[2]), url: m[2] });
  // "[A](u1), [B](u2) and [C](u3)": each link is its own reference
  if (links.length > 1) return links.map(titled);

  const m = links[0];
  const ref = titled(m);
  const by: string[] = [];
  const before = plain(item.slice(0, m.index)).replace(/[\s,:;–—-]+$/, "");
  if (before) by.push(before);
  const after = plain(item.slice(m.index! + m[0].length));
  let note = "";
  const paren = /^\(([^)]+)\)/.exec(after);
  if (paren) {
    by.push(paren[1].trim());
    note = after.slice(paren[0].length).replace(lead, "");
  } else if (/^,/.test(after)) {
    // ", Journal of Public Economics": where it was published
    by.push(after.replace(lead, "").replace(/\.$/, ""));
  } else {
    note = after.replace(lead, "");
  }
  const who = by.filter(Boolean).join(", ");
  if (who) ref.by = clip(who, 120);
  if (note) ref.note = clip(note, 200);
  return [ref];
}

/** take a closing reference list out of the text; nothing changes if there isn't one */
export function takeReferenceList(body: string): { body: string; refs: Source[] } {
  const heads = [...body.matchAll(LIST_HEAD)].reverse();
  for (const h of heads) {
    const level = h[1].length;
    const start = h.index!;
    const rest = body.slice(start + h[0].length);
    // only a closing section: no heading of its rank or higher after it
    if (new RegExp(`^#{1,${level}}[ \\t]`, "m").test(rest)) continue;

    const items: string[] = [];
    const kept: string[] = [];
    let open = false;
    for (const line of rest.split("\n")) {
      const item = ITEM.exec(line);
      if (item) {
        items.push(item[1]);
        open = true;
      } else if (open && /^[ \t]{2,}\S/.test(line)) {
        items[items.length - 1] += ` ${line.trim()}`; // a wrapped item
      } else {
        open = false;
        // sub-headings only grouped the list
        if (!/^#{1,6}[ \t]/.test(line)) kept.push(line);
      }
    }
    const refs = items.flatMap(referencesFromItem);
    const linked = refs.filter((r) => r.url).length;
    // a list of plain notes isn't a reference list
    if (!linked || linked * 2 < refs.length) return { body, refs: [] };
    const leftover = kept.join("\n").trim();
    return { body: `${body.slice(0, start).trimEnd()}${leftover ? `\n\n${leftover}` : ""}\n`, refs };
  }
  return { body, refs: [] };
}

const sameUrl = (a: string, b: string) => a.replace(/\/+$/, "") === b.replace(/\/+$/, "");

/** add references, skipping any whose link is already listed */
export function mergeReferences<T extends Source>(existing: readonly T[], add: readonly Source[]): (T | Source)[] {
  const out: (T | Source)[] = [...existing];
  for (const r of add) if (!r.url || !out.some((o) => o.url && sameUrl(o.url, r.url!))) out.push(r);
  return out;
}

/* fenced and inline code keep their links exactly as written */
const CODE = /(^(?:```|~~~)[^\n]*\n[\s\S]*?^(?:```|~~~)[ \t]*$|`[^`\n]+`)/m;
const DEFINITION = /^[ \t]{0,3}\[[^\]\n]+\]:/;
/** a link, an <autolink>, or a bare address after a space; one pass, so numbers follow the text */
const ANY_LINK = new RegExp(
  String.raw`(?<!!)${LINK_SRC}|<(https?:\/\/[^\s<>]+)>|(^|[ \t])(https?:\/\/[^\s<>()[\]]*[^\s<>()[\].,:;!?'"*_])`,
  "g",
);

/** every http(s) link in the text becomes its words plus [n]; a bare address becomes just [n] */
export function linksToCitations<T extends Source>(body: string, refs: readonly T[]): { body: string; refs: (T | Source)[]; moved: number } {
  const out: (T | Source)[] = [...refs];
  let moved = 0;
  const cite = (url: string, title: string) => {
    moved++;
    let i = out.findIndex((r) => r.url && sameUrl(r.url, url));
    if (i < 0) i = out.push({ title, url }) - 1;
    return citation(i + 1);
  };
  const line = (l: string) =>
    DEFINITION.test(l)
      ? l
      : l.replace(ANY_LINK, (_m, words?: string, url?: string, auto?: string, pre?: string, bare?: string) => {
          if (url) return isUrlText(words!, url) ? cite(url, urlTitle(url)) : `${words}${cite(url, clip(plain(words!), 200) || urlTitle(url))}`;
          if (auto) return cite(auto, urlTitle(auto));
          return `${pre}${cite(bare!, urlTitle(bare!))}`;
        });
  const text = body
    .split(CODE)
    .map((part, i) => (i % 2 ? part : part.split("\n").map(line).join("\n")))
    .join("");
  return { body: text, refs: out, moved };
}

/** the whole tidy-up: the closing list and the links in the text become numbered references */
export function smartReferences<T extends Source>(body: string, refs: readonly T[]): { body: string; refs: (T | Source)[]; moved: number } {
  const listed = takeReferenceList(body);
  const merged = mergeReferences(refs, listed.refs);
  const linked = linksToCitations(listed.body, merged);
  const numbered = numberByCitation(linked.body, linked.refs);
  return { body: numbered.body, refs: numbered.items, moved: listed.refs.length + linked.moved };
}
