import * as THREE from "three";
import { ATLAS } from "../crossroads/crossroads";
import FRAMES from "../crossroads/frames.json";
import { calm } from "../site/calm";
import { raise, ROOFTOP } from "./building";
import { along, bezier, clamp, distance, makePath, overQuad, smooth, type Path, type Rect, type View } from "./flight";
import { LAMP, LOOKS, SCREEN_FOOT, SCREEN_Z, screenSize, type Setting } from "./furnish";
import { drawHome, HOMES, logoSrc, type Homely } from "./homepage";
import type { Kit } from "./kit";
import { planHouse, ROOM, SLAB } from "./plan";
import { DEPTH_FRAG, FACE_FRAG, FACE_VERT, FLOW_FRAG, FLOW_VERT, KEPT_FRAG, LABEL_FRAG, LABEL_VERT, LINE_FRAG, LINE_VERT, MOTE_FRAG, MOTE_VERT, PAPER_FRAG, PAPER_VERT, SHADOW_FRAG } from "./shaders";
import { TINT } from "./tint";

/* The house, running. It stands on the stage in the page until someone goes in;
   then the same canvas is lifted into the window (a dialog's `host`), drawn from
   exactly where it stood, and opens out to fill it while the camera flies through
   the open side of a room and sits down at its desk. The page that's on the
   screen there is HTML: `onScreen` says where to lay it.

   Renders only while it can be seen, and hardly at all once someone's seated, so
   the site on the screen has the machine to itself. Left alone, the house itself
   stands still, so it's kept as a picture (redrawn when its lines waver, a few
   times a second), and only what moves is drawn every time: the water, the tree,
   the washing, whatever's in the air. */

export type ScreenAt = {
  /** where the page on the screen goes, in the window's px */
  rect: Rect;
  /** while the camera moves: lays that rect over the screen as it's seen now */
  transform: string;
  /** how far it's switched on, 0 to 1 */
  on: number;
};
export type Engine = {
  /** the screens stand on end, for a window that does */
  tall: boolean;
  /** the room under a point on the stage (CSS px), or -1; the last one is the one to let */
  hit(x: number, y: number): number;
  point(x: number, y: number): void;
  leave(): void;
  turn(dx: number): void;
  /** light one room up */
  light(i: number | null): void;
  /** someone's about to get up: draw at full speed for a moment, so the graphics are awake by the time they do */
  warm(): void;
  /** go in and sit down; `lift` is called when the canvas needs its place in the window */
  enter(i: number, lift: () => HTMLElement): void;
  /** next door */
  move(i: number): void;
  /** up, and out */
  exit(): void;
  lean(on: boolean): void;
  setVisible(on: boolean): void;
  dispose(): void;
};
type Opts = {
  rooms: Homely[];
  still: boolean;
  /** part of the stage kept clear of the house (the list of who's in), CSS px */
  clear: () => { left: number; top: number; bottom: number; /** below this the list is out of the way */ under: number };
  onScreen: (at: ScreenAt) => void;
  onSeated: (i: number) => void;
  /** out in the street between two rooms: the screen isn't being looked at, so it can change */
  onPassing: (i: number) => void;
  onOut: () => void;
  /** a copy of what the room's screen shows, to lay over the page until it's there */
  onBoot: (i: number, canvas: HTMLCanvasElement) => void;
};

const YAW = 0.25;
const PITCH = 0.17;
const FOV = 0.36;
const SEAT_FOV = 0.78;
const NEAR = 0.05;
/** the strip of controls under the desk, CSS px */
export const BAR = 64;
/** the browser's bar on a screen, CSS px (.hs-win-bar) */
const BROWSER = 42;
const IN = { s: 2.9, ease: bezier(0.5, 0.02, 0.16, 1) };
const OUT = { s: 2.1, ease: bezier(0.5, 0, 0.2, 1) };
const MOVE = { s: 3.1, ease: bezier(0.5, 0, 0.24, 1) };
const LEAN = { s: 0.7, ease: bezier(0.4, 0, 0.2, 1) };
/** the list slides off the stage first; then the canvas is lifted, which holds everything up for a
    tenth of a second (it's given new memory), so it's done here, before anything moves */
const LIFT_AT = 0.2;

const rgb = (hex: string) => new THREE.Vector3(...([1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number]));
const pad2 = (n: number) => String(n).padStart(2, "0");

