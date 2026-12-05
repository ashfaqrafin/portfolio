import { ImageResponse } from "next/og";
import { getPublishedArticle } from "@/lib/blog/data";
import { formatDate } from "@/lib/blog/format";
import { TOPIC_LABEL } from "@/lib/blog/topics";
import { C, Foot, OG_SIZE, OG_TYPE, ogFonts, Sheet } from "@/lib/og/card";

/* An article's card: its pin from the thread board, held up to the light.
   The Linux lane wears its terminal skin here too. */

export const alt = "An article from the thread board, by Ashfaq Khan Rafin";
export const size = OG_SIZE;
export const contentType = OG_TYPE;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [fonts, data] = await Promise.all([ogFonts(), getPublishedArticle(slug)]);
  const a = data?.article;
  const term = a?.topic === "linux";
  const ink = term ? C.termText : C.ink;
  const accent = term ? C.termPrompt : C.thread;
  const title = a?.title ?? "The Thread Board";
  return new ImageResponse(
    (
      <Sheet background={term ? C.term : C.note} color={ink}>
        {/* the pin it hangs from */}
        <div style={{ position: "absolute", top: 26, left: 556, width: 30, height: 30, borderRadius: 30, background: term ? C.termPrompt : C.ink }} />
        <div style={{ display: "flex", flexDirection: "column", padding: "86px 64px 0" }}>
          {a && (
            <span style={{ fontFamily: "Mono", fontSize: 21, letterSpacing: 4, textTransform: "uppercase", color: accent }}>
              {`${TOPIC_LABEL[a.topic]} · ${formatDate(a.date)} · ${a.readMins} min read`}
            </span>
          )}
          <span
            style={{
              marginTop: 24,
              fontFamily: term ? "Mono" : "Display",
              fontWeight: term ? 700 : 400,
              fontSize: title.length > 48 ? (term ? 52 : 64) : term ? 62 : 80,
              lineHeight: 1.06,
              color: ink,
            }}
          >
            {term ? `$ ${title}` : title}
          </span>
          {a?.excerpt && (
            <span style={{ marginTop: 26, fontFamily: "Read", fontStyle: "italic", fontSize: 30, lineHeight: 1.35, color: ink, opacity: 0.9 }}>
              {a.excerpt.length > 150 ? `${a.excerpt.slice(0, 148).trimEnd()}…` : a.excerpt}
            </span>
          )}
        </div>
        <Foot left="The Thread Board" right="Ashfaq Khan Rafin" color={accent} />
      </Sheet>
    ),
    { ...size, fonts },
  );
}
