"use client";

import Link from "next/link";
import { useActionState, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Asset } from "@/lib/assets/types";
import { placeImages } from "@/lib/blog/blocks";
import { afterRemoval, citation, imageMarkdown, renumberCites, splice } from "@/lib/blog/cites";
import { formatDate } from "@/lib/blog/format";
import { buildGraph, REL_LABEL, relationsOf } from "@/lib/blog/graph";
import { quickRead, suggestReadMins, wordCount } from "@/lib/blog/quickread";
import { numberByCitation, smartReferences } from "@/lib/blog/refs";
import { SOURCES_MAX } from "@/lib/blog/schema";
import { slugify } from "@/lib/blog/slug";
import { TOPIC_LABEL, TOPIC_SKIN, TOPICS } from "@/lib/blog/topics";
import type { Article, ArticleMeta, Source, ThreadKind, Topic } from "@/lib/blog/types";
import { serializeArticle } from "@/lib/store/markdown-file";
import SourceList from "../components/blog/SourceList";
import Markdown from "../components/threadboard/Markdown";
import { saveArticle, type SaveState } from "./actions";
import Arrange from "./Arrange";
import AssetShelf from "./AssetShelf";
import PrintArticle from "./PrintArticle";
import SourcesField, { type SourceRow } from "./SourcesField";
import { isImageFile, uploadImage, withUrl, type ShelfAsset } from "./upload";

export type EditorArticle = Article;

function Field({ label, name, errors, hint, children }: { label: string; name: string; errors?: string[]; hint?: string; children: React.ReactNode }) {
  return (
    <div className="st-field" data-invalid={errors?.length ? "" : undefined}>
      <label htmlFor={`f-${name}`}>{label}</label>
      {children}
      {hint && !errors?.length && <p className="st-hint">{hint}</p>}
      {errors?.map((e) => (
        <p key={e} className="st-err" id={`e-${name}`}>
          {e}
        </p>
      ))}
    </div>
  );
}

let rowKey = 0;
const toRow = (s: Partial<Source> = {}): SourceRow => ({ key: ++rowKey, title: s.title ?? "", url: s.url ?? "", by: s.by ?? "", note: s.note ?? "" });

