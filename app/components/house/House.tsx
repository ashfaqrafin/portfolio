"use client";

import { useCallback, useEffect, useId, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import { roomFor } from "@/lib/projects/rooms";
import { ProjectSheet, type SheetProject } from "../projects/ProjectSheet";
import { calm } from "../site/calm";
import type { Engine, ScreenAt } from "./engine";
import { Homepage } from "./Homepage";
import "./house.css";

/* Projects: a house with a room for each of them (engine.ts, three.js), and one
   still to let. Go into a room and you're walked in through its open side and
   sat down at the desk, where the project's home page is on the screen, as it was
   from the street: the live site itself when it has one (`site:` in its file),
   or one made up from its notes (Homepage.tsx) until it does.

   The list beside the house is real links to the projects' own pages, so
   without JavaScript or WebGL the section still goes everywhere it should; with
   the house running, following one goes into the room instead. With reduced
   motion the house stands still and you're simply there. The window you're in
   is a dialog: Escape, "Stand up" and the browser's Back all leave it. */

type Inside = { i: number; seated: boolean };

const pad2 = (n: number) => String(n).padStart(2, "0");
const WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];
const hashOf = (p: SheetProject) => `#project-${p.slug}`;
/** how long a live site gets before we stop holding the curtain for it */
const PATIENCE = 7000;

