import { flag, tails, through } from "./cloth";
import { C, DUSK, TAU, type G, bez, brush, clamp, coin, disc, dust, eye, focus, hash, lerp, out, poly, seg, sky, sparks, speed, stain, stitch, tint } from "./draw";
import { SLAMS, type Ctx, lever, press, pumps, slamAge, slamsBy } from "./kit";
import { clouds, country } from "./land";
import { type Pose, drift, glide, past, ringing, settle, stance } from "./move";
import { type Look, type Motion, drawRig, fist, mover, rig, wake, works } from "./people";

/* The film's sets and inserts: the places its shots happen in, and the
   close-ups it cuts to (an eye, a fist, a knot, hands on a lever, a gauge).
   An insert is drawn round the middle of the stage (800, 450), filling far
   beyond it, so the same one can fill the screen or a panel of it. */

export const GREY: Look = { body: "#dcc2b3", shade: "#a27c78" };
export const RED: Look = { body: "#a24456", shade: "#64182a", band: 1 };
/** those further off: the same dye, thinner */
export const FAR: Look = { body: "#b67a80", shade: "#83404e", band: 1 };
/** a sleeve of the same, for a hand in close-up */
export const SLEEVE: [string, string] = [C.dye, C.dyeD];
export const PLAIN: [string, string] = [C.grey, C.greyD];
const SKIN: Partial<Look>[] = [{ skin: "#f5e2d0", skinD: "#dcb9a6" }, { skin: "#efd6c2", skinD: "#d0a796" }, { skin: "#dfb9a4", skinD: "#b98a7e" }, { skin: "#cb9b8b", skinD: "#a06c66" }];
/** one of them: the same hair every time they are seen */
export const who = (id: number, base: Look, extra: Partial<Look> = {}): Look => ({ ...base, ...SKIN[id === 0 ? 1 : Math.floor(hash(id * 5.7 + 2) * 4)], hair: id === 0 ? 0 : Math.floor(hash(id * 3.3 + 1) * 5), seed: id * 7.1, ...extra });
/** someone moving (`m`, at `t`) and carrying a flag: the pole goes through their fist, the flag flies above and behind them. `tilt` is how far the pole leans back, `to` how far down it goes */
export function bearer(g: G, m: Motion, t: number, h: number, dir: number, look: Look, now: number, o: { len: number; w: number; fh: number; seed?: number; open?: number; quick?: number; back?: boolean; pole?: number; to?: number; tilt?: number | ((t: number) => number) }) {
  const lean = (q: number) => (typeof o.tilt === "function" ? o.tilt(q) : (o.tilt ?? 0.05));
  const held = (q: number) => {
    const { x, y, p } = m(q), r = rig(x, y, h, dir, p), hand = o.back ? r.hand2 : r.hand, a = lean(q);
    return { r, hand, tip: [hand.x - dir * Math.sin(a) * o.len, hand.y - Math.cos(a) * o.len] as const };
  };
  const { r, hand, tip } = held(t), a = lean(t), by = o.to ?? hand.y + h * 0.3;
  brush(g, [hand.x + dir * Math.tan(a) * (by - hand.y), by, ...tip], o.pole ?? Math.max(5, h * 0.03), C.ink, 2);
  flag(g, tip[0], tip[1], o.w, o.fh, -dir, now, o.seed ?? 0, { open: o.open, quick: o.quick, was: past((q) => held(q).tip, t) });
  return drawRig(g, r, look, now, wake(m, t, h, dir));
}
/** fill far beyond the frame */
export const wash = (g: G, col: string) => {
  g.fillStyle = col;
  g.fillRect(-4000, -4000, 9600, 9000);
};
/** bare paper laid over everything, `a` of the way to white */
export const veil = (g: G, a: number, of = "248,243,234") => {
  if (a > 0.003) wash(g, `rgba(${of},${Math.min(1, a).toFixed(3)})`);
};

