import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { mediaSize } from "@/lib/assets/limits";
import "./markdown.css";

/* Server-rendered Markdown. Raw HTML is skipped (never parsed into elements) and
   react-markdown's default URL transform strips javascript:, data: and other
   unsafe schemes. Never swap this for MDX: MDX executes code.

   Two additions for articles: a link to `#src-<n>` is a citation, drawn as a
   superscript [n] pointing at the article's numbered sources; and an image is
   a figure, captioned by its title (`![alt](src "caption")`). Images that
   share a paragraph sit side by side (markdown.css). */

const components: Components = {
  a({ href, children }) {
    const cite = typeof href === "string" ? /^#src-(\d{1,3})$/.exec(href) : null;
    if (cite) {
      return (
        <sup className="md-cite">
          <a href={href} aria-label={`Source ${cite[1]}`}>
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
    // a studio upload carries its pixel size in its URL: reserve the space before it loads
    const size = mediaSize(src);
    return (
      <span className="md-fig">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt ?? ""} loading="lazy" decoding="async" {...(size ?? {})} />
        {title && <span className="md-figcap">{title}</span>}
      </span>
    );
  },
};

export default function Markdown({ source, className = "md" }: { source: string; className?: string }) {
  return (
    <div className={className}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml components={components}>
        {source}
      </ReactMarkdown>
    </div>
  );
}
