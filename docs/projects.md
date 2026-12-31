# Projects: the house

Part III of the home page is a house with a room for every project and one still to let: brick, with a tiled roof, dormers and a smoking chimney, in its own bit of garden, and cut open along the street so the rooms show. It's drawn in the site's one burgundy ink (three.js): it draws itself line by line when it's scrolled to, then the colour washes in. Each room is papered in a different cloth (pinstripe, windowpane, herringbone, gingham) and furnished for its project. Pointing at a room, or at its bell on the board beside the house, turns its lamp up; dragging turns the house round.

**It's never quite still.** A spring comes down some rocks beside the house into a pool, with a paper boat on it, and the brook runs off the front of the ground and away into the paper. The tree sways and lets a leaf go now and then, birds go round the chimney, smoke unwinds from it, a cloud goes by behind, and the weathervane (a needle and thread) turns. With reduced motion all of it stands still.

**Every room has a computer with the project's home page on it**, and you can make it out from the street. Going in, the picture opens out from its card to fill the window, and one unbroken move takes you in through the open side of the room and down into the chair, where the same page is waiting:

- **A project with a live site** (`site:`) shows a photograph of its home page from the street, and at the desk the site itself, working: you can scroll it, type in it and click round it. There are buttons to reload it and to open it in its own tab.
- **A project without one yet** shows a home page made up from its file: its name, its drawing, its tagline and its points, in a look that goes with the room. It says it isn't online yet.

Behind a second tab, "The notes", is the project's drafting sheet: the logo drawing itself in pencil, the notes, what it's built with, and the links.

From the chair you can go to the next room, lean in, or stand up. Escape and the browser's Back button stand you up too, and leave the page where it was. While you're in a room the address is `/#project-<slug>`, and that link takes someone else straight to the same chair.

On a phone the house is taller and narrower, and the screens stand on end. With reduced motion there's no flying: you're simply there. Without WebGL or JavaScript, the board links to each project's own page.

**The last room is always to let.** You're in it, cutting the wallpaper for the next project. It leads to the contact form.

## When a project is finished

1. Add one line to its file:

   ```md
   site: https://your-project.example
   ```

2. Run `npm run sites`. It photographs the site's home page for the computer in its room (`public/projects/<slug>/home.webp`, and `home-tall.webp` for phones), and checks that the site may be shown there at all.

3. Commit both, and redeploy. Run `npm run sites` again whenever the site's home page changes. Without a photograph everything still works; from the street its computer just shows the made-up page.

**If it says a site won't show:** a site can refuse to be put inside another page, and many do by default; the visitor would only see a blank screen. In a Next.js project the way to allow it is usually this, in *that* project's `next.config.ts`:

```ts
async headers() {
  return [{
    source: "/:path*",
    headers: [{ key: "Content-Security-Policy", value: "frame-ancestors 'self' https://your-portfolio.example" }],
  }];
}
```

and no `X-Frame-Options` header. A site that signs people in with cookies may not keep them signed in on the screen, because browsers block cookies for a site inside another one; the button that opens it in its own tab is there for that.

## Adding a project

A new project is a new room: the house is laid out from however many there are, and stays about as tall as it's wide. When the rooms don't come out even, the odd ones make a lower wing with a terrace on it. Add two files to `content/projects/`, both named after the project's slug:

**`<slug>.md`**: frontmatter, then the notes as plain text.

```md
---
title: Community Courier
tagline: Parcels across the city, from one doorstep to the next.
year: "2026"                # or 2024 – 2025, or 2025 – now
kind: University project    # shown as the page's "Subject"
status: shipped             # optional stamp: shipped | in-progress | archived
role: Full-stack developer  # optional
site: https://example.com   # optional: the live site, shown on the screen in its room (https only)
room: cafe                  # optional: workshop | newsroom | council | cafe | atelier | library
stack: [Next.js 16, Prisma 7, PostgreSQL]   # up to 10, shown as "Built with"
links:                      # up to 4, http(s) only; the live site gets its own link by itself
  - label: Source
    href: https://github.com/ashfaqrafin/community-courier
order: 20                   # lower comes first
draft: false                # true keeps it off the site
---
An urban logistics and parcel delivery platform.

A blank line starts a new paragraph, and a run of lines starting
with "- " becomes a list.
```