export default function Editor({
  mode,
  initial,
  others,
  assets: initialAssets,
}: {
  mode: "create" | "edit";
  initial: EditorArticle;
  others: ArticleMeta[];
  assets: Asset[];
}) {
  const [state, formAction, pending] = useActionState<SaveState, FormData>(saveArticle, null);
  const fe = state?.fieldErrors ?? {};

  const [title, setTitle] = useState(initial.title);
  const [slug, setSlug] = useState(initial.slug);
  const [slugTouched, setSlugTouched] = useState(mode === "edit");
  const [excerpt, setExcerpt] = useState(initial.excerpt);
  const [date, setDate] = useState(initial.date);
  const [readMins, setReadMins] = useState(String(initial.readMins));
  const [topic, setTopic] = useState<Topic>(initial.topic);
  const [tags, setTags] = useState(initial.tags.join(", "));
  const [featured, setFeatured] = useState(initial.featured);
  const [status, setStatus] = useState(initial.status);
  const [body, setBody] = useState(initial.body);
  const [links, setLinks] = useState<Record<string, { kind: ThreadKind; note: string }>>(() =>
    Object.fromEntries(initial.connectsTo.map((c) => [c.slug, { kind: c.kind, note: c.note ?? "" }])),
  );
  const [tab, setTab] = useState<"write" | "arrange" | "preview">("write");
  const [printing, setPrinting] = useState<Article | null>(null);
  /** a shelf image chosen in Arrange, waiting for a gap */
  const [picked, setPicked] = useState<string | null>(null);
  const [refsNote, setRefsNote] = useState<string | null>(null);
  const [sources, setSources] = useState<SourceRow[]>(() => initial.sources.map(toRow));
  const [assets, setAssets] = useState<ShelfAsset[]>(() => initialAssets.map(withUrl));
  const [uploading, setUploading] = useState(0);
  const [shelfError, setShelfError] = useState<string | null>(null);
  const [dropping, setDropping] = useState(false);

  const effSlug = mode === "edit" ? initial.slug : slugTouched ? slug : slugify(title);
  const tagList = useMemo(
    () => [...new Set(tags.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean))],
    [tags],
  );
  const suggested = suggestReadMins(body);
  const words = wordCount(body);
  const newestFirst = useMemo(() => [...others].sort((a, b) => (a.date < b.date ? 1 : -1)), [others]);

  /* ── the body: insertions land at the caret, and the caret stays put ── */
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const caretAfter = useRef<[number, number] | null>(null);
  useLayoutEffect(() => {
    const el = bodyRef.current;
    if (el && caretAfter.current) el.setSelectionRange(...caretAfter.current);
    caretAfter.current = null;
  }, [body]);

  /** insert at the caret (or over the selection); a block gets its own paragraph */
  const insert = (text: string, block: boolean) => {
    const el = bodyRef.current;
    setBody((b) => {
      const s0 = el ? Math.min(el.selectionStart, b.length) : b.length;
      const e0 = el ? Math.min(el.selectionEnd, b.length) : b.length;
      const { value, caret } = splice(b.slice(0, s0), text, b.slice(e0), block);
      caretAfter.current = [caret, caret];
      return value;
    });
    setTab("write");
    requestAnimationFrame(() => el?.focus());
  };

  /** swap one exact piece of text for another, keeping the caret where the writer left it */
  const replaceText = (from: string, to: string) => {
    const el = bodyRef.current;
    setBody((b) => {
      const i = b.indexOf(from);
      if (i < 0) return b;
      if (el && document.activeElement === el) {
        const shift = (p: number) => (p <= i ? p : p >= i + from.length ? p + to.length - from.length : i + to.length);
        caretAfter.current = [shift(el.selectionStart), shift(el.selectionEnd)];
      }
      return b.slice(0, i) + to + b.slice(i + from.length);
    });
  };

  /* ── images ── */
  const uploadSeq = useRef(0);
  /** upload to the shelf; into the text at the caret, or at a gap in Arrange, a placeholder holds the spot */
  const upload = (files: File[], into: "body" | "shelf" | { slot: number }) => {
    const imgs = files.filter(isImageFile);
    if (!imgs.length) return;
    setShelfError(null);
    const jobs = imgs.map((f) => ({ f, hold: into === "shelf" ? "" : `![Uploading ${f.name.replace(/[[\]]/g, "")} (${++uploadSeq.current})…]()` }));
    const holds = jobs.map((j) => j.hold).join("\n\n");
    if (into === "body") insert(holds, true);
    else if (into !== "shelf") setBody((b) => placeImages(b, holds, into));
    setUploading((n) => n + jobs.length);
    for (const { f, hold } of jobs) {
      uploadImage(f)
        .then((a) => {
          setAssets((list) => [a, ...list.filter((x) => x.id !== a.id)]);
          if (hold) replaceText(hold, imageMarkdown(a.name, a.url));
        })
        .catch((err: Error) => {
          setShelfError(err.message);
          if (hold) replaceText(hold, "");
        })
        .finally(() => setUploading((n) => n - 1));
    }
  };

  /* ── sources ── */
  const cleanSources = useMemo(
    () =>
      sources
        .map((r) => ({ title: r.title.trim() || r.url.trim(), url: r.url.trim(), by: r.by.trim(), note: r.note.trim() }))
        .filter((r) => r.title || r.by || r.note)
        .map((r): Source => Object.fromEntries(Object.entries(r).filter(([, v]) => v)) as Source),
    [sources],
  );
  // what the article will show: references numbered in the order the text first cites them
  const numbered = useMemo(() => numberByCitation(body, cleanSources), [body, cleanSources]);

  /** [n] after the caret (a selection stays), then everything renumbered, the caret kept just after it */
  const cite = (n: number) => {
    const el = bodyRef.current;
    const at = el ? Math.min(el.selectionEnd, body.length) : body.length;
    const { value, caret } = splice(body.slice(0, at), citation(n), body.slice(at), false);
    const MARK = "\uE000";
    const next = numberByCitation(value.slice(0, caret) + MARK + value.slice(caret), sources);
    const pos = next.body.indexOf(MARK);
    caretAfter.current = [pos, pos];
    setBody(next.body.replace(MARK, ""));
    setSources(next.items);
    setTab("write");
    requestAnimationFrame(() => el?.focus());
  };
  const removeSource = (n: number) => {
    setSources((rows) => rows.filter((_, i) => i !== n - 1));
    setBody((b) => renumberCites(b, afterRemoval(n)));
  };
  /** links in the text, and a closing "Sources" list, become numbered references */
  const moveLinks = () => {
    const r = smartReferences(body, sources);
    if (!r.moved) {
      setRefsNote("No links in the text, and no closing “Sources” or “Further reading” list.");
      return;
    }
    if (r.refs.length > SOURCES_MAX) {
      setRefsNote(`That would make ${r.refs.length} references; an article can have ${SOURCES_MAX}. Nothing was moved.`);
      return;
    }
    setBody(r.body);
    setSources(r.refs.map((x) => ("key" in x ? (x as SourceRow) : toRow(x))));
    setRefsNote(`${r.moved} link${r.moved === 1 ? "" : "s"} moved into the references; the text keeps the numbers.`);
  };

  /* ── the article as a file: what's on screen now, saved or not ── */
  const current = (): Article => ({
    slug: effSlug || "untitled",
    title,
    excerpt,
    date,
    readMins: Number(readMins) || suggested,
    topic,
    tags: tagList,
    connectsTo: Object.entries(links).map(([s, v]) => (v.note ? { slug: s, kind: v.kind, note: v.note } : { slug: s, kind: v.kind })),
    featured,
    status,
    body: numbered.body,
    sources: numbered.items,
  });
  const download = () => {
    const a = current();
    const url = URL.createObjectURL(new Blob([serializeArticle(a)], { type: "text/markdown;charset=utf-8" }));
    const link = Object.assign(document.createElement("a"), { href: url, download: `${a.slug}.md` });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // live thread preview: the same rules the board uses, over the published articles plus this one
  const preview = useMemo(() => {
    const me: ArticleMeta = {
      slug: effSlug || "this-article",
      title: title || "This article",
      excerpt,
      date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "9999-12-31",
      readMins: 1,
      topic,
      tags: tagList,
      connectsTo: Object.entries(links).map(([s, v]) => ({ slug: s, kind: v.kind, note: v.note || undefined })),
      featured,
      status: "published",
    };
    const pub = others.filter((o) => o.status === "published");
    const rels = relationsOf(me.slug, buildGraph([...pub, me]).edges);
    const byS = new Map(others.map((o) => [o.slug, o]));
    const toDrafts = Object.keys(links).filter((s) => byS.get(s)?.status === "draft");
    return { rels: rels.map((r) => ({ ...r, other: byS.get(r.slug)! })), toDrafts, byS };
  }, [effSlug, title, excerpt, date, topic, tagList, links, featured, others]);

  const toggle = (s: string, on: boolean) =>
    setLinks((l) => {
      const n = { ...l };
      if (on) n[s] = n[s] ?? { kind: "builds-on", note: "" };
      else delete n[s];
      return n;
    });

  return (
    <form action={formAction} className="st-editor" noValidate>
      <input type="hidden" name="mode" value={mode} />
      {mode === "edit" && <input type="hidden" name="originalSlug" value={initial.slug} />}

      <div className="sheet st-sheet st-main">
        <div className="st-head">
          <div>
            <p className="st-kicker">{mode === "edit" ? "Editing" : "New article"}</p>
            <h1 className="st-h1">{title || (mode === "edit" ? initial.title : "Untitled piece")}</h1>
          </div>
        </div>

        {state?.formError && (
          <p className="st-alert" role="alert">
            {state.formError}
          </p>
        )}

        <Field label="Title" name="title" errors={fe.title}>
          <input id="f-title" name="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={140} required className="st-input st-input-title" />
        </Field>

        <div className="st-row">
          <Field label="Slug" name="slug" errors={fe.slug} hint={mode === "edit" ? "Fixed once the article exists." : "Suggested from the title; fixed after the first save."}>
            <input
              id="f-slug"
              name="slug"
              value={effSlug}
              readOnly={mode === "edit"}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value.toLowerCase());
              }}
              maxLength={80}
              className="st-input st-mono"
              aria-describedby={fe.slug ? "e-slug" : undefined}
            />
          </Field>
          <Field label="Date" name="date" errors={fe.date}>
            <input id="f-date" name="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="st-input st-mono" />
          </Field>
        </div>

        <Field label="Excerpt" name="excerpt" errors={fe.excerpt} hint={`${excerpt.length}/300 · shown on the pin preview and under the title`}>
          <textarea id="f-excerpt" name="excerpt" value={excerpt} onChange={(e) => setExcerpt(e.target.value)} maxLength={300} rows={2} className="st-input" />
        </Field>

        <div className="st-row st-row-3">
          <Field label="Topic" name="topic" errors={fe.topic} hint={`pin skin: ${TOPIC_SKIN[topic]}`}>
            <select id="f-topic" name="topic" value={topic} onChange={(e) => setTopic(e.target.value as Topic)} className="st-input">
              {TOPICS.map((t) => (
                <option key={t} value={t}>
                  {TOPIC_LABEL[t]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Read time (min)" name="readMins" errors={fe.readMins} hint={`${words} words · about ${suggested} min`}>
            <div className="st-inline">
              <input id="f-readMins" name="readMins" type="number" min={1} max={120} value={readMins} onChange={(e) => setReadMins(e.target.value)} className="st-input st-mono" />
              {String(suggested) !== readMins && (
                <button type="button" className="st-link" onClick={() => setReadMins(String(suggested))}>
                  use {suggested}
                </button>
              )}
            </div>
          </Field>
          <Field label="Status" name="status" errors={fe.status}>
            <select id="f-status" name="status" value={status} onChange={(e) => setStatus(e.target.value as Article["status"])} className="st-input">
              <option value="draft">Draft (only you can see it)</option>
              <option value="published">Published</option>
            </select>
          </Field>
        </div>

        <div className="st-row">
          <Field label="Tags" name="tags" errors={fe.tags} hint="comma separated, lowercase, up to 12">
            <input id="f-tags" name="tags" value={tags} onChange={(e) => setTags(e.target.value)} className="st-input st-mono" placeholder="dotfiles, terminal, linux" />
          </Field>
          <div className="st-field st-check">
            <label>
              <input type="checkbox" name="featured" checked={featured} onChange={(e) => setFeatured(e.target.checked)} /> Featured{" "}
              <span className="st-hint">a larger pin</span>
            </label>
          </div>
        </div>

        <div className="st-field" data-invalid={fe.body?.length ? "" : undefined}>
          <div className="st-tabs" role="tablist" aria-label="Body">
            <label htmlFor="f-body" className="st-tabs-label">
              Body
            </label>
            <button type="button" role="tab" aria-selected={tab === "write"} onClick={() => setTab("write")}>
              Write
            </button>
            <button type="button" role="tab" aria-selected={tab === "arrange"} onClick={() => setTab("arrange")} title="Move images between paragraphs and set how each sits">
              Arrange
            </button>
            <button type="button" role="tab" aria-selected={tab === "preview"} onClick={() => setTab("preview")}>
              Preview
            </button>
          </div>
          <textarea
            ref={bodyRef}
            id="f-body"
            name="body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onDragOver={(e) => {
              if (![...e.dataTransfer.types].includes("Files")) return;
              e.preventDefault();
              setDropping(true);
            }}
            onDragLeave={() => setDropping(false)}
            onDrop={(e) => {
              setDropping(false);
              const files = [...e.dataTransfer.files];
              if (!files.some(isImageFile)) return;
              e.preventDefault();
              upload(files, "body");
            }}
            onPaste={(e) => {
              const files = [...e.clipboardData.files];
              if (!files.some(isImageFile)) return;
              e.preventDefault();
              upload(files, "body");
            }}
            rows={22}
            maxLength={100_000}
            className="st-input st-body"
            data-dropping={dropping ? "" : undefined}
            hidden={tab !== "write"}
            placeholder={"Markdown. The first two paragraphs, or everything before a line with <!--more-->, become the quick read.\n\nDrop or paste an image here to upload it."}
          />
          {tab === "arrange" && (
            <Arrange
              body={body}
              onChange={setBody}
              picked={picked}
              onPlaced={() => setPicked(null)}
              onUploadAt={(files, slot) => upload(files, { slot })}
            />
          )}
          {tab === "preview" && (
            <div className="st-preview">
              <p className="st-preview-k">Quick read (the popup)</p>
              <Markdown source={quickRead(numbered.body) || "_Nothing yet._"} references={numbered.items} />
              <p className="st-preview-k">Full article</p>
              <Markdown source={numbered.body.replace(/^[ \t]*<!--\s*more\s*-->[ \t]*$/im, "") || "_Nothing yet._"} className="md st-preview-body" references={numbered.items} />
              <SourceList sources={numbered.items} className="st-preview-srcs" />
            </div>
          )}
          <p className="st-hint">
            {body.length.toLocaleString("en")}/100,000 &middot; raw HTML is ignored &middot; add <code>&lt;!--more--&gt;</code> on its own line to end the quick read &middot; drop or paste
            images to upload them, or drag one in from the shelf
          </p>
          {fe.body?.map((e) => (
            <p key={e} className="st-err">
              {e}
            </p>
          ))}
        </div>

        <SourcesField
          rows={sources}
          body={body}
          errors={fe.sources}
          note={refsNote}
          onChange={(key, patch) => setSources((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r)))}
          onCite={cite}
          onRemove={removeSource}
          onAdd={() => {
            const row = toRow();
            setSources((rows) => [...rows, row]);
            return row.key;
          }}
          onMoveLinks={moveLinks}
        />

        <div className="st-submit">
          <button type="submit" className="st-btn st-primary" disabled={pending || uploading > 0}>
            {pending ? "Saving…" : uploading > 0 ? "Uploading images…" : status === "published" ? "Save & publish" : "Save draft"}
          </button>
          <Link className="st-link" href="/studio">
            Cancel
          </Link>
          <button type="button" className="st-link st-download" onClick={download} title="This article as it is on screen, saved or not, as a Markdown file the importer reads back">
            Download .md
          </button>
          <button
            type="button"
            className="st-link"
            onClick={() => setPrinting(current())}
            disabled={!!printing}
            title="This article as it is on screen, saved or not, laid out as the article page prints it: choose “Save as PDF” in the print dialog"
            data-testid="download-pdf"
          >
            {printing ? "Preparing PDF…" : "Download PDF"}
          </button>
          {printing && <PrintArticle article={printing} onDone={() => setPrinting(null)} />}
        </div>
      </div>

      <aside className="st-side">
        <AssetShelf
          assets={assets}
          body={body}
          busy={uploading}
          error={shelfError}
          onUpload={(files) => upload(files, "shelf")}
          onInsert={(md) => (tab === "arrange" ? setPicked(md) : insert(md, true))}
          arranging={tab === "arrange"}
          onDeleted={(id) => setAssets((list) => list.filter((a) => a.id !== id))}
          onError={setShelfError}
        />

        <section className="sheet st-sheet st-threads" aria-labelledby="st-threads-h">
          <h2 className="st-h2" id="st-threads-h">
            Thread preview
          </h2>
          {status === "draft" && <p className="st-hint">Drafts aren&rsquo;t on the board. Once published, this piece would get:</p>}
          {preview.rels.length ? (
            <ul className="st-rels" data-testid="thread-preview">
              {preview.rels.map((r) => (
                <li key={r.slug} data-kind={r.kind}>
                  <span className="st-rel-line" aria-hidden="true" />
                  <span className="st-rel-k">
                    {REL_LABEL[r.rel]}
                    {r.kind === "topic" ? " (automatic)" : ""}
                  </span>
                  <span className="st-rel-t">{r.other?.title ?? r.slug}</span>
                  <span className="st-rel-why">{r.note ? `“${r.note}”` : r.shared.length ? r.shared.map((t) => `#${t}`).join(" ") : ""}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="st-loose" data-testid="thread-preview">
              It would hang loose: no explicit threads, and no published piece shares two tags with it.
            </p>
          )}
          {preview.toDrafts.length > 0 && <p className="st-hint">Threads to drafts appear once those drafts are published too.</p>}
        </section>

        <section className="sheet st-sheet" aria-labelledby="st-explicit-h">
          <h2 className="st-h2" id="st-explicit-h">
            Explicit threads
          </h2>
          <p className="st-hint">Tick a piece this one builds on or continues.</p>
          {fe.connectsTo?.map((e) => (
            <p key={e} className="st-err">
              {e}
            </p>
          ))}
          <ul className="st-connect">
            {newestFirst.map((o) => {
              const on = !!links[o.slug];
              return (
                <li key={o.slug} data-on={on ? "" : undefined}>
                  <label>
                    <input type="checkbox" name="connect" value={o.slug} checked={on} onChange={(e) => toggle(o.slug, e.target.checked)} />
                    <span className="st-c-t">{o.title}</span>
                    <span className="st-c-m">
                      {TOPIC_LABEL[o.topic]} &middot; {formatDate(o.date)}
                      {o.status === "draft" ? " · draft" : ""}
                    </span>
                  </label>
                  {on && (
                    <div className="st-c-opts">
                      <select
                        name={`kind:${o.slug}`}
                        value={links[o.slug].kind}
                        aria-label={`How this relates to ${o.title}`}
                        onChange={(e) => setLinks((l) => ({ ...l, [o.slug]: { ...l[o.slug], kind: e.target.value as ThreadKind } }))}
                        className="st-input"
                      >
                        <option value="builds-on">builds on</option>
                        <option value="series">continues (series)</option>
                      </select>
                      <input
                        name={`note:${o.slug}`}
                        value={links[o.slug].note}
                        maxLength={60}
                        placeholder="note, e.g. part 2"
                        aria-label={`Note for the thread to ${o.title}`}
                        onChange={(e) => setLinks((l) => ({ ...l, [o.slug]: { ...l[o.slug], note: e.target.value } }))}
                        className="st-input"
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </aside>
    </form>
  );
}
