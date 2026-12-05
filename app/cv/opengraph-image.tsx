import { ImageResponse } from "next/og";
import { OG_SIZE, OG_TYPE, ogFonts, PageCard } from "@/lib/og/card";
import { getProfile } from "@/lib/site/data";

export const alt = "The CV of Ashfaq Khan Rafin";
export const size = OG_SIZE;
export const contentType = OG_TYPE;

export default async function Image() {
  const [fonts, profile] = await Promise.all([ogFonts(), getProfile()]);
  return new ImageResponse(<PageCard kicker="CV" title={profile.name} line={profile.about} foot="Curriculum vitae" />, { ...size, fonts });
}