/** the factory hall, seen down its length to a vanishing point */
export function hall(c: Ctx, vx: number, vy: number) {
  const { g, now } = c;
  wash(g, C.wallLo);
  poly(g, [-4000, -4000, 5600, -4000, vx + 420, vy - 330, vx - 420, vy - 330], C.roof);
  poly(g, [-4000, 5000, 5600, 5000, vx + 420, vy + 70, vx - 420, vy + 70], C.floor);
  poly(g, [vx - 420, vy - 330, vx + 420, vy - 330, vx + 420, vy + 70, vx - 420, vy + 70], C.wall);
  for (let i = -3; i <= 3; i++) panes(g, vx + i * 112 - 32, vy - 290, 64, 230, 3, 6, C.lamp, "#a67b77");
  // the roof's trusses, coming toward us
  for (let k = 0; k < 5; k++) {
    const s = 1.15 + k * k * 0.42, y = vy - 330 * s, w = 420 * s;
    poly(g, [vx - w, y, vx + w, y, vx + w, y + 13 * s, vx - w, y + 13 * s], C.ink);
    for (let j = -4; j < 4; j++) brush(g, [vx + (j * w) / 4, y, vx + ((j + 0.5) * w) / 4, y - 60 * s, vx + ((j + 1) * w) / 4, y], 6 * s, "#5f2a36", 2);
  }
  g.strokeStyle = C.wallLo;
  g.lineWidth = 3;
  g.beginPath();
  for (let i = -9; i <= 9; i++) {
    g.moveTo(vx + i * 46, vy + 70);
    g.lineTo(vx + i * 900, 5000);
  }
  g.stroke();
  // lamps down both sides of the roof, each with its cone of cold light; the machines keep them swinging a little
  for (const side of [-1, 1])
    for (let k = 5; k >= 0; k--) {
      const s = 1 / (1 + k * 0.75), x = vx + side * 760 * s, top = vy - 960 * s, a = 0.018 * Math.sin(now * 1.9 + k * 1.3 + side) + 0.01 * drift(now * 0.7, k + side * 9), at = (p: number[]) => p.flatMap((v, i) => (i % 2 ? [] : [x + v * s - p[i + 1] * s * a, top + p[i + 1] * s + v * s * a]));
      poly(g, at([0, 400, -190, 1300, 190, 1300]), "rgba(255,250,240,0.09)");
      brush(g, at([0, 0, 0, 370]), 4 * s, C.ink, 2);
      poly(g, at([-46, 400, 46, 400, 22, 366, -22, 366]), C.ink);
      const [bx, by] = at([0, 404]);
      disc(g, bx, by, 16 * s, C.lamp);
    }
}

/** a window, `w` by `h`: its panes, and the light lying in it */
export function panes(g: G, x: number, y: number, w: number, h: number, nx: number, ny: number, glass: string, bar: string) {
  poly(g, [x, y, x + w, y, x + w, y + h, x, y + h], glass);
  g.beginPath();
  for (let i = 1; i < nx; i++) g.rect(x + (w * i) / nx - 1.6, y, 3.2, h);
  for (let j = 1; j < ny; j++) g.rect(x, y + (h * j) / ny - 1.6, w, 3.2);
  g.fillStyle = bar;
  g.fill();
  poly(g, [x - 7, y + h, x + w + 7, y + h, x + w + 7, y + h + 11, x - 7, y + h + 11], bar);
  poly(g, [x - 6, y - 6, x + w + 6, y - 6, x + w + 6, y, x, y, x, y + h, x - 6, y + h], bar);
}
/** brickwork, here and there, the way a pen suggests a whole wall of it */
export function bricks(g: G, x0: number, x1: number, y0: number, y1: number, seed: number, col: string, n = 60) {
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const r = Math.floor(hash(seed + i * 3.1) * ((y1 - y0) / 17)), y = y0 + r * 17, x = x0 + Math.floor(hash(seed + i * 1.7) * ((x1 - x0) / 42)) * 42 + (r % 2) * 21, m = 1 + Math.floor(hash(seed + i) * 3);
    for (let k = 0; k < m; k++) {
      g.rect(x + k * 42, y, 38, 1.9);
      g.rect(x + k * 42, y, 1.9, 15);
    }
  }
  g.fillStyle = col;
  g.fill();
}
/** the edge of the press: a bar of gold, striped, at `y`; everything above it is press */
function jaw(g: G, y: number, deep: number, every: number) {
  poly(g, [-4000, -4000, 5600, -4000, 5600, y, -4000, y], C.wallLo, C.ink, 9);
  poly(g, [-4000, y - deep, 5600, y - deep, 5600, y, -4000, y], C.gold, C.ink, 8);
  g.fillStyle = C.ink;
  g.beginPath();
  for (let x = -900; x < 2600; x += every) {
    g.moveTo(x, y);
    g.lineTo(x + every * 0.5, y);
    g.lineTo(x + every * 0.83, y - deep);
    g.lineTo(x + every * 0.33, y - deep);
    g.closePath();
  }
  g.fill();
}