export default function House({ projects }: { projects: SheetProject[] }) {
  const uid = useId();
  const n = projects.length;
  const stageRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLElement>(null);
  const tagRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const bootRef = useRef<HTMLDivElement>(null);
  const bells = useRef<(HTMLAnchorElement | null)[]>([]);
  const boots = useRef<HTMLCanvasElement[]>([]);
  const engine = useRef<Engine | null>(null);
  const insideRef = useRef<Inside | null>(null);
  /** the history entry the visit made: how long the history was, and the address to go back to */
  const trail = useRef<{ length: number; back: string } | null>(null);

  const [ready, setReady] = useState(false);
  const [tall, setTall] = useState(false);
  const [over, setOver] = useState<number | null>(null);
  const [inside, setInsideState] = useState<Inside | null>(null);
  const [leaning, setLeaning] = useState(false);

  const setInside = useCallback((v: Inside | null) => {
    insideRef.current = v;
    setInsideState(v);
  }, []);

  // ── in and out ────────────────────────────────────────────────────────────
  const lock = (on: boolean) => {
    const root = document.documentElement;
    const bar = window.innerWidth - root.clientWidth;
    root.style.overflow = on ? "hidden" : "";
    document.body.style.paddingRight = on && bar > 0 ? `${bar}px` : "";
  };

  const enter = useCallback(
    (i: number, push = true) => {
      const e = engine.current;
      const p = projects[i];
      if (!e || !p || insideRef.current) return;
      if (push) {
        // the browser would glide the page to the section on the way back, with the camera still on its way out
        history.scrollRestoration = "manual";
        trail.current = { length: 0, back: location.pathname + location.search + location.hash };
        history.pushState(null, "", hashOf(p));
        trail.current.length = history.length;
      } else trail.current = null;
      if (bootRef.current && boots.current[i]) bootRef.current.replaceChildren(boots.current[i]);
      setLeaning(false);
      setOver(null);
      setInside({ i, seated: false });
      // opened now, over a page it leaves showing: it's a moment's work for the browser, best done before anything moves
      lock(true);
      dialogRef.current?.showModal();
      e.enter(i, () => hostRef.current!);
    },
    [projects, setInside],
  );

  const exit = useCallback(() => {
    const v = insideRef.current;
    if (!v) return;
    setInside({ ...v, seated: false });
    engine.current?.exit();
  }, [setInside]);

  /** by a button or Escape: take the visit's own step out of the history, unless the site on the screen has added to it since */
  const standUp = useCallback(() => {
    const t = trail.current;
    trail.current = null;
    if (t && history.length === t.length) history.back(); // comes back as popstate, below
    else {
      history.replaceState(null, "", t?.back ?? "#projects");
      exit();
    }
  }, [exit]);

  useEffect(() => {
    const onPop = () => {
      if (!insideRef.current || projects.some((p) => location.hash === hashOf(p))) return;
      trail.current = null;
      exit();
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [exit, projects]);

  const move = (d: number) => {
    const v = insideRef.current;
    if (!v?.seated || n < 2) return;
    const i = (v.i + d + n) % n;
    history.replaceState(null, "", hashOf(projects[i]));
    setLeaning(false);
    // the screen we're leaving keeps its own page until we're out in the street
    setInside({ ...v, seated: false });
    engine.current?.move(i);
  };
  const lean = () => {
    engine.current?.lean(!leaning);
    setLeaning(!leaning);
  };

  // ── the house itself, once it's nearly in view ────────────────────────────
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let gone = false;
    let built: Engine | null = null;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const watch = new IntersectionObserver(([e]) => built?.setVisible(e.isIntersecting && e.intersectionRatio > 0.12), { threshold: [0, 0.12, 0.3] });

    const onScreen = ({ rect, transform, on }: ScreenAt) => {
      const el = screenRef.current;
      if (!el) return;
      const st = el.style;
      st.visibility = on > 0 ? "visible" : "hidden";
      st.opacity = String(on);
      st.left = `${rect.x}px`;
      st.top = `${rect.y}px`;
      st.width = `${rect.w}px`;
      st.height = `${rect.h}px`;
      st.transform = transform;
      // drawn once and carried, rather than drawn again for every step of the way
      st.willChange = transform ? "transform" : "";
    };

    const build = async () => {
      await calm(); // not while the page is being scrolled
      const { createHouse } = await import("./engine");
      if (gone) return;
      const made = await createHouse(stage, {
        rooms: projects.map((p, i) => ({
          title: p.title,
          slug: p.slug,
          tagline: p.tagline,
          kind: p.kind,
          lead: p.notes.find((b) => b.kind === "p")?.text ?? "",
          stack: p.stack,
          room: roomFor(i, p.room),
          logo: p.logo,
          art: p.art,
          host: p.site ? new URL(p.site).host : null,
          home: p.home,
        })),
        still,
        clear: () => {
          const list = listRef.current;
          // beside the board, unless there's only room for that underneath (house.css)
          const beside = !!list && getComputedStyle(list).position === "absolute";
          return beside ? { left: list.offsetWidth + 34, top: 22, bottom: 20, under: list.offsetTop + list.offsetHeight + 12 } : { left: 14, top: 16, bottom: 16, under: 0 };
        },
        onScreen,
        onBoot: (i, cv) => void (boots.current[i] = cv),
        onSeated: (i) => {
          setInside({ i, seated: true });
          screenRef.current?.focus({ preventScroll: true });
        },
        onPassing: (i) => {
          if (bootRef.current && boots.current[i]) bootRef.current.replaceChildren(boots.current[i]);
          setInside({ i, seated: false });
        },
        onOut: () => {
          const i = insideRef.current?.i ?? 0;
          if (screenRef.current) screenRef.current.style.visibility = "hidden";
          dialogRef.current?.close();
          lock(false);
          history.scrollRestoration = "auto";
          setInside(null);
          bells.current[i]?.focus({ preventScroll: true });
        },
      });
      if (gone) return made.dispose();
      built = engine.current = made;
      setTall(made.tall);
      setReady(true);
      watch.observe(stage);
      // someone was sent straight to a room
      const sent = projects.findIndex((p) => hashOf(p) === location.hash);
      if (sent >= 0) {
        const go = new IntersectionObserver(
          ([e]) => {
            if (!e.isIntersecting) return;
            go.disconnect();
            if (!gone) setTimeout(() => enter(sent, false), still ? 0 : 1600);
          },
          { threshold: 0.4 },
        );
        go.observe(stage);
      }
    };
    const near = new IntersectionObserver(
      (es) => {
        if (!es.some((e) => e.isIntersecting)) return;
        near.disconnect();
        // no WebGL: the list stays, and its links go to the projects' own pages
        build().catch((err) => !gone && console.warn("[projects] the house is unavailable", err));
      },
      { rootMargin: "120% 0px" },
    );
    near.observe(stage);
    return () => {
      gone = true;
      near.disconnect();
      watch.disconnect();
      built?.dispose();
      engine.current = null;
      if (insideRef.current) lock(false);
    };
  }, [projects, enter, setInside]);

  // ── pointing at it ────────────────────────────────────────────────────────
  const drag = useRef<{ x: number; y: number; last: number; moved: boolean } | null>(null);
  const roomAt = (e: ReactPointerEvent | ReactMouseEvent) => {
    const stage = stageRef.current;
    const el = engine.current;
    if (!stage || !el || !(e.target as HTMLElement).classList.contains("hs-gl")) return null;
    const r = stage.getBoundingClientRect();
    const i = el.hit(e.clientX - r.left, e.clientY - r.top);
    return i < 0 ? null : i;
  };
  const show = (i: number | null) => {
    if (insideRef.current) return;
    engine.current?.light(i);
    setOver(i);
  };
  const hang = (x: number, y: number) => {
    const stage = stageRef.current;
    const tag = tagRef.current;
    if (!stage || !tag) return;
    const w = tag.offsetWidth;
    const h = tag.offsetHeight;
    const right = x + 22 + w < stage.clientWidth - 8;
    tag.style.transform = `translate(${Math.round(right ? x + 22 : x - 18 - w)}px, ${Math.round(Math.min(stage.clientHeight - h - 10, y + 16))}px) rotate(${right ? 1.6 : -1.6}deg)`;
  };
  const onMove = (e: ReactPointerEvent) => {
    const stage = stageRef.current;
    if (!stage) return;
    const r = stage.getBoundingClientRect();
    const d = drag.current;
    if (d) {
      if (Math.abs(e.clientX - d.x) > 6) d.moved = true;
      if (d.moved) {
        engine.current?.turn(e.clientX - d.last);
        if (over !== null) show(null);
      }
      d.last = e.clientX;
      if (d.moved) return;
    }
    if (e.pointerType !== "mouse") return;
    engine.current?.point(e.clientX - r.left, e.clientY - r.top);
    const i = roomAt(e);
    if (i !== over) show(i);
    hang(e.clientX - r.left, e.clientY - r.top);
  };
  const onDown = (e: ReactPointerEvent) => {
    if (e.button !== 0 || !(e.target as HTMLElement).classList.contains("hs-gl")) return;
    drag.current = { x: e.clientX, y: e.clientY, last: e.clientX, moved: false };
    stageRef.current?.setPointerCapture(e.pointerId);
  };
  const onUp = (e: ReactPointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.moved || Math.abs(e.clientY - d.y) > 8 || e.type === "pointercancel") return;
    const r = stageRef.current!.getBoundingClientRect();
    const i = engine.current?.hit(e.clientX - r.left, e.clientY - r.top) ?? -1;
    if (i === n) document.getElementById("contact")?.scrollIntoView();
    else if (i >= 0) enter(i);
  };

  if (!n) return null;
  const cur = inside ? projects[inside.i] : null;
  const anyLive = projects.some((p) => p.site);
  const tip = over === null ? null : (projects[over] ?? null);

  return (
    <section className="sheet hs" aria-labelledby={`${uid}-h`}>
      <header className="hs-head">
        <h2 className="hs-h2" id={`${uid}-h`}>
          {WORDS[n] ?? n} {n === 1 ? "room" : "rooms"}, <span className="hs-h2-hand">one to let.</span>
        </h2>
        <p className="hs-lede">
          Everything I make gets a room in this house, with a desk in it and a chair kept free. Go in, sit down,{" "}
          {anyLive ? "and use what’s on the screen." : "and see what’s on the screen."}
        </p>
      </header>

      <div className="hs-plate" data-ready={ready || undefined} data-away={inside ? "" : undefined}>
        <div
          ref={stageRef}
          className="hs-stage"
          data-over={over !== null || undefined}
          onPointerMove={onMove}
          onPointerDown={onDown}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onPointerLeave={() => {
            engine.current?.leave();
            if (!drag.current) show(null);
          }}
        >
          <p className="hs-hint" aria-hidden="true">
            drag to turn it round
          </p>

          <div ref={tagRef} className="hs-tag" data-on={over !== null || undefined} aria-hidden="true">
            <span className="hs-tag-hole" />
            <span className="hs-tag-t">{over === n ? "This one’s empty. What should I make next?" : tip?.tagline}</span>
            <span className="hs-tag-k">{over === n ? "Tell me" : "Go in and sit down"} &rarr;</span>
          </div>
        </div>
        <nav className="hs-list" ref={listRef} aria-label="Projects" data-no-cut>
          <p className="hs-list-k">Who&rsquo;s in</p>
          <ol>
            {projects.map((p, i) => (
              <li key={p.slug}>
                <a
                  ref={(el) => void (bells.current[i] = el)}
                  id={`project-${p.slug}`}
                  className="hs-bell"
                  href={`/projects/${p.slug}`}
                  data-lit={over === i || undefined}
                  onPointerEnter={() => show(i)}
                  onPointerLeave={() => show(null)}
                  onFocus={(e) => e.currentTarget.matches(":focus-visible") && show(i)}
                  onBlur={() => show(null)}
                  onClick={(e) => {
                    if (!engine.current || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                    e.preventDefault();
                    enter(i);
                  }}
                >
                  <span className="hs-bell-b" aria-hidden="true" />
                  <span className="hs-bell-no" aria-hidden="true">
                    {pad2(i + 1)}
                  </span>
                  <span className="hs-bell-t">
                    <span className="stitch-in">{p.title}</span>
                    <span className="hs-bell-k">{p.kind}</span>
                  </span>
                </a>
              </li>
            ))}
            <li>
              <a className="hs-bell hs-bell-let" href="#contact" data-lit={over === n || undefined} onPointerEnter={() => show(n)} onPointerLeave={() => show(null)} onBlur={() => show(null)}>
                <span className="hs-bell-b" aria-hidden="true" />
                <span className="hs-bell-no" aria-hidden="true">
                  {pad2(n + 1)}
                </span>
                <span className="hs-bell-t">
                  <span className="stitch-in">to let</span>
                  <span className="hs-bell-k">Got an idea for it?</span>
                </span>
              </a>
            </li>
          </ol>
        </nav>
      </div>

      <dialog
        ref={dialogRef}
        className="hs-in"
        aria-label={cur ? `${cur.title}, on the screen in its room` : "A room"}
        data-seated={inside?.seated || undefined}
        data-no-cut
        onCancel={(e) => {
          e.preventDefault();
          standUp();
        }}
      >
        <div ref={hostRef} className="hs-host" />
        <div ref={screenRef} className="hs-screen" tabIndex={-1} role="group" aria-label="The screen">
          {cur && inside && <Screen key={cur.slug} p={cur} i={inside.i} n={n} seated={inside.seated} tall={tall} />}
          <Curtain innerRef={bootRef} />
        </div>
        <div className="hs-bar" onPointerEnter={() => engine.current?.warm()} onPointerMove={() => engine.current?.warm()}>
          <button type="button" className="hs-btn" onClick={standUp}>
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 20V5M5 12l7-7 7 7" />
            </svg>
            Stand up
          </button>
          {n > 1 && (
            <div className="hs-next">
              <button type="button" className="hs-round" onClick={() => move(-1)} disabled={!inside?.seated} aria-label="The room before">
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M19 12H5M11 6l-6 6 6 6" />
                </svg>
              </button>
              <p className="hs-where" aria-live="polite">
                <span>
                  {inside ? pad2(inside.i + 1) : ""} / {pad2(n)}
                </span>
                {cur?.title}
              </p>
              <button type="button" className="hs-round" onClick={() => move(1)} disabled={!inside?.seated} aria-label="The next room">
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </button>
            </div>
          )}
          <button type="button" className="hs-btn hs-lean" onClick={lean} disabled={!inside?.seated} aria-pressed={leaning}>
            {leaning ? "Lean back" : "Lean in"}
          </button>
        </div>
      </dialog>
    </section>
  );
}

