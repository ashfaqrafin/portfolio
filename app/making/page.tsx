import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";
import { SCENES } from "@/app/components/film/film";
import Masthead from "@/app/components/site/Masthead";
import SiteFooter from "@/app/components/site/SiteFooter";
import "@/app/components/site/making.css";

/* How this site was made: the rules it keeps, its ink and type, the drawings
   it's made from (shown as they were before the scripts got to them), the
   film's scenes, how it moves and what it's built with. Everything here is
   true of the code; keep it that way when either changes. */

export const metadata: Metadata = {
  title: "How this site was made — Ashfaq Khan Rafin",
  description: "The rules, the drawings, the motion and the tools behind a portfolio drawn in one burgundy ink on one paper.",
  alternates: { canonical: "/making" },
};

const RULES = [
  ["One ink, one paper.", "Everything is burgundy on warm paper; every other colour on the site is a tint of the two."],
  ["The only bright red is the flag.", "It belongs to the world view, and it is the door to it."],
  ["No line is ruled.", "Outlines are pushed off true by an SVG turbulence filter, so they wobble the way a pencil's do."],
  ["Everything that moves is thread or cloth.", "A seam drawn as you scroll, a link sewn as you point at it, a field sewn as you type, a card lifted off its pin."],
  ["Asked to keep still, it keeps still.", "With reduced motion every drawing arrives drawn, every page arrives in place, and the film becomes eight posters."],
] as const;

const INK = [
  ["Ink", "#4a0c18", "every line and every word"],
  ["Thread", "#8c2f43", "seams, stitches, numbers"],
  ["Paper", "#f8f3ea", "the cards"],
  ["Desk", "#f0e6d2", "what the cards sit on"],
  ["Note", "#fffaf0", "pinned notes and prints"],
  ["Terminal", "#2a0a12", "the Linux lane's skin"],
  ["Flag", "#c8102e", "at the foot of the home page, and in the film it opens"],
] as const;

const TYPE = [
  ["DM Serif Display", "Headlines", "mk-type-display", "Pick a lane."],
  ["Newsreader", "Reading", "mk-type-read", "Every lane leaves a thread."],
  ["Space Mono", "Labels and numbers", "mk-type-mono", "01 Thread board"],
  ["Caveat", "The hand in the margin", "mk-type-hand", "or don't."],
] as const;

const MOTION = [
  ["Seam", "Between chapters, a thread is drawn as you scroll, needle first, and pulls the next sheet straight."],
  ["Strip", "The masthead stays at the top; a thread runs under the chapter you're in, drawn along to the next one leading end first."],
  ["Lift", "A card taken off the board grows into its quick read, and the quick read into the article's title box; put back, it shrinks onto its pin."],
  ["Stitch", "A text link rests on a pencil line; pointed at, a running stitch is sewn along it."],
  ["Sew", "A form field is sewn round as it takes focus, a needle leading; one that won't do puckers."],
  ["Bloom", "The flag's red runs out across the page like watercolour, and the film comes up out of it."],
  ["Cut", "The cursor is a pair of tailor's scissors, and cuts the cloth as it moves."],
] as const;

const BUILT = [
  ["Framework", "Next.js 16 (App Router, Cache Components) and React 19, with its view transitions"],
  ["Drawing", "Canvas for the intro and the red; WebGL for the film; three.js for the hero and the orbit; SVG for the rest"],
  ["Styling", "Plain CSS, no kit; Tailwind for the page's bones"],
  ["Words", "Markdown files, and Postgres on the live site"],
  ["Images", "sharp, for every drawing and photograph"],
  ["Hosting", "Vercel"],
] as const;

const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

