"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Post } from "./post";
import type { PostSound } from "./post-sound";

/* The letter's journey, as the page sees it. The film (post.ts) is drawn on its
   canvas here, and tells us how far it's got; under it is the way, with a stop
   for everyone who handles the letter. With reduced motion, or no WebGL, the
   four drawings stand in a row instead and take their turns.

     1 the tailor sews it shut   2 the coder clears the road
     3 the postman runs with it  4 it's posted   5 done            */

const STOPS = [
  { t: "Packet weaving", src: "tailor", w: 366, h: 510 },
  { t: "Path clearing", src: "coder", w: 528, h: 510 },
  { t: "Delivery sprint", src: "dakpion", w: 506, h: 511 },
  { t: "Dakpion drop", src: "postbox", w: 191, h: 507 },
];

type Props = {
  /** the film, if there is one */
  film: Post | null;
  sound: PostSound | null;
  words: string;
  /** where they were typed, in the window */
  from: DOMRect;
  replyTo: string;
  /** what the server said, once it has */
  answer: boolean | null;
  /** when the server took it (ISO), for the "received" banner */
  receivedAt: string;
  onAct: (act: number) => void;
  onRefused: () => void;
  onEnd: (ok: boolean) => void;
};

export default function Pipeline({ film, sound, words, from, replyTo, answer, receivedAt, onAct, onRefused, onEnd }: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const [act, setAct] = useState(1);
  const [hits, setHits] = useState(0);
  const [failed, setFailed] = useState(false);
  const [strip, setStrip] = useState(!film);
  const [heard, setHeard] = useState(() => !!sound?.on);
  // the film's told once, when it starts, whom to tell; it always gets the latest of us
  const on = useRef({ onAct, onRefused, onEnd });
  useLayoutEffect(() => {
    on.current = { onAct, onRefused, onEnd };
  });

  // before the page is painted: the form's gone, and the letter lies where the words were
  useLayoutEffect(() => {
    const el = stage.current;
    if (!film || !el) return;
    el.prepend(film.canvas);
    const at = el.getBoundingClientRect();
    film.play({
      words,
      from: { x: from.left - at.left, y: from.top - at.top, w: from.width, h: from.height },
      onAct: setAct,
      onHits: setHits,
      onRefused: () => {
        setFailed(true);
        on.current.onRefused();
      },
      onEnd: (ok) => {
        sound?.rest();
        on.current.onEnd(ok);
      },
      onLost: () => {
        sound?.rest();
        setStrip(true);
      },
      onSound: (cue, how, pan) => sound?.cue(cue, how, pan),
      onOutside: (how) => sound?.outside(how),
    });
    return () => film.canvas.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as it was when it was sent
  }, [film, sound]);

  useEffect(() => {
    if (answer !== null) film?.answer(answer);
  }, [film, answer]);

  useEffect(() => on.current.onAct(act), [act]);

  // the row of drawings: a turn each, the postman's until the server has answered
  useEffect(() => {
    if (!strip) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const turn = still ? 150 : 900;
    if (act < 3) {
      const id = setTimeout(() => {
        setAct(act + 1);
        if (act === 2) setHits(4);
      }, turn);
      return () => clearTimeout(id);
    }
    if (act === 3 && answer === null) return;
    const id = setTimeout(
      () => {
        if (answer === false && !failed) {
          setFailed(true);
          on.current.onRefused();
        } else if (answer === false) on.current.onEnd(false);
        else if (act === 3) setAct(4);
        else if (act === 4) {
          setAct(5);
          on.current.onEnd(true);
        }
      },
      failed ? 1600 : turn,
    );
    return () => clearTimeout(id);
  }, [strip, act, answer, failed]);

  return (
    <>
      <div className="pl" data-act={act} data-hits={hits} data-state={failed ? "failed" : "run"} data-strip={strip || undefined} aria-hidden="true">
        <div className="pl-stage" ref={stage}>
          {strip && (
            <div className="pl-strip">
              {STOPS.map((s, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={s.src} src={`/contact/${s.src}.webp`} width={s.w} height={s.h} alt="" decoding="async" data-on={act === i + 1 || (i === 3 && act === 5) || undefined} />
              ))}
              {failed && <p className="pl-returned">Returned to sender</p>}
            </div>
          )}
          <div className="pl-end">
            <p className="pl-received">Transmission received{receivedAt && <> &bull; {receivedAt.slice(0, 4)}</>}</p>
            <p className="pl-reply">
              &#8617; I&rsquo;ll reply to <strong>{replyTo || "you"}</strong>
            </p>
          </div>
        </div>
        <ol className="pl-way">
          {STOPS.map((s, i) => (
            <li key={s.src} data-on={act === i + 1 || (i === 3 && act === 5) || undefined} data-done={act > i + 1 || undefined}>
              <span>0{i + 1}</span> {s.t}
            </li>
          ))}
        </ol>
      </div>
      {sound && !strip && (
        <button
          type="button"
          className="pl-sound"
          aria-pressed={heard}
          onClick={() => {
            sound.set(!heard);
            setHeard(!heard);
          }}
        >
          <svg viewBox="0 0 26 20" aria-hidden="true" focusable="false">
            <path className="pl-spk" d="M2.5 7.2h4.2L12 2.8v14.4l-5.3-4.4H2.5z" />
            <path d={heard ? "M15.5 6.6c1.5 1.9 1.5 4.9 0 6.8M18.8 4c2.8 3.4 2.8 8.6 0 12" : "M16 7l6 6M22 7l-6 6"} />
          </svg>
          <span>{heard ? "Sound on" : "Sound off"}</span>
        </button>
      )}
    </>
  );
}