/** the picture the screen had on it from across the room, over the page until it's there */
function Curtain({ innerRef }: { innerRef: React.RefObject<HTMLDivElement | null> }) {
  return <div ref={innerRef} className="hs-boot" aria-hidden="true" />;
}

/* What's on the screen: a browser with the project's home page in it, the live
   one if there is one, and its drafting sheet behind a second tab. */
function Screen({ p, i, n, seated, tall }: { p: SheetProject; i: number; n: number; seated: boolean; tall: boolean }) {
  const [tab, setTab] = useState<"home" | "notes">("home");
  const [turn, setTurn] = useState(0);
  const [site, setSite] = useState<"loading" | "there" | "slow">("loading");
  const [sat, setSat] = useState(false);
  if (seated && !sat) setSat(true);

  useEffect(() => {
    if (!p.site || site !== "loading" || !sat) return;
    const t = setTimeout(() => setSite("slow"), PATIENCE);
    return () => clearTimeout(t);
  }, [p.site, site, sat, turn]);

  // the picture gives way once there's something behind it, and is back as you get up
  const up = seated && (!p.site || tab === "notes" || site !== "loading");
  const host = p.site ? new URL(p.site).host : null;
  return (
    <div className="hs-win" data-up={up || undefined}>
      <div className="hs-win-bar">
        <span className="hs-win-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <div className="hs-tabs" role="group" aria-label="On the screen">
          <button type="button" aria-pressed={tab === "home"} onClick={() => setTab("home")}>
            {p.site ? "The site" : "Home page"}
          </button>
          <button type="button" aria-pressed={tab === "notes"} onClick={() => setTab("notes")}>
            The notes
          </button>
        </div>
        <span className="hs-win-at">{host && tab === "home" ? host : `~/projects/${p.slug}`}</span>
        {p.site ? (
          <>
            <button
              type="button"
              className="hs-win-b"
              aria-label="Load the site again"
              disabled={tab !== "home"}
              onClick={() => {
                setSite("loading");
                setTurn(turn + 1);
              }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M19.5 12a7.5 7.5 0 1 1-2.3-5.4M19.6 3.6v4.2h-4.2" />
              </svg>
            </button>
            <a className="hs-win-b" href={p.site} target="_blank" rel="noopener noreferrer" aria-label={`Open ${host} in a new tab`}>
              <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M7 17 17.5 6.5M9 6h9v9" />
              </svg>
            </a>
          </>
        ) : (
          <span className="hs-win-note">not online yet</span>
        )}
      </div>
      <div className="hs-win-body">
        {p.site ? (
          <div className="hs-site" hidden={tab !== "home"}>
            {/* its own origin, so its scripts can't reach this page; it can't steer it either */}
            <iframe
              key={turn}
              src={p.site}
              title={`${p.title}, the live site`}
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads"
              referrerPolicy="strict-origin-when-cross-origin"
              allow="clipboard-write; fullscreen"
              onLoad={() => setSite("there")}
            />
            {site === "slow" && (
              <p className="hs-slow">
                It&rsquo;s taking its time.{" "}
                <a className="stitch" href={p.site} target="_blank" rel="noopener noreferrer">
                  Open it in its own tab
                </a>
              </p>
            )}
          </div>
        ) : (
          <div className="hs-doc" hidden={tab !== "home"} tabIndex={0} role="region" aria-label={`${p.title}, its home page`}>
            <Homepage p={p} i={i} tall={tall} onNotes={() => setTab("notes")} />
          </div>
        )}
        <div className="hs-doc" hidden={tab !== "notes"} tabIndex={0} role="region" aria-label={`${p.title}, the notes`}>
          <div className="pj-page" data-draw={sat && tab === "notes" ? "go" : "ready"}>
            <ProjectSheet p={p} i={i} n={n} />
          </div>
        </div>
      </div>
    </div>
  );
}
