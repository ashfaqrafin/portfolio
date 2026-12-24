import { ACT1 } from "./act1";
import { ACT2 } from "./act2";
import { ACT3 } from "./act3";
import { C, TAU, clamp, ease, hash, lerp, out, seg } from "./draw";
import { BEAT, END, SLAMS, beat, type Ctx, type Shot, type Tear, type View } from "./kit";
import { drift, swell } from "./move";

/* ALL OF US: the film, as a function of its own time (seconds). It is cut
   like anime and drawn like the rest of the site, in burgundy ink on warm
   paper: some forty shots, each a drawing of the stage (1600 × 900,
   painted far beyond its edges) seen through that shot's camera; hard cuts,
   on the music's beat where there is music. Between the cuts everything
   moves on every frame, and moves the way things with weight do (move.ts).
   Nothing is remembered from one frame to the next, so it can be paused,
   jumped and replayed, and any frame is a poster. The burin (burin.ts)
   engraves it.

   The shot list is in design/experience_my_world_view/FILM_SCRIPT.md. */

export { END };
export { SCENES, sceneAt } from "./scenes";

const SHOTS: Shot[] = [...ACT1, ...ACT2, ...ACT3];
const shotAt = (t: number) => {
  let k = 0;
  for (let i = 0; i < SHOTS.length; i++) if (SHOTS[i].at <= t) k = i;
  return k;
};
/** what jolts the camera: [when, how hard] */
const HITS: [number, number][] = [[30.2, 0.3], [32.62, 0.45], [33.78, 0.3], [34, 1], [43.65, 1], [49.6, 1.1], [55.6, 0.7], [55.9, 0.7], [56.2, 0.8], [58, 1.5], [66.82, 0.35], [68.8, 1], [71.95, 0.7], [73.55, 0.8]];
/** impact frames: for an instant the page is its own negative, paper lines on ink */
const IMPACT = [30.2, 34, 43.65, 49.6, 58, 68.8];
/** cuts that land with a flash of bare paper */
const FLASH = [...Array.from({ length: 8 }, (_, k) => beat(k)), 39.4, 39.4 + 2 * BEAT, 39.4 + 4 * BEAT, 39.4 + 6 * BEAT, 46.2, 51.3, 71.5];

/** how much colour lies under the lines, as the story goes: the factory is bare line, the revolt is full, the rubble is bare again, and the morning is thin */
const WET: [number, number][] = [[0, 0], [28, 0], [34, 0.45], [36, 0.8], [58, 0.8], [63, 0.1], [67.6, 0.15], [69.6, 0.75], [76, 0.7], [90, 0.55]];
function wetness(t: number) {
  let k = 0;
  while (k < WET.length - 2 && WET[k + 1][0] <= t) k++;
  const [a, x] = WET[k], [b, y] = WET[k + 1];
  return lerp(x, y, seg(t, a, b));
}

/** the camera, knocked and swinging to rest, on top of the little it moves in anyone's hands: across, down, and turned */
function jolt(t: number, held: boolean): [number, number, number] {
  let x = 3.2 * drift(t * 0.31, 1), y = 2.6 * drift(t * 0.27, 2), r = 0.0016 * drift(t * 0.23, 3);
  const knock = (at: number, amt: number, dir: number, rest = 5) => {
    const a = t - at;
    if (a <= 0 || a > 1.4) return;
    const e = amt * 24 * Math.exp(-a * rest), q = Math.sin(a * 41) * e;
    x += Math.cos(dir) * q;
    y += Math.sin(dir) * q + Math.sin(a * 29) * e * 0.3;
    r += Math.sin(a * 33) * e * 0.00035 * Math.cos(dir * 3);
  };
  for (const [at, amt] of HITS) knock(at, amt, hash(at) * TAU);
  // the press comes straight down; so does the hand of the clock
  if (!held) for (const at of SLAMS) knock(at, 0.5, Math.PI / 2, 7);
  if (t < 6) for (let k = 1; k <= 5; k++) knock(k, 0.12, Math.PI / 2, 9);
  // the march is felt more than seen: a breath down on the beat, and up again
  if (t >= 36 && t < 58) {
    const f = ((t - 36) / BEAT) % 1;
    y += 3.4 * swell(f / 0.55);
  }
  return [x, y, r];
}

