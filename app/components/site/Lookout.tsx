"use client";

import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { SCENES, sceneById } from "../film/scenes";
import { goThrough, plainClick, prefetchWorld, SPREAD } from "./door-bloom";
import { LookoutSound } from "./lookout-sound";
import "./lookout.css";

/* The home page's last page, and its door to the world view: one panel of a
   comic, inked on the site's paper. A man in a long coat and a red scarf
   stands on a rock in a steady wind, above a crowd marching under one red
   flag (a drawing that moves: public/worldview/lookout.mp4, looped). Two
   narration boxes tell where we are in the film's story; four marks drawn
   on the picture each open the film at their scene (/worldview#still-here),
   and the red rag under the panel opens it from the top.

   Going through, the red runs out of the mark (or the rag) until the window
   is red, and the world view comes up out of it (door-bloom.ts). A modified
   click, or reduced motion, is a plain link.

   Nothing of the drawing loads until it's near. It plays only while it's on
   screen, and not at all with reduced motion or with the browser asked to
   save data: then it's its still. On a phone the narration sits above and
   below the panel, and the marks are numbers on the picture with their key
   underneath.

   It has a sound, off until the visitor turns it on (lookout-sound.ts): the
   crowd below singing the Internationale, heard from far off, coming nearer
   on the wind as the scarf whips; going through, it comes close. */

type Mark = {
  scene: string;
  /** where it sits on the drawing: % across, % down */
  x: number;
  y: number;
  note: string;
  /** which way its label opens out, clear of the narration and the edges */
  side: "left" | "right";
  up?: boolean;
  /** a mark off to one side points at what it means: an inked arrow at this angle (deg, clockwise from 3 o'clock) */
  lead?: number;
};
const MARKS: Mark[] = [
  // in the sky beside him, not on him: his face stays clear
  { scene: "no", x: 42, y: 16, note: "the first to say no", side: "right", lead: 168 },
  { scene: "all-of-us", x: 58.5, y: 88, note: "then two, then ten, then all of us", side: "left", up: true },
  { scene: "still-here", x: 66.6, y: 61.5, note: "the flag he got up with", side: "left" },
  { scene: "one-table", x: 87, y: 55, note: "past the hills, one long table", side: "left" },
];

const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
const marks = MARKS.map((m, i) => {
  const s = SCENES[sceneById(m.scene)];
  return { ...m, n: i + 1, name: s.name, at: clock(s.at), href: `/worldview#${s.id}` };
});