export async function createHouse(stage: HTMLElement, opts: Opts): Promise<Engine> {
  const { rooms, still } = opts;
  THREE.ColorManagement.enabled = false;
  const canvas = document.createElement("canvas");
  canvas.className = "hs-gl";
  canvas.setAttribute("aria-hidden", "true");
  // the inked line round the picture as it opens out over the page
  const edge = document.createElement("div");
  edge.className = "hs-edge";
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production"; // asking stalls the page while they compile
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const css = getComputedStyle(document.documentElement);
  const face = (v: string, or: string) => css.getPropertyValue(v).trim() || or;
  const DISPLAY = face("--font-display", "Georgia, serif");
  const MONO = face("--font-mono", "monospace");
  const READ = face("--font-read", "Georgia, serif");
  await Promise.all([`40px ${DISPLAY}`, `40px ${MONO}`, `700 40px ${MONO}`, `40px ${READ}`, `italic 40px ${READ}`].map((f) => document.fonts.load(f))).catch(() => {});

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(20, 1, NEAR, 200);
  const trash: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(t: T) => (trash.push(t), t);

  // ── where things stand ────────────────────────────────────────────────────
  let gone = false;
  let host: HTMLElement = stage;
  let W = 1;
  let H = 1;
  let ratio = 1;
  /** brought down on a machine that can't keep up */
  let quality = 1;
  let pace = { n: 0, ms: 0 };
  /** the first moments after a rest don't count: the graphics are still waking up, which isn't the same as slow */
  let waking = 0;
  let warmth = 0;
  /** the longest a frame may count for on the way somewhere: a hitch is taken up, a slow machine isn't slowed further */
  let most = 0.05;
  /** can't move this at all (no graphics card): cut to the chair instead */
  let hopeless = false;
  let rest: View;
  let mode: "house" | "fly" | "seat" = "house";
  /** the room we're in, or going to; and the one we're coming from, next door */
  let room = -1;
  let from = -1;
  let passed = false;
  let path: Path | null = null;
  let s = 0;
  let tween: { t: number; s: number; a: number; b: number; ease: (t: number) => number; then: () => void } | null = null;
  let lifted: (() => HTMLElement) | null = null;
  let hold = 0;
  let leaned = false;
  let lit: number | null = null;
  const at = { x: 0, y: 0, tx: 0, ty: 0, spin: 0, tspin: 0 };
  let view: View;
  let raf = 0;
  let last = 0;
  let clock = 0;
  let visible = false;
  let started = still ? 99 : -1;
  let stale = true;
  let lastBoil = -1;
  /** the machine can draw what moves at full speed; if not, it's a dozen drawings a second */
  let lively = !still;
  let idle = { n: 0, ms: 0 };
  /** the kept picture of what stands still is out of date */
  let outOfDate = true;
  let wasFull = false;
  /** the lamps are still coming up or going down */
  let easing = false;

  // ── what everything's drawn with ──────────────────────────────────────────
  const N = rooms.length + 1;
  const shared = {
    uInk: { value: rgb(TINT.ink) },
    uPaper: { value: rgb(TINT.paper) },
    uPx: { value: 1 },
    uRes: { value: new THREE.Vector2(1, 1) },
    uWash: { value: still ? 2 : 0 },
    uDraw: { value: still ? 1 : 0 },
    uBoil: { value: 0 },
    uTime: { value: 0 },
    uNear: { value: NEAR },
    uTall: { value: 12 },
    uSun: { value: new THREE.Vector3(-0.45, 0.62, 0.64).normalize() },
    uLamps: { value: Array.from({ length: N }, () => new THREE.Vector4(0, 0, 0, 0.5)) },
  };
  const make = (vertexShader: string, fragmentShader: string, more: THREE.ShaderMaterialParameters = {}) =>
    keep(new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader, fragmentShader: fragmentShader.replaceAll("ROOMS", String(N)), uniforms: shared, ...more }));
  const faceMat = make(FACE_VERT, FACE_FRAG, { side: THREE.DoubleSide });
  const depthMat = make(FACE_VERT, DEPTH_FRAG, { side: THREE.DoubleSide, colorWrite: false });
  const lineMat = make(LINE_VERT, LINE_FRAG, { transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const shadowMat = make(FACE_VERT, SHADOW_FRAG, { transparent: true, depthWrite: false });

  const paperMat = make(PAPER_VERT, PAPER_FRAG, {
    depthTest: false,
    depthWrite: false,
    uniforms: { ...shared, uShade: { value: null }, uStage: { value: new THREE.Vector4() }, uShaded: { value: 0 } },
  });
  const sheet = new THREE.Mesh(keep(new THREE.PlaneGeometry(2, 2)), paperMat);
  sheet.frustumCulled = false;
  sheet.renderOrder = -10;
  scene.add(sheet);

  // what moves by itself is on a layer of its own, over the kept picture of the rest
  const MOVING = 1;
  const KEPT = 2;
  const moving = (o: THREE.Object3D) => o.traverse((c) => c.layers.set(MOVING));
  const keptMat = keep(new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: PAPER_VERT, fragmentShader: KEPT_FRAG, depthFunc: THREE.AlwaysDepth, uniforms: { uKept: { value: null }, uDepth: { value: null } } }));
  const kept = new THREE.Mesh(sheet.geometry, keptMat);
  kept.frustumCulled = false;
  kept.renderOrder = -20;
  kept.layers.set(KEPT);
  scene.add(kept);
  let shelf: THREE.WebGLRenderTarget | null = null;

  type Built = ReturnType<Kit["build"]>;
  const place3 = ({ faces, lines }: Built, into: THREE.Object3D, solid = true) => {
    if (solid) {
      const depth = new THREE.Mesh(faces, depthMat);
      depth.renderOrder = -5;
      into.add(depth);
    }
    into.add(new THREE.Mesh(faces, faceMat));
    if (lines) {
      const m = new THREE.Mesh(lines, lineMat);
      m.frustumCulled = false;
      m.renderOrder = 5;
      into.add(m);
    }
  };
  const put = (kit: Kit, into: THREE.Object3D = scene, solid = true) => {
    const built = kit.build();
    keep(built.faces);
    if (built.lines) keep(built.lines);
    place3(built, into, solid);
  };
  const picture = (source: TexImageSource) => {
    const t = keep(new THREE.Texture(source as HTMLImageElement));
    t.colorSpace = THREE.NoColorSpace;
    t.premultiplyAlpha = true;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  };
  const label = (map: THREE.Texture | null, w: number, h: number) => {
    const m = make(LABEL_VERT, LABEL_FRAG, {
      transparent: true,
      uniforms: { uMap: { value: map }, uCrop: { value: new THREE.Vector4(0, 0, 1, 1) }, uShown: { value: 1 }, uGlow: { value: 1 }, uSolid: { value: rgb(TINT.wine) }, uOne: { value: 0 } },
    });
    const mesh = new THREE.Mesh(keep(new THREE.PlaneGeometry(w, h)), m);
    mesh.renderOrder = 6;
    return mesh as THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  };

  // ── the house, built for the shape of the stage ───────────────────────────
  const settings: Setting[] = [...rooms.map((r) => r.room), "to-let"];
  const portrait = () => window.innerWidth < window.innerHeight * 0.8;
  const tall = portrait();
  const plan = planHouse(N, stage.clientWidth < 640 ? 2 : N > 14 ? 5 : 4);
  shared.uTall.value = plan.height + ROOFTOP;
  const house = raise(plan, settings, tall);
  put(house.kit);
  // leaves have holes between them, so their depth can't go down first
  const green = new THREE.Group();
  put(house.green, green, false);
  scene.add(green);
  moving(green);
  {
    const { flow, motes } = house.alive.build();
    const over = { transparent: true, depthWrite: false };
    const water = new THREE.Mesh(keep(flow), make(FLOW_VERT, FLOW_FRAG, { ...over, side: THREE.DoubleSide }));
    const air = new THREE.Points(keep(motes), make(MOTE_VERT, MOTE_FRAG, over));
    water.renderOrder = 3;
    air.renderOrder = 7;
    for (const m of [water, air]) {
      m.frustumCulled = false; // the shaders move them
      moving(m);
      scene.add(m);
    }
  }
  {
    const { faces } = house.shadows.build();
    const m = new THREE.Mesh(keep(faces), shadowMat);
    m.renderOrder = 1;
    scene.add(m);
  }
  plan.cells.forEach((c, i) => shared.uLamps.value[i].set(c.x + LAMP.x, c.y + LAMP.y - 0.1, LAMP.z, 0.5));

  const chairKit = house.chair.build();
  keep(chairKit.faces);
  if (chairKit.lines) keep(chairKit.lines);
  const chairs = rooms.map(() => {
    const g = new THREE.Group();
    place3(chairKit, g);
    scene.add(g);
    return g;
  });
  const hung = house.hung.map((h) => {
    const g = new THREE.Group();
    put(h.kit, g);
    g.position.set(h.x, h.y, h.z);
    scene.add(g);
    moving(g);
    return { g, ...h };
  });

  // the names along the floors
  const faded: THREE.ShaderMaterial[] = [];
  plan.cells.forEach((c, i) => {
    const name = i < rooms.length ? rooms[i].title : "to let";
    const cv = document.createElement("canvas");
    const g = cv.getContext("2d")!;
    const H = 128;
    const no = `400 62px ${MONO}`;
    const nm = i < rooms.length ? `400 98px ${DISPLAY}` : `italic 400 92px ${DISPLAY}`;
    g.font = no;
    const a = g.measureText(pad2(i + 1)).width;
    g.font = nm;
    const b = g.measureText(name).width;
    cv.width = Math.ceil(a + b + 60);
    cv.height = H;
    g.textBaseline = "alphabetic";
    g.fillStyle = TINT.clay;
    g.font = no;
    g.fillText(pad2(i + 1), 6, 92);
    g.fillStyle = TINT.ink;
    g.font = nm;
    g.fillText(name, a + 38, 94);
    const h = SLAB * 0.86;
    const w = Math.min(ROOM.w - 0.1, (h * cv.width) / H);
    const m = label(picture(cv), w, (w * H) / cv.width);
    m.position.set(c.x - ROOM.w / 2 + 0.04 + w / 2, c.y - SLAB * 0.56, ROOM.d / 2 + 0.118);
    faded.push(m.material);
    scene.add(m);
  });
  // the name, under the eaves: one cut-out letter behind another, for its thickness
  {
    const cv = document.createElement("canvas");
    const g = cv.getContext("2d")!;
    const text = "ASHFAQ";
    const font = `400 300px ${DISPLAY}`;
    g.font = font;
    const gap = 26;
    const wide = [...text].reduce((n, ch) => n + g.measureText(ch).width + gap, 0);
    cv.width = Math.ceil(wide + 40);
    cv.height = 330;
    const draw = (fill: string, edge: string | null) => {
      g.clearRect(0, 0, cv.width, cv.height);
      g.font = font;
      g.lineJoin = "round";
      let x = 20;
      for (const ch of text) {
        g.strokeStyle = edge ?? fill;
        g.lineWidth = 12;
        g.strokeText(ch, x, 252);
        g.fillStyle = fill;
        g.fillText(ch, x, 252);
        x += g.measureText(ch).width + gap;
      }
    };
    draw(TINT.thread, TINT.ink);
    // a line of light along each letter
    g.globalCompositeOperation = "source-atop";
    g.strokeStyle = TINT.rose;
    g.lineWidth = 5;
    for (let y = -cv.width; y < cv.width; y += 26) {
      g.globalAlpha = 0.32;
      g.beginPath();
      g.moveTo(y, 330);
      g.lineTo(y + 330, 0);
      g.stroke();
    }
    const front = picture(cv);
    // the letters stand 230 of the picture's 330 high
    const h = Math.min((house.sign.h * 330) / 230, (house.sign.w * 330) / cv.width);
    for (let i = 0; i < 4; i++) {
      const m = label(front, (h * cv.width) / 330, h);
      m.position.set(house.sign.x, house.sign.y - h * 0.06, house.sign.z + i * 0.014);
      if (i < 3) m.material.uniforms.uOne.value = 1;
      m.renderOrder = 6 + i * 0.1;
      faded.push(m.material);
      scene.add(m);
    }
  }

  // the screens
  const scr = screenSize(tall);
  const screens = rooms.map((r, i) => {
    const cv = document.createElement("canvas");
    cv.width = tall ? 720 : 1280;
    cv.height = Math.round((cv.width * scr.h) / scr.w);
    const c = plan.cells[i];
    const m = label(null, scr.w, scr.h);
    m.position.set(c.x + LOOKS[r.room].desk, c.y + SCREEN_FOOT + scr.h / 2, SCREEN_Z + 0.001);
    const show = (img: HTMLImageElement | null, photo: HTMLImageElement | null) => {
      drawHome(cv, r, img, photo, { display: DISPLAY, mono: MONO, read: READ }, (BROWSER / seatRect(false).w) * 100, tall);
      const old = m.material.uniforms.uMap.value as THREE.Texture | null;
      m.material.uniforms.uMap.value = picture(cv);
      old?.dispose();
      wake();
      opts.onBoot(i, cv);
    };
    show(null, null);
    const drawing = r.logo ? logoSrc(r.logo, TINT[HOMES[r.room].mark]) : r.art?.src;
    const photo = r.home && (tall ? r.home.tall : r.home.wide);
    Promise.all([drawing ? loadImage(drawing) : null, photo ? loadImage(photo) : null]).then(([img, shot]) => {
      if (!gone && (img || shot)) show(img, shot);
    });
    faded.push(m.material);
    scene.add(m);
    return m;
  });

  // me, cutting the paper for the next room: the drawings from the intro
  const home = plan.cells[N - 1];
  const me = label(null, 1, 1);
  moving(me);
  me.visible = false;
  scene.add(me);
  const snip = FRAMES.sets.shears as { scale: number; frames: number[][] };
  // only the part of the sheet he's on, and a little round it: the whole of it is 2800 × 1680
  const AX = Math.floor(Math.min(...snip.frames.map((f) => f[0]))) - 4;
  const AY = Math.floor(Math.min(...snip.frames.map((f) => f[1]))) - 4;
  const AW = Math.ceil(Math.max(...snip.frames.map((f) => f[0] + f[2]))) + 4 - AX;
  const AH = Math.ceil(Math.max(...snip.frames.map((f) => f[1] + f[3]))) + 4 - AY;
  let pose = -1;
  const strike = (i: number) => {
    if (i === pose) return;
    pose = i;
    const [x, y, w, h, ax, ay] = snip.frames[i];
    const u = (1.78 / FRAMES.height) * snip.scale;
    me.material.uniforms.uCrop.value.set((x - AX) / AW, 1 - (y - AY + h) / AH, w / AW, h / AH);
    me.scale.set(w * u, h * u, 1);
    me.position.set(home.x + 0.42 + (w / 2 - ax) * u, home.y + (ay - h / 2) * u, -0.25);
  };
  strike(0);
  faded.push(me.material);
  loadPicture(ATLAS, [AX, AY, AW, AH]).then((img) => {
    if (gone || !img) return;
    me.material.uniforms.uMap.value = picture(img);
    me.visible = true;
    wake();
  });
  loadPicture(window.innerWidth <= 720 ? "/hero/shade-m.webp" : "/hero/shade.webp").then((img) => {
    if (gone || !img) return;
    paperMat.uniforms.uShade.value = picture(img);
    paperMat.uniforms.uShaded.value = 0.85;
    wake();
  });

  // ── where the camera is ───────────────────────────────────────────────────
  /** the house in the middle of the stage's open part, as big as it'll go (canvas px = stage px) */
  function frameHouse(): View {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    const c = opts.clear();
    const frame = { x: c.left, y: c.top, w: Math.max(80, w - c.left - 14), h: Math.max(80, h - c.top - c.bottom) };
    const v: View = { x: 0, y: (plan.height + ROOFTOP) / 2 - 0.2, z: 0, yaw: YAW, pitch: PITCH, fov: FOV, scale: 40, frame };
    for (let pass = 0; pass < 6; pass++) {
      aim(v, 0, 0, w, h);
      let [l, r, t, b] = [Infinity, -Infinity, Infinity, -Infinity];
      for (const p of [...house.reach, ...house.loose]) {
        const q = toPx(p, w, h);
        // under the board there's room to its left as well
        if (house.loose.includes(p) && q[1] > c.under) q[0] += c.left - 16;
        l = Math.min(l, q[0]);
        r = Math.max(r, q[0]);
        t = Math.min(t, q[1]);
        b = Math.max(b, q[1]);
      }
      v.scale *= Math.min(frame.w / (r - l), frame.h / (b - t));
      v.x += (((l + r) / 2 - (frame.x + frame.w / 2)) / v.scale) * 0.95;
      v.y -= (((t + b) / 2 - (frame.y + frame.h / 2)) / v.scale) * 0.95;
    }
    return v;
  }
  function seatRect(lean: boolean): Rect {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const small = Math.min(w, h) < 560;
    const mw = small ? w - 20 : lean ? w - 40 : w * 0.84;
    const mh = small ? h - BAR - 22 : lean ? h - BAR - 26 : (h - BAR) * 0.86;
    const px = Math.min(mw / scr.w, mh / scr.h);
    const [rw, rh] = [Math.round(px * scr.w), Math.round(px * scr.h)];
    return { x: Math.round((w - rw) / 2), y: Math.round((h - BAR - rh) / 2 + (lean || small ? 0 : 4)), w: rw, h: rh };
  }
  function seatView(i: number, lean = leaned): View {
    const r = seatRect(lean);
    const w = window.innerWidth;
    const h = window.innerHeight;
    const p = screens[i].position;
    // the lens is slid, not tilted, so the screen stays square to us
    return { x: p.x, y: p.y, z: p.z, yaw: 0, pitch: 0, fov: SEAT_FOV, scale: r.w / scr.w, frame: { x: 0, y: r.y + r.h / 2 - h / 2, w, h } };
  }

  /** point the camera; the frame is given in the px of a canvas whose corner is at (ox, oy) */
  function aim(v: View, ox: number, oy: number, w: number, h: number, stand = 0) {
    const d = distance(v);
    camera.position.set(v.x + d * Math.sin(v.yaw) * Math.cos(v.pitch), v.y + d * Math.sin(v.pitch) + stand, v.z + d * Math.cos(v.yaw) * Math.cos(v.pitch));
    camera.fov = (v.fov * 180) / Math.PI;
    camera.aspect = v.frame.w / v.frame.h;
    camera.near = NEAR;
    camera.far = d + 60;
    camera.setViewOffset(v.frame.w, v.frame.h, ox - v.frame.x, oy - v.frame.y, w, h);
    camera.lookAt(v.x, v.y, v.z);
    camera.updateMatrixWorld();
  }
  const tmp = new THREE.Vector3();
  const toPx = (p: [number, number, number], w: number, h: number): [number, number] => {
    tmp.set(...p).project(camera);
    return [(tmp.x * 0.5 + 0.5) * w, (0.5 - tmp.y * 0.5) * h];
  };

  /** the stage's place in the canvas: (0, 0) on the stage, wherever it is in the window once lifted */
  const stageIn = (): Rect => {
    if (host === stage) return { x: 0, y: 0, w: stage.clientWidth, h: stage.clientHeight };
    const r = stage.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  };
  function size() {
    W = host === stage ? stage.clientWidth : window.innerWidth;
    H = host === stage ? stage.clientHeight : window.innerHeight;
    // while the camera moves, no more than a laptop's own graphics can keep up with; sharp once it's still
    const pixels = (mode === "seat" ? 4.2e6 : host === stage ? 2.7e6 : 2e6) * quality;
    ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(pixels / (W * H)));
    renderer.setPixelRatio(ratio);
    renderer.setSize(W, H, false);
    shared.uPx.value = ratio;
    shared.uRes.value.set(W * ratio, H * ratio);
  }
  function place(to: HTMLElement) {
    host = to;
    to.append(canvas);
    if (to === stage) edge.remove();
    else to.append(edge);
    size();
  }
  /** the stage's view as it'd be seen in the window */
  const inWindow = (v: View): View => {
    const r = stage.getBoundingClientRect();
    return { ...v, frame: { ...v.frame, x: v.frame.x + r.left, y: v.frame.y + r.top } };
  };
  const now = (): View => ({ ...rest, yaw: rest.yaw + at.x * 0.09 + at.spin, pitch: rest.pitch - at.y * 0.045 });

  // ── one frame ─────────────────────────────────────────────────────────────
  function wake() {
    stale = true;
    if (!raf && !gone && (visible || mode !== "house")) {
      last = 0;
      raf = requestAnimationFrame(tick);
    }
  }
  /** something's moving that has to move smoothly */
  const busy = () =>
    !!tween || !!lifted || (started >= 0 && started < 3.2) || Math.abs(at.tx - at.x) + Math.abs(at.ty - at.y) > 0.004 || Math.abs(at.tspin - at.spin) > 0.001 || easing || warmth > 0;
  function tick(t: number) {
    raf = 0;
    if (gone || (!visible && mode === "house")) return;
    const full = busy();
    // left alone, only what moves is drawn each time, at most sixty times a second; in the chair, or on a slow machine, twelve
    const rest = lively && mode === "house" ? 13 : 80;
    if (full || !last || t - last >= rest || (stale && still)) {
      const ms = last ? t - last : 16;
      if (last && !full && !wasFull && rest === 13 && !document.hidden) watchIdle(ms);
      if (full && !wasFull) waking = 500;
      if (last && full && wasFull && !document.hidden && (waking -= ms) <= 0) watchPace(ms);
      wasFull = full;
      last = t;
      const dt = Math.min(tween ? most : 0.12, ms / 1000);
      clock += dt;
      if (step(dt)) draw();
    }
    // with reduced motion there's nothing to run between one change and the next
    // (whatever ended in this one may have asked for the next already: two loops would draw everything twice)
    if (!raf && (!still || tween || lifted || stale)) raf = requestAnimationFrame(tick);
  }

  /** the same for when it's left alone: if even that comes slowly, a dozen a second will do */
  function watchIdle(ms: number) {
    idle.ms += Math.min(ms, 200);
    if (++idle.n < 60 && idle.ms < 1500) return;
    lively = idle.ms / idle.n < 30;
    idle = { n: 0, ms: 0 };
  }

  /** frames coming slowly for a while: draw it coarser from here on */
  function watchPace(ms: number) {
    pace.ms += Math.min(ms, 1500);
    pace.n++;
    if (pace.n < 3 || (pace.n < 45 && pace.ms < 900)) return;
    const mean = pace.ms / pace.n;
    pace = { n: 0, ms: 0 };
    most = Math.max(0.05, (mean * 1.6) / 1000);
    hopeless = quality <= 0.2 && mean > 110;
    if (mean > 40) lively = false;
    if (mean < 23 || quality <= 0.2) return;
    quality = Math.max(0.2, quality * clamp(18 / mean, 0.3, 0.8));
    // on the way somewhere it'd show: the next canvas gets it
    if (mode === "house" && !lifted) size();
  }

  function step(dt: number): boolean {
    const boil = still ? 0 : Math.floor(clock * 6) % 5;
    if (lifted && (hold -= dt) <= 0) {
      place(lifted());
      lifted = null;
      run(IN, 0, 1, sit);
    }
    if (tween) {
      tween.t = Math.min(1, tween.t + dt / tween.s);
      s = tween.a + (tween.b - tween.a) * tween.ease(tween.t);
      if (mode === "fly" && from >= 0 && !passed && s > 0.3) {
        passed = true;
        opts.onPassing(room);
      }
      if (tween.t >= 1) {
        const { then } = tween;
        tween = null;
        then();
      }
      stale = true;
    }
    warmth -= dt;
    // seated and settled: only the line itself moves
    if (mode === "seat" && !tween && !stale && boil === lastBoil && warmth <= 0) return false;
    if (stale || boil !== lastBoil) outOfDate = true;
    stale = false;
    lastBoil = boil;
    shared.uBoil.value = boil;
    shared.uTime.value = still ? 7 : clock;

    if (started >= 0 && started < 6) {
      started += dt;
      shared.uDraw.value = clamp(started / 2.3);
      shared.uWash.value = clamp((started - 0.9) / 2) * 1.2;
      const shown = smooth(1.9, 2.8, started);
      for (const m of faded) m.uniforms.uShown.value = shown;
    }

    const follow = 1 - Math.exp(-dt * 5);
    at.x += (at.tx - at.x) * follow;
    at.y += (at.ty - at.y) * follow;
    at.spin += (at.tspin - at.spin) * (1 - Math.exp(-dt * 9));

    // lamps, and the screens with them
    const near = 1 - Math.exp(-dt * 7);
    const on = mode === "house" ? lit : room;
    easing = false;
    shared.uLamps.value.forEach((l, i) => {
      const want = on === null || on < 0 ? 0.55 : i === on ? 1 : mode === "house" ? 0.26 : 0.42;
      l.w += (want - l.w) * (still ? 1 : near);
      if (!still && Math.abs(want - l.w) > 0.01) easing = true;
      if (screens[i]) screens[i].material.uniforms.uGlow.value = 0.8 + 0.2 * l.w;
    });

    // the chair is pulled out for whoever's coming in
    chairs.forEach((g, i) => {
      const c = plan.cells[i];
      let out = 0;
      if (mode !== "house" && i === room) out = path && s < 1 ? smooth(0.34, 0.64, s) : 1;
      else if (mode === "fly" && i === from) out = 1 - smooth(0.4, 0.72, s);
      g.position.set(c.x + LOOKS[rooms[i].room].desk + 0.05 + out * 1.05, c.y, -0.42 + out * 0.95);
      g.rotation.y = 0.16 - out * 2.3;
    });
    if (!still) {
      for (const { g, as, pace, x, y, z } of hung) {
        if (as === "cloth") g.rotation.set(Math.sin(clock * 1.5 * pace + x) * 0.11, 0, Math.sin(clock * 1.1 * pace) * 0.03);
        else if (as === "tail") g.rotation.z = Math.sin(clock * 1.9) * 0.28 + 0.1;
        else if (as === "vane") g.rotation.y = 0.2 + Math.sin(clock * 0.31) * 0.5 + Math.sin(clock * 0.83) * 0.16;
        else {
          // the boat: round the pool, slowly, up and down on the rings
          const a = clock * 0.16;
          g.position.set(x + Math.cos(a) * 0.16, y + Math.sin(clock * 2.1) * 0.012, z + Math.sin(a) * 0.08);
          g.rotation.set(Math.sin(clock * 1.7) * 0.05, 0.35 + Math.sin(a) * 0.5, Math.sin(clock * 2.1 + 0.8) * 0.08);
        }
      }
      const beat = clock % 6.4;
      strike(beat < 3 ? 0 : beat < 3.25 ? 4 : beat < 5.9 ? [1, 2, 3, 2][Math.floor((beat - 3.25) / 0.13) % 4] : 4);
    }
    return true;
  }

  function draw() {
    const st = stageIn();
    if (mode === "house") {
      const v = now();
      view = v;
      aim(v, 0, 0, W, H);
    } else if (mode === "fly" && path) {
      view = along(path, s);
      const off = host === stage ? stage.getBoundingClientRect() : { left: 0, top: 0 };
      // in on your feet, then down into the seat
      const stand = path.via === null ? 0.34 * smooth(0.5, 0.76, s) * (1 - smooth(0.76, 1, s)) : 0;
      aim(view, off.left, off.top, W, H, stand);
    } else {
      view = path && tween ? along(path, s) : seatView(room);
      aim(view, 0, 0, W, H);
    }
    paperMat.uniforms.uStage.value.set(st.x * ratio, st.y * ratio, st.w * ratio, st.h * ratio);
    if (host !== stage) {
      // opens out from the stage's edges, just inside its inked border
      const e = mode === "fly" && path?.via === null ? smooth(0.02, 0.6, s) : 1;
      const cut = (v: number) => Math.max(0, v * (1 - e)).toFixed(1);
      const inset = `${cut(st.y + 3)}px ${cut(W - st.x - st.w + 3)}px ${cut(H - st.y - st.h + 3)}px ${cut(st.x + 3)}px`;
      canvas.style.clipPath = e >= 1 ? "" : `inset(${inset})`;
      edge.style.display = e >= 1 ? "none" : "";
      edge.style.inset = inset;
    }
    if (mode === "house" && lively && !busy()) {
      if (outOfDate) keepStill();
      camera.layers.set(MOVING);
      camera.layers.enable(KEPT);
    } else {
      camera.layers.set(0);
      camera.layers.enable(MOVING);
      outOfDate = true;
    }
    renderer.render(scene, camera);
    if (mode !== "house" && host !== stage) screenAt();
  }
  /** draw everything that stands still, and keep it: what it looks like, and how far away it is */
  function keepStill() {
    const [w, h] = [canvas.width, canvas.height];
    if (!shelf) {
      shelf = keep(new THREE.WebGLRenderTarget(w, h, { samples: 4, depthTexture: new THREE.DepthTexture(w, h) }));
      keptMat.uniforms.uKept.value = shelf.texture;
      keptMat.uniforms.uDepth.value = shelf.depthTexture;
    } else if (shelf.width !== w || shelf.height !== h) shelf.setSize(w, h);
    camera.layers.set(0);
    renderer.setRenderTarget(shelf);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    outOfDate = false;
  }

  /** tell the page where the screen is, as we come up to it, and as we leave it */
  function screenAt() {
    const rect = seatRect(leaned);
    const settled = mode === "seat" && !tween;
    // next door: first the screen we're getting up from, then the one we're sitting down at
    const old = mode === "fly" && from >= 0 && !passed;
    let on = 1;
    if (mode === "fly") on = old ? 1 - smooth(0.03, 0.1, s) : smooth(0.93, 0.995, s);
    let transform = "";
    if (!settled && on > 0) {
      const p = screens[old ? from : room].position;
      const q = ([[-1, 1], [1, 1], [1, -1], [-1, -1]] as const).map(([a, b]) => {
        const [x, y] = toPx([p.x + (a * scr.w) / 2, p.y + (b * scr.h) / 2, p.z], W, H);
        return [x - rect.x, y - rect.y] as [number, number];
      });
      transform = overQuad(rect.w, rect.h, q);
    }
    opts.onScreen({ rect, transform, on });
  }

  // ── coming and going ──────────────────────────────────────────────────────
  const run = (p: { s: number; ease: (t: number) => number }, a: number, b: number, then: () => void) => {
    // cut short on the way, it takes only as long as is left
    tween = { t: 0, s: still || hopeless ? 0.001 : Math.max(0.25, p.s * Math.abs(b - a) ** 0.6), a, b, ease: p.ease, then };
    wake();
  };
  let sharpen = 0;
  /** the canvas at the resolution for what it's doing now */
  const resize = () => {
    size();
    stale = true;
    draw();
  };
  const sit = () => {
    mode = "seat";
    s = 1;
    path = null;
    from = -1;
    stale = true;
    opts.onSeated(room);
    // once the page has taken over and nothing's moving
    sharpen = window.setTimeout(() => {
      if (!gone && mode === "seat" && !tween) resize();
    }, 1100);
  };

  const ro = new ResizeObserver(() => {
    if (host !== stage) return;
    size();
    rest = frameHouse();
    wake();
  });
  const onResize = () => {
    if (host === stage) return;
    size();
    if (mode === "fly" && path?.via === null) path = makePath(inWindow(rest), seatView(room));
    wake();
  };

  place(stage);
  rest = frameHouse();
  view = rest;
  if (!still) for (const m of faded) m.uniforms.uShown.value = 0;
  // compiled now, while nobody's looking, so the first frame doesn't hitch: one program at a
  // time, as all of them at once hold up the graphics process, and the page scrolling by with it
  const seen = new Set<THREE.Material>();
  const samples: THREE.Mesh[] = [];
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || seen.has(mesh.material as THREE.Material)) return;
    seen.add(mesh.material as THREE.Material);
    samples.push(mesh);
  });
  for (const mesh of samples) {
    if (gone) break;
    const had = renderer.info.programs?.length ?? 0;
    await renderer.compileAsync(mesh, camera, scene).catch(() => {});
    if ((renderer.info.programs?.length ?? 0) > had) await calm();
  }
  // and drawn once out of sight, both ways it's ever drawn: a graphics card leaves the last of
  // its work to the first frame, which would otherwise be the one that scrolls into view
  await calm();
  if (!gone) {
    step(0);
    draw();
    camera.layers.set(0);
    camera.layers.enable(MOVING);
    renderer.render(scene, camera);
    stale = true;
  }
  ro.observe(stage);
  window.addEventListener("resize", onResize);
  const lost = (e: Event) => e.preventDefault();
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", wake);

  const ray = new THREE.Raycaster();
  const boxes = plan.cells.map((c) => new THREE.Box3(new THREE.Vector3(c.x - ROOM.w / 2, c.y, -ROOM.d / 2), new THREE.Vector3(c.x + ROOM.w / 2, c.y + ROOM.h, ROOM.d / 2)));
  const ndc = new THREE.Vector2();

  return {
    tall,
    hit(x, y) {
      if (mode !== "house") return -1;
      aim(now(), 0, 0, W, H);
      ray.setFromCamera(ndc.set((x / W) * 2 - 1, 1 - (y / H) * 2), camera);
      let best = -1;
      let near = Infinity;
      boxes.forEach((b, i) => {
        const p = ray.ray.intersectBox(b, tmp);
        const d = p ? p.distanceTo(ray.ray.origin) : Infinity;
        if (d < near) [near, best] = [d, i];
      });
      return best;
    },
    point(x, y) {
      if (still) return;
      at.tx = clamp((x / W) * 2 - 1, -1, 1);
      at.ty = clamp((y / H) * 2 - 1, -1, 1);
    },
    leave() {
      at.tx = at.ty = 0;
    },
    turn(dx) {
      at.tspin = clamp(at.tspin + dx * 0.0042, -YAW - 0.5, 0.5);
      if (still) at.spin = at.tspin;
      wake();
    },
    light(i) {
      lit = i;
      wake();
    },
    warm() {
      if (still || hopeless || warmth > 0) return;
      warmth = 1.2;
      wake();
    },
    enter(i, lift) {
      if (mode !== "house" || !screens[i]) return;
      started = Math.max(started, 99);
      shared.uDraw.value = 1;
      shared.uWash.value = 2;
      for (const m of faded) m.uniforms.uShown.value = 1;
      room = i;
      from = -1;
      leaned = false;
      path = makePath(inWindow(now()), seatView(i));
      mode = "fly";
      s = 0;
      lifted = lift;
      hold = still || hopeless ? 0 : LIFT_AT;
      wake();
    },
    move(i) {
      if (mode !== "seat" || tween || i === room || !screens[i]) return;
      from = room;
      passed = false;
      const a = seatView(from);
      leaned = false;
      room = i;
      const b = seatView(i);
      clearTimeout(sharpen);
      // far enough back to be out in the street on the way past
      const back = Math.min(b.scale * 0.5, b.frame.h / (2 * 9.5 * Math.tan(SEAT_FOV / 2)));
      path = makePath(a, b, back);
      mode = "fly";
      s = 0;
      resize();
      run(MOVE, 0, 1, sit);
    },
    exit() {
      if (mode === "house" || (mode === "fly" && path?.via !== null)) return;
      at.tx = at.ty = at.x = at.y = 0;
      clearTimeout(sharpen);
      const sitting = mode === "seat";
      if (sitting) {
        path = makePath(inWindow({ ...rest, yaw: rest.yaw + at.spin }), seatView(room));
        s = 1;
      }
      mode = "fly";
      if (sitting) resize();
      lifted = null;
      run(OUT, s, 0, () => {
        mode = "house";
        room = -1;
        path = null;
        lit = null;
        canvas.style.clipPath = "";
        place(stage);
        rest = frameHouse();
        draw();
        opts.onOut();
      });
    },
    lean(on) {
      if (mode !== "seat" || tween || on === leaned) return;
      const a = seatView(room, leaned);
      leaned = on;
      path = makePath(a, seatView(room, on));
      run(LEAN, 0, 1, () => {
        path = null;
        s = 1;
        stale = true;
      });
    },
    setVisible(on) {
      visible = on;
      if (on && started < 0) started = 0;
      if (on) wake();
    },
    dispose() {
      gone = true;
      cancelAnimationFrame(raf);
      clearTimeout(sharpen);
      ro.disconnect();
      window.removeEventListener("resize", onResize);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", wake);
      trash.forEach((t) => t.dispose());
      renderer.dispose();
      canvas.remove();
      edge.remove();
    },
  };
}

// ── pictures ────────────────────────────────────────────────────────────────
/** a big picture, or a part of one [x, y, w, h], decoded off the main thread: an <img> is
    decoded again on its way to the graphics card, and the page stands still meanwhile */
async function loadPicture(src: string, part?: [number, number, number, number]): Promise<HTMLCanvasElement | null> {
  try {
    const res = await fetch(src);
    if (!res.ok) return null;
    const blob = await res.blob();
    const bitmap = await (part ? createImageBitmap(blob, ...part) : createImageBitmap(blob));
    const cv = document.createElement("canvas");
    cv.width = bitmap.width;
    cv.height = bitmap.height;
    cv.getContext("2d")!.drawImage(bitmap, 0, 0);
    bitmap.close();
    return cv;
  } catch {
    return null;
  }
}
function loadImage(src: string): Promise<HTMLImageElement | null> {
  const img = new Image();
  img.decoding = "async";
  img.src = src;
  return img.decode().then(
    () => img,
    () => null,
  );
}