/** the line seen from the side: a belt behind five workers, a lever each. `pose` is how one of them stands at a moment of the film; `left` how long ago, if at all, they let go of theirs */
export function sideLine(c: Ctx, o: { pose: (i: number, t: number) => Pose; look: (i: number) => Look; pressY?: number; left?: (i: number) => number }) {
  const { g, t, now } = c;
  wash(g, C.wall);
  for (let i = -6; i < 12; i++) panes(g, i * 300 + 40, 90, 150, 380, 3, 6, C.wallHi, "#b98f88");
  bricks(g, -500, 2100, -60, 750, 3, "#c19c93", 120);
  poly(g, [-4000, 760, 5600, 760, 5600, 5000, -4000, 5000], C.floor);
  poly(g, [-4000, 760, 5600, 760, 5600, 790, -4000, 790], C.wallLo);
  // the belt, behind them
  poly(g, [-4000, 560, 5600, 560, 5600, 618, -4000, 618], C.steel, C.ink, 7);
  g.strokeStyle = C.ink;
  g.lineWidth = 5;
  g.beginPath();
  const run = (pumps(t) * 170) % 90;
  for (let x = -900 - run; x < 2600; x += 90) {
    g.moveTo(x, 618);
    g.lineTo(x + 34, 560);
  }
  for (let x = -800; x < 2600; x += 400) {
    g.moveTo(x, 618);
    g.lineTo(x, 760);
  }
  g.stroke();
  for (let i = 0; i < 5; i++) {
    const x = 220 + i * 290, at = mover(g, (q) => ({ x, y: 800, p: o.pose(i, q) }), t, 340, 1, o.look(i), now);
    // the lever they work; or the one that was let go of, swinging
    const free = o.left?.(i) ?? 0, end = { x: at.hand.x, y: at.hand.y };
    if (free > 0) {
      const from = rig(x, 800, 340, 1, o.pose(i, t - free)).hand, f = settle(free, 8, 0.22);
      end.x = lerp(from.x, x + 88, f);
      end.y = lerp(from.y, 742, f);
    }
    g.strokeStyle = C.ink;
    g.lineWidth = 12;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(x + 190, 800);
    g.lineTo(x + 190, 640);
    g.lineTo(end.x, end.y);
    g.stroke();
    disc(g, x + 190, 640, 13, C.steel);
  }
  if (o.pressY !== undefined) jaw(g, o.pressY, 70, 120);
}

