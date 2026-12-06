import { imageMarkdown } from "./cites.ts";

/* An image in an article is a figure with a place on the page, written in its
   link so the Markdown stays portable: `![alt](/media/<id>.webp#right "caption")`.
   No fragment is the plain column width. The renderer (threadboard/Markdown.tsx)
   strips the fragment and sets data-layout; markdown.css does the rest. */

export const LAYOUTS = ["", "wide", "left", "right", "small"] as const;
export type Layout = (typeof LAYOUTS)[number];

export const LAYOUT_LABEL: Record<Layout, string> = {
  "": "Column width",
  wide: "Wide",
  left: "Left, text wraps",
  right: "Right, text wraps",
  small: "Small",
};

const FRAG = /#(wide|left|right|small)$/;

export function splitLayout(src: string): { url: string; layout: Layout } {
  const m = FRAG.exec(src);
  return m ? { url: src.slice(0, m.index), layout: m[1] as Layout } : { url: src, layout: "" };
}

export const withLayout = (url: string, layout: Layout) => (layout ? `${splitLayout(url).url}#${layout}` : splitLayout(url).url);

export type Figure = { alt: string; url: string; layout: Layout; caption: string };

const IMG = /!\[((?:[^\]\\\n]|\\.)*)\]\(\s*<?([^\s)<>]+)>?(?:\s+"([^"\n]*)")?\s*\)/g;

/** the figures of a block that is nothing but images (one, or a row side by side); null otherwise */
export function figuresOf(block: string): Figure[] | null {
  const figs: Figure[] = [];
  const rest = block.replace(IMG, (_m, alt: string, src: string, cap?: string) => {
    const { url, layout } = splitLayout(src);
    figs.push({ alt: alt.replace(/\\([[\]\\])/g, "$1"), url, layout, caption: cap ?? "" });
    return "";
  });
  return figs.length && !rest.trim() ? figs : null;
}

export const figureMarkdown = (f: Figure) => imageMarkdown(f.alt, withLayout(f.url, f.layout), f.caption);

/** figures in one paragraph sit side by side */
export const figuresBlock = (figs: Figure[]) => figs.map(figureMarkdown).join("\n");
