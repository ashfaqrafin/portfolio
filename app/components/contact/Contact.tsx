"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type FocusEvent, type FormEvent } from "react";
import Pipeline from "./Pipeline";
import type { Post } from "./post";
import { PostSound } from "./post-sound";
import "../site/site.css";
import "./contact.css";
import "./pipeline.css";

/* Contact, as a letter on its way (the film is post.ts, its frame Pipeline.tsx).
   Until a message is sent the section is only the form and its airmail label.
   "Seal and send" posts it at once, and the box it was typed in lifts off the
   page, folds itself into an envelope and sets out, in one unbroken shot: the
   tailor sews it shut, the coder clears the errors off the road, the dakpion
   runs with it to the post box. He runs for as long as the server takes to
   answer; the box only comes into sight once it has accepted the message. A
   refused letter is stamped "returned to sender", flies back and unfolds where
   it was written, and the form's there again with the reason and everything
   that was typed.

   The film is fetched and drawn when the form is first touched, so it's ready
   by the time there's something to send.

   POSTs to app/api/contact (validated, rate-limited, honeypot) and lands in the
   owner's studio inbox. Without JavaScript the form can't send, so the direct
   links below it are always there.

   The fields are sewn (contact.css). Each rests on a pencil line; given focus,
   a running stitch is sewn along it, a needle leading the thread, and the
   inquiry's box is sewn all the way round. A field filled in stays sewn, in a
   quieter thread; one left empty is unpicked. A field that won't do pulls its
   stitch tight: the cloth puckers along it, and the field draws in a little and
   lets go, every time it's tried. Put right, it lies flat again. */

const MAX = 600;
const MIN = 10;

/** Other ways to reach me, shown under the form: from content/site/profile.yaml
   (the page passes them in). The address itself is the label, so it can be read
   or copied as well as clicked. */
export type DirectLink = { label: string; href: string };

type Via = "email" | "whatsapp" | "social";
/** sealing: posted, and waiting for the film if it's still being drawn */
type Phase = "idle" | "sealing" | "sending" | "sent" | "returned";
type Fields = Partial<Record<"message" | "reply" | "name", string>>;
type Answer = { ok?: boolean; error?: string; fields?: Fields; receivedAt?: string };

const VIA: Record<Via, { label: string; placeholder: string; field: string; type: string; mode: "email" | "tel" | "url"; auto: string }> = {
  email: { label: "Mail", placeholder: "you@example.com", field: "Your email address", type: "email", mode: "email", auto: "email" },
  whatsapp: { label: "WhatsApp", placeholder: "+880 1XXX-XXXXXX", field: "Your WhatsApp number, with the country code", type: "tel", mode: "tel", auto: "tel" },
  social: { label: "Social link", placeholder: "linkedin.com/in/you, github.com/you…", field: "A link to your profile", type: "url", mode: "url", auto: "url" },
};
const ACT_STATUS = [
  "",
  "The tailor is stitching your words into a packet…",
  "Errors on the route. The coder is clearing the path…",
  "The dakpion is running it over…",
  "Dropping it in the box…",
];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
/** the stage opening where the form was, and closing on it again */
const OPENING = { duration: 950, easing: "cubic-bezier(0.5, 0, 0.2, 1)" };

function localCheck(message: string, via: Via, reply: string): Fields {
  const f: Fields = {};
  const r = reply.trim();
  if (message.trim().length < MIN) f.message = "A few more words, please.";
  if (!r) f.reply = "Where should I reply?";
  else if (via === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r)) f.reply = "That email doesn't look right.";
  else if (via === "whatsapp" && !/^\+?\d{8,15}$/.test(r.replace(/[\s().-]/g, ""))) f.reply = "Use the full number, with the country code.";
  else if (via === "social" && !/^(https?:\/\/)?[\w.-]+\.[a-z]{2,}\/\S+/i.test(r)) f.reply = "Use the full profile link, like linkedin.com/in/you.";
  return f;
}

/** The inquiry's box, sewn round from its top-left corner as it takes focus:
   the frame's four stitched edges (::before) and the needle leading them
   (::after) on one clock, each edge's share of the time its share of the way
   round, so the needle is always at the thread's end. Only an empty box is
   sewn; one already filled in is sewn already. */
