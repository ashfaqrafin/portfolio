import { ImageResponse } from "next/og";
import { OG_SIZE, OG_TYPE, ogFonts, PageCard } from "@/lib/og/card";

export const alt = "How this site was made: the rules, the drawings, the motion and the tools";
export const size = OG_SIZE;
export const contentType = OG_TYPE;

export default async function Image() {
  const fonts = await ogFonts();
  return new ImageResponse(
    <PageCard
      kicker="Colophon · the making of"
      title="How this site was made"
      line="One burgundy ink on one sheet of paper: the rules it keeps, the drawings it's made from, and how it moves."
      foot="The making of"
    />,
    { ...size, fonts },
  );
}
