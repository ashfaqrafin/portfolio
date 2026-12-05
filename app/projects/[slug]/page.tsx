import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProjectSheet } from "@/app/components/projects/SketchBook";
import Masthead from "@/app/components/site/Masthead";
import SiteFooter from "@/app/components/site/SiteFooter";
import Markdown from "@/app/components/threadboard/Markdown";
import { getProject, getProjects } from "@/lib/projects/data";
import "@/app/components/projects/project-page.css";

/* A project's own page: its sketchbook page as the cover, drawing itself in
   as you arrive (pure CSS, so it draws without JavaScript too, and arrives
   drawn with reduced motion), then the drafting file behind it, the case
   study (content/projects/cases/<slug>.md), and the photographs of the real
   thing, toned to the site's ink until pointed at. Fully static. */

export const ensureStatic = "navigation";

export async function generateStaticParams() {
  const projects = await getProjects();
  return projects.length ? projects.map((p) => ({ slug: p.slug })) : [{ slug: "no-projects-yet" }];
}

export async function generateMetadata({ params }: PageProps<"/projects/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const data = await getProject(slug);
  if (!data) return { title: "Not found — Ashfaq Khan Rafin" };
  const p = data.project;
  return {
    title: `${p.title} — Ashfaq Khan Rafin`,
    description: p.tagline,
    alternates: { canonical: `/projects/${p.slug}` },
    openGraph: { type: "article", title: p.title, description: p.tagline, url: `/projects/${p.slug}` },
  };
}

export default async function ProjectPage({ params }: PageProps<"/projects/[slug]">) {
  const { slug } = await params;
  const data = await getProject(slug);
  if (!data) notFound();
  const { project, index, count, prev, next } = data;
  const { caseStudy, ...sheet } = project;

  return (
    <main className="page">
      <Masthead />
      <article className="sheet pjc" data-no-cut>
        <Link className="pjc-back stitch" href="/#projects">
          <span aria-hidden="true">&larr;</span> back to the sketchbook
        </Link>

        <div className="pj pj-solo">
          <div className="pj-pad">
            <div className="pj-spiral" aria-hidden="true" />
            <div className="pj-pages">
              <div className="pj-page" data-role="top" data-draw="go">
                <ProjectSheet p={sheet} i={index} n={count} solo />
              </div>
            </div>
          </div>
        </div>

        {caseStudy && (
          <section className="pjc-file" aria-labelledby="pjc-file-h">
            <p className="pjc-k" id="pjc-file-h">
              The drafting file
            </p>
            <Markdown source={caseStudy} className="md pjc-body" />
          </section>
        )}

        {project.photos.length > 0 && (
          <section className="pjc-photos" aria-labelledby="pjc-photos-h">
            <p className="pjc-k" id="pjc-photos-h">
              The real thing
            </p>
            {/* the site's one ink on its one paper: a photograph at rest is printed in them */}
            <svg className="pjc-defs" width="0" height="0" aria-hidden="true" focusable="false">
              <filter id="pjc-duo" colorInterpolationFilters="sRGB">
                <feColorMatrix type="saturate" values="0" />
                <feComponentTransfer>
                  <feFuncR type="table" tableValues="0.290 0.973" />
                  <feFuncG type="table" tableValues="0.047 0.953" />
                  <feFuncB type="table" tableValues="0.094 0.918" />
                </feComponentTransfer>
              </filter>
            </svg>
            <ul className="pjc-grid">
              {project.photos.map((ph) => (
                <li key={ph.src}>
                  <figure className="pjc-photo">
                    <span className="pjc-print" style={{ aspectRatio: `${ph.w} / ${ph.h}` }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img className="pjc-ink" src={ph.src} alt={ph.alt} width={ph.w} height={ph.h} loading="lazy" decoding="async" />
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img className="pjc-colour" src={ph.src} alt="" width={ph.w} height={ph.h} loading="lazy" decoding="async" aria-hidden="true" />
                    </span>
                    {ph.caption && <figcaption>{ph.caption}</figcaption>}
                  </figure>
                </li>
              ))}
            </ul>
          </section>
        )}

        <nav className="pjc-pager" aria-label="More projects">
          {prev ? (
            <Link href={`/projects/${prev.slug}`} rel="prev">
              <span className="pjc-pager-k">&larr; sheet {String(index).padStart(2, "0")}</span>
              <span className="pjc-pager-t">
                <span className="stitch-in">{prev.title}</span>
              </span>
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link href={`/projects/${next.slug}`} rel="next" className="pjc-pager-next">
              <span className="pjc-pager-k">sheet {String(index + 2).padStart(2, "0")} &rarr;</span>
              <span className="pjc-pager-t">
                <span className="stitch-in">{next.title}</span>
              </span>
            </Link>
          ) : (
            <span />
          )}
        </nav>
      </article>
      <SiteFooter />
    </main>
  );
}
