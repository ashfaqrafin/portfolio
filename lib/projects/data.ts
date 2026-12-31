import "server-only";
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { cacheLife, cacheTag } from "next/cache";
import sharp from "sharp";
import { parseCaseFile } from "./cases.ts";
import { parseProjectFile, type Project } from "./file.ts";
import { classifyLogo, type Logo } from "./logo.ts";

/* The projects: content/projects/<slug>.md, each with an optional
   <slug>.svg logo beside it. Read once and cached; edit the files and redeploy
   (the dev server needs a restart to see hand edits, like the articles).

   A logo is either line art, drawn stroke by stroke in the page, or an
   illustration (a traced drawing too big to draw that way), which the page
   shades in from an image rendered by app/api/projects/[slug]/art. */

export const PROJECTS_TAG = "projects";
const DIR = path.join(process.cwd(), "content", "projects");

/** an illustration: its image and its natural size */
export type ProjectArt = { src: string; w: number; h: number };
/** a photograph of the real thing, with its size (so the page doesn't shift as it loads) */
export type ProjectPhoto = Project["photos"][number] & { w: number; h: number };
/** photographs of a live site's home page, as a wide screen and a tall one show it */
export type HomePhotos = { wide: string; tall: string };
export type ProjectData = Omit<Project, "photos"> & {
  /** what its computer shows from across the room, once it has a live site and `npm run sites` has been to see it */
  home: HomePhotos | null;
  logo: Logo | null;
  art: ProjectArt | null;
  photos: ProjectPhoto[];
  /** the case study (content/projects/cases/<slug>.md), when there is one and it isn't a draft */
  caseStudy: string | null;
  /** its own page has more than its drafting sheet does: a case study, or photographs */
  more: boolean;
};

/** a short hash of the drawing, so its image URL changes whenever the file does */
export function artVersion(svg: string) {
  return createHash("sha256").update(svg).digest("hex").slice(0, 12);
}

/** the published case study for a project, or null */
async function caseStudyOf(slug: string): Promise<string | null> {
  let text: string;
  try {
    text = await readFile(path.join(DIR, "cases", `${slug}.md`), "utf8");
  } catch {
    return null;
  }
  const c = parseCaseFile(slug, text);
  return c.draft ? null : c.body;
}

/** public/projects/<slug>/home.webp and home-tall.webp; the address changes whenever the picture does */
async function homeOf(slug: string): Promise<HomePhotos | null> {
  const at = async (name: string) => {
    const bytes = await readFile(path.join(process.cwd(), "public", "projects", slug, name)).catch(() => null);
    return bytes && `/projects/${slug}/${name}?v=${createHash("sha256").update(bytes).digest("hex").slice(0, 12)}`;
  };
  const [wide, tall] = await Promise.all([at("home.webp"), at("home-tall.webp")]);
  return wide ? { wide, tall: tall ?? wide } : null;
}

async function measure(photo: Project["photos"][number]): Promise<ProjectPhoto> {
  const file = path.join(process.cwd(), "public", photo.src);
  const meta = await sharp(file)
    .metadata()
    .catch(() => {
      throw new Error(`[projects] photo ${photo.src} isn't in public/ (or isn't an image)`);
    });
  // a phone photo's EXIF orientation turns it a quarter: the browser shows it turned, so swap
  const turned = (meta.orientation ?? 1) >= 5;
  return { ...photo, w: (turned ? meta.height : meta.width) ?? 4, h: (turned ? meta.width : meta.height) ?? 3 };
}

export async function getProjects(): Promise<ProjectData[]> {
  "use cache";
  cacheTag(PROJECTS_TAG);
  cacheLife("max");
  let names: string[];
  try {
    names = await readdir(DIR);
  } catch {
    return [];
  }
  const projects = await Promise.all(
    names
      .filter((n) => n.endsWith(".md"))
      .map(async (n): Promise<ProjectData> => {
        const slug = n.slice(0, -3);
        const project = parseProjectFile(slug, await readFile(path.join(DIR, n), "utf8"));
        let logo: Logo | null = null;
        let art: ProjectArt | null = null;
        if (names.includes(`${slug}.svg`)) {
          const svg = await readFile(path.join(DIR, `${slug}.svg`), "utf8");
          const kind = classifyLogo(svg);
          if (kind?.kind === "lines") logo = kind.logo;
          else if (kind?.kind === "art") {
            const [, , w, h] = kind.art.viewBox;
            art = { src: `/api/projects/${slug}/art?v=${artVersion(svg)}`, w, h };
          }
          // a broken logo shouldn't take the page down: the page draws a blank frame
          else console.warn(`[projects] ${slug}.svg: nothing in it can be drawn`);
        }
        const photos = await Promise.all(project.photos.map(measure));
        const [caseStudy, home] = await Promise.all([caseStudyOf(slug), project.site ? homeOf(slug) : null]);
        return { ...project, logo, art, home, photos, caseStudy, more: !!caseStudy || photos.length > 0 };
      }),
  );
  return projects.filter((p) => !p.draft).sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
}

/** one project, and its neighbours in the house */
export async function getProject(slug: string) {
  const all = await getProjects();
  const i = all.findIndex((p) => p.slug === slug);
  if (i < 0) return null;
  return { project: all[i], index: i, count: all.length, prev: all[i - 1] ?? null, next: all[i + 1] ?? null };
}
