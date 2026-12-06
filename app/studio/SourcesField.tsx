"use client";

import { useMemo, useState } from "react";
import { citeCounts } from "@/lib/blog/cites";
import { SOURCES_MAX } from "@/lib/blog/schema";

/* The article's references, as rows of plain inputs: the save action reads
   them back in order (source-title, source-url, source-by, source-note). The
   text cites a reference as [n](#src-n), and they're numbered as a paper
   numbers them, in the order the text first cites them: citing renumbers at
   once, and saving settles any numbers typed by hand. Each row folds to one
   line; its inputs are submitted folded or not. */

export type SourceRow = { key: number; title: string; url: string; by: string; note: string };

const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};

export default function SourcesField({
  rows,
  body,
  errors,
  note,
  onChange,
  onCite,
  onRemove,
  onAdd,
  onMoveLinks,
}: {
  rows: SourceRow[];
  body: string;
  errors?: string[];
  /** what "Move links into references" just did */
  note?: string | null;
  onChange: (key: number, patch: Partial<SourceRow>) => void;
  onCite: (n: number) => void;
  onRemove: (n: number) => void;
  /** adds an empty row and returns its key */
  onAdd: () => number;
  onMoveLinks: () => void;
}) {
  const counts = useMemo(() => citeCounts(body), [body]);
  const dangling = [...counts.keys()].filter((n) => n < 1 || n > rows.length).sort((a, b) => a - b);
  const uncited = rows.filter((_, i) => !counts.has(i + 1)).length;

  // a row is open when opened by hand, just added, empty, or one the last save had a problem with
  const [toggled, setToggled] = useState<ReadonlyMap<number, boolean>>(() => new Map());
  const bad = useMemo(() => new Set((errors ?? []).map((e) => Number(/^Reference (\d+)/.exec(e)?.[1])).filter((n) => n > 0)), [errors]);
  const isOpen = (r: SourceRow, n: number) => toggled.get(r.key) ?? (bad.has(n) || (!r.title && !r.url));
  const toggle = (key: number, on: boolean) => setToggled((t) => (t.get(key) === on ? t : new Map(t).set(key, on)));

  return (
    <fieldset className="st-field st-sources" data-invalid={errors?.length ? "" : undefined} data-testid="sources">
      <legend className="st-tabs-label">References</legend>
      <p className="st-hint">
        Numbered like a paper&rsquo;s: the text shows only <code>[n]</code>, and the links are listed on their own under the article, in the order the
        text first cites them. Put the caret in the text and press <strong>cite</strong>.
      </p>
      <div className="st-src-tools">
        <button type="button" className="st-btn" onClick={onMoveLinks} data-testid="move-links">
          Move links into references
        </button>
        <span className="st-hint">
          Links in the text become <code>[n]</code>, and a closing &ldquo;Sources&rdquo; or &ldquo;Further reading&rdquo; list becomes references.
        </span>
      </div>
      {note && (
        <p className="st-ok" role="status" data-testid="move-links-note">
          {note}
        </p>
      )}
      {rows.length > 0 && (
        <ol className="st-src-list">
          {rows.map((r, i) => {
            const n = i + 1;
            const cited = counts.get(n) ?? 0;
            const where = r.url ? host(r.url) : "";
            return (
              <li key={r.key} className="st-src" data-testid="source-row" data-cited={cited ? "" : undefined}>
                <span className="st-src-n" aria-hidden="true">
                  [{n}]
                </span>
                <details className="st-src-d" open={isOpen(r, n)} onToggle={(e) => toggle(r.key, e.currentTarget.open)}>
                  <summary>
                    <span className="st-src-sum">{r.title || r.url || "New reference"}</span>
                    {(r.by || where) && <span className="st-src-sub">{[r.by, where].filter(Boolean).join(" · ")}</span>}
                  </summary>
                  <div className="st-src-fields">
                    <input
                      name="source-title"
                      value={r.title}
                      onChange={(e) => onChange(r.key, { title: e.target.value })}
                      maxLength={200}
                      placeholder="Title"
                      aria-label={`Reference ${n}: title`}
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
                      aria-label={`Reference ${n}: link`}
                      className="st-input st-mono"
                    />
                    <input
                      name="source-by"
                      value={r.by}
                      onChange={(e) => onChange(r.key, { by: e.target.value })}
                      maxLength={120}
                      placeholder="Author or publisher (optional)"
                      aria-label={`Reference ${n}: author or publisher`}
                      className="st-input"
                    />
                    <input
                      name="source-note"
                      value={r.note}
                      onChange={(e) => onChange(r.key, { note: e.target.value })}
                      maxLength={200}
                      placeholder="Note, e.g. chapter 3, p. 41 (optional)"
                      aria-label={`Reference ${n}: note`}
                      className="st-input"
                    />
                  </div>
                </details>
                <div className="st-src-actions">
                  <button type="button" className="st-chip st-chip-strong" onClick={() => onCite(n)} title="Insert [n] at the caret in the text">
                    cite
                  </button>
                  <span className="st-src-count">{cited ? `cited ${cited}×` : "not cited"}</span>
                  <button type="button" className="st-chip st-chip-danger" onClick={() => onRemove(n)} aria-label={`Remove reference ${n}`}>
                    &times;
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <div className="st-src-foot">
        <button type="button" className="st-link" onClick={() => toggle(onAdd(), true)} disabled={rows.length >= SOURCES_MAX}>
          + Add a reference
        </button>
        <span className="st-hint">
          {rows.length}/{SOURCES_MAX}
          {uncited > 0 && rows.length > 0 ? ` · ${uncited} not cited yet (listed after the cited ones)` : ""} &middot; removing one also removes its [n]
        </span>
      </div>
      {dangling.length > 0 && (
        <p className="st-err">
          The text cites {dangling.map((n) => `[${n}]`).join(", ")}, but there {dangling.length === 1 ? "is" : "are"} no such reference
          {dangling.length === 1 ? "" : "s"}.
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