export type EyeO = { seed: number; d?: number; open: number; iris: string; lit?: number; brow?: number; tired?: number; skin?: string; hair?: string; band?: number; lines?: string; look?: number };
/** an eye, filling the frame: the skin as flat colour, the hair hanging over the brow, the band if it's on */
export function eyeScene(c: Ctx, o: EyeO) {
  const { g, now } = c, d = o.d ?? 1, ey = 500, skin = o.skin ?? C.skin, hair = o.hair ?? C.hair;
  wash(g, skin);
  // the face, modelled in smooth tone: the socket, the side of the nose, the temple, the cheek's turn away from the light
  const deep = tint(skin, "#8b3f4e", 0.55), X = (v: number) => 800 + d * v;
  const shadow = (x: number, y: number, rx: number, ry: number, a: number, turn = 0) => g.shade(X(x), ey + y, rx, ry, turn * d, "rgb(150,78,86)", a);
  shadow(980, 0, 640, 1500, 0.62);
  shadow(-900, 60, 520, 900, 0.7, 0.1);
  shadow(-400, -40, 190, 330, 0.5, 0.35);
  shadow(20, -205, 560, 130, 0.42, -0.06);
  shadow(430, -60, 200, 230, 0.3);
  shadow(-20, 175, 470, 90, 0.34, 0.05);
  shadow(100, 760, 900, 330, 0.36);
  shadow(0, -480, 1200, 170, 0.4);
  // the wing of the nose, and the lines a frown has left
  brush(g, through([X(-500), ey - 60, X(-575), ey + 110, X(-600), ey + 290, X(-520), ey + 460], 4), 8, deep, 0);
  for (const [a, b, w] of [[-470, -250, 6], [-500, -230, 4.5]] as const) brush(g, through([X(a), ey + b, X(a + 26), ey + b + 90, X(a + 14), ey + b + 170], 4), w, deep, 1);
  for (let i = 0; i < 4; i++) brush(g, through([X(400 + i * 12), ey - 34 + i * 26, X(470 + i * 10), ey - 26 + i * 38, X(540 + i * 4), ey - 34 + i * 54], 4), 3.6, deep, 0);
  if (o.band) {
    const xa = d > 0 ? -4000 : 5600, xb = lerp(xa, d > 0 ? 5600 : -4000, o.band);
    poly(g, [xa, ey - 452, xb, ey - 470, xb, ey - 288, xa, ey - 270], C.ink);
    poly(g, [xa, ey - 438, xb, ey - 456, xb, ey - 302, xa, ey - 284], C.red);
    poly(g, [xa, ey - 322, xb, ey - 340, xb, ey - 302, xa, ey - 284], C.redD);
    if (o.band > 0.5) for (const k of [22, 128]) stitch(g, [d > 0 ? -700 : 2300, ey - 438 + k + (d > 0 ? -6 : -11), d > 0 ? Math.min(xb, 2300) : Math.max(xb, -700), ey - 456 + k], 6, C.rim);
  }
  // the hair over the brow: locks, each a sheaf of strands, stirring
  g.fillStyle = hair;
  g.fillRect(-4000, -4000, 9600, 4000 + ey - 505);
  const lit = tint(hair, "#c98a8c", 0.42), small = g.px() / g.unit < 0.55;
  for (let i = small ? 2 : -6; i < (small ? 15 : 22); i++) {
    const s = o.seed + i, x0 = -160 + i * 118 + (hash(s) - 0.5) * 70, w = 74 + hash(s * 2.2) * 66, tip = ey - 440 + 190 * Math.pow(hash(s * 1.3), 1.6), sw = 11 * Math.sin(now * 2.6 + i * 0.7) + 9 * drift(now * 1.1 + i * 0.3, o.seed), k = hash(s * 4.1) > 0.45 ? 1 : -1;
    const spine = bez(x0, ey - 640, x0 + k * w * 0.5, ey - 500, x0 + k * w * 0.95 + sw * 0.6, tip - 70, x0 + k * w * 0.15 + sw * 1.5, tip, 14);
    brush(g, spine, w * 1.05, hair, 1);
    for (let q = small ? 1 : 0; q < (small ? 2 : 3); q++) {
      const of = (q - 1) * w * 0.26;
      brush(g, spine.map((v, n) => (n % 2 ? v : v + of * (1 - n / spine.length))), 3.6, lit, 0);
    }
    if (hash(s * 6.7) > 0.4) brush(g, bez(x0 + w * 0.3, ey - 560, x0 + w * 0.5, ey - 480, x0 + w * 0.6 - k * 40 + sw, tip - 40, x0 + w * 0.3 - k * 90 + sw * 2.2, tip + 34, 12), 10, hair, 1);
  }
  // an eye is never quite still
  eye(g, 800, ey, 660, { open: o.open * (1 + 0.02 * drift(now * 2.3, o.seed)), iris: o.iris, lit: o.lit, brow: o.brow, dir: d, look: (o.look ?? 0) + 0.07 * drift(now * 1.4, o.seed + 5), tired: o.tired });
  if (o.lines) focus(g, 800, ey, 640, 3200, 80, o.lines, o.seed, now * 1.5);
}

/** a hand, closing (`curl` 0 .. 1), with so much `strain` in it; it can come from somewhere (dx, dy) */
export function fistScene(c: Ctx, o: { bg: string; col: string; shade: string; rim?: string; cloth: [string, string]; lines: string; curl: number; strain: number; dx?: number; dy?: number; rot?: number }) {
  const { g, now } = c, shut = clamp(o.curl);
  wash(g, o.bg);
  focus(g, 880, 470, 430 - 90 * shut, 3200, 70, o.lines, 5, now * 1.2);
  // held so tight that it shakes
  const x = 880 + (o.dx ?? 0) + 9 * o.strain * drift(now * 15, 1), y = 470 + (o.dy ?? 0) + 9 * o.strain * drift(now * 17, 2);
  fist(g, x, y, 330 * (1 + 0.08 * shut), -0.42 + (o.rot ?? 0) + 0.012 * o.strain * drift(now * 13, 3), o.col, o.shade, { rim: o.rim, cloth: o.cloth, curl: o.curl, flex: shut + 0.4 * o.strain * drift(now * 11, 4) });
  // the strain in it
  const k = clamp((shut - 0.6) / 0.4);
  if (k > 0)
    for (let i = 0; i < 5; i++) {
      const a = -1.1 + i * 0.42, r0 = 300, r1 = r0 + (70 + 26 * drift(now * 5, i)) * k;
      brush(g, [x + 130 + Math.cos(a) * r0, y - 80 + Math.sin(a) * r0, x + 130 + Math.cos(a) * r1, y - 80 + Math.sin(a) * r1], 16 * k, C.ink, 1);
    }
}