export function film(v: View) {
  const { g, W, H, t } = v;
  v.zones.length = 0;
  v.holdable = false;
  const i = shotAt(t), sh = SHOTS[i], dur = (SHOTS[i + 1]?.at ?? END) - sh.at;
  // a wide screen sees the whole stage; a tall one sees its middle 760, and more of what is above and below
  const a = W / H, s = a >= 16 / 9 ? W / 1600 : Math.min(H / 900, W / 760), vw0 = W / s;
  const c: Ctx = {
    g, v, t, lt: 0, dur, u: 0, now: v.now, cx: 800, cy: 450, vw: vw0, vh: H / s, tall: a < 1,
    zone: (id, x, y, r) => {
      const m = g.getTransform();
      v.zones.push({ id, x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f, r: r * Math.hypot(m.a, m.b) });
    },
  };
  /** where the camera has the stage at a moment of this shot: a matrix, stage to pixels */
  const seen = (when: number) => {
    c.t = when;
    c.lt = when - sh.at;
    c.u = clamp(c.lt / dur);
    const [cx, cy, z, tilt = 0] = sh.cam ? sh.cam(c) : [vw0 >= 1600 ? 800 : clamp(sh.fx ?? 800, vw0 / 2, 1600 - vw0 / 2), 450, 1, 0];
    const [jx, jy, jr] = v.reduced ? [0, 0, 0] : jolt(when, v.pressHeld), co = Math.cos(tilt + jr) * s * z, si = Math.sin(tilt + jr) * s * z;
    c.cx = cx;
    c.cy = cy;
    c.vw = W / (s * z);
    c.vh = H / (s * z);
    return [co, si, -si, co, W / 2 + jx * s - co * cx + si * cy, H / 2 + jy * s - si * cx - co * cy];
  };
  // where it was while the shutter was open: what moved with the camera is smeared by as much
  // (in the first instant of a shot, as far back as it is about to go on)
  const opening = t - sh.at < 0.012, before = v.burin && !v.reduced ? seen(opening ? t + 0.012 : t - 0.012) : null, m = seen(t);
  let was: number[] | null = null;
  if (before) {
    if (opening) for (let k = 0; k < 6; k++) before[k] = 2 * m[k] - before[k];
    const d = m[0] * m[3] - m[1] * m[2], ia = m[3] / d, ib = -m[1] / d, ic = -m[2] / d, id = m[0] / d, ie = -(ia * m[4] + ic * m[5]), jf = -(ib * m[4] + id * m[5]);
    const q = [before[0] * ia + before[2] * ib, before[1] * ia + before[3] * ib, before[0] * ic + before[2] * id, before[1] * ic + before[3] * id, before[0] * ie + before[2] * jf + before[4], before[1] * ie + before[3] * jf + before[5]];
    for (const [x, y] of [[0, 0], [W, 0], [0, H], [W, H]]) if (Math.hypot(q[0] * x + q[2] * y + q[4] - x, q[1] * x + q[3] * y + q[5] - y) > 2) was = [q[0], q[1], 0, q[2], q[3], 0, q[4], q[5], 1];
  }

  g.unit = s;
  v.burin?.begin(W, H, s);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.fillStyle = C.paper;
  g.fillRect(0, 0, W, H);
  g.save();
  g.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
  g.aim();
  g.lines(sh.lean ?? -0.96);
  sh.draw(c);
  g.restore();

  if (!v.reduced) for (const at of FLASH) if (t >= at && t < at + 0.12) {
    g.fillStyle = `rgba(248,243,234,${(0.6 * Math.pow(1 - (t - at) / 0.12, 1.5)).toFixed(3)})`;
    g.fillRect(0, 0, W, H);
  }
  // where someone has torn at the picture themselves: it opens, and is sewn shut
  for (const tr of v.tears) userTear(v, tr, s);
  let neg = 0;
  if (!v.reduced)
    for (const at of IMPACT) {
      if (t >= at && t < at + 0.08) neg = 1;
      else if (t >= at + 0.08 && t < at + 0.4) {
        g.fillStyle = `rgba(248,243,234,${(0.7 * Math.pow(1 - seg(t, at + 0.08, at + 0.4), 1.5)).toFixed(3)})`;
        g.fillRect(0, 0, W, H);
      }
    }
  // the panel's border: bare paper round the picture, and an inked line, as round the drawing on the home page that opens the film
  const inset = Math.max(9 * s, Math.min(W, H) * 0.014), rule = Math.max(1.5, 3.2 * s);
  if (v.burin) v.burin.pull({ unit: s, wet: wetness(t), neg, was, inset, rule }, v.proof);
  else if (v.plain) finish(v.plain, W, H, neg, inset, rule, v.grit);
}

