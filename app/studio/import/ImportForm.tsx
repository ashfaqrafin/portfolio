"use client";

import Link from "next/link";
import { startTransition, useActionState, useRef, useState, type DragEvent, type FormEvent } from "react";
import { embeddedImages, replaceEmbeddedImages } from "@/lib/blog/embedded";
import { IMPORT_MAX_BYTES, IMPORT_MAX_FILES } from "@/lib/blog/import-limits";
import { TOPIC_LABEL, TOPICS } from "@/lib/blog/topics";
import { importArticles, type ImportState } from "../actions";
import { dataUriFile, UploadError, uploadImage } from "../upload";

// server actions accept at most 1 MB per request (Next's default); the text sent stays under it
const MAX_TOTAL = 950_000;
/* A file as chosen may be mostly pictures: images embedded in it (base64
   data: URIs, as Google Docs and others export them) are uploaded to the
   image shelf one at a time first, and only the text is sent to the import
   action. So the 200 KB limit is on the text; this one is on the file. */
const MAX_FILE = 25_000_000;
const isMd = (f: File) => /\.(md|markdown)$/i.test(f.name);

const EXAMPLE = `---
title: "Ricing my dotfiles, part 3"
excerpt: "One line for the pin preview."
date: 2026-11-02
topic: linux            # tailoring | fashion | unified | linux | economics | geopolitics
tags: [dotfiles, terminal]
status: draft           # or published
connectsTo:
  - slug: ricing-my-dotfiles-part-2-automate-everything
    kind: series        # or builds-on
    note: part 3
---

The first two paragraphs (or everything before <!--more-->) become the quick read.`;