/** the back of a head: the band pulled tight, the knot yanked (at p = 0.45), the hands gone and the tails snapping out */
export function knotScene(c: Ctx, p: number, seed: number, bg: string, body: Look = GREY) {
  const { g, now } = c, skin = body.skin ?? C.skin, a = p - 0.45;
  wash(g, bg);
  speed(g, -600, -200, 2400, 1100, 26, "rgba(255,250,240,0.8)", seed, 0.6, now * 2600);
  // the head goes back with the pull, and comes forward again
  const nod = 16 * glide(p / 0.42) * (a > 0 ? Math.exp(-7 * a) : 1) - 46 * ringing(a, 15, 5);
  // the nape, and the coat's collar
  poly(g, [610 + nod * 0.4, 760, 910 + nod * 0.4, 760, 930, 1000, 590, 1000], skin, C.ink, 9);
  poly(g, [610 + nod * 0.4, 760, 690 + nod * 0.4, 760, 680, 1000, 590, 1000], C.skinD);
  poly(g, [240, 1500, 330, 1010, 590, 880, 640, 930, 880, 930, 940, 880, 1200, 1010, 1290, 1500], body.body, C.ink, 9);
  poly(g, [240, 1500, 330, 1010, 590, 880, 640, 930, 560, 1500], body.shade);
  stitch(g, [352, 1040, 600, 916, 650, 958, 872, 958, 930, 916, 1180, 1040], 6, tint(body.body, body === GREY ? C.ink : C.rim, 0.6));
  // the curls, shaken as the knot goes home: the outer ones last
  g.beginPath();
  g.arc(760 + nod * 0.7, 545, 300, 0, TAU);
  for (let i = 0; i < 26; i++) {
    const th = (i / 26) * TAU, q = 58 + 44 * hash(seed + i * 1.7), rad = 282 + 34 * hash(seed + i * 2.9), low = Math.sin(th) > 0.75 ? 0.9 : 1;
    const x = 760 + Math.cos(th) * rad * 1.02 + nod * (1 + 0.5 * hash(i)) + Math.sin(now * 5 + i) * 6, y = 545 + Math.sin(th) * rad * low + Math.cos(now * 4.3 + i * 2) * 3;
    g.moveTo(x + q, y);
    g.arc(x, y, q, 0, TAU);
  }
  g.fillStyle = C.hair;
  g.fill();
  // and the light on them
  for (let i = 0; i < 30; i++) {
    const th = hash(seed + i * 3.7) * TAU, d = 60 + 220 * Math.sqrt(hash(seed + i * 5.1)), x = 760 + nod * 0.8 + Math.cos(th) * d, y = 530 + Math.sin(th) * d, r = 26 + 26 * hash(i), a0 = hash(seed + i) * TAU + 0.12 * Math.sin(now * 5 + i), q: number[] = [];
    if (y > 440 && y < 640) continue;
    for (let j = 0; j <= 8; j++) q.push(x + Math.cos(a0 + j * 0.38) * r, y + Math.sin(a0 + j * 0.38) * r);
    brush(g, q, 7, "#7c3a4a", 0);
  }
  const N = nod * 0.6, at = (q: number[]) => q.map((v, i) => (i % 2 ? v : v + N));
  poly(g, at([420, 530, 600, 548, 780, 540, 960, 512, 1106, 470, 1112, 566, 960, 612, 780, 640, 600, 646, 416, 624]), C.red, C.ink, 9);
  poly(g, at([418, 596, 600, 616, 780, 610, 960, 582, 1110, 538, 1112, 566, 960, 612, 780, 640, 600, 646, 416, 624]), C.redD);
  stitch(g, at([432, 546, 600, 564, 780, 556, 960, 528, 1090, 490]), 5.5, C.rim);
  const kx = 1120 + N;
  if (a > 0) {
    tails(g, kx, 516, lerp(230, 760, settle(a, 11, 0.6)), -1, now, seed, 1);
    sparks(g, kx, 516, 14, a * 0.8, seed, C.ink, 900, 200);
  }
  if (a < 0.4) {
    // two hands hauling on the ends; and then they let go, and are gone
    const hx = 1200 + 130 * glide(p / 0.42) + (a > 0 ? 1500 * a + 9000 * a * a : 0), sleeve: [string, string] = [body.body, body.shade];
    if (a <= 0) {
      poly(g, [kx - 20, 490, hx, 430, hx, 474, kx - 20, 540], C.red, C.ink, 8);
      poly(g, [kx - 20, 500, hx, 590, hx, 634, kx - 20, 548], C.red, C.ink, 8);
    }
    fist(g, hx + 60, 440, 120, Math.PI - 0.2, skin, C.skinD, { cloth: sleeve, curl: 1 - 0.6 * clamp(a * 5) });
    fist(g, hx + 60, 620, 120, Math.PI + 0.2, skin, C.skinD, { cloth: sleeve, curl: 1 - 0.6 * clamp(a * 5) });
  }
  const pinch = 1 - 0.12 * glide(p / 0.42) + 0.2 * ringing(a, 18, 7);
  poly(g, [-42, 0, -20, -42, 12, -54, 44, -34, 54, 4, 36, 40, 2, 56, -28, 40].map((v, i) => (i % 2 ? 516 + v * pinch : kx + v / pinch)), C.red, C.ink, 9);
  brush(g, [kx - 16, 490, kx + 6, 516, kx - 8, 552], 8, C.ink, 1);
}

