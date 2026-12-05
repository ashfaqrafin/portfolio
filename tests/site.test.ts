import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { parseCaseFile } from "../lib/projects/cases.ts";
import { parseProjectFile } from "../lib/projects/file.ts";
import { cvSchema, parseSiteFile, profileSchema, voicesSchema } from "../lib/site/schema.ts";

/* The site's own words (content/site/), the case studies (content/projects/
   cases/) and the photographs projects point at: all valid, all there. */

const ROOT = path.join(import.meta.dirname, "..");
const SITE = path.join(ROOT, "content", "site");
const PROJECTS = path.join(ROOT, "content", "projects");
const read = (f: string) => readFileSync(f, "utf8");

test("site: the profile, voices and CV files are valid", () => {
  const profile = parseSiteFile("profile.yaml", read(path.join(SITE, "profile.yaml")), profileSchema);
  assert.ok(profile.about.length > 0);
  if (existsSync(path.join(SITE, "voices.yaml"))) parseSiteFile("voices.yaml", read(path.join(SITE, "voices.yaml")), voicesSchema);
  if (existsSync(path.join(SITE, "cv.yaml"))) parseSiteFile("cv.yaml", read(path.join(SITE, "cv.yaml")), cvSchema);
});

test("site: a bad profile fails loudly, naming the file and the field", () => {
  assert.throws(
    () => parseSiteFile("profile.yaml", "name: A\nabout: B\nlinks:\n  email: not-an-email\n", profileSchema),
    /profile\.yaml is invalid: links\.email/,
  );
  assert.throws(() => parseSiteFile("profile.yaml", "name: A\nabout: B\nlinks: { email: a@b.co }\nnow: { updated: 2026-13 }\n", profileSchema), /now\.updated/);
  assert.throws(() => parseSiteFile("profile.yaml", "name: A\nabout: B\nlinks: { email: a@b.co, linkedin: 'javascript:alert(1)' }\n", profileSchema), /links\.linkedin/);
  assert.throws(() => parseSiteFile("voices.yaml", "voices:\n  - quote: Hi\n    name: X\n", voicesSchema), /voices\.0\.role/);
  // an empty CV is a CV with nothing in it yet
  assert.deepEqual(parseSiteFile("cv.yaml", "", cvSchema), { education: [], experience: [], awards: [], languages: [] });
});

test("cases: every case study parses, and belongs to a project", () => {
  const dir = path.join(PROJECTS, "cases");
  if (!existsSync(dir)) return;
  const projects = new Set(readdirSync(PROJECTS).filter((n) => n.endsWith(".md")).map((n) => n.slice(0, -3)));
  for (const n of readdirSync(dir).filter((n) => n.endsWith(".md"))) {
    const slug = n.slice(0, -3);
    assert.ok(projects.has(slug), `cases/${n} has no project content/projects/${slug}.md`);
    parseCaseFile(slug, read(path.join(dir, n)));
  }
});

test("cases: prompts in comments never show; a published case needs words", () => {
  const c = parseCaseFile("x", "---\ndraft: true\n---\n<!-- write here -->\n");
  assert.equal(c.draft, true);
  assert.equal(c.body, "");
  assert.throws(() => parseCaseFile("x", "---\ndraft: false\n---\n<!-- only a prompt -->\n"), /nothing in it/);
  assert.equal(parseCaseFile("x", "## Hello\n\n<!-- a note -->Words.").body, "## Hello\n\nWords.");
});

test("cases: a section still to be written isn't shown as an empty heading", () => {
  const md = "## The problem\n\nWords.\n\n## My part\n\n## Decisions\n\n### Empty one\n\n### Written one\n\nWhy.\n\n## Next time\n";
  assert.equal(parseCaseFile("x", md).body, "## The problem\n\nWords.\n\n## Decisions\n\n### Written one\n\nWhy.");
  // a heading inside fenced code is code, not a section
  const code = "## Setup\n\n```sh\n# a comment\n```";
  assert.equal(parseCaseFile("x", code).body, code);
});

test("projects: photos are files in public/projects/<slug>/, described, and there", () => {
  const ok = parseProjectFile(
    "coat",
    "---\ntitle: Coat\ntagline: A coat.\nyear: 2026\nkind: Garment\nphotos:\n  - src: /projects/coat/front.jpg\n    alt: The coat, from the front\n---\nA coat.\n",
  );
  assert.equal(ok.photos[0].src, "/projects/coat/front.jpg");
  for (const src of ["https://evil.example/x.jpg", "/projects/coat/../../x.jpg", "/elsewhere/x.jpg", "/projects/coat/x.svg"]) {
    assert.throws(() => parseProjectFile("coat", `---\ntitle: C\ntagline: C\nyear: 2026\nkind: G\nphotos:\n  - src: ${src}\n    alt: a\n---\nC\n`), /photos/, src);
  }
  for (const n of readdirSync(PROJECTS).filter((n) => n.endsWith(".md"))) {
    const p = parseProjectFile(n.slice(0, -3), read(path.join(PROJECTS, n)));
    for (const ph of p.photos) assert.ok(existsSync(path.join(ROOT, "public", ph.src)), `${n}: ${ph.src} is not in public/`);
  }
});
