import type { Metadata } from "next";
import { Suspense } from "react";
import { Caveat, DM_Serif_Display, Newsreader, Space_Mono } from "next/font/google";
import { SITE_URL } from "@/lib/site/url";
import { ATLAS } from "./components/crossroads/crossroads";
import CutTrail from "./components/site/CutTrail";
import OwnerBar from "./components/site/OwnerBar";
import RoughDefs from "./components/site/RoughDefs";
import "./globals.css";

const display = DM_Serif_Display({
  variable: "--font-display",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
});

const hand = Caveat({
  variable: "--font-hand",
  subsets: ["latin"],
});

const mono = Space_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "700"],
});

// long-form reading face for the blog
const read = Newsreader({
  variable: "--font-read",
  subsets: ["latin"],
  style: ["normal", "italic"],
});

const DESCRIPTION =
  "A creative who can't pick a lane: tailor, fashion enthusiast, Linux tech guy \u2014 and, eventually, all of them at once.";

export const metadata: Metadata = {
  // share cards and canonical links are absolute from here (each page's card: opengraph-image.tsx)
  metadataBase: new URL(SITE_URL),
  title: "Ashfaq Khan Rafin \u2014 Portfolio",
  description: DESCRIPTION,
  openGraph: { type: "website", siteName: "Ashfaq Khan Rafin", title: "Ashfaq Khan Rafin \u2014 Pick a lane. Or don\u2019t.", description: DESCRIPTION, url: "/" },
  twitter: { card: "summary_large_image" },
};

/* Decides, before the first paint, whether the home page opens with the
   intro (app/components/crossroads): only when the home page is where the visit
   starts, once per browser session, never for a deep link (/#projects) or with
   reduced motion. While it plays, a click, key, scroll or touch ends it
   (data-intro="seen", and data-intro-skip), even before the page's scripts
   have loaded; the intro then fades straight away to the desk. When it is to
   play, the drawings it needs are asked for at once, from here in the head.
   Without JavaScript the attribute is never set, so the intro never shows. */
/* Reached through the door at the foot of the home page (site/Lookout.tsx),
   the world view opens under the red that ran out of the rag (or a mark) there
   (data-door, film.css): set before the first paint, so the red is the first
   frame here as it was the last there. Once only, never with reduced motion. */
const DOOR_GATE = `try{var ds=sessionStorage;if(ds.getItem("door")){ds.removeItem("door");if(location.pathname==="/worldview"&&!matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.dataset.door="in"}}catch(e){}`;

const INTRO_GATE = `try{var d=document.documentElement,s=sessionStorage;d.dataset.intro=location.pathname==="/"&&!location.hash&&!s.getItem("intro-seen")&&!matchMedia("(prefers-reduced-motion: reduce)").matches?"play":"seen";s.setItem("intro-seen","1");if(d.dataset.intro==="play"){var l=document.createElement("link");l.rel="preload";l.as="image";l.href=${JSON.stringify(ATLAS)};l.setAttribute("fetchpriority","high");document.head.appendChild(l);var k=function(){d.dataset.introSkip="";d.dataset.intro="seen"};["pointerdown","keydown","wheel","touchstart"].forEach(function(e){addEventListener(e,k,{once:true,passive:true})})}}catch(e){}`;

export default function RootLayout({ children, modal }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${hand.variable} ${mono.variable} ${read.variable} h-full antialiased`}
      // INTRO_GATE sets data-intro before React hydrates
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: INTRO_GATE + DOOR_GATE }} />
      </head>
      <body className="min-h-full flex flex-col">
        <RoughDefs />
        {children}
        {modal}
        {/* reads the URL in the browser only: kept out of the static shell */}
        <Suspense fallback={null}>
          <OwnerBar />
        </Suspense>
        <CutTrail />
      </body>
    </html>
  );
}