export default function ImportForm() {
  const [state, action, pending] = useActionState<ImportState, FormData>(importArticles, null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [drag, setDrag] = useState(false);
  /** what's happening before the action runs: images going up */
  const [busy, setBusy] = useState<string | null>(null);
  const [prepError, setPrepError] = useState<string | null>(null);
  /** file name → how many embedded images went to the shelf */
  const [moved, setMoved] = useState<Record<string, number>>({});

  const problem =
    files.length > IMPORT_MAX_FILES
      ? `At most ${IMPORT_MAX_FILES} files at a time.`
      : files.some((f) => f.size > MAX_FILE)
        ? "Each file must be under 25 MB."
        : null;

  const pick = (list: FileList | null) => {
    setFiles(list ? [...list] : []);
    setPrepError(null);
  };

  /** upload each file's embedded images, swap in their links, then import the text */
  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy || pending) return;
    const fd = new FormData(e.currentTarget);
    fd.delete("files");
    setPrepError(null);
    const movedNow: Record<string, number> = {};
    let total = 0;
    try {
      for (const f of files) {
        if (!isMd(f)) {
          fd.append("files", f); // the action says why it's refused
          continue;
        }
        const text = await f.text();
        const imgs = embeddedImages(text);
        let out = text;
        if (imgs.length) {
          const base = f.name.replace(/\.(md|markdown)$/i, "");
          const urls = new Map<string, string>();
          for (const [i, img] of imgs.entries()) {
            setBusy(`${f.name}: image ${i + 1} of ${imgs.length}…`);
            try {
              const a = await uploadImage(dataUriFile(img.uri, img.mime, img.alt.slice(0, 80) || `${base} ${i + 1}`));
              urls.set(img.uri, a.url);
            } catch (err) {
              throw new Error(`${f.name}, image ${i + 1} of ${imgs.length}: ${err instanceof UploadError ? err.reason : (err as Error).message}`);
            }
          }
          out = replaceEmbeddedImages(text, (uri) => urls.get(uri) ?? null);
          movedNow[f.name] = imgs.length;
        }
        const file = new File([out], f.name, { type: "text/markdown" });
        if (file.size > IMPORT_MAX_BYTES) {
          throw new Error(`${f.name}: even without its images, the text is over 200 KB (an article is at most 100,000 characters).`);
        }
        total += file.size;
        fd.append("files", file);
      }
      if (total > MAX_TOTAL) throw new Error("Together the files’ text must stay under about 1 MB. Import them in smaller groups.");
    } catch (err) {
      // images already uploaded stay on the shelf; importing again reuses them
      setPrepError(`${(err as Error).message} Nothing was imported.`);
      setBusy(null);
      return;
    }
    setBusy(null);
    setMoved(movedNow);
    startTransition(() => action(fd));
  };
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDrag(false);
    const dt = e.dataTransfer.files;
    if (inputRef.current && dt.length) {
      inputRef.current.files = dt;
      pick(dt);
    }
  };

  return (
    <div className="st-import">
      <form action={action} onSubmit={onSubmit} className="st-import-form">
        <label
          className="st-drop"
          data-drag={drag ? "" : undefined}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={onDrop}
        >
          <input
            ref={inputRef}
            type="file"
            name="files"
            accept=".md,.markdown,text/markdown"
            multiple
            onChange={(e) => pick(e.target.files)}
            className="st-drop-input"
          />
          <span className="st-drop-title">Drop .md files here, or click to choose</span>
          <span className="st-hint">
            up to {IMPORT_MAX_FILES} files &middot; images inside them go to the image shelf &middot; frontmatter optional
          </span>
          {files.length > 0 && (
            <ul className="st-drop-list">
              {files.map((f) => (
                <li key={f.name + f.size}>
                  {f.name} <span>{Math.ceil(f.size / 1024)} KB</span>
                </li>
              ))}
            </ul>
          )}
        </label>

        <div className="st-row st-row-3">
          <div className="st-field">
            <label htmlFor="imp-topic">Topic when a file has none</label>
            <select id="imp-topic" name="topic" defaultValue="unified" className="st-input">
              {TOPICS.map((t) => (
                <option key={t} value={t}>
                  {TOPIC_LABEL[t]}
                </option>
              ))}
            </select>
          </div>
          <div className="st-field">
            <label htmlFor="imp-status">Status when a file has none</label>
            <select id="imp-status" name="status" defaultValue="draft" className="st-input">
              <option value="draft">Draft (review first)</option>
              <option value="published">Published</option>
            </select>
          </div>
          <div className="st-field st-check">
            <label>
              <input type="checkbox" name="overwrite" /> Replace <span className="st-hint">articles with the same slug</span>
            </label>
          </div>
        </div>

        <div className="st-field st-check">
          <label>
            <input type="checkbox" name="refs" defaultChecked data-testid="import-refs" /> Turn links into numbered references{" "}
            <span className="st-hint">
              a closing &ldquo;Sources&rdquo; or &ldquo;Further reading&rdquo; list, and links in the text, move to the article&rsquo;s reference list; the
              text keeps a [n]
            </span>
          </label>
        </div>

        {problem && (
          <p className="st-alert" role="alert">
            {problem}
          </p>
        )}
        {prepError && (
          <p className="st-alert" role="alert">
            {prepError}
          </p>
        )}
        {state?.error && !prepError && (
          <p className="st-alert" role="alert">
            {state.error}
          </p>
        )}

        <div className="st-submit">
          <button type="submit" className="st-btn st-primary" disabled={!!busy || pending || !files.length || !!problem}>
            {busy ? "Uploading images…" : pending ? "Importing…" : files.length > 1 ? `Import ${files.length} files` : "Import"}
          </button>
          {busy && (
            <span className="st-hint" role="status">
              {busy}
            </span>
          )}
          <Link className="st-link" href="/studio">
            Back to articles
          </Link>
        </div>
      </form>

      {state && state.results.length > 0 && (
        <table className="st-table st-results" aria-live="polite">
          <thead>
            <tr>
              <th scope="col">File</th>
              <th scope="col">Result</th>
              <th scope="col">
                <span className="sr-only">Links</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {state.results.map((r, i) => (
              <tr key={i} data-outcome={r.outcome} data-slug={r.slug}>
                <td>
                  <span className="st-title st-file">{r.file}</span>
                  {r.slug && <span className="st-meta">{r.slug}</span>}
                </td>
                <td>
                  <span className="st-badge" data-outcome={r.outcome}>
                    {r.outcome}
                    {r.status ? ` · ${r.status}` : ""}
                  </span>
                  {r.message && <p className="st-hint st-result-msg">{r.message}</p>}
                  {moved[r.file] > 0 && r.outcome !== "error" && (
                    <p className="st-hint st-result-msg" data-testid="moved-images">
                      {moved[r.file]} embedded image{moved[r.file] === 1 ? "" : "s"} moved to the image shelf
                    </p>
                  )}
                </td>
                <td className="st-actions">
                  {(r.outcome === "created" || r.outcome === "updated" || r.outcome === "skipped") && r.slug && (
                    <Link href={`/studio/${r.slug}`}>Edit</Link>
                  )}
                  {/* plain <a>: a <Link> to /blog/<slug> would open the quick-read popup */}
                  {r.status === "published" && r.slug && <a href={`/blog/${r.slug}`}>View</a>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <details className="st-example">
        <summary>What a file can contain</summary>
        <p className="st-hint">
          Everything above the body is optional. Without a title, the first <code># heading</code> is used; without a slug, the file name. Images
          embedded in the file (as Google Docs and others export them) are uploaded to the image shelf and linked. References can be a{" "}
          <code>sources:</code> list of links or <code>title</code>/<code>url</code>/<code>by</code>/<code>note</code> entries, or come from the
          file&rsquo;s own &ldquo;Sources&rdquo; list and links. They&rsquo;re numbered in the order the text first cites them.
        </p>
        <pre>{EXAMPLE}</pre>
      </details>
    </div>
  );
}