export default function Lookout() {
  const pageRef = useRef<HTMLDivElement>(null);
  const filmRef = useRef<HTMLVideoElement>(null);
  const going = useRef(false);
  // the sound: made on the first "Sound on" (a click, which lets it play), and heard only while the drawing is
  const sound = useRef<LookoutSound | null>(null);
  const audible = useRef(false);
  const [soundOn, setSoundOn] = useState(false);
  const toggleSound = () => {
    const on = !soundOn;
    const film = filmRef.current;
    if (on && !sound.current && film) {
      try {
        sound.current = new LookoutSound(() => (film.paused ? null : film.currentTime));
      } catch {
        return; // no Web Audio: the switch stays off
      }
      sound.current.hear(audible.current);
    }
    sound.current?.set(on);
    setSoundOn(on);
  };
  useEffect(() => () => sound.current?.dispose(), []);

  // the drawing moves only while it's in view; the page is inked in the first time it is
  useEffect(() => {
    const page = pageRef.current;
    const film = filmRef.current;
    if (!page || !film) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const save = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
    let inView = false;
    const sync = () => {
      if (inView && !still.matches && !save) film.play().catch(() => {});
      else film.pause();
      audible.current = inView && !document.hidden;
      sound.current?.hear(audible.current);
    };
    const watch = new IntersectionObserver(
      (es) => {
        inView = es[es.length - 1].isIntersecting;
        sync();
      },
      { threshold: 0.12 },
    );
    const reveal = new IntersectionObserver(
      (es) => {
        if (!es.some((e) => e.isIntersecting)) return;
        page.setAttribute("data-seen", "");
        reveal.disconnect();
      },
      { threshold: 0.3 },
    );
    // the rag and the marks move on their own, and a drawing that moves is laid out
    // and painted again for every frame, wherever on the page the reader is
    const away = new IntersectionObserver((es) => page.toggleAttribute("data-away", !es[es.length - 1].isIntersecting), { rootMargin: "10% 0px" });
    page.setAttribute("data-live", "");
    away.observe(page);
    watch.observe(film);
    reveal.observe(page);
    still.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      away.disconnect();
      watch.disconnect();
      reveal.disconnect();
      still.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      page.removeAttribute("data-live");
      page.removeAttribute("data-away");
    };
  }, []);

  /** the red runs out of what was clicked: a mark's ring, or the rag */
  const open = (e: MouseEvent<HTMLAnchorElement>, from: Element | null) => {
    if (plainClick(e) || !from) return;
    e.preventDefault();
    if (going.current) return;
    going.current = true;
    const link = e.currentTarget;
    link.setAttribute("data-going", "");
    sound.current?.through(SPREAD);
    goThrough(from.getBoundingClientRect(), link.href, () => {
      going.current = false;
      link.removeAttribute("data-going");
      sound.current?.back();
    });
  };
  const fromMark = (e: MouseEvent<HTMLAnchorElement>) => open(e, e.currentTarget.querySelector(".look-dot"));
  // the key under a phone's panel: the red runs out of its mark on the picture
  const fromKey = (n: number) => (e: MouseEvent<HTMLAnchorElement>) => open(e, pageRef.current?.querySelector(`.look-marks li:nth-child(${n}) .look-dot`) ?? null);
  const rag = useRef<SVGGElement>(null);

  return (
    <section className="look" aria-labelledby="look-title">
      <p className="look-hand">one more page, and it isn&rsquo;t a lane</p>

      <div className="sheet look-page" ref={pageRef} data-no-cut>
        <div className="look-panel">
          <div className="look-pic">
            {/* the drawing's still, until it moves: an image, not the video's poster, so that it waits until it's near */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="look-poster" src="/worldview/lookout.webp" width={1280} height={720} alt="" loading="lazy" decoding="async" />
            <video
              className="look-film"
              ref={filmRef}
              muted
              loop
              playsInline
              preload="none"
              aria-hidden="true"
              tabIndex={-1}
              disablePictureInPicture
              disableRemotePlayback
            >
              <source src="/worldview/lookout-640.mp4" type="video/mp4" media="(max-width: 700px)" />
              <source src="/worldview/lookout.mp4" type="video/mp4" />
            </video>
            <p className="look-sr">
              A drawing in burgundy ink: a man in a long coat stands on a rock in a steady wind, his red scarf flying, above a crowd that marches
              under one red flag.
            </p>

            <button
              type="button"
              className="look-sound"
              aria-pressed={soundOn}
              onClick={toggleSound}
              title={soundOn ? "Quiet again" : "Hear the crowd below, singing"}
            >
              <svg viewBox="0 0 26 20" aria-hidden="true" focusable="false">
                <path className="look-spk" d="M2.5 7.2h4.2L12 2.8v14.4l-5.3-4.4H2.5z" />
                <path className="look-waves" d="M15.5 6.6c1.5 1.9 1.5 4.9 0 6.8M18.8 4c2.8 3.4 2.8 8.6 0 12M22 1.6c4 4.9 4 11.9 0 16.8" />
                <path className="look-x" d="M16 7l6 6M22 7l-6 6" />
              </svg>
              {soundOn ? "Sound on" : "Sound off"}
            </button>

            <ol className="look-marks" aria-label="Open the film at a scene">
              {marks.map((m) => (
                <li
                  key={m.scene}
                  style={{ "--x": `${m.x}%`, "--y": `${m.y}%`, "--k": m.n, "--lead": `${m.lead ?? 0}deg` } as CSSProperties}
                  data-side={m.side}
                  data-up={m.up ? "" : undefined}
                >
                  {m.lead !== undefined && (
                    <svg className="look-lead" viewBox="0 0 55 16" aria-hidden="true" focusable="false">
                      <path d="M1 9C14 4 30 3 52 8M44 2.5L52.5 8L45 13.5" />
                    </svg>
                  )}
                  <a href={m.href} onClick={fromMark} onPointerEnter={prefetchWorld} onFocus={prefetchWorld} data-scene={m.scene}>
                    <span className="look-dot" aria-hidden="true">
                      {m.n}
                    </span>
                    <span className="look-tag">
                      <span className="look-note">{m.note}</span>
                      <span className="look-at">
                        <span className="look-sr">, the film from </span>
                        {m.at} &middot; {m.name}
                      </span>
                    </span>
                  </a>
                </li>
              ))}
            </ol>
          </div>

          {/* narration, as a comic's: across the panel's border on a wide screen, above and below it on a phone */}
          <p className="look-box look-box-a">Below him the line has left its levers. One red flag, and all of them under it.</p>
          <p className="look-box look-box-b">He isn&rsquo;t leading them. He was only the first to say no.</p>
        </div>

        {/* a phone's key to the marks: the marks themselves are the links for a keyboard and a screen reader */}
        <ol className="look-key" aria-hidden="true">
          {marks.map((m) => (
            <li key={m.scene}>
              <a href={m.href} tabIndex={-1} onClick={fromKey(m.n)}>
                <span className="look-key-n">{m.n}</span>
                <span className="look-note">{m.note}</span>
                <span className="look-at">
                  {m.at} &middot; {m.name}
                </span>
              </a>
            </li>
          ))}
        </ol>

        <footer className="look-foot">
          <p className="look-hint">
            <span aria-hidden="true">&#8598; </span>a mark on the drawing opens the film at its scene
          </p>
          <a className="look-door" href="/worldview" onClick={(e) => open(e, rag.current)} onPointerEnter={prefetchWorld} onFocus={prefetchWorld}>
            {/* the only bright red on the site, as the strip torn off the belt is the first colour in the film's grey factory */}
            <svg className="look-rag" viewBox="0 0 150 170" aria-hidden="true" focusable="false">
              <path d="M30 166 L52 6" fill="none" stroke="var(--ink)" strokeWidth="3.4" strokeLinecap="round" />
              <path d="M34 140 l8 -2 M38 110 l8 -2 M42 80 l8 -2" fill="none" stroke="var(--ink)" strokeWidth="1.4" strokeLinecap="round" />
              <g className="look-cloth" ref={rag}>
                <path
                  d="M52 8 C74 -2 92 20 128 8 C124 28 126 44 120 62 C92 74 74 54 46 64 Z"
                  fill="var(--flag)"
                  stroke="var(--ink)"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <path d="M70 12 C68 30 66 44 62 58 M98 14 C96 32 96 48 92 64" fill="none" stroke="var(--ink)" strokeWidth="1.1" strokeLinecap="round" opacity="0.45" />
              </g>
            </svg>
            <span className="look-door-text">
              <span id="look-title" className="look-title">
                All of us
              </span>
              <span className="look-door-tag">My world view, a film in ninety seconds. From the top</span>
            </span>
          </a>
        </footer>
      </div>
    </section>
  );
}
