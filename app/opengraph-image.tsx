import { ImageResponse } from "next/og";
import { C, Foot, OG_SIZE, OG_TYPE, ogFonts, pngDataUrl, Sheet } from "@/lib/og/card";
import { getProfile } from "@/lib/site/data";
import { SITE_URL } from "@/lib/site/url";

/* The site's card: the hero's headline with its aside written in the margin,
   who I am in plain words, and the unified creative, the hero's last stage.
   Every page without a card of its own shows this one. */

export const alt = "Ashfaq Khan Rafin. Pick a lane, or don't: tailor, programmer and economist on one sketchbook page.";
export const size = OG_SIZE;
export const contentType = OG_TYPE;

export default async function Image() {
  const [fonts, profile, figure] = await Promise.all([ogFonts(), getProfile(), pngDataUrl("public/hero/avatar-4.webp", 560)]);
  return new ImageResponse(
    (
      <Sheet>
        <div style={{ display: "flex", flexDirection: "column", width: 700, padding: "64px 0 0 60px" }}>
          <span style={{ fontFamily: "Mono", fontSize: 20, letterSpacing: 5, textTransform: "uppercase", color: C.thread }}>{profile.name}</span>
          <div style={{ display: "flex", alignItems: "baseline", marginTop: 26 }}>
            <span style={{ fontFamily: "Display", fontSize: 104, lineHeight: 1, letterSpacing: -1, color: C.ink }}>Pick a lane.</span>
          </div>
          <div style={{ display: "flex", marginTop: 6, marginLeft: 8 }}>
            <span
              style={{
                fontFamily: "Hand",
                fontSize: 86,
                lineHeight: 1,
                color: C.thread,
                transform: "rotate(-4deg)",
                paddingBottom: 6,
                borderBottom: `4px dashed ${C.thread}`,
              }}
            >
              or don&rsquo;t.
            </span>
          </div>
          <p style={{ marginTop: 40, fontFamily: "Read", fontStyle: "italic", fontSize: 29, lineHeight: 1.35, color: C.ink }}>{profile.about}</p>
        </div>
        <img src={figure} alt="" height={540} style={{ position: "absolute", right: 70, bottom: 0, height: 540 }} />
        <Foot left={SITE_URL.replace(/^https?:\/\//, "")} right="" />
      </Sheet>
    ),
    { ...size, fonts },
  );
}
