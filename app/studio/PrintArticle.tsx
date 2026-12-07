"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { citeCounts } from "@/lib/blog/cites";
import { formatDate } from "@/lib/blog/format";
import { fullBody } from "@/lib/blog/quickread";
import { TOPIC_ANNOT, TOPIC_LABEL } from "@/lib/blog/topics";
import type { Article } from "@/lib/blog/types";
import "../components/blog/article.css";
import SourceList from "../components/blog/SourceList";
import Markdown from "../components/threadboard/Markdown";

/* The article as it is on screen, saved or not, laid out for paper the way
   the article page prints it (article.css), for "Save as PDF" in the print
   dialog. Mounted only while printing, straight under <body>, so the print
   rules in studio.css can hide the rest of the studio. It waits for its
   images before opening the dialog, or the PDF would have holes. */
export default function PrintArticle({ article: a, onDone }: { article: Article; onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    let live = true;
    const title = document.title;
    const finish = () => {
      window.removeEventListener("afterprint", finish);
      document.title = title;
      if (live) done.current();
    };
    (async () => {
      const imgs = [...(root.current?.querySelectorAll("img") ?? [])];
      for (const img of imgs) img.loading = "eager";
      await Promise.race([Promise.all(imgs.map((img) => img.decode().catch(() => {}))), new Promise((r) => setTimeout(r, 8000))]);
      if (!live) return;
      // the browser names the PDF after the page's title
      document.title = a.slug;
      window.addEventListener("afterprint", finish);
      window.print();
    })();
    return () => {
      live = false;
      window.removeEventListener("afterprint", finish);
      document.title = title;
    };
    // print once, for the article as it was when asked
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const body = fullBody(a.body);
  return createPortal(
    <div className="st-print" ref={root} data-testid="print-article">
      <article className="sheet art" data-topic={a.topic}>
        <header className="art-head">
          <div className="art-skin" aria-hidden="true">
            {a.topic === "linux" && <span className="art-skin-path">~/threads/{a.slug}.md</span>}
          </div>
          <p className="art-kicker">
            <span>{TOPIC_LABEL[a.topic]}</span>
            <span aria-hidden="true">&middot;</span>
            <time dateTime={a.date}>{formatDate(a.date)}</time>
            <span aria-hidden="true">&middot;</span>
            <span>{a.readMins} min read</span>
          </p>
          <h1 className="art-title">
            {a.topic === "linux" && <span className="art-prompt" aria-hidden="true">$ </span>}
            {a.title || "Untitled"}
          </h1>
          {a.excerpt && <p className="art-excerpt">{a.excerpt}</p>}
          {a.tags.length > 0 && (
            <ul className="art-tags" aria-label="Tags">
              {a.tags.map((t) => (
                <li key={t}>#{t}</li>
              ))}
            </ul>
          )}
        </header>
        <Markdown source={body} className="md art-body" references={a.sources} anchors />
        <footer className="art-foot">
          <p className="art-sign">
            &mdash; Ashfaq, from the {TOPIC_LABEL[a.topic].toLowerCase()} lane <span aria-hidden="true">({TOPIC_ANNOT[a.topic]})</span>
          </p>
        </footer>
      </article>
      <SourceList sources={a.sources} cited={citeCounts(body)} className="sheet art-refs" />
    </div>,
    document.body,
  );
}
