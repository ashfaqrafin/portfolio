import { ImageResponse } from "next/og";
import { C, OG_SIZE, OG_TYPE, ogFonts } from "@/lib/og/card";

/* The film's card: its title card, in the site's headline face and the flag's red. */

export const alt = "All of us: my world view, a film in ninety seconds";
export const size = OG_SIZE;
export const contentType = OG_TYPE;

export default async function Image() {
  const fonts = await ogFonts();
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: C.paper, color: C.ink }}>
        <span style={{ fontFamily: "Mono", fontWeight: 700, fontSize: 22, letterSpacing: 7, textTransform: "uppercase", color: C.thread }}>My world view</span>
        <span
          style={{
            marginTop: 10,
            fontFamily: "Display",
            fontSize: 224,
            lineHeight: 1,
            letterSpacing: -3,
            color: C.flag,
            textShadow: "5px 6px 0 rgba(140, 47, 67, 0.32)",
            transform: "rotate(-3deg)",
          }}
        >
          All of us
        </span>
        <span style={{ marginTop: 22, fontFamily: "Hand", fontWeight: 600, fontSize: 48, color: C.thread, transform: "rotate(-2deg)" }}>a film in 90 seconds</span>
      </div>
    ),
    { ...size, fonts },
  );
}
