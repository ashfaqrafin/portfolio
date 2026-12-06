import type { Source } from "@/lib/blog/types";
import "./sources.css";

/* An article's sources, numbered as the body cites them: [n](#src-n) jumps to
   item n. Plain markup, so the article page (server) and the studio preview
   (client) draw the same list. */

export function sourceHost(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export default function SourceList({ sources, className = "" }: { sources: Source[]; className?: string }) {
  if (!sources.length) return null;
  return (
    <section className={`srcs ${className}`.trim()} aria-labelledby="srcs-h">
      <h2 id="srcs-h">Sources</h2>
      <ol role="list">
        {sources.map((s, i) => {
          const host = s.url ? sourceHost(s.url) : "";
          return (
            <li key={i} id={`src-${i + 1}`}>
              <span className="srcs-n" aria-hidden="true">
                [{i + 1}]
              </span>
              <span className="srcs-body">
                {s.url ? (
                  <a className="srcs-t" href={s.url} rel="noopener noreferrer nofollow" target="_blank">
                    {s.title}
                  </a>
                ) : (
                  <cite className="srcs-t">{s.title}</cite>
                )}
                {(s.by || host) && (
                  <span className="srcs-by">
                    {s.by}
                    {host && (
                      <span className="srcs-host">
                        {s.by ? " · " : ""}
                        {host}
                      </span>
                    )}
                  </span>
                )}
                {s.note && <span className="srcs-note">{s.note}</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