**Photographs and a case study** (optional): a project can also list `photos:` of the real thing, and have a case study in `content/projects/cases/<slug>.md`. Both show on the project's own page, `/projects/<slug>`, which opens with its drafting sheet. Once either is there, the sheet offers **Open the drafting file →**. See [site.md](site.md#case-studies-contentprojectscasesslugmd).

**`<slug>.svg`** (optional): the logo the page draws.
- **Use outlines.** Every shape is drawn as a line, in the order it appears in the file, so put shapes in the order you'd sketch them.
- **Fills get hatched.** A filled shape is outlined first and then hatched in. Give a shape `fill="none"` if it should stay a line.
- **What's supported:** `path`, `circle`, `ellipse`, `rect`, `line`, `polyline` and `polygon`, with `<g>` transforms and fills.
- **What's ignored:** text, images, CSS classes and styles. Convert text to outlines in your editor first.
- **No logo?** The page draws a blank sheet with a folded corner.

**Traced line art works as-is.** Image tracers (Inkscape's Trace Bitmap, potrace, online converters) save a line drawing as ONE filled path, with every pencil line stored as a small filled outline. The reader splits that path back into its lines and keeps each hole (inside glasses, inside an outline) with its outline. The lines then draw in order from the top down with a fine pencil, at a pace set by their length, and each is inked in solid as soon as it's drawn. The tracer must use absolute coordinates, and the drawing must hold at most 240 separate lines.

**Detailed illustrations work too.** A traced drawing, like the hero avatars, is made of a few huge filled paths, and drawn stroke by stroke it would just come out as a scribble. So it's shaded in instead: a faint underdrawing appears, then back-and-forth pencil strokes sweep down the frame and reveal it in full ink.
- **Detected automatically:** any path or shape too big for line art (over 20,000 characters of path data, or more than 240 shapes) makes the file an illustration.
- **Rendered on the server:** `/api/projects/<slug>/art` renders a small WebP (about 75 KB for an avatar) from a clean copy of the SVG rebuilt from its safe shapes and colours only. The raw file is never rendered.
- **Cached:** each image URL carries a hash of the file, so a new drawing gets a new URL, and the image is otherwise cached forever.

The files are read at build time, so redeploy after editing. In development, restart `npm run dev` to pick up changes.

`npm run test:unit` checks that every project file is valid and every logo has something to draw. It fails on a bad link, an unknown field or a broken SVG.

## Safety

The logo reader keeps only geometry. Scripts, event handlers, styles, links, images and `<use>` references are dropped before anything reaches the page, so a logo file can't inject anything. Links must be `http(s)` URLs to a real domain and always open in a new tab with `noopener noreferrer`.

## Where things are

| Path | What it is |
| --- | --- |
| `content/projects/` | The projects: `.md` details and `.svg` logos |
| `lib/projects/` | Schema (`schema.ts`), file parsing (`file.ts`), the safe SVG reader and line-art/illustration detection (`logo.ts`), cached loading (`data.ts`) |
| `app/api/projects/[slug]/art` | Renders an illustration logo to WebP |
| `app/components/house/` | The house. `House.tsx` (the board, going in and out, what's on the screen), `engine.ts` (the scene, the camera, the canvas), `plan.ts` (how many rooms to a storey), `flight.ts` (the camera's path), `furnish.ts` (what's in each kind of room), `building.ts` (walls, roof, terrace, garden, the spring), `alive.ts` (the water, leaves, birds, smoke and clouds: where they are; how they move is in `shaders.ts`), `homepage.ts` and `Homepage.tsx` (the home page on a project's computer until it has its own: one layout, drawn on the screen and as a real page), `kit.ts` and `shaders.ts` (how things are drawn), `house.css` |
| `app/components/projects/` | `ProjectSheet.tsx` (the drafting sheet), `LogoDrawing.tsx`, `sheet.css` |
| `scripts/sites.mjs` | `npm run sites`: photographs each live site's home page, and checks it may be shown on its screen |

To add a kind of room: name it in `lib/projects/rooms.ts`, then give it its colours in `LOOKS` and its things in `SETS` in `furnish.ts`, and its home page a look in `HOMES` in `homepage.ts`.
