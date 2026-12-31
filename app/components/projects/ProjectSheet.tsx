import type { CSSProperties } from "react";
import type { ProjectData } from "@/lib/projects/data";
import { STATUS_LABEL } from "@/lib/projects/status";
import LogoDrawing from "./LogoDrawing";
import "./sheet.css";

const pad2 = (n: number) => String(n).padStart(2, "0");
const at = (s: number) => ({ "--d": `${s}s` }) as CSSProperties;

/** what a sheet needs: everything but the case study's text */
export type SheetProject = Omit<ProjectData, "caseStudy">;

/* One project's drafting sheet. A title block across the top (sheet, subject,
   year), the drawing on the left, and on the right the name, a line on what it
   is, the notes with their points numbered, and a spec table. It's what's on
   the screen in the project's room (house/House.tsx), where the last word on it
   opens the project's own page when that has more (a case study, photographs);
   and it's the cover of that page (`solo`).

   It draws itself, from the data-draw of the .pj-page round it (sheet.css):
   ready is blank, go is drawing, done is drawn. */
export function ProjectSheet({ p, i, n, solo = false }: { p: SheetProject; i: number; n: number; solo?: boolean }) {
  // the page's own heading on its own page; one of several in the house
  const Title = solo ? "h1" : "h3";
  const links = p.site ? [{ label: "Live site", href: p.site }, ...p.links] : p.links;
  return (
    <div className="pj-front">
      <header className="pj-block">
        <span className="pj-cell">
          <span className="pj-lbl">Sheet</span>
          <span className="pj-val pj-w" style={at(0.2)}>
            {pad2(i + 1)} / {pad2(n)}
          </span>
        </span>
        <span className="pj-cell pj-cell-grow">
          <span className="pj-lbl">Subject</span>
          <span className="pj-val pj-w" style={at(0.3)}>
            {p.kind}
          </span>
        </span>
        <span className="pj-cell">
          <span className="pj-lbl">Year</span>
          <span className="pj-val pj-w" style={at(0.4)}>
            {p.year}
          </span>
        </span>
      </header>

      <div className="pj-body">
        <figure className="pj-fig">
          <div className="pj-frame">
            <LogoDrawing logo={p.logo} art={p.art} />
            {p.status && (
              <span className="pj-stamp" data-status={p.status} style={at(2.5)}>
                {STATUS_LABEL[p.status]}
              </span>
            )}
          </div>
        </figure>

        <div className="pj-text" data-no-cut>
          <Title className="pj-title" id={`pj-${p.slug}-title`}>
            <span className="pj-w" style={at(0.45)}>
              {p.title}
            </span>
          </Title>
          <p className="pj-tagline pj-w" style={at(0.9)}>
            {p.tagline}
          </p>
          <div className="pj-notes pj-wd" style={at(1.2)}>
            {p.notes.map((b, k) =>
              b.kind === "p" ? (
                <p key={k}>{b.text}</p>
              ) : (
                <ol key={k}>
                  {b.items.map((t, j) => (
                    <li key={j}>
                      <span className="pj-no" aria-hidden="true">
                        {pad2(j + 1)}
                      </span>
                      <span>{t}</span>
                    </li>
                  ))}
                </ol>
              ),
            )}
          </div>
          {(p.stack.length > 0 || p.role) && (
            <dl className="pj-spec pj-wd" style={at(1.8)}>
              {p.stack.length > 0 && (
                <div>
                  <dt>Built with</dt>
                  <dd>
                    {p.stack.map((s, k) => (
                      <span key={s}>
                        {k > 0 && <span className="pj-sep" aria-hidden="true" />}
                        {s}
                      </span>
                    ))}
                  </dd>
                </div>
              )}
              {p.role && (
                <div>
                  <dt>Role</dt>
                  <dd className="pj-role">{p.role}</dd>
                </div>
              )}
            </dl>
          )}
          {links.length > 0 && (
            <ul className="pj-links">
              {links.map((l, k) => (
                <li key={l.href}>
                  <a className="pj-link pj-w" style={at(2.3 + k * 0.12)} href={l.href} target="_blank" rel="noopener noreferrer">
                    {l.label}
                    <span aria-hidden="true">&nbsp;&#8599;</span>
                    <span className="pj-sr"> (opens in a new tab)</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
          {p.more && !solo && (
            <a className="pj-more pj-w" style={at(2.7)} href={`/projects/${p.slug}`}>
              <span className="stitch-in">Open the drafting file</span> <span aria-hidden="true">&rarr;</span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
