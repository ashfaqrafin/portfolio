import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import Masthead from "@/app/components/site/Masthead";
import PrintButton from "@/app/components/site/PrintButton";
import SiteFooter from "@/app/components/site/SiteFooter";
import { getBoard } from "@/lib/blog/data";
import { formatDate } from "@/lib/blog/format";
import { TOPIC_LABEL } from "@/lib/blog/topics";
import { getCvFile } from "@/lib/cv";
import { CV_URL, cvDownloadName, fileSize } from "@/lib/cv/limits";
import { getProjects } from "@/lib/projects/data";
import { STATUS_LABEL } from "@/lib/projects/status";
import { getCv, getProfile } from "@/lib/site/data";
import type { CvEntry } from "@/lib/site/schema";
import { SITE_URL } from "@/lib/site/url";
import "@/app/components/site/cv.css";

/* The CV, as a spec sheet: a title block, then ruled sections. What only I
   can say comes from content/site/cv.yaml (a section left empty isn't shown);
   the projects, the writing and the tools are read off the site itself, so
   they're never out of date.

   When I've uploaded a CV of my own (/studio/cv), that PDF is what's offered to
   take away. The page itself always prints to a clean A4 sheet, which is the
   "Save as PDF" while there's nothing uploaded. */

export const metadata: Metadata = {
  title: "CV — Ashfaq Khan Rafin",
  description: "Ashfaq Khan Rafin: education, projects, writing and tools.",
  alternates: { canonical: "/cv" },
};

/** what this site is built with, alongside the projects' own tools */
const SITE_TOOLS = ["Next.js", "React", "TypeScript", "three.js", "Canvas", "PostgreSQL"];

const monthName = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(Date.UTC(y, m - 1, 1));
};

function Entries({ items }: { items: CvEntry[] }) {
  return (
    <ul className="cv-entries">
      {items.map((e) => (
        <li key={e.what + (e.where ?? "")}>
          <span className="cv-when">{e.when ?? ""}</span>
          <div>
            <p className="cv-what">{e.what}</p>
            {e.where && <p className="cv-where">{e.where}</p>}
            {e.notes.length > 0 && (
              <ul className="cv-notes">
                {e.notes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

function Part({ no, title, children }: { no: number; title: string; children: ReactNode }) {
  const id = `cv-${title.toLowerCase().replace(/\W+/g, "-")}`;
  return (
    <section className="cv-part" aria-labelledby={id}>
      <h2 id={id}>
        <span className="cv-no" aria-hidden="true">
          {String(no).padStart(2, "0")}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

export default async function CvPage() {
  const [profile, cv, projects, board, file] = await Promise.all([getProfile(), getCv(), getProjects(), getBoard(), getCvFile()]);
  const writing = board.index.slice(0, 6);
  const tools = [...new Set([...projects.flatMap((p) => p.stack), ...SITE_TOOLS])];
  const links = [
    { label: profile.links.email, href: `mailto:${profile.links.email}` },
    profile.links.github && { label: profile.links.github.replace(/^https?:\/\/(www\.)?/, ""), href: profile.links.github },
    profile.links.linkedin && { label: profile.links.linkedin.replace(/^https?:\/\/(www\.)?/, ""), href: profile.links.linkedin },
    { label: SITE_URL.replace(/^https?:\/\//, ""), href: SITE_URL },
  ].filter((l): l is { label: string; href: string } => !!l);

  const parts: [string, ReactNode][] = [];
  if (cv.education.length) parts.push(["Education", <Entries key="e" items={cv.education} />]);
  if (cv.experience.length) parts.push(["Experience", <Entries key="x" items={cv.experience} />]);
  if (projects.length)
    parts.push([
      "Projects",
      <ul key="p" className="cv-entries">
        {projects.map((p) => (
          <li key={p.slug}>
            <span className="cv-when">{p.year}</span>
            <div>
              <p className="cv-what">
                <a className="stitch" href={`/projects/${p.slug}`}>
                  {p.title}
                </a>
                <span className="cv-kind">
                  <span className="cv-dot"> &middot; </span>
                  {p.kind}
                  {p.status && <> &middot; {STATUS_LABEL[p.status]}</>}
                  {p.role && <> &middot; {p.role}</>}
                </span>
              </p>
              <p className="cv-where">{p.tagline}</p>
              {p.stack.length > 0 && <p className="cv-stack">{p.stack.join(" · ")}</p>}
            </div>
          </li>
        ))}
      </ul>,
    ]);
  if (writing.length)
    parts.push([
      "Writing",
      // an article's link is a plain one, as on its own page: the full piece, not the quick read
      <div key="w">
        <ul className="cv-entries">
          {writing.map((a) => (
            <li key={a.slug}>
              <span className="cv-when">{formatDate(a.date)}</span>
              <div>
                <p className="cv-what">
                  <a className="stitch" href={`/blog/${a.slug}`}>
                    {a.title}
                  </a>
                  <span className="cv-kind">
                    <span className="cv-dot"> &middot; </span>
                    {TOPIC_LABEL[a.topic]}
                  </span>
                </p>
              </div>
            </li>
          ))}
        </ul>
        {board.total > writing.length && (
          <p className="cv-more">
            And {board.total - writing.length} more on{" "}
            <Link className="stitch" href="/blog">
              the thread board
            </Link>
            .
          </p>
        )}
      </div>,
    ]);
  if (cv.awards.length) parts.push(["Awards", <Entries key="a" items={cv.awards} />]);
  if (tools.length) parts.push(["Tools I've built with", <p key="t" className="cv-tools">{tools.join(" · ")}</p>]);
  if (cv.languages.length) parts.push(["Languages", <p key="l" className="cv-tools">{cv.languages.join(" · ")}</p>]);

  return (
    <main className="page">
      <Masthead />
      <article className="sheet cv" data-no-cut>
        <header className="cv-block">
          <span className="cv-cell cv-cell-grow">
            <span className="cv-lbl">Name</span>
            <span className="cv-val">{profile.name}</span>
          </span>
          <span className="cv-cell">
            <span className="cv-lbl">Sheet</span>
            <span className="cv-val">CV</span>
          </span>
          {profile.now && (
            <span className="cv-cell">
              <span className="cv-lbl">Updated</span>
              <span className="cv-val">{monthName(profile.now.updated)}</span>
            </span>
          )}
        </header>

        <div className="cv-intro">
          <h1 className="cv-title">{profile.name}</h1>
          <p className="cv-about">{profile.about}</p>
          <p className="cv-links">
            {links.map((l) => (
              <a key={l.href} className="stitch" href={l.href}>
                {l.label}
              </a>
            ))}
          </p>
          <div className="cv-take">
            {file ? (
              <>
                <a className="cv-btn" href={CV_URL} download={cvDownloadName(profile.name)} data-testid="cv-download">
                  Download CV <span aria-hidden="true">&darr;</span>
                </a>
                <span className="cv-size">PDF, {fileSize(file.size)}</span>
                <PrintButton quiet>Print this page</PrintButton>
              </>
            ) : (
              <PrintButton>Save as PDF</PrintButton>
            )}
          </div>
        </div>

        {parts.map(([title, body], i) => (
          <Part key={title} no={i + 1} title={title}>
            {body}
          </Part>
        ))}
      </article>
      <SiteFooter />
    </main>
  );
}
