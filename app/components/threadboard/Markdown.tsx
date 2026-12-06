import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { mediaSize } from "@/lib/assets/limits";
import { splitLayout } from "@/lib/blog/figures";
import type { Source } from "@/lib/blog/types";
import "./markdown.css";

/* Server-rendered Markdown. Raw HTML is skipped (never parsed into elements) and
   react-markdown's default URL transform strips javascript:, data: and other
   unsafe schemes. Never swap this for MDX: MDX executes code.

   Two additions for articles:
   - A link to `#src-<n>` is a citation, drawn as a superscript [n] pointing at
     the article's numbered references; hovering it names the reference.
   - An image is a figure, captioned by its title (`![alt](src "caption")`) and
     placed by its link's fragment (#wide, #left, #right, #small; lib/blog/figures).
     Images that share a paragraph sit side by side (markdown.css). */

type HNode = { type: string; tagName?: string; properties?: Record<string, unknown>; children?: HNode[] };

/** give each citation an id, so the reference list can link back to where it's cited:
    cite-<n> for the first, cite-<n>-2, cite-<n>-3 … after it */
function rehypeCiteAnchors() {
  return (tree: HNode) => {
    const seen = new Map<string, number>();
    const walk = (node: HNode) => {
      const m = node.tagName === "a" ? /^#src-(\d{1,3})$/.exec(String(node.properties?.href ?? "")) : null;
      if (m) {
        const k = (seen.get(m[1]) ?? 0) + 1;
        seen.set(m[1], k);
        node.properties = { ...node.properties, id: k === 1 ? `cite-${m[1]}` : `cite-${m[1]}-${k}` };
      }
      node.children?.forEach(walk);
    };
    walk(tree);
  };
}

export const referenceLabel = (s: Source) => (s.by ? `${s.title} (${s.by})` : s.title);

function componentsFor(references: readonly Source[] | undefined, citeHref: string): Components {
  return {
    a({ href, children, id }) {
      const cite = typeof href === "string" ? /^#src-(\d{1,3})$/.exec(href) : null;
      if (cite) {
        const ref = references?.[Number(cite[1]) - 1];
        return (
          <sup className="md-cite">
            <a href={`${citeHref}${href}`} id={id} aria-label={`Reference ${cite[1]}`} title={ref ? referenceLabel(ref) : undefined}>
              [{cite[1]}]
            </a>
          </sup>
        );
      }
      const external = typeof href === "string" && /^https?:\/\//i.test(href);
      return external ? (
        <a href={href} rel="noopener noreferrer nofollow" target="_blank">
          {children}
        </a>
      ) : (
        <a href={href}>{children}</a>
      );
    },
    pre({ node, children }) {
      const code = node?.children?.[0];
      const cls = code && code.type === "element" ? code.properties?.className : undefined;
      const lang = Array.isArray(cls) ? String(cls.find((c) => String(c).startsWith("language-")) ?? "").slice(9) : "";
      return (
        <figure className="md-code" data-lang={lang || undefined}>
          <figcaption aria-hidden="true">
            <span className="md-dots" />
            {lang || "text"}
          </figcaption>
          <pre>{children}</pre>
        </figure>
      );
    },
    table({ children }) {
      return (
        <div className="md-table">
          <table>{children}</table>
        </div>
      );
    },
    img({ src, alt, title }) {
      if (typeof src !== "string" || !src) return null;
      const { url, layout } = splitLayout(src);
      // a studio upload carries its pixel size in its URL: reserve the space before it loads
      const size = mediaSize(url);
      return (
        <span className="md-fig" data-layout={layout || undefined}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={alt ?? ""} loading="lazy" decoding="async" {...(size ?? {})} />
          {title && <span className="md-figcap">{title}</span>}
        </span>
      );
    },
  };
}

const plain = componentsFor(undefined, "");

export default function Markdown({
  source,
  className = "md",
  references,
  citeHref = "",
  anchors = false,
}: {
  source: string;
  className?: string;
  /** the article's references, to name each one when its [n] is hovered */
  references?: readonly Source[];
  /** where the references are, when not on this page: "/blog/<slug>" from the quick read */
  citeHref?: string;
  /** give citations ids for the reference list's links back; once per page */
  anchors?: boolean;
}) {
  return (
    <div className={className}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={anchors ? [rehypeCiteAnchors] : []}
        skipHtml
        components={references || citeHref ? componentsFor(references, citeHref) : plain}
      >
        {source}
      </ReactMarkdown>
    </div>
  );
}
