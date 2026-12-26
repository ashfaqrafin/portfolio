# The site's own words

Who I am, what I'm doing, what people say, the CV, the case studies and the share cards. All of it is plain files in the repo. Each file is checked at build time, so a typo stops the build and names the file and the field, rather than quietly leaving something out. An empty section is never shown, so the site never says more than the files do.

Edit, then redeploy. In development, restart `npm run dev` to see hand edits, as with the projects. `npm run test:unit` checks every file below.

## Who I am: `content/site/profile.yaml`

| Field | Where it shows |
| --- | --- |
| `name` | the CV, the share cards, the foot of every page |
| `about` | under the headline on the home page (with "Read my CV"), at the top of the CV, on the home and CV share cards. One or two sentences. |
| `now.updated` | the month the note was last true, like `2026-11`; shown beside it, so nobody reads old news as today's |
| `now.doing`, `now.building` | "Currently", in the foot of every page: a line each, at most four |
| `now.open_to` | what you'd say yes to, after "Open to": internships, collaborations, commissions. Leave it out to say nothing. |
| `links.email`, `links.github`, `links.linkedin` | under the contact form, in the foot of every page and on the CV. A link that isn't set isn't shown; LinkedIn appears as soon as you add it. |

## What people say: `content/site/voices.yaml`

Short quotes from people you've worked with, pinned as notes under the projects on the home page: `quote`, `name` and `role` (who they are to you: "Professor, Microeconomics", "Client", "Teammate on Quorum"). Up to six. Real words only, with their say-so. While the list is empty, nothing is shown.

## The CV: `content/site/cv.yaml` and `/cv`

`/cv` is laid out as a spec sheet and prints to clean A4 with its **Save as PDF** button: no desk, masthead or foot on paper.

- **From the file:** `education`, `experience` and `awards` (each entry has `what`, plus optional `where`, `when` and up to six `notes`) and `languages`.
- **From the site itself:** Projects (every project, linked to its page), Writing (the six newest articles and a count of the rest) and "Tools I've built with" (every project's stack, plus what this site is built with). These never go out of date.

A section with nothing in it isn't shown, so the CV can start small and grow.

**Your own PDF:** sign in, open **Studio → CV** and drop a PDF in (up to 4 MB). `/cv` then shows **Download CV** first, with the file's size, and **Print this page** beside it. Visitors get exactly the file you uploaded, named after `name` in the profile (`Your-Name-CV.pdf`). Uploading another one replaces it, and **Take it down** removes it, both at once and with no redeploy. While there's no PDF, the page keeps its **Save as PDF** button.

On the live site the file is kept in the database (the `cv_file` table, from migration `0008_cv_file.sql`); without `DATABASE_URL` it's `content/cv/cv.pdf`.

## Case studies: `content/projects/cases/<slug>.md`

The drafting file behind a project's sketchbook page, shown on the project's own page (`/projects/<slug>`) under its sketchbook page.

```md
---
draft: true          # delete this line (or set false) to publish
---
## The problem
…
## What I built
…
## My part
## Decisions
### One decision
## Where it stands
## Next time
```

- **It's Markdown**, rendered like the articles. Images go in `public/projects/<slug>/`, written as `![what it shows](/projects/<slug>/name.png)`.
- **Writing prompts are HTML comments** (`<!-- … -->`) and never show.
- **An unwritten section never shows.** A heading with nothing under it is left out, so a half-written case study can go up without empty headings.
- **The drafts start from the sketchbook.** Each project has one, holding only what its sketchbook page already says, sorted under the headings. Your role, your reasons and what came of it are yours to add.
- **A draft stays off the site.** Once a project's case study is published (or it has photographs), its sketchbook page offers **Open the drafting file →**.

## Photographs of the real thing

A project file can list photographs, for a garment, a pattern or a toile. They show on the project's page as prints pinned to the board, in the site's ink and paper until pointed at, when the colour comes up through them.

```yaml
photos:                             # in content/projects/<slug>.md, up to 12
  - src: /projects/<slug>/front.jpg # a file in public/projects/<slug>/: jpg, png or webp
    alt: The jacket from the front, on the stand   # required: what's in it
    caption: First toile, calico     # optional, written under it by hand
```

The build reads each photo's size (and a phone photo's orientation), so the page doesn't shift as photos load. A missing file fails the build, as does a path outside `public/projects/`.

## Share cards

What a link shows when it's pasted into a message or a post: 1200 × 630 images in the site's ink, paper and fonts, drawn by `opengraph-image.tsx` beside each page.

| Page | Card |
| --- | --- |
| Home, and any page without its own | the headline, `about`, and the hero's last drawing |
| An article | its pin from the thread board (the Linux lane in its terminal skin) |
| A project | its drafting sheet: title block, logo, name, tagline, stack |
| `/worldview` | the film's title card |
| `/making`, `/cv` | the page's name and a line on it |

The fonts the cards draw in are in `lib/og/fonts/`, with their licences (SIL Open Font License). The site's address, used to make the card links absolute, is `SITE_URL` in `lib/site/url.ts`.

## How this site was made: `/making`

The rules the site keeps, its ink and type, the drawings it's made from (shown before and after), the film's scenes, how it moves and what it's built with. The text is written in `app/making/page.tsx`; keep it true when the site changes. The two drawings shown as they were before the scripts got to them (the intro's sheet and the education portrait) are made from `design/` by `npm run making:art`.

## Where things are

| Path | What it is |
| --- | --- |
| `content/site/` | profile, voices and CV |
| `content/projects/cases/` | case studies |
| `lib/site/` | their schemas (`schema.ts`), loading (`data.ts`) and the site's address (`url.ts`) |
| `lib/projects/cases.ts` | reading a case study |
| `app/projects/[slug]/` | a project's own page and its card |
| `app/cv/`, `app/making/` | the CV and the making-of, with their cards |
| `lib/cv/`, `app/studio/cv/`, `app/cv/download/` | the uploaded CV: its store and checks, the studio page that uploads it, the public download |
| `app/components/site/SiteFooter.tsx` | the foot of every page but the film's |
| `app/components/site/Voices.tsx` | the quotes under the projects |
| `lib/og/` | the share cards' shared parts and fonts |
| `tests/site.test.ts` | checks every file above |
| `tests/cv.test.ts` | checks what counts as a PDF, and the download's name |
