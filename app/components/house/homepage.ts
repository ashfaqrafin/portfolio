import type { ProjectArt } from "@/lib/projects/data";
import type { Logo } from "@/lib/projects/logo";
import type { RoomKind } from "@/lib/projects/rooms";
import { TINT, type Tint } from "./tint.ts";

/* A project's home page, for the computer in its room.

   A project that's online has its own, and that's what is on the screen: a
   photograph of it from across the room (npm run sites takes it), the site
   itself at the desk. Until then this makes one up from the project's file. It's
   laid out once, here, in hundredths of the screen's width, and drawn twice:
   on a canvas for the screen as it's seen from the street, and as a real page
   (Homepage.tsx) for whoever sits down at it. So the one can turn into the
   other without anything moving.

   Every kind of room has its own look, so no two look alike from outside. */

type Look = {
  ground: Tint;
  text: Tint;
  accent: Tint;
  /** what the drawing stands on, and what it's drawn in */
  panel: Tint;
  mark: Tint;
  /** the drawing beside the name, over it, or under a newspaper's masthead */
  plan: "beside" | "poster" | "masthead";
  /** beside, on the left */
  flip?: boolean;
};
export const HOMES: Record<RoomKind, Look> = {
  workshop: { ground: "night", text: "note", accent: "rose", panel: "wine", mark: "rose", plan: "beside" },
  newsroom: { ground: "note", text: "ink", accent: "thread", panel: "rose", mark: "ink", plan: "masthead" },
  council: { ground: "thread", text: "note", accent: "rose", panel: "wine", mark: "note", plan: "poster" },
  cafe: { ground: "rose", text: "ink", accent: "thread", panel: "note", mark: "thread", plan: "beside", flip: true },
  atelier: { ground: "blush", text: "ink", accent: "thread", panel: "thread", mark: "note", plan: "beside" },
  library: { ground: "page", text: "ink", accent: "wine", panel: "clay", mark: "note", plan: "masthead" },
};

/** all in hundredths of the screen's width, from under the browser's bar */
type Line = { x: number; y: number; w: number; size: number; middle?: boolean };
export type Fold = {
  /** down to where the screen ends */
  h: number;
  nav: { h: number; mark: number; name: number; links: number };
  pad: number;
  kicker: Line;
  title: Line;
  tagline: Line;
  go: { y: number; h: number; size: number; x: number; middle?: boolean };
  art: { x: number; y: number; w: number; h: number; fill: number };
  /** the first lines of the notes, where there's a column for them */
  lead: Line | null;
};

export function fold({ title, tagline }: { title: string; tagline: string }, room: RoomKind, tall: boolean): Fold {
  const { plan, flip } = HOMES[room];
  // the display face runs about half as wide as it's high
  const fit = (w: number, most: number) => Math.min(most, w / (Math.max(3, title.length) * 0.56));
  // and the reading face a little narrower: a long tagline is set smaller, to keep to its lines
  const keep = (w: number, lines: number, most: number) => Math.min(most, (w * lines * (lines > 1 ? 0.86 : 1)) / (tagline.length * 0.44));
  if (tall) {
    const size = fit(88, 17);
    const go = 57 + size * 1.1;
    return {
      h: 151,
      nav: { h: 16, mark: 7.5, name: 5.6, links: 0 },
      pad: 6,
      kicker: { x: 6, y: 21, w: 88, size: 3 },
      title: { x: 6, y: 26.5, w: 88, size },
      tagline: { x: 6, y: 30 + size * 1.1, w: 86, size: keep(86, 3, 5.8) },
      go: { x: 6, y: go, h: 11.5, size: 3.1 },
      art: { x: 6, y: go + 18.5, w: 88, h: 126.5 - go, fill: 0.72 },
      lead: null,
    };
  }
  const base = { h: 59.2, nav: { h: 7, mark: 3.2, name: 2.2, links: 1.1 }, pad: 5.5 };
  if (plan === "poster") {
    const size = fit(80, 11.5);
    return {
      ...base,
      art: { x: 41, y: 9, w: 18, h: 18, fill: 0.94 },
      kicker: { x: 10, y: 28.6, w: 80, size: 1.2, middle: true },
      title: { x: 5, y: 30.6, w: 90, size, middle: true },
      tagline: { x: 12, y: 32.4 + size * 1.12, w: 76, size: keep(76, 1, 2.3), middle: true },
      go: { x: 50, y: 51.2, h: 4.6, size: 1.12, middle: true },
      lead: null,
    };
  }
  if (plan === "masthead") {
    const size = fit(89, 11);
    return {
      ...base,
      kicker: { x: 5.5, y: 8.2, w: 89, size: 1.15, middle: true },
      title: { x: 5.5, y: 10.4, w: 89, size, middle: true },
      tagline: { x: 12, y: 11.6 + size * 1.12, w: 76, size: keep(76, 1, 2.1), middle: true },
      art: { x: 5.5, y: 19.4 + size, w: 47, h: 26, fill: 0.86 },
      lead: { x: 56, y: 19.4 + size, w: 38.5, size: 1.62 },
      go: { x: 56, y: 52, h: 4.6, size: 1.12 },
    };
  }
  const x = flip ? 49.5 : 5.5;
  const size = fit(45, 11);
  const y = 25 - size * 0.55;
  return {
    ...base,
    kicker: { x, y: y - 2.9, w: 45, size: 1.2 },
    title: { x, y, w: 46, size },
    tagline: { x, y: y + size * 1.1 + 1.6, w: 41, size: keep(41, 3, 2.5) },
    go: { x, y: 46, h: 4.6, size: 1.12 },
    art: { x: flip ? 5.5 : 55, y: 10, w: 39.5, h: 43.5, fill: 0.74 },
    lead: null,
  };
}