function Print({ src, w, h, alt, className = "" }: { src: string; w: number; h: number; alt: string; className?: string }) {
  return (
    <span className={`mk-print ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} width={w} height={h} loading="lazy" decoding="async" />
    </span>
  );
}

export default function MakingPage() {
  return (
    <main className="page">
      <Masthead />
      <article className="sheet mk" data-no-cut>
        <header className="mk-head">
          <p className="mk-kicker">Colophon &middot; the making of</p>
          <h1 className="mk-title">How this site was made</h1>
          <p className="mk-lede">
            A tailor&rsquo;s sketchbook: one burgundy ink on one sheet of warm paper, everything drawn as if in pencil, and everything that moves made of
            thread or cloth. These are the rules it keeps, the drawings it&rsquo;s made from, and how they&rsquo;re put together.
          </p>
        </header>

        <section className="mk-part" aria-labelledby="mk-rules">
          <p className="mk-no" aria-hidden="true">
            01
          </p>
          <h2 id="mk-rules">The rules</h2>
          <ol className="mk-rules">
            {RULES.map(([rule, why]) => (
              <li key={rule}>
                <span>
                  <strong>{rule}</strong> {why}
                </span>
              </li>
            ))}
          </ol>
        </section>

        <section className="mk-part" aria-labelledby="mk-ink">
          <p className="mk-no" aria-hidden="true">
            02
          </p>
          <h2 id="mk-ink">Ink and type</h2>
          <ul className="mk-swatches">
            {INK.map(([name, hex, use]) => (
              <li key={name} style={{ "--sw": hex } as CSSProperties} data-dark={name === "Ink" || name === "Thread" || name === "Terminal" || name === "Flag" ? "" : undefined}>
                <span className="mk-chip" aria-hidden="true" />
                <span className="mk-sw-name">{name}</span>
                <span className="mk-sw-hex">{hex}</span>
                <span className="mk-sw-use">{use}</span>
              </li>
            ))}
          </ul>
          <ul className="mk-types">
            {TYPE.map(([font, role, cls, sample]) => (
              <li key={font}>
                <span className={`mk-type-sample ${cls}`}>{sample}</span>
                <span className="mk-type-name">{font}</span>
                <span className="mk-type-role">{role}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="mk-part" aria-labelledby="mk-drawings">
          <p className="mk-no" aria-hidden="true">
            03
          </p>
          <h2 id="mk-drawings">The drawings, before and after</h2>

          <figure className="mk-fig">
            <Print src="/making/frames.webp" w={1400} h={933} alt="A sheet of drawings of me in a pale shirt and wide burgundy trousers: walking away, walking back, turning, shrugging, holding up tailor's shears, and two close-ups, one smiling and one with a finger raised." />
            <figcaption>
              <strong>The intro.</strong> Its walk is cut from this sheet: each frame cut out, keyed off its white ground, its legs let down to match the
              others and packed into one image (<code>npm run intro:art</code>). The road, the four lanes, the signpost and the drop of watercolour are
              drawn in code, in ink that boils the way hand-drawn animation does.
            </figcaption>
          </figure>

          <figure className="mk-fig">
            <div className="mk-row mk-row-4">
              {[1, 2, 3, 4].map((k) => (
                <Print key={k} src={`/hero/avatar-${k}.webp`} w={866} h={1300} alt={["As the tailor", "As the fashion enthusiast", "As the Linux tech guy", "As the unified creative"][k - 1]} />
              ))}
            </div>
            <figcaption>
              <strong>The hero.</strong> Four drawings, one for each lane, and a three.js scene that tears each one into the next: shards, rows of thread and
              yarn, in a WebGL shader. Its whole timeline is a function of one number, so it can be paused, stepped and scrubbed.
            </figcaption>
          </figure>

          <figure className="mk-fig">
            <div className="mk-row mk-row-2">
              <Print src="/making/education-source.webp" w={640} h={960} alt="The education portrait as it was drawn: me in a burgundy suit, in full colour, on its original chequered background." />
              <Print src="/education/avatar.webp" w={496} h={1200} alt="The same portrait on the site: cut out, its colours toned to the paper, contours inked." className="mk-print-bare" />
            </div>
            <figcaption>
              <strong>The education plate.</strong> The portrait, and what <code>npm run education:art</code> makes of it: cut out of its ground, its own
              colours toned to the paper, contours inked and a few hatched strokes laid in the folds. On the page, three subjects orbit it as balls of
              particles in three.js.
            </figcaption>
          </figure>

          <figure className="mk-fig">
            <div className="mk-row mk-row-cast">
              <Print src="/contact/tailor.webp" w={366} h={510} alt="The tailor, sewing at a workbench." className="mk-print-bare" />
              <Print src="/contact/coder.webp" w={528} h={510} alt="The coder, typing." className="mk-print-bare" />
              <Print src="/contact/dakpion.webp" w={506} h={511} alt="The dakpion, a postman, running with a satchel and a lantern." className="mk-print-bare" />
              <Print src="/contact/postbox.webp" w={191} h={507} alt="A tall post box." className="mk-print-bare" />
            </div>
            <figcaption>
              <strong>The contact scene.</strong> Its cast. Send a message and each walks on in turn: the tailor stitches your words into a packet, the coder
              clears the errors off the route, and the dakpion runs it to the post box, while it really sends.
            </figcaption>
          </figure>
        </section>

        <section className="mk-part" aria-labelledby="mk-film">
          <p className="mk-no" aria-hidden="true">
            04
          </p>
          <h2 id="mk-film">A film with no pictures</h2>
          <p className="mk-p">
            <em>All of us</em> is ninety seconds and some forty shots, drawn entirely in code on one canvas: no images, two recordings and nothing else for
            music, cut on the march&rsquo;s beat. Every frame is engraved like the lookout on the home page: fine pen lines that run the way each surface
            does, down a sleeve or along a hill, crossed in the shadows, and that go with the cloth when it moves. Its people have weight: they wind up,
            let go, land a little too far and settle, and their coats come after. The factory is bare line; the first colour is the red of an eye; the
            revolt is full burgundy; the morning is nearly bare paper. Its eight scenes:
          </p>
          <ol className="mk-scenes">
            {SCENES.map((s) => (
              <li key={s.at}>
                <span className="mk-scene-at">{clock(s.at)}</span>
                <span className="mk-scene-name">{s.name}</span>
              </li>
            ))}
          </ol>
          <p className="mk-p">
            <Link className="stitch" href="/worldview">
              Watch it
            </Link>
          </p>
        </section>

        <section className="mk-part" aria-labelledby="mk-motion">
          <p className="mk-no" aria-hidden="true">
            05
          </p>
          <h2 id="mk-motion">How it moves</h2>
          <dl className="mk-motion">
            {MOTION.map(([name, what]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{what}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="mk-part" aria-labelledby="mk-built">
          <p className="mk-no" aria-hidden="true">
            06
          </p>
          <h2 id="mk-built">Built with</h2>
          <dl className="mk-spec">
            {BUILT.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </section>
      </article>
      <SiteFooter />
    </main>
  );
}
