import type { CSSProperties } from "react";
import { roomFor } from "@/lib/projects/rooms";
import type { SheetProject } from "../projects/ProjectSheet";
import { fold, HOMES, linksOf, logoSrc, NOTES, READ_ON } from "./homepage";
import { TINT } from "./tint";
import "./homepage.css";

const pad2 = (n: number) => String(n).padStart(2, "0");
const c = (n: number) => `${n.toFixed(2)}cqi`;

/* The home page on a project's computer until it has one of its own online. The
   top of it is laid out by homepage.ts, to match what the screen showed from
   across the room; the rest is the project's notes, set as a site would. */
export function Homepage({ p, i, tall, onNotes }: { p: SheetProject; i: number; tall: boolean; onNotes: () => void }) {
  const room = roomFor(i, p.room);
  const look = HOMES[room];
  const l = fold(p, room, tall);
  const paras = p.notes.flatMap((b) => (b.kind === "p" ? [b.text] : []));
  const points = p.notes.flatMap((b) => (b.kind === "p" ? [] : b.items));
  const src = p.logo ? logoSrc(p.logo, TINT[look.mark]) : (p.art?.src ?? null);
  const go = (part: string) => (e: React.MouseEvent) => {
    const doc = e.currentTarget.closest<HTMLElement>(".hs-doc");
    const to = doc?.querySelector<HTMLElement>(`[data-part=${part}]`);
    if (doc && to) doc.scrollTo({ top: doc.scrollTop + to.getBoundingClientRect().top - doc.getBoundingClientRect().top });
  };
  const line = (at: { x: number; y: number; w: number; size: number; middle?: boolean }): CSSProperties => ({
    left: c(at.x),
    top: c(at.y),
    width: c(at.w),
    fontSize: c(at.size),
    textAlign: at.middle ? "center" : undefined,
  });
  const vars = {
    "--g": TINT[look.ground],
    "--t": TINT[look.text],
    "--a": look.ground === "night" || look.ground === "thread" ? TINT.rose : TINT[look.accent],
    "--p": TINT[look.panel],
    "--m": TINT[look.mark],
  } as CSSProperties;
  // with nothing to list, how it works is what's written about it
  const rest = l.lead ? paras.slice(1) : paras;
  const how = points.length ? "points" : rest.length ? "about" : "foot";
  return (
    <div className="hm" data-plan={tall ? "tall" : look.plan} style={vars}>
      <div className="hm-fold" style={{ height: c(l.h) }}>
        <div className="hm-nav" style={{ height: c(l.nav.h), padding: `0 ${c(l.pad)}`, fontSize: c(l.nav.links || 3) }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a drawing made here, not a file */}
          {p.logo && src && <img src={src} alt="" style={{ width: c(l.nav.mark), height: c(l.nav.mark), marginRight: c(1) }} />}
          <span className="hm-name" style={{ fontSize: c(l.nav.name) }}>
            {p.title}
          </span>
          {l.nav.links > 0 && (
            <span className="hm-links">
              {linksOf(p).map((s) => (
                <button key={s} type="button" onClick={s === "Notes" ? onNotes : go(s === "Built with" ? "made" : how)}>
                  {s}
                </button>
              ))}
            </span>
          )}
        </div>
        {!tall && look.plan === "masthead" && (
          <>
            <i className="hm-rule" style={{ left: c(l.pad), right: c(l.pad), top: c(l.nav.h), height: c(0.14) }} />
            <i className="hm-rule" style={{ left: c(l.pad), right: c(l.pad), top: c(l.tagline.y + 4.2), height: c(0.35) }} />
          </>
        )}
        <div className="hm-art" data-bare={(!tall && look.plan === "poster") || undefined} data-photo={!!p.art || undefined} style={{ left: c(l.art.x), top: c(l.art.y), width: c(l.art.w), height: c(l.art.h) }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- the same picture the screen in the room is drawn from */}
          {src && <img src={src} alt="" style={{ width: `${l.art.fill * 100}%`, height: `${l.art.fill * 100}%` }} />}
          {!src && (
            <span aria-hidden="true" style={{ fontSize: c(l.art.h * 0.7) }}>
              {p.title[0]}
            </span>
          )}
        </div>
        <p className="hm-kicker" style={line(l.kicker)}>
          {p.kind}
        </p>
        <h3 className="hm-title" style={line(l.title)}>
          {p.title}
        </h3>
        <p className="hm-tag" style={line(l.tagline)}>
          {p.tagline}
        </p>
        {l.lead && (
          <p className="hm-lead" style={line(l.lead)}>
            {paras[0]}
          </p>
        )}
        <div className="hm-go" data-middle={l.go.middle} style={{ left: c(l.go.x), top: c(l.go.y), height: c(l.go.h), fontSize: c(l.go.size), gap: c(tall ? 2.4 : 1.2) }}>
          <button type="button" onClick={go(how)} style={{ padding: `0 ${c(l.go.h * 0.55)}` }}>
            {READ_ON}
          </button>
          <button type="button" onClick={onNotes} style={{ padding: `0 ${c(l.go.h * 0.55)}` }}>
            {NOTES}
          </button>
        </div>
      </div>

      {rest.length > 0 && (
        <section className="hm-part hm-about" data-part="about">
          {rest.map((t, k) => (
            <p key={k}>{t}</p>
          ))}
        </section>
      )}
      {points.length > 0 && (
        <section className="hm-part" data-part="points">
          <h4>How it works</h4>
          <ol className="hm-points">
            {points.map((t, k) => (
              <li key={k}>
                <span aria-hidden="true">{pad2(k + 1)}</span>
                {t}
              </li>
            ))}
          </ol>
        </section>
      )}
      {p.stack.length > 0 && (
        <section className="hm-part" data-part="made">
          <h4>Built with</h4>
          <ul className="hm-made">
            {p.stack.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </section>
      )}
      <footer className="hm-foot" data-part="foot">
        <p>
          {p.title} isn&rsquo;t online yet. This page is keeping its place, and its own home page goes here the day it is.
        </p>
        <p className="hm-out">
          {p.links.map((k) => (
            <a key={k.href} href={k.href} target="_blank" rel="noopener noreferrer">
              {k.label} <span aria-hidden="true">&#8599;</span>
              <span className="pj-sr"> (opens in a new tab)</span>
            </a>
          ))}
          <button type="button" onClick={onNotes}>
            Read the notes
          </button>
        </p>
      </footer>
    </div>
  );
}