/** the words on it, the same in both */
export const READ_ON = "See how it works";
export const NOTES = "The notes";
export const linksOf = (p: { stack: string[] }) => ["How it works", ...(p.stack.length ? ["Built with"] : []), "Notes"];

/** the project's drawing in one colour, as an image */
export function logoSrc(logo: Logo, colour: string) {
  const [x, y, w, h] = logo.viewBox;
  const sw = Math.max(w, h) * 0.022;
  const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  const shapes = logo.shapes
    .map((s) => `<${s.tag} ${Object.entries(s.attrs).map(([k, v]) => `${k}="${esc(v)}"`).join(" ")} fill="${s.filled || s.solid ? colour : "none"}" ${s.solid ? "" : `stroke="${colour}" stroke-width="${sw}"`} stroke-linecap="round" stroke-linejoin="round"/>`)
    .join("");
  const k = 640 / Math.max(w, h);
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${w * k}" height="${h * k}">${shapes}</svg>`)}`;
}

export type Homely = {
  title: string;
  slug: string;
  tagline: string;
  kind: string;
  /** the first lines of its notes */
  lead: string;
  stack: string[];
  room: RoomKind;
  logo: Logo | null;
  art: ProjectArt | null;
  /** where it's online */
  host: string | null;
  /** photographs of its home page there */
  home: { wide: string; tall: string } | null;
};
export type Faces = { display: string; mono: string; read: string };

