"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type DragEvent, type FormEvent } from "react";
import { CV_MAX_BYTES, CV_URL, fileSize, pdfProblem } from "@/lib/cv/limits";
import type { CvFile } from "@/lib/cv/types";

/* The CV visitors download from /cv: put one up, replace it, take it down.
   The file goes to ./file/route.ts, which checks all of this again. */

const day = (iso: string) => new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(iso));

async function send(init: RequestInit) {
  // manual: an expired session is redirected to /signin, which must not read as success
  const res = await fetch("/studio/cv/file", { ...init, redirect: "manual" });
  if (res.type === "opaqueredirect") throw new Error("Your session has ended. Sign in again in another tab, then retry.");
  if (res.ok) return;
  const data = (await res.json().catch(() => null)) as { error?: string } | null;
  throw new Error(data?.error ?? `The server said ${res.status}.`);
}

export default function CvForm({ file, downloadName }: { file: CvFile | null; downloadName: string }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<File | null>(null);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState<"upload" | "remove" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<"up" | "down" | null>(null);
  // the page's own "on the site now" is asked for again after a change
  const [refreshing, refresh] = useTransition();

  const pick = async (f: File | undefined) => {
    setDone(null);
    setPicked(f ?? null);
    setError(!f ? null : f.size > CV_MAX_BYTES ? "That file is over 4 MB. Export it smaller and try again." : pdfProblem(new Uint8Array(await f.arrayBuffer())));
  };
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDrag(false);
    if (inputRef.current && e.dataTransfer.files.length) {
      inputRef.current.files = e.dataTransfer.files;
      void pick(e.dataTransfer.files[0]);
    }
  };

  const run = async (what: "upload" | "remove", init: RequestInit) => {
    setBusy(what);
    setError(null);
    setDone(null);
    try {
      await send(init);
      setPicked(null);
      if (inputRef.current) inputRef.current.value = "";
      setDone(what === "upload" ? "up" : "down");
      refresh(() => router.refresh());
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(null);
  };
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!picked || busy || error) return;
    const body = new FormData();
    body.append("file", picked, picked.name);
    void run("upload", { method: "POST", body });
  };
  const onRemove = () => {
    if (busy || !window.confirm("Take the CV off the site? Visitors won’t be able to download it.")) return;
    void run("remove", { method: "DELETE" });
  };

  return (
    <div className="st-import">
      {done && (
        <p className="st-toast" role="status">
          {done === "up" ? (
            <>
              It&rsquo;s up. Visitors can download it from <a href="/cv">the CV page</a>.
            </>
          ) : (
            "Taken down. The CV page is still there, without the download."
          )}
        </p>
      )}

      <div className="st-cv-now" data-testid="cv-now" data-has={file ? "" : undefined} aria-busy={refreshing}>
        <p className="st-kicker">On the site now</p>
        {file ? (
          <>
            <p className="st-title st-file">{file.name}</p>
            <p className="st-hint">
              {fileSize(file.size)} &middot; uploaded {day(file.uploadedAt)} &middot; visitors get it as {downloadName}
            </p>
            <p className="st-cv-acts">
              <a className="st-link" href={CV_URL} download={downloadName}>
                Download it
              </a>
              <a className="st-link" href="/cv">
                See the page
              </a>
              <button type="button" className="st-link st-danger" onClick={onRemove} disabled={!!busy}>
                {busy === "remove" ? "Taking it down…" : "Take it down"}
              </button>
            </p>
          </>
        ) : (
          <p className="st-empty">No PDF yet. Upload one and a download button appears on the CV page.</p>
        )}
      </div>

      <form onSubmit={onSubmit} className="st-import-form">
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
            name="file"
            accept=".pdf,application/pdf"
            onChange={(e) => void pick(e.target.files?.[0])}
            className="st-drop-input"
            data-testid="cv-input"
          />
          <span className="st-drop-title">{file ? "Drop a new PDF here to replace it, or click to choose" : "Drop your CV here, or click to choose"}</span>
          <span className="st-hint">one PDF, up to 4 MB &middot; it goes up exactly as it is</span>
          {picked && (
            <ul className="st-drop-list">
              <li>
                {picked.name} <span>{fileSize(picked.size)}</span>
              </li>
            </ul>
          )}
        </label>

        {error && (
          <p className="st-alert" role="alert">
            {error}
          </p>
        )}

        <div className="st-submit">
          <button type="submit" className="st-btn st-primary" disabled={!picked || !!busy || !!error}>
            {busy === "upload" ? "Uploading…" : file ? "Replace the CV" : "Put it on the site"}
          </button>
        </div>
      </form>
    </div>
  );
}
