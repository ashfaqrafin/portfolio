"use client";

import { Fragment, memo, useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { editFigure, moveFigure, nudgeBlock, placeImages, splitBlocks, type Place } from "@/lib/blog/blocks";
import { figuresOf, LAYOUT_LABEL, LAYOUTS, type Figure, type Layout } from "@/lib/blog/figures";
import Markdown from "../components/threadboard/Markdown";

/* The body as its blocks, to put images where they belong: drag one to a gap
   between paragraphs, or onto another image to set the two side by side; drop
   one from the shelf the same way, or image files to upload them right there.
   Without a mouse: "Insert" on the shelf, then "Place here" on a gap; ↑ ↓ move
   an image past its neighbours. The words are never changed here. */

/** an image already in the text, being moved: "<block>:<figure>" */
export const FIG_TYPE = "application/x-studio-figure";
/** an image from the shelf: its Markdown */
export const SHELF_TYPE = "application/x-studio-image";

const isMore = (b: string) => /^<!--\s*more\s*-->$/i.test(b.trim());
const isUploading = (b: string) => /^!\[Uploading [^\]\n]*\]\(\)$/.test(b.trim());

const TextBlock = memo(function TextBlock({ source }: { source: string }) {
  return <Markdown source={source} className="md st-ar-md" />;
});

export default function Arrange({
  body,
  onChange,
  picked,
  onPlaced,
  onUploadAt,
}: {
  body: string;
  onChange: (body: string) => void;
  /** a shelf image chosen with "Insert", waiting for a place */
  picked: string | null;
  onPlaced: () => void;
  onUploadAt: (files: File[], slot: number) => void;
}) {
  const blocks = useMemo(() => splitBlocks(body), [body]);
  const [over, setOver] = useState<string | null>(null);
  const firstSlot = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!picked) return;
    firstSlot.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onPlaced();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [picked, onPlaced]);

  const accepts = (e: DragEvent) => {
    const t = [...e.dataTransfer.types];
    return t.includes(FIG_TYPE) || t.includes(SHELF_TYPE) || t.includes("Files");
  };
  const hover = (id: string) => ({
    onDragOver: (e: DragEvent) => {
      if (!accepts(e)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = [...e.dataTransfer.types].includes(FIG_TYPE) ? "move" : "copy";
      setOver(id);
    },
    onDragLeave: (e: DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver((o) => (o === id ? null : o));
    },
  });
  const drop = (e: DragEvent, to: Place) => {
    e.preventDefault();
    setOver(null);
    const fig = e.dataTransfer.getData(FIG_TYPE);
    const shelf = e.dataTransfer.getData(SHELF_TYPE);
    if (fig) {
      const [b, f] = fig.split(":").map(Number);
      onChange(moveFigure(body, { b, f }, to));
    } else if (shelf) {
      onChange(placeImages(body, shelf, to));
    } else if (e.dataTransfer.files.length) {
      onUploadAt([...e.dataTransfer.files], "slot" in to ? to.slot : to.into + 1);
    }
  };

  const slot = (i: number) => (
    <div className="st-ar-slot" data-over={over === `s${i}` ? "" : undefined} data-picking={picked ? "" : undefined} {...hover(`s${i}`)} onDrop={(e) => drop(e, { slot: i })}>
      {picked ? (
        <button
          ref={i === 0 ? firstSlot : undefined}
          type="button"
          className="st-chip st-chip-strong st-ar-place"
          onClick={() => {
            onChange(placeImages(body, picked, { slot: i }));
            onPlaced();
          }}
        >
          Place here
        </button>
      ) : (
        <span className="st-ar-slot-k" aria-hidden="true">
          drop here
        </span>
      )}
    </div>
  );

  const edit = (b: number, f: number, fig: Figure, patch: Partial<Figure>) => onChange(editFigure(body, { b, f }, { ...fig, ...patch }));

  return (
    <div className="st-arrange" data-testid="arrange">
      <p className="st-hint">
        Drag an image to a gap between paragraphs, or onto another image to set them side by side. Drag one in from the shelf, or drop image
        files on a gap to upload them there. The words stay as they are.
      </p>
      {picked && (
        <p className="st-ar-picking" role="status">
          Choose where the image goes: <strong>Place here</strong> on any gap.{" "}
          <button type="button" className="st-link" onClick={onPlaced}>
            Cancel
          </button>
        </p>
      )}

      {slot(0)}
      {blocks.map((b, i) => {
        const figs = figuresOf(b);
        return (
          <Fragment key={i}>
            {figs ? (
              <div className="st-ar-row" data-over={over === `b${i}` ? "" : undefined} data-count={figs.length} {...hover(`b${i}`)} onDrop={(e) => drop(e, { into: i })}>
                {figs.map((fig, j) => (
                  <figure
                    key={j}
                    className="st-ar-fig"
                    data-layout={fig.layout || undefined}
                    data-testid="arrange-figure"
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData(FIG_TYPE, `${i}:${j}`);
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    onDragEnd={() => setOver(null)}
                  >
                    <span className="st-ar-grip" aria-hidden="true" title="Drag to move">
                      ⠿
                    </span>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={fig.url} alt="" draggable={false} loading="lazy" decoding="async" />
                    <div className="st-ar-ctl">
                      <select
                        className="st-input"
                        value={fig.layout}
                        onChange={(e) => edit(i, j, fig, { layout: e.target.value as Layout })}
                        aria-label={`Where image ${fig.alt || j + 1} sits`}
                        disabled={figs.length > 1}
                        title={figs.length > 1 ? "Images side by side share the row" : undefined}
                      >
                        {LAYOUTS.map((l) => (
                          <option key={l} value={l}>
                            {LAYOUT_LABEL[l]}
                          </option>
                        ))}
                      </select>
                      <input
                        className="st-input"
                        value={fig.caption}
                        maxLength={160}
                        placeholder="caption (optional)"
                        aria-label={`Caption for ${fig.alt || `image ${j + 1}`}`}
                        onChange={(e) => edit(i, j, fig, { caption: e.target.value })}
                      />
                      <input
                        className="st-input"
                        value={fig.alt}
                        maxLength={160}
                        placeholder="alt text: what it shows"
                        aria-label={`Alt text for image ${j + 1}`}
                        onChange={(e) => edit(i, j, fig, { alt: e.target.value })}
                      />
                      <span className="st-ar-btns">
                        <button type="button" className="st-chip" onClick={() => onChange(nudgeBlock(body, i, -1))} disabled={i === 0} aria-label="Move up">
                          &uarr;
                        </button>
                        <button type="button" className="st-chip" onClick={() => onChange(nudgeBlock(body, i, 1))} disabled={i === blocks.length - 1} aria-label="Move down">
                          &darr;
                        </button>
                        {figs.length > 1 && (
                          <button type="button" className="st-chip" onClick={() => onChange(moveFigure(body, { b: i, f: j }, { slot: i + 1 }))}>
                            Own row
                          </button>
                        )}
                        <button type="button" className="st-chip st-chip-danger" onClick={() => onChange(editFigure(body, { b: i, f: j }, null))}>
                          Take out
                        </button>
                      </span>
                    </div>
                  </figure>
                ))}
              </div>
            ) : isMore(b) ? (
              <p className="st-ar-more">quick read ends here</p>
            ) : isUploading(b) ? (
              <p className="st-ar-more">uploading&hellip;</p>
            ) : (
              <div className="st-ar-text">
                <TextBlock source={b} />
              </div>
            )}
            {slot(i + 1)}
          </Fragment>
        );
      })}
    </div>
  );
}
