import { ImageResponse } from "next/og";
import sharp from "sharp";
import { getProject } from "@/lib/projects/data";
import type { Logo } from "@/lib/projects/logo";
import { C, Foot, OG_SIZE, OG_TYPE, ogFonts, Sheet } from "@/lib/og/card";

/* A project's card: its sketchbook page, as a drafting sheet. The title
   block across the top, the logo in its frame, the name and what it is.
   The logo is redrawn from the same checked geometry the page draws (never
   the raw file), in the site's ink. */

export const alt = "A project from the sketchbook of Ashfaq Khan Rafin";
export const size = OG_SIZE;
export const contentType = OG_TYPE;

const attr = (v: string) => v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

async function logoPng(logo: Logo) {
  const [x, y, w, h] = logo.viewBox;
  const body = logo.shapes
    .map((s) => {
      const a = Object.entries(s.attrs)
        .map(([k, v]) => `${k}="${attr(v)}"`)
        .join(" ");
      return `<${s.tag} ${a}${s.filled ? ` fill="${C.ink}"` : ""}/>`;
    })
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="600" height="${Math.round((600 * h) / w)}" fill="none" stroke="${C.ink}" stroke-width="${(w / 200) * 4.5}" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  return `data:image/png;base64,${png.toString("base64")}`;
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [fonts, data] = await Promise.all([ogFonts(), getProject(slug)]);
  const p = data?.project;
  const logo = p?.logo ? await logoPng(p.logo).catch(() => null) : null;
  const cell = { display: "flex", flexDirection: "column" as const, gap: 6, padding: "12px 22px 14px" };
  const lbl = { fontFamily: "Mono", fontSize: 15, letterSpacing: 3, textTransform: "uppercase" as const, color: C.thread };
  const val = { fontFamily: "Mono", fontSize: 21, letterSpacing: 2, textTransform: "uppercase" as const, color: C.ink };
  return new ImageResponse(
    (
      <Sheet>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "40px 52px 0" }}>
          {/* the title block */}
          <div style={{ display: "flex", border: `2px solid ${C.ink}` }}>
            <div style={cell}>
              <span style={lbl}>Sheet</span>
              <span style={val}>{data ? `${String(data.index + 1).padStart(2, "0")} / ${String(data.count).padStart(2, "0")}` : "—"}</span>
            </div>
            <div style={{ ...cell, flex: 1, borderLeft: `2px solid ${C.ink}` }}>
              <span style={lbl}>Subject</span>
              <span style={val}>{p?.kind ?? "Projects"}</span>
            </div>
            <div style={{ ...cell, borderLeft: `2px solid ${C.ink}` }}>
              <span style={lbl}>Year</span>
              <span style={val}>{p?.year ?? ""}</span>
            </div>
          </div>
          <div style={{ display: "flex", gap: 44, marginTop: 34 }}>
            <div
              style={{
                width: 300,
                height: 300,
                flexShrink: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                border: `1.5px solid rgba(74, 12, 24, 0.45)`,
                backgroundColor: "#fbf8f1",
                backgroundImage: "linear-gradient(rgba(140,47,67,0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(140,47,67,0.12) 1px, transparent 1px)",
                backgroundSize: "20px 20px",
              }}
            >
              {logo && <img src={logo} alt="" width={230} height={230} style={{ width: 230, height: 230, objectFit: "contain" }} />}
            </div>
            <div style={{ display: "flex", flexDirection: "column", flex: 1, paddingTop: 4 }}>
              <span style={{ fontFamily: "Display", fontSize: 84, lineHeight: 1, letterSpacing: -1, color: C.ink }}>{p?.title ?? "Projects"}</span>
              {p && <span style={{ marginTop: 18, fontFamily: "Read", fontStyle: "italic", fontSize: 31, lineHeight: 1.3, color: C.thread }}>{p.tagline}</span>}
              {p && p.stack.length > 0 && (
                <span style={{ marginTop: 22, fontFamily: "Mono", fontSize: 18, letterSpacing: 2, textTransform: "uppercase", color: C.ink, lineHeight: 1.5 }}>
                  {p.stack.slice(0, 7).join(" · ")}
                </span>
              )}
            </div>
          </div>
        </div>
        <Foot left="The sketchbook" right="Ashfaq Khan Rafin" />
      </Sheet>
    ),
    { ...size, fonts },
  );
}