/** what's on the screen from across the room; `bar` is the browser's own, in hundredths of the width */
export function drawHome(cv: HTMLCanvasElement, p: Homely, img: HTMLImageElement | null, photo: HTMLImageElement | null, f: Faces, bar: number, tall: boolean) {
  const g = cv.getContext("2d")!;
  const u = cv.width / 100;
  const top = bar * u;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, cv.width, cv.height);
  g.textBaseline = "alphabetic";
  const look = HOMES[p.room];
  const text = TINT[look.text];

  if (photo) {
    const k = Math.max(cv.width / photo.naturalWidth, (cv.height - top) / photo.naturalHeight);
    g.fillStyle = "#fff";
    g.fillRect(0, top, cv.width, cv.height);
    g.drawImage(photo, 0, top, photo.naturalWidth * k, photo.naturalHeight * k);
  } else page();

  // the browser it's in
  g.fillStyle = TINT.page;
  g.fillRect(0, 0, cv.width, top);
  g.fillStyle = TINT.clay;
  g.fillRect(0, top - Math.max(1, u * 0.12), cv.width, Math.max(1, u * 0.12));
  [TINT.thread, TINT.clay, TINT.dusk].forEach((c, i) => {
    g.fillStyle = c;
    g.beginPath();
    g.arc((bar * 0.46 + i * bar * 0.4) * u, top / 2, bar * 0.13 * u, 0, Math.PI * 2);
    g.fill();
  });
  g.textAlign = "left";
  g.fillStyle = TINT.wine;
  g.font = `400 ${bar * 0.3 * u}px ${f.mono}`;
  g.fillText(p.host ?? `~/projects/${p.slug}`, bar * 1.75 * u, top * 0.6);

  function page() {
    const l = fold(p, p.room, tall);
    const say = (s: string, at: Line, font: string, colour: string, lh = 1.3, most = 9) => {
      g.font = font;
      g.fillStyle = colour;
      g.textAlign = at.middle ? "center" : "left";
      const x = (at.middle ? at.x + at.w / 2 : at.x) * u;
      const lines: string[] = [];
      let line = "";
      // a line can end at a space, or after a hyphen
      for (const word of s.split(/(?<=\s)|(?<=\w-)/)) {
        if (line && g.measureText((line + word).trimEnd()).width > at.w * u) {
          lines.push(line.trimEnd());
          line = word;
        } else line += word;
      }
      lines.push(line);
      // the middle of a line box is about where the middle of its small letters is
      lines.slice(0, most).forEach((s, i) => g.fillText(s, x, top + (at.y + at.size * lh * (i + 0.5) + at.size * 0.31) * u));
    };
    const spaced = (em: string, draw: () => void) => {
      if ("letterSpacing" in g) g.letterSpacing = em;
      draw();
      if ("letterSpacing" in g) g.letterSpacing = "0px";
    };
    const pill = (s: string, x: number, solid: boolean) => {
      const px = l.go.size * u;
      g.font = `700 ${px}px ${f.mono}`;
      let w = 0;
      spaced(`${px * 0.06}px`, () => {
        w = g.measureText(s).width + l.go.h * 1.1 * u;
        g.beginPath();
        g.roundRect(x * u, top + l.go.y * u, w, l.go.h * u, l.go.h * u);
        g.fillStyle = g.strokeStyle = text;
        g.lineWidth = Math.max(1, u * 0.14);
        if (solid) g.fill();
        else g.stroke();
        g.fillStyle = solid ? TINT[look.ground] : text;
        g.textAlign = "left";
        g.fillText(s, x * u + l.go.h * 0.55 * u, top + (l.go.y + l.go.h / 2 + l.go.size * 0.34) * u);
      });
      return w / u;
    };

    g.fillStyle = TINT[look.ground];
    g.fillRect(0, top, cv.width, cv.height);

    // its name, and where to go
    g.fillStyle = text;
    g.textAlign = "left";
    g.font = `400 ${l.nav.name * u}px ${f.display}`;
    const mid = l.nav.h / 2;
    g.fillText(p.title, (l.pad + (p.logo ? l.nav.mark + 1 : 0)) * u, top + (mid + l.nav.name * 0.33) * u);
    if (l.nav.links) {
      g.font = `400 ${l.nav.links * u}px ${f.mono}`;
      g.textAlign = "right";
      let x = 100 - l.pad;
      for (const s of linksOf(p).reverse()) {
        g.fillText(s, x * u, top + (mid + l.nav.links * 0.34) * u);
        x -= g.measureText(s).width / u + 3;
      }
    }
    if (look.plan === "masthead" && !tall) {
      g.fillStyle = text;
      for (const [y, h] of [[l.nav.h, 0.14], [l.tagline.y + 4.2, 0.35]]) g.fillRect(l.pad * u, top + y * u, (100 - l.pad * 2) * u, h * u);
    }

    // the drawing
    const a = l.art;
    if (look.plan !== "poster" || tall) {
      g.fillStyle = p.art ? TINT.paper : TINT[look.panel];
      g.fillRect(a.x * u, top + a.y * u, a.w * u, a.h * u);
    }
    if (!img && !p.logo && !p.art) {
      // no drawing yet: its initial
      g.fillStyle = TINT[look.mark];
      g.textAlign = "center";
      g.font = `400 ${a.h * 0.7 * u}px ${f.display}`;
      g.fillText(p.title[0], (a.x + a.w / 2) * u, top + (a.y + a.h * (0.5 + 0.7 * 0.31)) * u);
    }
    if (img) {
      const k = Math.min((a.w * a.fill * u) / img.naturalWidth, (a.h * a.fill * u) / img.naturalHeight);
      const [w, h] = [img.naturalWidth * k, img.naturalHeight * k];
      g.drawImage(img, (a.x + a.w / 2) * u - w / 2, top + (a.y + a.h / 2) * u - h / 2, w, h);
      if (p.logo) {
        const k = Math.min(l.nav.mark / img.naturalWidth, l.nav.mark / img.naturalHeight) * u;
        g.globalAlpha = 1;
        g.drawImage(img, l.pad * u, top + (mid - l.nav.mark / 2) * u, img.naturalWidth * k, img.naturalHeight * k);
      }
    }

    spaced(`${l.kicker.size * 0.12 * u}px`, () => say(p.kind.toUpperCase(), l.kicker, `400 ${l.kicker.size * u}px ${f.mono}`, TINT[look.accent]));
    say(p.title, l.title, `400 ${l.title.size * u}px ${f.display}`, text, 1.1, 1);
    say(p.tagline, l.tagline, `italic 400 ${l.tagline.size * u}px ${f.read}`, look.ground === "night" || look.ground === "thread" ? TINT.rose : TINT[look.accent], 1.3, 3);
    if (l.lead) say(p.lead, l.lead, `400 ${l.lead.size * u}px ${f.read}`, text, 1.45, 7);
    if (l.go.middle) {
      // measured first, to be set in the middle
      g.font = `700 ${l.go.size * u}px ${f.mono}`;
      const wide = [READ_ON, NOTES].reduce((n, s) => n + g.measureText(s).width / u + s.length * l.go.size * 0.06 + l.go.h * 1.1, 1.2);
      const w = pill(READ_ON, l.go.x - wide / 2, true);
      pill(NOTES, l.go.x - wide / 2 + w + 1.2, false);
    } else {
      const w = pill(READ_ON, l.go.x, true);
      pill(NOTES, l.go.x + w + 1.2 * (tall ? 2 : 1), false);
    }
  }
}