/** hands on a lever, pumping; every pump sends the coins in the pipe up by one */
export function handsScene(c: Ctx) {
  const { g, t } = c, ph = pumps(t), s = lever(ph), fr = ph - Math.floor(ph);
  wash(g, C.wallLo);
  // the pipe, and what this pump puts in it
  poly(g, [1330, -4000, 1450, -4000, 1450, 700, 1330, 700], "rgba(255,250,240,0.35)", C.ink, 7);
  const sent = ph - 0.25, step = Math.floor(sent) + glide(Math.min(1, (sent - Math.floor(sent)) * 1.7));
  for (let k = 0; k < 4; k++) {
    const n = Math.floor(step) - k, y = 720 - (step - n) * 420;
    coin(g, 1390, y, 44, Math.cos((step - n) * 4 + n));
  }
  poly(g, [-4000, 640, 5600, 640, 5600, 5000, -4000, 5000], C.steel, C.ink, 9);
  g.strokeStyle = C.ink;
  g.lineWidth = 7;
  g.beginPath();
  for (let x = -1200 - ((ph * 260) % 160); x < 3000; x += 160) {
    g.moveTo(x, 5000);
    g.lineTo(x + 420, 640);
  }
  g.stroke();
  // The lever lies across the palms, and the fingers close over it. The arms give as it lands, and drag it up again.
  const hy = 430 + 150 * s, a = Math.atan2(hy - 615, 1020), give = lever(ph + 0.05);
  const grips = ([[0.6, -0.95], [0.86, -0.8]] as const).map(([f, rot]) => {
    const r = rot + 0.13 * give + a * 0.5, x = lerp(160, 1180, f), y = lerp(615, hy, f);
    return [x - Math.cos(r) * 34, y - Math.sin(r) * 34, r] as const;
  });
  const hands = (part: 1 | 2) => grips.forEach(([x, y, r], i) => fist(g, x, y, 168, r, C.skin, C.skinD, { cloth: PLAIN, part, flex: 0.9 * give + 0.2 * i }));
  hands(1);
  poly(g, [160, 590, 1180, hy - 26, 1180, hy + 26, 160, 640], C.steel, C.ink, 9);
  poly(g, [160, 622, 1180, hy + 6, 1180, hy + 26, 160, 640], C.wallLo);
  disc(g, 190, 612, 46, C.ink);
  disc(g, 190, 612, 24, C.steel);
  hands(2);
  // sweat, thrown off as it lands
  for (let i = 0; i < 7; i++) {
    const age = ((fr + 0.75) % 1) * 0.95, live = 1 - age / (0.45 + 0.25 * hash(i * 2.1));
    if (live <= 0) continue;
    const ang = -2.4 + hash(i) * 1.6, sp = 500 + 500 * hash(i + 3), x = 900 + Math.cos(ang) * sp * age, y = 460 + Math.sin(ang) * sp * age + 900 * age * age;
    drop(g, x, y, 1.25 * Math.sqrt(live));
  }
}
/** a drop of sweat */
export const drop = (g: G, x: number, y: number, k: number) => k > 0.05 && poly(g, [x, y - 17 * k, x + 8.5 * k, y + 5 * k, x + 4 * k, y + 13 * k, x - 4 * k, y + 13 * k, x - 8.5 * k, y + 5 * k], C.lamp, C.ink, 3 * Math.min(1, k));