function sewRound(box: HTMLElement) {
  if (!box.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (box.hasAttribute("data-filled") || box.hasAttribute("data-invalid")) return;
  const W = box.offsetWidth;
  const H = box.offsetHeight;
  const a = W / (2 * (W + H)); // the top edge done
  const b = 0.5; // and the right
  const c = 1 - H / (2 * (W + H)); // and the bottom
  const t = 0.002; // the needle turns the corner
  const S = 2;
  const timing = { duration: 1250, easing: "cubic-bezier(0.45, 0.05, 0.3, 1)" };
  const sizes = (top: number, right: number, bottom: number, left: number) =>
    `${top}px ${S}px, ${S}px ${right}px, ${bottom}px ${S}px, ${S}px ${left}px`;
  box.animate(
    [
      { offset: 0, backgroundSize: sizes(0, 0, 0, 0) },
      { offset: a, backgroundSize: sizes(W, 0, 0, 0) },
      { offset: b, backgroundSize: sizes(W, H, 0, 0) },
      { offset: c, backgroundSize: sizes(W, H, W, 0) },
      { offset: 1, backgroundSize: sizes(W, H, W, H) },
    ],
    { ...timing, pseudoElement: "::before" },
  );
  const at = (x: number, y: number, deg: number) => `translate(${x}px, ${y}px) rotate(${deg}deg)`;
  box.animate(
    [
      { offset: 0, transform: at(0, 0, 0), opacity: 1 },
      { offset: a, transform: at(W, 0, 0) },
      { offset: a + t, transform: at(W, 0, 90) },
      { offset: b, transform: at(W, H, 90) },
      { offset: b + t, transform: at(W, H, 180) },
      { offset: c, transform: at(0, H, 180) },
      { offset: c + t, transform: at(0, H, 270) },
      { offset: 0.97, opacity: 1 },
      { offset: 1, transform: at(0, 0, 270), opacity: 0 },
    ],
    { ...timing, pseudoElement: "::after" },
  );
}

function Icon({ via }: { via: Via }) {
  const d = {
    email: "M3 6h18v12H3zM3 7l9 7 9-7",
    whatsapp: "M5 19l1.3-3.6A7.5 7.5 0 1 1 9 18.6zM9.2 8.6c.3 2.6 2.6 5 5.2 5.4l1-1.1-1.6-.9-.7.7a4.5 4.5 0 0 1-2.1-2.1l.7-.7-.9-1.6z",
    social: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  }[via];
  return (
    <svg className="ct-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={d} />
    </svg>
  );
}

export default function Contact({ direct = [] }: { direct?: DirectLink[] }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [via, setVia] = useState<Via>("email");
  const [reply, setReply] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [phase, setPhase] = useState<Phase>("idle");
  const [act, setAct] = useState(0);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [fields, setFields] = useState<Fields>({});
  const [error, setError] = useState("");
  // a refused packet stays on stage for a moment ("returned to sender") before the form returns
  const [bounced, setBounced] = useState(false);
  // each try that doesn't go: a field that won't do pulls its stitch tight again (contact.css)
  const [snags, setSnags] = useState(0);
  // it came back to where it was written: the form's put there without a flourish
  const [back, setBack] = useState(false);
  const shownAt = useRef(0);
  const bodyRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLTextAreaElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const alive = useRef(true);
  const film = useRef<Promise<Post | null> | null>(null);
  const hurry = useRef({ on: false });
  const sound = useRef<PostSound | null>(null);
  /** the form as it was when it was sent: where the words were, its height, and a likeness of it to fade from */
  const [left0, setLeft0] = useState<{ film: Post | null; sound: PostSound | null; from: DOMRect; height: number; ghost: HTMLElement } | null>(null);

  useEffect(() => {
    shownAt.current = Date.now();
    alive.current = true;
    return () => {
      alive.current = false;
      film.current?.then((f) => f?.dispose());
      film.current = null;
      sound.current?.dispose();
      sound.current = null;
    };
  }, []);

  /** someone's writing: have the film ready */
  const ready = () => {
    if (calm()) return Promise.resolve(null);
    return (film.current ??= import("./post")
      .then((m) => m.createPost(hurry.current))
      .then((f) => (alive.current ? f : (f.dispose(), null)))
      .catch((err) => {
        console.warn("[contact] the film is unavailable", err);
        return null;
      }));
  };

  // the stage opens from the form's height to its own, the form fading off it, and is kept in view
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (phase !== "sending" || !stage || !left0) return;
    // near enough the form's height (it is, but on a phone), it keeps to it: the page under it needn't move
    const near = Math.abs(stage.offsetHeight - left0.height) < 150;
    if (near) stage.style.minHeight = `${left0.height}px`;
    const height = stage.offsetHeight;
    const top = stage.getBoundingClientRect().top;
    const glide = top < 76 || top + height > window.innerHeight - 8 ? top - Math.max(76, (window.innerHeight - height) / 2) : 0;
    if (calm()) {
      if (glide) window.scrollBy({ top: glide, behavior: "instant" });
      return;
    }
    const { ghost } = left0;
    stage.append(ghost);
    // the likeness is on the screen before anything moves: a browser that's already gliding draws what's new a frame late, and the form would blink
    let id = requestAnimationFrame(() => {
      id = requestAnimationFrame(() => {
        if (glide) window.scrollBy({ top: glide, behavior: "smooth" });
        ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: Math.abs(glide) > 160 ? 760 : 380, easing: "ease-in-out", fill: "forwards" }).onfinish = () => ghost.remove();
      });
    });
    if (!near) stage.animate([{ height: `${left0.height}px` }, { height: `${height}px` }], OPENING);
    return () => {
      cancelAnimationFrame(id);
      ghost.remove();
    };
  }, [phase, left0]);

  const busy = phase === "sealing" || phase === "sending";
  const left = MAX - message.length;
  const replyShown = reply.trim() ? (via === "whatsapp" ? `WhatsApp ${reply.trim()}` : reply.trim().replace(/^https?:\/\/(www\.)?/, "")) : "";

  async function send(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const local = localCheck(message, via, reply);
    setFields(local);
    setError("");
    if (Object.keys(local).length) {
      setSnags((n) => n + 1);
      document.getElementById(`${uid}-${Object.keys(local)[0]}`)?.focus();
      return;
    }
    setPhase("sealing");
    setAct(0);
    setAnswer(null);
    setBack(false);
    fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, name, via, reply, website, elapsed: Date.now() - shownAt.current }),
    })
      .then(async (res) => (await res.json().catch(() => ({}))) as Answer)
      .catch((): Answer => ({ ok: false, error: "No connection. Your words are still here; try again." }))
      .then((a) => alive.current && setAnswer(a));

    // made here, in the click itself, or the browser won't let it be heard
    if (!calm()) {
      try {
        sound.current ??= new PostSound();
        sound.current.wake();
      } catch {
        // no audio to be had: it's as good without
      }
    }
    // it's nearly always ready; if it isn't soon, the drawings do without it
    hurry.current.on = true;
    const made = await Promise.race([ready(), wait(1500).then(() => null)]);
    const f = made?.lost ? null : made;
    const body = bodyRef.current;
    const box = boxRef.current;
    if (!alive.current || !body || !box) return;
    const ghost = body.cloneNode(true) as HTMLElement;
    ghost.className = "ct-body ct-ghost";
    ghost.inert = true;
    ghost.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
    setLeft0({ film: f, sound: sound.current, from: box.getBoundingClientRect(), height: body.offsetHeight, ghost });
    setPhase("sending");
  }

  /** the film's got to the refusal: it's stamped now, and will be back here in a moment */
  function refused() {
    setPhase("returned");
    setError(answer?.error ?? "Something went wrong.");
    setFields(answer?.fields ?? {});
    setBounced(true);
    const stage = stageRef.current;
    if (stage && left0?.film && !stage.style.minHeight) stage.animate([{ height: `${stage.offsetHeight}px` }, { height: `${left0.height}px` }], { ...OPENING, delay: 1250, fill: "forwards" });
  }

  function ended(ok: boolean) {
    if (ok) return setPhase("sent");
    if (answer?.fields && Object.keys(answer.fields).length) setSnags((n) => n + 1);
    setBack(!!left0?.film);
    setBounced(false);
  }

  function again() {
    setMessage("");
    setPhase("idle");
    setAct(0);
    setAnswer(null);
    shownAt.current = Date.now();
  }

  const status =
    phase === "sent"
      ? "Path clear ✓ · transmission received"
      : phase === "returned"
        ? `Returned to sender · ${error}`
        : busy
          ? ACT_STATUS[act]
          : "";
  const stage = phase === "sending" || phase === "sent" || bounced;
  const errId = (k: keyof Fields) => (fields[k] ? `${uid}-${k}-err` : undefined);
  /** a field's seam: filled in (sewn), wrong (puckered), and which try it's on */
  const seam = (value: string, k: keyof Fields) => ({
    "data-filled": value.trim() ? "" : undefined,
    "data-invalid": fields[k] ? "" : undefined,
    "data-snag": snags % 2 ? "b" : "a",
  });
  /** put right, a field's error goes (and its seam lies flat) as soon as it's typed */
  const mend = (k: keyof Fields, ok: boolean) => {
    if (fields[k] && ok) setFields((f) => ({ ...f, [k]: undefined }));
  };
  const onBoxFocus = (e: FocusEvent<HTMLTextAreaElement>) => {
    const box = e.currentTarget.parentElement;
    if (box) sewRound(box);
  };

  return (
    <section className="sheet ct" aria-labelledby={`${uid}-h`} data-phase={phase}>
      <header className="ct-head">
        <div>
          <h2 className="ct-h2" id={`${uid}-h`}>
            Say hello.
          </h2>
          <p className="ct-lede">Tell me what you&rsquo;re making and where I could help. I usually reply within a few days.</p>
        </div>
        <p className="ct-status" role="status" aria-live="polite" data-phase={phase}>
          {status}
        </p>
      </header>

      {stage ? (
        <div className="ct-stage" ref={stageRef} data-phase={phase}>
          <div className="ct-scene">
            {left0 && (
              <Pipeline
                film={left0.film}
                sound={left0.sound}
                words={message}
                from={left0.from}
                replyTo={replyShown}
                answer={answer && !!answer.ok}
                receivedAt={answer?.receivedAt ?? ""}
                onAct={setAct}
                onRefused={refused}
                onEnd={ended}
              />
            )}
          </div>
          {/* its room is kept from the start, so nothing moves when it's said */}
          <div className="ct-thanks" data-on={phase === "sent" || undefined} inert={phase !== "sent"}>
            <div>
              <p className="ct-thanks-h">Thank you{name.trim() ? `, ${name.trim()}` : ""}.</p>
              <p className="ct-thanks-p">
                Your packet is in my post box. I&rsquo;ll reply {via === "email" ? "by email" : via === "whatsapp" ? "on WhatsApp" : "through your profile"}, usually within a
                few days.
              </p>
            </div>
            <button type="button" className="ct-btn ct-btn-ghost" onClick={again}>
              Write another
            </button>
          </div>
        </div>
      ) : (
        <div className="ct-body" ref={bodyRef} data-back={back || undefined} onFocusCapture={ready}>
          <form className="ct-form" onSubmit={send} noValidate aria-busy={busy}>
            <div className="ct-field">
              <label className="ct-label-k" htmlFor={`${uid}-message`}>
                <span>1.</span> Your inquiry
              </label>
              <span className="ct-sew ct-sew-box" {...seam(message, "message")}>
                <textarea
                  ref={boxRef}
                  id={`${uid}-message`}
                  className="ct-textarea"
                  value={message}
                  maxLength={MAX}
                  rows={6}
                  placeholder="What are you making, and where could I help?"
                  onFocus={onBoxFocus}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    mend("message", e.target.value.trim().length >= MIN);
                  }}
                  aria-invalid={!!fields.message || undefined}
                  aria-describedby={[`${uid}-count`, errId("message")].filter(Boolean).join(" ")}
                  disabled={busy}
                  required
                />
              </span>
              <p className="ct-count" id={`${uid}-count`} data-low={left < 60 || undefined}>
                {message.length} / {MAX}
              </p>
              {fields.message && (
                <p className="ct-err" id={errId("message")}>
                  {fields.message}
                </p>
              )}
            </div>

            <fieldset className="ct-field" disabled={busy}>
              <legend className="ct-label-k">
                <span>2.</span> How should I contact you?
              </legend>
              <div className="ct-via">
                {(Object.keys(VIA) as Via[]).map((v) => (
                  <label key={v} className="ct-chip" data-on={via === v || undefined}>
                    <input
                      type="radio"
                      name={`${uid}-via`}
                      value={v}
                      checked={via === v}
                      onChange={() => {
                        setVia(v);
                        setReply("");
                        setFields((f) => ({ ...f, reply: undefined }));
                      }}
                    />
                    <Icon via={v} />
                    {VIA[v].label}
                  </label>
                ))}
              </div>
              <label className="ct-sr" htmlFor={`${uid}-reply`}>
                {VIA[via].field}
              </label>
              <span className="ct-sew ct-sew-line" {...seam(reply, "reply")}>
                <input
                  id={`${uid}-reply`}
                  className="ct-input"
                  type={VIA[via].type}
                  inputMode={VIA[via].mode}
                  autoComplete={VIA[via].auto}
                  value={reply}
                  placeholder={VIA[via].placeholder}
                  onChange={(e) => {
                    setReply(e.target.value);
                    mend("reply", !localCheck(message, via, e.target.value).reply);
                  }}
                  aria-invalid={!!fields.reply || undefined}
                  aria-describedby={errId("reply")}
                  maxLength={254}
                />
              </span>
              {fields.reply && (
                <p className="ct-err" id={errId("reply")}>
                  {fields.reply}
                </p>
              )}
              <label className="ct-label-s" htmlFor={`${uid}-name`}>
                Your name <span>(optional)</span>
              </label>
              <span className="ct-sew ct-sew-line" {...seam(name, "name")}>
                <input
                  id={`${uid}-name`}
                  className="ct-input"
                  value={name}
                  autoComplete="name"
                  maxLength={60}
                  onChange={(e) => {
                    setName(e.target.value);
                    mend("name", true);
                  }}
                  aria-invalid={!!fields.name || undefined}
                />
              </span>
            </fieldset>

            {/* honeypot: hidden from people and assistive tech; bots fill it in */}
            <div className="ct-hp" aria-hidden="true">
              <label>
                Website
                <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
              </label>
            </div>

            {phase === "returned" && (
              <p className="ct-err ct-err-form" role="alert">
                {error}
              </p>
            )}
            <button type="submit" className="ct-btn" disabled={busy}>
              {busy ? "In transit…" : phase === "returned" ? "Seal and send again" : "Seal and send"}
              <span aria-hidden="true">&nbsp;&rarr;</span>
            </button>
          </form>

          {/* the packet as it will be posted, filled in as you type: a parcel label */}
          <aside className="ct-label" aria-label="Your packet, as it will be posted" data-phase={phase}>
            <div className="ct-label-in">
              <p className="ct-label-k ct-label-band">Your packet</p>
              <span className="ct-stamp" aria-hidden="true">
                <svg viewBox="0 0 40 40" focusable="false">
                  <path d="M9 31L29 9M27 8C30 5 34 6 33 9C32 12 29 11 30 9" />
                  <path d="M30 10C38 18 20 24 24 32C26 36 31 35 32 33" />
                </svg>
              </span>
              <dl className="ct-addr">
                <dt>To</dt>
                <dd className="ct-hand">Ashfaq</dd>
                <dt>From</dt>
                <dd className="ct-hand">{name.trim() || "you"}</dd>
                <dt>Reply by</dt>
                <dd className="ct-mono">{replyShown || VIA[via].label}</dd>
              </dl>
              <p className="ct-contents-k">Contents</p>
              <p className="ct-contents">
                <span aria-hidden="true">{"{ "}</span>
                {message.trim() ? message.trim().slice(0, 180) + (message.trim().length > 180 ? "…" : "") : <span className="ct-ph">inquiry</span>}
                <span aria-hidden="true">{" }"}</span>
              </p>
              {phase === "returned" && (
                <span className="ct-postmark ct-postmark-back" aria-hidden="true">
                  return to
                  <br />
                  sender
                </span>
              )}
            </div>
          </aside>
        </div>
      )}

      <p className="ct-direct">
        <span>Or write directly</span>
        {direct.map((d) => (
          <a key={d.href} className="ct-pill" href={d.href} target={d.href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer">
            <span className="stitch-in">{d.label}</span>
            <span className="ct-arrow" aria-hidden="true">
              {d.href.startsWith("/") ? <>&rarr;</> : <>&#8599;</>}
            </span>
          </a>
        ))}
      </p>
    </section>
  );
}
