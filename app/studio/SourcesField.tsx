"use client";

import { useMemo } from "react";
import { citeCounts } from "@/lib/blog/cites";
import { SOURCES_MAX } from "@/lib/blog/schema";

/* The article's sources, as rows of plain inputs: the save action reads them
   back in order (source-title, source-url, source-by, source-note). A source's
   number is its place in the list; the body cites it as [n](#src-n), and the
   editor renumbers those citations when a source moves or goes. */

export type SourceRow = { key: number; title: string; url: string; by: string; note: string };

export default function SourcesField({
  rows,
  body,
  errors,
  onChange,
  onCite,
  onRemove,
  onSwap,
  onAdd,
}: {
  rows: SourceRow[];
  body: string;
  errors?: string[];
  onChange: (key: number, patch: Partial<SourceRow>) => void;
  onCite: (n: number) => void;
  onRemove: (n: number) => void;
  onSwap: (a: number, b: number) => void;
  onAdd: () => void;
}) {
  const counts = useMemo(() => citeCounts(body), [body]);
  const dangling = [...counts.keys()].filter((n) => n < 1 || n > rows.length).sort((a, b) => a - b);

  return (
    <fieldset className="st-field st-sources" data-invalid={errors?.length ? "" : undefined} data-testid="sources">
      <legend className="st-tabs-label">Sources</legend>
      <p className="st-hint">
        Where the piece&rsquo;s facts and quotes come from. They&rsquo;re listed, numbered, under the article. Put the caret in the text and press{" "}
        <strong>cite</strong> to add a <code>[n]</code> that jumps to the source.
      </p>
      {rows.length > 0 && (
        <ol className="st-src-list">
          {rows.map((r, i) => {
            const n = i + 1;
            const cited = counts.get(n) ?? 0;
            return (
              <li key={r.key} className="st-src" data-testid="source-row">
                <span className="st-src-n" aria-hidden="true">
                  [{n}]
                </span>
                <div className="st-src-fields">
                  <input
                    name="source-title"
                    value={r.title}
                    onChange={(e) => onChange(r.key, { title: e.target.value })}
                    maxLength={200}
                    placeholder="Title"
                    aria-label={`Source ${n}: title`}
                    className="st-input st-src-title"
                  />
                  <input
                    name="source-url"
                    type="url"
                    inputMode="url"
                    value={r.url}
                    onChange={(e) => onChange(r.key, { url: e.target.value })}
                    maxLength={2000}
                    placeholder="https://… (optional)"
                    aria-label={`Source ${n}: link`}
                    className="st-input st-mono"
                  />
                  <input
                    name="source-by"
                    value={r.by}
                    onChange={(e) => onChange(r.key, { by: e.target.value })}
                    maxLength={120}
                    placeholder="Author or publisher (optional)"
                    aria-label={`Source ${n}: author or publisher`}
                    className="st-input"
                  />
                  <input
                    name="source-note"
                    value={r.note}
                    onChange={(e) => onChange(r.key, { note: e.target.value })}
                    maxLength={200}
                    placeholder="Note, e.g. chapter 3, p. 41 (optional)"
                    aria-label={`Source ${n}: note`}
                    className="st-input"
                  />
                </div>
                <div className="st-src-actions">
                  <button type="button" className="st-chip st-chip-strong" onClick={() => onCite(n)} title="Insert [n] at the caret in the body">
                    cite
                  </button>
                  <span className="st-src-count">{cited ? `cited ${cited}×` : "not cited"}</span>
                  <span className="st-src-move">
                    <button type="button" className="st-chip" onClick={() => onSwap(n - 1, n)} disabled={n === 1} aria-label={`Move source ${n} up`}>
                      &uarr;
                    </button>
                    <button type="button" className="st-chip" onClick={() => onSwap(n, n + 1)} disabled={n === rows.length} aria-label={`Move source ${n} down`}>
                      &darr;
                    </button>
                    <button type="button" className="st-chip st-chip-danger" onClick={() => onRemove(n)} aria-label={`Remove source ${n}`}>
                      &times;
                    </button>
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <div className="st-src-foot">
        <button type="button" className="st-link" onClick={onAdd} disabled={rows.length >= SOURCES_MAX}>
          + Add a source
        </button>
        <span className="st-hint">
          {rows.length}/{SOURCES_MAX} &middot; removing a source also removes its citations; moving one renumbers them
        </span>
      </div>
      {dangling.length > 0 && (
        <p className="st-err">
          The text cites {dangling.map((n) => `[${n}]`).join(", ")}, but there {dangling.length === 1 ? "is" : "are"} no such source{dangling.length === 1 ? "" : "s"}.
        </p>
      )}
      {errors?.map((e) => (
        <p key={e} className="st-err">
          {e}
        </p>
      ))}
    </fieldset>
  );
}
