import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { ReactNode } from "react";
import sharp from "sharp";

/* The share cards (opengraph-image.tsx beside each page): what a link to the
   site shows when it's pasted into a message or a post. 1200 × 630, drawn
   with next/og in the site's own ink, paper and faces (the TTFs in fonts/,
   SIL Open Font License; the licences are beside them). */

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_TYPE = "image/png";

export const C = {
  ink: "#4a0c18",
  thread: "#8c2f43",
  paper: "#f8f3ea",
  desk: "#f0e6d2",
  note: "#fffaf0",
  flag: "#c8102e",
  term: "#2a0a12",
  termText: "#f5e6e0",
  termPrompt: "#f2c4cb",
  filmPaper: "#fbf6ea",
  filmRed: "#e2371f",
  filmInk: "#17110f",
};

const FONTS = path.join(process.cwd(), "lib", "og", "fonts");
const font = (file: string) => readFile(path.join(FONTS, file));

export async function ogFonts(withPoster = false) {
  const [display, hand, mono, monoBold, read, poster] = await Promise.all([
    font("DMSerifDisplay-Regular.ttf"),
    font("Caveat-SemiBold.ttf"),
    font("SpaceMono-Regular.ttf"),
    font("SpaceMono-Bold.ttf"),
    font("Newsreader-Italic.ttf"),
    withPoster ? font("Anton-Regular.ttf") : Promise.resolve(null),
  ]);
  return [
    { name: "Display", data: display, weight: 400 as const, style: "normal" as const },
    { name: "Hand", data: hand, weight: 600 as const, style: "normal" as const },
    { name: "Mono", data: mono, weight: 400 as const, style: "normal" as const },
    { name: "Mono", data: monoBold, weight: 700 as const, style: "normal" as const },
    { name: "Read", data: read, weight: 400 as const, style: "italic" as const },
    ...(poster ? [{ name: "Poster", data: poster, weight: 400 as const, style: "normal" as const }] : []),
  ];
}

/** a picture from public/ (or anywhere under the project), as a PNG data URL the card can draw */
export async function pngDataUrl(file: string, height: number) {
  const buf = await sharp(path.join(process.cwd(), file)).resize({ height, withoutEnlargement: true }).png().toBuffer();
  return `data:image/png;base64,${buf.toString("base64")}`;
}

/** the desk, and a sheet of paper on it with the site's doubled outline */
export function Sheet({ children, background = C.paper, color = C.ink }: { children: ReactNode; background?: string; color?: string }) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", background: C.desk, padding: 34 }}>
      <div style={{ position: "relative", flex: 1, display: "flex" }}>
        {/* the second, lighter line, a little off the first */}
        <div style={{ position: "absolute", top: -6, left: 5, right: -4, bottom: 5, border: `2px solid ${C.thread}`, opacity: 0.45, borderRadius: 6 }} />
        <div
          style={{
            position: "relative",
            flex: 1,
            display: "flex",
            background,
            color,
            border: `3px solid ${C.ink}`,
            borderRadius: 6,
            boxShadow: "8px 10px 0 rgba(140, 47, 67, 0.14)",
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

/** the line along the foot of a card: where it's from */
export function Foot({ left, right, color = C.thread }: { left: string; right: string; color?: string }) {
  return (
    <div
      style={{
        position: "absolute",
        left: 56,
        right: 56,
        bottom: 34,
        display: "flex",
        justifyContent: "space-between",
        fontFamily: "Mono",
        fontSize: 19,
        letterSpacing: 3,
        textTransform: "uppercase",
        color,
      }}
    >
      <span>{left}</span>
      <span>{right}</span>
    </div>
  );
}

/** a page's card: what it is, its name, and a line on it */
export function PageCard({ kicker, title, line, foot }: { kicker: string; title: string; line: string; foot: string }) {
  return (
    <Sheet>
      <div style={{ display: "flex", flexDirection: "column", padding: "78px 64px 0", width: 940 }}>
        <span style={{ fontFamily: "Mono", fontSize: 21, letterSpacing: 5, textTransform: "uppercase", color: C.thread }}>{kicker}</span>
        <span style={{ marginTop: 22, fontFamily: "Display", fontSize: 92, lineHeight: 1.02, letterSpacing: -1, color: C.ink }}>{title}</span>
        <span style={{ marginTop: 28, fontFamily: "Read", fontStyle: "italic", fontSize: 31, lineHeight: 1.38, color: C.ink }}>{line}</span>
      </div>
      <Foot left={foot} right="Ashfaq Khan Rafin" />
    </Sheet>
  );
}
