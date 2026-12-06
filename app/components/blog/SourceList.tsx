import type { Source } from "@/lib/blog/types";
import "./sources.css";

/* An article's references, numbered as a paper numbers them: the text carries
   only [n] (a link to #src-n), and the list holds what each number points at.
   Plain markup, so the article page (server) and the studio preview (client)
   draw the same list. */

/** a link as it reads on paper: no scheme, no trailing slash */
const shownUrl = (url: string) => url.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
const letter = (k: number) => String.fromCharCode(96 + k);
const ENDS = /[.!?…]["'”’)]*$/;
const stop = (s: string) => (ENDS.test(s) ? s : `${s}.`);

export default function SourceList({
  sources,
  className = "",
  cited,
}: {
  sources: readonly Source[];
  className?: string;
  /** how often the text cites each number; with it, each reference links back to its citations */
  cited?: ReadonlyMap<number, number>;
}) {
  if (!sources.length) return null;
  return (
    <section className={`srcs ${className}`.trim()} aria-labelledby="srcs-h">
      <div className="srcs-col">
        <h2 id="srcs-h">References</h2>
        <ol role="list">
          {sources.map((s, i) => {
            const n = i + 1;
            const times = Math.min(cited?.get(n) ?? 0, 26);
            return (
              <li key={i} id={`src-${n}`}>
                <span className="srcs-n" aria-hidden="true">
                  [{n}]
                </span>
                <span className="srcs-body">
                  {/* Title. Publisher. Note. ↑ */}
                  <span className="srcs-entry">
                    {s.url ? (
                      <a className="srcs-t" href={s.url} rel="noopener noreferrer nofollow" target="_blank">
                        {s.title}
                      </a>
                    ) : (
                      <cite className="srcs-t">{s.title}</cite>
                    )}
                    {(s.by || s.note) && !ENDS.test(s.title) && "."}
                    {s.by && <span className="srcs-by"> {stop(s.by)}</span>}
                    {s.note && <span className="srcs-note"> {stop(s.note)}</span>}
                    {times > 0 && (
                      <span className="srcs-back">
                        {times === 1 ? (
                          <a href={`#cite-${n}`} aria-label={`Back to where [${n}] is cited`}>
                            &uarr;
                          </a>
                        ) : (
                          <>
                            <span aria-hidden="true">&uarr;</span>
                            {Array.from({ length: times }, (_, k) => (
                              <a key={k} href={k ? `#cite-${n}-${k + 1}` : `#cite-${n}`} aria-label={`Back to citation ${k + 1} of [${n}]`}>
                                {letter(k + 1)}
                              </a>
                            ))}
                          </>
                        )}
                      </span>
                    )}
                  </span>
                  {s.url && (
                    // the title is the link; this is the same link, spelled out as a paper prints it
                    <a className="srcs-url" href={s.url} rel="noopener noreferrer nofollow" target="_blank" tabIndex={-1} aria-hidden="true">
                      {shownUrl(s.url)}
                    </a>
                  )}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