/** the pressure, on a dial: the needle climbs, and jumps each time the press lands */
export function gaugeScene(c: Ctx, level: number) {
  const { g, t, now } = c, high = clamp((level - 0.5) * 2.5);
  wash(g, C.wallLo);
  const x = 800 + 8 * high * drift(now * 16, 1), y = 470 + 8 * high * drift(now * 14, 2);
  disc(g, x, y, 330, C.ink);
  disc(g, x, y, 300, C.lamp);
  g.lineWidth = 46;
  g.lineCap = "butt";
  for (const [a, b, col] of [[-3.9, -1.4, C.wallHi], [-1.4, -0.3, C.gold], [-0.3, 0.76, C.red]] as const) {
    g.beginPath();
    g.arc(x, y, 232, a, b);
    g.strokeStyle = col;
    g.stroke();
  }
  let a = lerp(-3.9, 0.76, clamp(level)) + 0.05 * level * drift(now * 9, 3);
  for (const s of SLAMS) a += 0.3 * ringing(t - s, 13, 5);
  brush(g, [x - Math.cos(a) * 40, y - Math.sin(a) * 40, x + Math.cos(a) * 250, y + Math.sin(a) * 250], 34, C.ink, 1);
  disc(g, x, y, 30, C.ink);
}

/** coins rushing up the pipe */
export function coinsScene(c: Ctx) {
  const { g, t } = c, ph = pumps(t) + 0.12 * Math.sin(pumps(t) * TAU);
  wash(g, C.wallLo);
  poly(g, [640, -4000, 960, -4000, 960, 5000, 640, 5000], "rgba(255,250,240,0.4)", C.ink, 9);
  poly(g, [668, -4000, 700, -4000, 700, 5000, 668, 5000], "rgba(255,255,255,0.5)");
  for (let i = 0; i < 16; i++) {
    const u = (hash(i) + ph * (0.5 + 0.3 * hash(i + 5))) % 1;
    coin(g, 720 + hash(i + 2) * 160 + 14 * Math.sin(u * 9 + i), 1500 - u * 2100, 46, Math.cos(u * 22 + i));
  }
}

/** the press, coming down */
export function pressScene(c: Ctx) {
  const { g, t, now } = c, age = slamAge(t), held = c.v.pressHeld, y = held ? 160 + 7 * drift(now * 16, 1) : 190 + 425 * press(t);
  wash(g, C.wall);
  poly(g, [-4000, 640, 5600, 640, 5600, 5000, -4000, 5000], C.steel, C.ink, 9);
  if (!held && age < 0.9) for (const side of [-1, 1]) dust(g, 800 + side * 330, 640, 150, age, side + slamsBy(t), C.lamp, C.wallHi);
  jaw(g, y, 90, 150);
  if (!held && age < 0.2) {
    g.globalAlpha = 1 - age / 0.2;
    focus(g, 800, 640, 200, 3000, 50, C.paper, slamsBy(t), age * 5);
    g.globalAlpha = 1;
  }
}

/** one of them at the lever, as the machine is driven harder: each time the press lands he flinches, and stands a little lower after it */
export function workerScene(c: Ctx) {
  const { g, t, now } = c;
  wash(g, C.wall);
  poly(g, [-4000, 90, 5600, 90, 5600, 470, -4000, 470], C.wallHi);
  poly(g, [-4000, 820, 5600, 820, 5600, 5000, -4000, 5000], C.floor);
  const at = mover(g, (q) => {
    let worn = 0, hit = 0;
    for (const s of SLAMS) {
      worn += settle(q - s, 7, 0.9);
      hit += Math.max(0, q - s) * Math.exp(1 - Math.max(0, q - s) * 11) * 11;
    }
    const p = works(pumps(q), 0.012 * worn + 0.07 * hit);
    return { x: 640, y: 880, p: { ...p, curl: p.curl! + 0.012 * worn + 0.1 * hit, ...stance(0.05, -0.12, 0.455 - 0.0055 * worn - 0.022 * hit) } };
  }, t, 700, 1, who(3, GREY), now);
  g.strokeStyle = C.ink;
  g.lineWidth = 22;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(1060, 900);
  g.lineTo(1060, 560);
  g.lineTo(at.hand.x, at.hand.y);
  g.stroke();
  for (let i = 0; i < 4; i++) {
    const u = (now * 1.5 + i * 0.25) % 1, a = u * 0.7;
    drop(g, at.head.x - 40 - 260 * a + i * 12, at.head.y - 60 - 160 * a + 600 * a * a, Math.min(1, u * 8) * Math.sqrt(1 - u));
  }
}