/** the same sheet without the burin: a flat drawing, on the paper's grain */
function finish(g: CanvasRenderingContext2D, W: number, H: number, neg: number, m: number, rule: number, grit: CanvasPattern | null) {
  if (neg) {
    g.save();
    g.globalCompositeOperation = "difference";
    g.fillStyle = "#fff";
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "color";
    g.fillStyle = C.ink;
    g.fillRect(0, 0, W, H);
    g.restore();
  }
  g.fillStyle = C.paper;
  g.beginPath();
  g.rect(-40, -40, W + 80, H + 80);
  g.rect(m, m, W - m * 2, H - m * 2);
  g.fill("evenodd");
  g.lineWidth = rule;
  g.lineJoin = "round";
  g.strokeStyle = C.ink;
  g.strokeRect(m, m, W - m * 2, H - m * 2);
  if (grit) {
    g.save();
    g.globalCompositeOperation = "multiply";
    g.fillStyle = grit;
    g.fillRect(0, 0, W, H);
    g.restore();
  }
}

/** a tear someone made by dragging: it gapes, the dark behind it shows, and red thread closes it */
function userTear(v: View, tr: Tear, s: number) {
  const { g, now } = v;
  const a = now - tr.born;
  if (a > 2.4 || tr.pts.length < 4) return;
  const open = out(seg(a, 0, 0.18)) * (1 - ease(seg(a, 1, 1.9)));
  const wd = 26 * s * open;
  g.save();
  g.lineCap = "round";
  g.lineJoin = "round";
  const path = () => {
    g.beginPath();
    for (let k = 0; k < tr.pts.length; k += 2) {
      const x = tr.pts[k] + (hash(k + 1) - 0.5) * 10 * s, y = tr.pts[k + 1] + (hash(k + 1.5) - 0.5) * 10 * s;
      if (k) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
  };
  if (wd > 0.5) {
    path();
    g.lineWidth = wd + 7 * s;
    g.strokeStyle = C.paper;
    g.stroke();
    path();
    g.lineWidth = wd;
    g.strokeStyle = C.deep;
    g.stroke();
  }
  const n = tr.pts.length / 2;
  g.globalAlpha = 1 - seg(a, 2, 2.4);
  // one stitch after another, each drawn through as the last is pulled tight
  for (let k = 1, i = 0; k < n; k += 2, i++) {
    const p = seg(a, 0.9 + (i / (n / 2)) * 0.8, 1.05 + (i / (n / 2)) * 0.8), x = tr.pts[k * 2], y = tr.pts[k * 2 + 1], d = 8 * s + wd * 0.5;
    if (p <= 0) break;
    const p1 = Math.min(1, p * 2), p2 = Math.max(0, p * 2 - 1);
    g.brush([x - d, y - d, x - d + 2 * d * p1, y - d + 2 * d * p1], 3 * s, C.red, 2);
    if (p2 > 0) g.brush([x + d, y - d, x + d - 2 * d * p2, y - d + 2 * d * p2], 3 * s, C.red, 2);
  }
  g.restore();
}
