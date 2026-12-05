import { ImageResponse } from "next/og";
import { C, OG_SIZE, OG_TYPE, ogFonts } from "@/lib/og/card";

/* The film's card: its title card, in its own poster face and its own red. */

export const alt = "All of us: my world view, a film in ninety seconds";
export const size = OG_SIZE;
export const contentType = OG_TYPE;

export default async function Image() {
  const fonts = await ogFonts(true);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: C.filmPaper, color: C.filmInk }}>
        <span style={{ fontFamily: "Mono", fontWeight: 700, fontSize: 22, letterSpacing: 7, textTransform: "uppercase" }}>My world view</span>
        <span
          style={{
            marginTop: 8,
            fontFamily: "Poster",
            fontSize: 230,
            lineHeight: 0.95,
            textTransform: "uppercase",
            color: C.filmRed,
            textShadow: `9px 10px 0 ${C.filmInk}`,
            transform: "rotate(-3deg)",
          }}
        >
          All of us
        </span>
        <span style={{ marginTop: 26, fontFamily: "Read", fontStyle: "italic", fontSize: 38 }}>a film in 90 seconds</span>
      </div>
    ),
    { ...size, fonts },
  );
}
