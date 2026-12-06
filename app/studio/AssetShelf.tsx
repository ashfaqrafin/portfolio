"use client";

import { useId, useRef, useState } from "react";
import { ASSET_TYPES } from "@/lib/assets/limits";
import { imageMarkdown } from "@/lib/blog/cites";
import { LAYOUT_LABEL, LAYOUTS, withLayout, type Layout } from "@/lib/blog/figures";
import { SHELF_TYPE } from "./Arrange";
import { deleteImage, isImageFile, type ShelfAsset } from "./upload";

/* Images for the article: upload (or drop) them here or straight onto the
   body, then put one in the text: Insert (at the caret, or in Arrange on a
   gap you pick), or drag it to the spot. Every image uploaded in the studio
   is on the shelf, for any article; the ones this piece shows come first. */

const SHOW = 9;

const kb = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1000))} KB`);

export default function AssetShelf({
  assets,
  body,
  busy,
  error,
  onUpload,
  onInsert,
  onDeleted,
  onError,
  arranging = false,
}: {
  assets: ShelfAsset[];
  body: string;
  busy: number;
  error: string | null;
  onUpload: (files: File[]) => void;
  onInsert: (markdown: string) => void;
  onDeleted: (id: string) => void;
  onError: (message: string) => void;
  /** the body is in Arrange: Insert picks the image, and a gap places it */
  arranging?: boolean;
}) {
  const inputId = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [all, setAll] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [captions, setCaptions] = useState<Record<string, string>>({});
  const [layout, setLayout] = useState<Layout>("");

  const used = (a: ShelfAsset) => body.includes(a.id);
  const sorted = [...assets].sort((a, b) => Number(used(b)) - Number(used(a)));
  const shown = all ? sorted : sorted.slice(0, SHOW);
  const md = (a: ShelfAsset) => imageMarkdown(a.name, withLayout(a.url, layout), captions[a.id]);

  const remove = async (a: ShelfAsset) => {
    if (used(a)) {
      onError(`“${a.name}” is in this piece. Take it out of the text first.`);
      return;
    }
    if (!confirm(`Delete “${a.name}” for good? Any article that still shows it would show a broken image.`)) return;
    try {
      await deleteImage(a.id);
      onDeleted(a.id);
    } catch (err) {
      onError((err as Error).message);
    }
  };

  const copy = async (a: ShelfAsset) => {
    try {
      await navigator.clipboard.writeText(md(a));
      setCopied(a.id);
      setTimeout(() => setCopied((c) => (c === a.id ? null : c)), 1400);
    } catch {
      onError("The clipboard isn’t available here; use Insert instead.");
    }
  };

  return (
    <section className="sheet st-sheet st-shelf" aria-labelledby="st-shelf-h" data-testid="asset-shelf">
      <h2 className="st-h2" id="st-shelf-h">
        Images
      </h2>
      <p className="st-hint">
        Photos, diagrams, screenshots, GIFs. Stored as WebP, at most 2000&nbsp;px, location data removed. Drop them on the body or here.
      </p>

      <div
        className="st-drop"
        data-drag={over ? "" : undefined}
        onDragOver={(e) => {
          if (![...e.dataTransfer.types].includes("Files")) return;
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const files = [...e.dataTransfer.files].filter(isImageFile);
          if (files.length) onUpload(files);
        }}
      >
        <input
          ref={fileRef}
          id={inputId}
          type="file"
          accept={ASSET_TYPES.join(",")}
          multiple
          className="st-drop-input"
          data-testid="asset-input"
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = "";
            if (files.length) onUpload(files);
          }}
        />
        <label htmlFor={inputId} className="st-btn">
          {busy ? `Uploading ${busy}…` : "Upload images"}
        </label>
        <span className="st-hint">or drop them here &middot; up to 4 MB each</span>
      </div>

      {error && (
        <p className="st-err" role="alert">
          {error}
        </p>
      )}

      {assets.length > 0 && (
        <div className="st-field st-shelf-place">
          <label htmlFor={`${inputId}-layout`}>Place as</label>
          <select id={`${inputId}-layout`} className="st-input" value={layout} onChange={(e) => setLayout(e.target.value as Layout)} data-testid="shelf-layout">
            {LAYOUTS.map((l) => (
              <option key={l} value={l}>
                {LAYOUT_LABEL[l]}
              </option>
            ))}
          </select>
        </div>
      )}

      {assets.length > 0 ? (
        <ul className="st-assets">
          {shown.map((a) => (
            <li
              key={a.id}
              className="st-asset"
              data-id={a.id}
              data-used={used(a) ? "" : undefined}
              draggable
              title="Drag into the text, or onto a gap in Arrange"
              onDragStart={(e) => {
                // the text box takes text/plain where it's dropped, as a paragraph of its own; Arrange reads its own type
                e.dataTransfer.clearData();
                e.dataTransfer.setData("text/plain", `\n\n${md(a)}\n\n`);
                e.dataTransfer.setData(SHELF_TYPE, md(a));
                e.dataTransfer.effectAllowed = "copy";
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={a.url} alt="" width={a.width} height={a.height} loading="lazy" decoding="async" draggable={false} />
              <div className="st-asset-info">
                <span className="st-asset-name" title={a.name}>
                  {a.name}
                </span>
                <span className="st-asset-meta">
                  {a.width}&times;{a.height} &middot; {kb(a.size)}
                  {used(a) ? " · in this piece" : ""}
                </span>
                <input
                  className="st-input st-asset-cap"
                  value={captions[a.id] ?? ""}
                  onChange={(e) => setCaptions((c) => ({ ...c, [a.id]: e.target.value }))}
                  maxLength={160}
                  placeholder="caption (optional)"
                  aria-label={`Caption for ${a.name}`}
                />
                <span className="st-asset-actions">
                  <button
                    type="button"
                    className="st-chip st-chip-strong"
                    onClick={() => onInsert(md(a))}
                    title={arranging ? "Then choose a gap in the text" : "At the caret in the text"}
                  >
                    {arranging ? "Place…" : "Insert"}
                  </button>
                  <button type="button" className="st-chip" onClick={() => copy(a)}>
                    {copied === a.id ? "Copied" : "Copy"}
                  </button>
                  <button type="button" className="st-chip st-chip-danger" onClick={() => remove(a)} aria-label={`Delete ${a.name}`}>
                    Delete
                  </button>
                </span>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="st-loose">No images yet.</p>
      )}
      {assets.length > SHOW && (
        <button type="button" className="st-link st-shelf-more" onClick={() => setAll((v) => !v)}>
          {all ? "Show fewer" : `Show all ${assets.length}`}
        </button>
      )}
      <p className="st-hint st-shelf-tip">
        Drag an image into the text to put it there. <strong>Arrange</strong> (above the text) moves images between paragraphs and sets how each
        sits: wide, small, or left or right with the text wrapping round. Two images in one paragraph sit side by side; the text in quotes,{" "}
        <code>![alt](link &quot;caption&quot;)</code>, is the caption.
      </p>
    </section>
  );
}