/** the frame cut into slanted strips, a different insert in each */
export function strips(c: Ctx, n: number, slant: number, draw: (i: number) => void, jolt = 0) {
  const { g } = c, x0 = c.cx - c.vw / 2, w = c.vw / n, top = c.cy - c.vh / 2 - 60, bot = c.cy + c.vh / 2 + 60;
  wash(g, C.paper);
  for (let i = 0; i < n; i++) {
    const a = x0 + i * w - (i === 0 ? slant * 2 + 40 : 0), b = x0 + (i + 1) * w + (i === n - 1 ? slant * 2 + 40 : 0), gut = 9;
    const edge = () => {
      g.beginPath();
      g.moveTo(a + slant + gut, top);
      g.lineTo(b + slant - gut, top);
      g.lineTo(b - slant - gut, bot);
      g.lineTo(a - slant + gut, bot);
      g.closePath();
    };
    g.save();
    edge();
    g.clip();
    g.translate(x0 + (i + 0.5) * w - 800, c.cy - 450 + jolt * (i % 2 ? 1 : -1));
    draw(i);
    g.restore();
    edge();
    g.lineWidth = 8;
    g.strokeStyle = C.ink;
    g.stroke();
  }
}
/** the frame cut into a grid of tiles, an insert (scaled to fit) in each */
export function grid(c: Ctx, cols: number, rows: number, draw: (i: number) => void, jolt = 0) {
  const { g } = c, w = (c.vw * 1.14) / cols, h = (c.vh * 1.06) / rows, x0 = c.cx - (w * cols) / 2, y0 = c.cy - (h * rows) / 2;
  wash(g, C.paper);
  g.save();
  g.translate(c.cx, c.cy);
  g.transform(1, 0, -0.1, 1, 0, 0);
  g.translate(-c.cx, -c.cy);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const k = j * cols + i, x = x0 + i * w + 7, y = y0 + j * h + 7 + jolt * ((i + j) % 2 ? 1 : -1);
      g.save();
      g.beginPath();
      g.rect(x, y, w - 14, h - 14);
      g.clip();
      const s = Math.max(w / 1150, h / 640);
      g.translate(x + w / 2 - 7, y + h / 2 - 7);
      g.scale(s, s);
      g.translate(-800, -470);
      draw(k);
      g.restore();
      g.lineWidth = 7;
      g.strokeStyle = C.ink;
      g.strokeRect(x, y, w - 14, h - 14);
    }
  g.restore();
}

/** the sky they break out under, in tints of the same ink: a low sun left as bare paper, clouds in pen; the ground below `hz` */
export function dusk(c: Ctx, hz: number, sunX = 800) {
  const { g, now } = c;
  sky(g, DUSK, hz - 1000, hz);
  stain(g, sunX, hz - 40, 250, "#fae9cf", 2, 0, 0, 0.22);
  disc(g, sunX, hz - 40, 205, C.note);
  clouds(g, hz - 190, now, 1);
  country(g, hz, 1, now);
}
/** the air going by, across the frame: from right to left, `rush` of the stage a second */
export function wind(c: Ctx, n: number, colour: string, seed: number, rush: number, o: { len?: number; y0?: number; y1?: number } = {}) {
  speed(c.g, c.cx - c.vw, o.y0 ?? c.cy - c.vh / 2, c.cx + c.vw, o.y1 ?? c.cy + c.vh / 2, n, colour, seed, o.len ?? 0.5, c.now * rush);
}
/** the same, straight up: someone is rising past it */
export function updraft(c: Ctx, n: number, colour: string, seed: number, rush: number, len = 0.5) {
  const { g } = c;
  g.save();
  g.translate(800, 450);
  g.rotate(-Math.PI / 2);
  g.translate(-800, -450);
  speed(g, -1200, -1200, 2800, 2100, n, colour, seed, len, c.now * rush);
  g.restore();
}
/** something shaken loose: 0 before `at`, and then so far on its way */
export const since = (t: number, at: number, over: number) => out(seg(t, at, at + over));
