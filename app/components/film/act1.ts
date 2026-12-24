import { C, TAU, brush, coin, disc, ease, hash, hat, lerp, poly, rays, seg, stamp, tint } from "./draw";
import { type Ctx, type Shot, press, pumps, slamAge, slamsBy } from "./kit";
import { type Pose, act, ahead, blink, drift, fall, glide, ringing, settle, stance, swell } from "./move";
import { type Motion, POSE, mover, rig, works } from "./people";
import { GREY, RED, coinsScene, drop, eyeScene, gaugeScene, hall, handsScene, pressScene, sideLine, strips, veil, wash, who, wind, workerScene } from "./sets";

/* Scenes 1 to 3: the clock, the factory, the squeeze. All of it in bare
   line: undyed people, hatched walls, and gold going one way. */

const STAMP = C.ink;

function clock(c: Ctx) {
  const { g, t, now } = c, k = Math.min(5, Math.floor(t)), age = t - k, R = 330;
  wash(g, C.wallLo);
  disc(g, 800, 450, 660, C.wall);
  disc(g, 800, 450, R + 28, C.ink);
  disc(g, 800, 450, R, C.note);
  g.beginPath();
  g.arc(800, 450, R - 22, 0.5, 2.7);
  g.lineWidth = 44;
  g.strokeStyle = "#ead6ca";
  g.stroke();
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU, r0 = i % 5 ? R - 30 : R - 66;
    brush(g, [800 + Math.cos(a) * r0, 450 + Math.sin(a) * r0, 800 + Math.cos(a) * (R - 10), 450 + Math.sin(a) * (R - 10)], i % 5 ? 5 : 16, C.ink, 2);
  }
  const hand = (a: number, len: number, w: number) => brush(g, [800 - Math.cos(a) * len * 0.14, 450 - Math.sin(a) * len * 0.14, 800 + Math.cos(a) * len, 450 + Math.sin(a) * len], w, C.ink, 1);
  // The second hand gathers itself, goes over to the next second, and shivers there. The others feel it. One second from the hour, it trembles.
  const tick = settle(age, 48, 0.3), ready = -0.16 * swell((age - 0.82) / 0.36) * (age > 0.82 ? 1 : 0), sec = k ? 54 + k + tick + ready : 55 + ready, held = k === 4 ? 0.007 * age * Math.sin(now * 47) : 0;
  hand(Math.PI / 2 - 0.012 + 0.004 * ringing(age, 40, 12), R * 0.52, 30);
  hand(-Math.PI / 2 - TAU / 60 + 0.008 * ringing(age, 44, 11), R * 0.8, 22);
  hand(-Math.PI / 2 + (sec / 60) * TAU + held, R * 0.9, 9);
  disc(g, 800, 450, 20, C.ink);
  disc(g, 800, 450, 8, C.lamp);
}

/** an eye so tired that it takes its time to open again */
const tired = (seed: number, d: number) => (c: Ctx) => {
  const shut = blink(c.lt - 0.34, 1.35), low = 0.06 * glide((c.lt - 0.1) / 0.3);
  eyeScene(c, { seed, d, open: (0.52 - low) * (1 - 0.94 * shut), iris: "#9b747a", brow: -0.7 - 0.12 * shut, tired: 1, look: -0.35 + 0.45 * glide((c.lt - 0.52) / 0.3) });
};

/** the line, from low down, running away to the far end of the hall */
function line(c: Ctx) {
  const { g, t, now, v } = c, VX = 1260, VY = 400, N = 12;
  hall(c, VX, VY);
  poly(g, [VX - 32, VY + 70, VX + 32, VY + 70, VX + 32, VY - 150, VX - 32, VY - 150], "rgba(255,250,240,0.55)", C.ink, 3);
  poly(g, [VX - 30, VY + 68, VX + 30, VY + 68, VX + 30, VY - 40, VX - 30, VY - 40], C.gold);
  hat(g, VX, VY - 152, 0.42, 0, now);
  const P = (k: number, x: number, y: number): [number, number] => [lerp(VX, x, k), lerp(VY + 70, y, k)];
  // the belt, on their right
  poly(g, [VX - 2, VY + 70, VX + 4, VY + 70, 1560, 1120, 640, 1120], C.steel, C.ink, 6);
  const ph = pumps(t) * 1.2, fr = ph - Math.floor(ph);
  for (let m = 18; m >= 0; m--) {
    const d = m - fr;
    if (d < -0.6) continue;
    const k = 1 / (1 + 0.45 * d), [ax, ay] = P(k, 640, 1120), [bx, by] = P(k, 1560, 1120), far = Math.min(1, (18 - d) / 4);
    g.beginPath();
    g.moveTo(ax, ay);
    g.lineTo(bx, by);
    g.lineWidth = Math.max(1.5, 7 * k) * far;
    g.strokeStyle = C.ink;
    g.stroke();
    if ((m + Math.floor(ph)) % 3 === 0) {
      const [qx, qy] = P(k, 1120, 1120), w = 190 * k * far;
      poly(g, [qx - w / 2, qy - w * 0.15, qx + w / 2, qy - w * 0.15, qx + w / 2, qy - w * 0.75, qx - w / 2, qy - w * 0.75], C.wallHi, C.ink, Math.max(2, 7 * k) * far);
      poly(g, [qx - w / 2, qy - w * 0.15, qx + w / 2, qy - w * 0.15, qx + w / 2, qy - w * 0.36, qx - w / 2, qy - w * 0.36], C.wall);
    }
  }
  // the pipe overhead, and the gold in it: the only warm thing in the hall
  g.beginPath();
  g.moveTo(-300, -120);
  g.lineTo(VX - 60, VY - 236);
  g.moveTo(-300, -20);
  g.lineTo(VX - 60, VY - 228);
  g.lineWidth = 5;
  g.strokeStyle = C.ink;
  g.stroke();
  for (let i = 0; i < 9; i++) {
    const u = (i / 9 + pumps(t) * 0.11) % 1, k = Math.pow(1 - u, 1.6);
    coin(g, lerp(VX - 60, -300, k), lerp(VY - 232, -70, k), 4 + 38 * k, Math.cos(u * 40));
  }
  for (let i = N - 1; i >= 0; i--) {
    const k = 1 / (1 + 0.45 * i), x = lerp(VX, 250, k), y = lerp(VY + 70, 1090, k), h = 1080 * k, fog = (1 - Math.pow(k, 0.55)) * 0.8, woke = v.poked.get(i), a = woke === undefined ? -1 : now - woke;
    let look = who(i + 20, { body: tint(C.grey, C.wall, fog), shade: tint(C.greyD, C.wall, fog), ink: tint(C.ink, C.wallLo, fog * 0.8) });
    // someone watching woke this one early: he lets go, winds up, and is the first of them with a fist in the air
    if (a >= 0) look = who(i + 20, RED, { wind: 0.5 * glide(a / 0.6) });
    const m: Motion = (q) => {
      const p = works(pumps(q) - 0.012 * (i % 3), 0.02 * (hash(i) - 0.5)), since = a + q - t;
      return { x, y, p: since > 0 && a >= 0 ? act(p, [[0, { ...POSE.crouch, lean: 0.8, ...stance(0.05, -0.12, 0.42) }, 17, 1], [0.16, POSE.fist(1), 13, 0.5]], since) : p };
    };
    const at = mover(g, m, t, h, 1, look, now), [lx, ly] = P(k, 628, 1100), free = a < 0 ? 0 : settle(a, 9, 0.35);
    // the lever; one that has been let go of falls back
    g.beginPath();
    g.moveTo(lx, ly);
    g.lineTo(lx, ly - 330 * k);
    if (a < 0) g.lineTo(at.hand.x, at.hand.y);
    else g.lineTo(lx - 150 * k * Math.cos(0.3 + free), ly - 330 * k + 150 * k * Math.sin(0.3 + free));
    g.lineWidth = Math.max(2, 20 * k);
    g.lineCap = "round";
    g.strokeStyle = a < 0 ? (look.ink ?? C.ink) : C.ink;
    g.stroke();
    if (i < 8) c.zone(i, at.head.x, at.head.y, Math.max(36, h * 0.17));
  }
  stamp(g, "14 HOURS", c.cx + c.vw * 0.22, c.cy + c.vh * 0.3, 62, c.lt - 2.4, v.fonts.mono, STAMP);
}

/** hands on the lever, come upon in the middle of a turn of the head */
function hands(c: Ctx) {
  handsScene(c);
  const a = 1 - glide(c.lt / 0.34);
  if (a > 0.01) {
    c.g.globalAlpha = a;
    wind(c, 40, "rgba(255,255,255,0.75)", 3, 7000, { len: 0.9 });
    c.g.globalAlpha = 1;
  }
}

/** a row of coins packed behind glass, `n` from wall to wall: the upper half of each, or the lower. Every other row is half a coin along, and there the walls cut the two at the ends */
function packed(g: Ctx["g"], x0: number, x1: number, y: number, n: number, r: number, along: boolean, upper: boolean) {
  const q = Math.PI / 2, w = (x1 - x0) / n;
  for (let i = 0; i < n + (along ? 1 : 0); i++) {
    const x = x0 + w * (along ? i : i + 0.5), left = along && i === 0, right = along && i === n, a0 = (upper ? (left ? 3 : 2) : right ? 1 : 0) * q, a1 = (upper ? (right ? 3 : 4) : left ? 1 : 2) * q;
    g.moveTo(x + Math.cos(a0) * r, y + Math.sin(a0) * r);
    g.arc(x, y, r, a0, a1);
  }
}

/** up the glass tower, as it fills */
function tower(c: Ctx) {
  const { g, t, now } = c;
  wash(g, C.wallLo);
  for (let j = -3; j < 3; j++) for (let i = -2; i < 7; i++) if (i < 1 || i > 3) poly(g, [i * 340 - 60, j * 560 + 80, i * 340 + 120, j * 560 + 80, i * 340 + 120, j * 560 + 470, i * 340 - 60, j * 560 + 470], C.wall);
  // the gold comes up in surges, its surface tipping one way and the other
  const gy = 620 - 1500 * ease(seg(c.lt, 0, 2.7)) + 9 * Math.sin(pumps(t) * TAU * 2), tip = 10 * Math.sin(now * 5.2);
  poly(g, [620, 1300, 980, 1300, 980, -1250, 620, -1250], "rgba(255,250,240,0.5)", C.ink, 12);
  poly(g, [628, 1300, 972, 1300, 972, gy - tip, 886, gy + tip * 0.6, 714, gy - tip * 0.6, 628, gy + tip], C.gold);
  g.beginPath();
  const low = 1290 - 36 * Math.max(0, Math.floor((1290 - (c.cy + c.vh / 2 + 80)) / 36));
  for (let y = low; y > Math.max(gy + 24, c.cy - c.vh / 2 - 40); y -= 36) packed(g, 630, 970, y, 6, 24, Math.round((1290 - y) / 36) % 2 === 1, false);
  g.lineWidth = 4;
  g.strokeStyle = C.goldD;
  g.stroke();
  poly(g, [650, 1300, 684, 1300, 684, -1250, 650, -1250], "rgba(255,255,255,0.4)");
  // the pipes that feed it, floor after floor, and what falls from them
  for (let j = 0; j < 5; j++) {
    const py = 420 - j * 390;
    for (let i = 0; i < 4; i++) {
      const u = (i / 4 + pumps(t) * 0.55 + j * 0.3) % 1, y = py - 6 + 640 * u * u;
      if (y < gy - 8) coin(g, 648 + 200 * u + 26 * hash(i + j * 5), y, 20, Math.cos(u * 9 + i));
    }
    poly(g, [-4000, py - 26, 628, py - 26, 628, py + 26, -4000, py + 26], "rgba(255,250,240,0.45)", C.ink, 7);
    for (let i = 0; i < 5; i++) coin(g, 600 - (1 - ((i / 5 + pumps(t) * 0.3 + j * 0.17) % 1)) * 900, py, 20, Math.cos(i + pumps(t) * 4));
    g.fillStyle = C.ink;
    if (j < 4) g.fillRect(612, py - 200, 376, 12);
  }
  for (const x of [330, 450, 1180, 1300]) mover(g, (q) => ({ x, y: 1290, p: works(pumps(q)) }), t, 96, x < 800 ? 1 : -1, who(x, GREY), now);
  hat(g, 800, -1262, 2.5, 0.012 * drift(now * 0.8, 2), now, { smoke: 1 });
}

function hatShot(c: Ctx) {
  const { g, lt, now, v } = c;
  wash(g, C.wallLo);
  disc(g, 800, 380, 540, C.wall);
  disc(g, 800, 380, 440, C.wallHi);
  disc(g, 800, 380, 360, C.lamp);
  g.strokeStyle = C.wallHi;
  g.lineWidth = 16;
  g.beginPath();
  for (const a of [0, Math.PI / 3, (2 * Math.PI) / 3]) {
    g.moveTo(800 - Math.cos(a) * 360, 380 - Math.sin(a) * 360);
    g.lineTo(800 + Math.cos(a) * 360, 380 + Math.sin(a) * 360);
  }
  g.stroke();
  g.globalAlpha = 0.1;
  rays(g, 800, 380, 3000, now * 0.03, C.lamp, 14, 0.4);
  g.globalAlpha = 1;
  // it is still filling: the coins come up under him, and he with them
  const up = 34 * c.u, slide = (pumps(c.t) * 26) % 44;
  poly(g, [470, 2000, 1130, 2000, 1130, 640, 470, 640], "rgba(255,250,240,0.5)", C.ink, 14);
  poly(g, [484, 2000, 1116, 2000, 1116, 730 - up, 484, 730 - up], C.gold);
  g.beginPath();
  for (let r = 0; r < 18; r++) {
    const y = 760 - up + r * 44 + (44 - slide), show = Math.min(1, (y - (760 - up)) / 30);
    packed(g, 486, 1114, y, 9, 28 * show, (r + 1 + Math.floor((pumps(c.t) * 26) / 44)) % 2 === 1, true);
  }
  g.lineWidth = 5;
  g.strokeStyle = C.goldD;
  g.stroke();
  // he looks down at us, and something under the brim catches the light
  hat(g, 800, 632 + 3 * Math.sin(now * 1.3), 3.3, -0.05 + 0.06 * glide((lt - 0.75) / 0.6) + 0.008 * drift(now, 1), now, { ember: 0.7 + 0.3 * Math.sin(now * 2.6), smoke: 1, glint: Math.exp(-Math.pow((lt - 1.25) / 0.16, 2)) * 1.6 });
  stamp(g, "PAY: 2", c.cx - c.vw * 0.25, c.cy + c.vh * 0.3, 66, lt - 1.6, v.fonts.mono, STAMP);
}

/** the press, hanging over the line; it goes up before it comes down */
function pressWide(c: Ctx) {
  const { t, lt, v, now } = c;
  v.holdable = true;
  const y = 250 - 150 * glide((lt - 0.1) / 1.2) + 2.5 * drift(now * 12, 1) * glide((lt - 0.7) / 0.5) + (v.pressHeld ? 0 : 520 * press(t));
  // they know what is coming: every back goes down under it
  const cower = (q: number) => glide((q - c.t + lt - 0.5) / 0.8);
  sideLine(c, { pose: (i, q) => works(pumps(q) - 0.015 * i, 0.05 * cower(q) + 0.02 * (hash(i + 3) - 0.5)), look: (i) => who(i + 20, GREY), pressY: y });
}

const INSERTS = [workerScene, handsScene, (c: Ctx) => gaugeScene(c, seg(c.t, 19, 28)), coinsScene, pressScene];
/** every slam cuts the frame into more, narrower panels */
function panels(c: Ctx) {
  const { g, t, v } = c, n = slamsBy(t), age = slamAge(t), held = v.pressHeld;
  v.holdable = true;
  const count = Math.min(c.tall ? 3 : 9, n <= 4 ? n + 1 : n <= 7 ? 5 : n <= 9 ? 6 : 7);
  strips(c, count, c.tall ? 40 : 70, (i) => INSERTS[(i + n) % INSERTS.length](c), held ? 0 : 44 * ringing(age, 34, 9));
  if (!held) veil(g, 0.6 * Math.pow(1 - seg(age, 0, 0.13), 1.5));
  veil(g, 0.85 * seg(t, 27.9, 28));
}

/** on his knees; and on his face */
const KNEES: Pose = { lean: 0.12, head: 0.5, curl: 0.2, aF: [0.1, 0.25], aB: [0.0, 0.3], lF: [0.1, -1.66], lB: [-0.02, -1.6], tF: 2.75, tB: 2.8 };
const DOWN: Pose = { lean: 1.53, head: 0.12, curl: 0.05, aF: [1.2, 0.34], aB: [0.98, 0.62], lF: [-1.42, -0.1], lB: [-1.3, -0.42], tF: 2.95, tB: 2.9 };
/** one of them goes down; behind him the line doesn't miss a stroke */
function collapse(c: Ctx) {
  const { g, t, lt, now, v } = c, H = 600;
  v.holdable = true;
  wash(g, "#f4e8dc");
  poly(g, [-4000, 800, 5600, 800, 5600, 5000, -4000, 5000], "#e4cfc3");
  for (let i = 0; i < 7; i++) mover(g, (q) => ({ x: -100 + i * 300, y: 770, p: works(pumps(q)) }), t, 300, 1, { body: "#efe0d3", shade: "#dfc8bc", ink: "#b8979a", hair: i % 5 }, now);
  // The hands slip; he sways; the knees go. He is on them for a breath, and then he isn't. The feet stay where they stood till the knees are down.
  const at = t - lt, m: Motion = (q) => {
    const a = q - at, p = act(works(pumps(Math.min(q, at + 0.1))), [
      [0.06, { ...POSE.stand, lean: 0.2, head: 0.7, curl: 0.16, aF: [0.5, 0.35], aB: [0.35, 0.3], ...stance(0.03, -0.13, 0.45) }, 10, 1],
      [0.36, KNEES, (s) => fall(s, 0.3, 0.02)],
      [0.86, DOWN, (s) => fall(s, 0.42, 0.03)],
    ], a), down = fall(a - 0.36, 0.3, 0), over = glide((a - 0.9) / 0.4);
    return { x: lerp(620 - ahead(p.lF) * H, 620 + 0.17 * H + 0.12 * H * over, Math.max(over, glide(down))), y: 880, p };
  };
  // the lever he was holding, swinging free
  const free = settle(lt - 0.12, 8, 0.16);
  g.strokeStyle = C.ink;
  g.lineWidth = 26;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(1180, 900);
  g.lineTo(1180, 520);
  g.lineTo(1180 - 260 * Math.cos(lerp(-0.35, 1.25, free)), 520 + 260 * Math.sin(lerp(-0.35, 1.25, free)));
  g.stroke();
  mover(g, m, t, H, 1, who(7, GREY), now);
  // what he had left, shaken off him as he slips, as his knees strike, and at the last
  for (let i = 0; i < 12; i++) {
    const from = [0.08, 0.66, 1.27][i % 3] + 0.02 * (i >> 2), a = lt - from, life = 0.42 + 0.2 * hash(i * 1.7);
    if (a <= 0 || a >= life) continue;
    const { x, y, p } = m(at + from), { head } = rig(x, y, H, 1, p);
    drop(g, head.x - 20 + 50 * hash(i + 3) + (hash(i) - 0.45) * 620 * a, head.y - 44 - (170 + 260 * hash(i + 4)) * a + 1250 * a * a, 1.25 * Math.sqrt(1 - a / life));
  }
  // the press comes down again all the same: its shadow
  const low = v.pressHeld ? 0 : press(t);
  if (low > 0.01) poly(g, [-4000, -4000, 5600, -4000, 5600, 190 * low, -4000, 190 * low], C.wallLo, C.ink, 9);
}

export const ACT1: Shot[] = [
  { at: 0, cam: (c) => [800, 450, 1 + 0.06 * c.u, 0], draw: clock },
  { at: 1, cam: (c) => [800 + 24 * c.u, 480, 1.05, 0.02], draw: tired(1, 1) },
  { at: 2, cam: (c) => [800, 320, 1.55 + 0.08 * c.u, -0.03], draw: clock },
  { at: 3, cam: (c) => [800 - 24 * c.u, 480, 1.05, -0.02], draw: tired(5, -1) },
  { at: 4, cam: (c) => [800, 210, 2.5 + 0.25 * c.u, 0.04], draw: clock },
  { at: 5, cam: (c) => [(c.tall ? 620 : 790) + 50 * c.u + 1500 * Math.pow(seg(c.lt, c.dur - 0.16, c.dur), 2.5), 470, 1.01 + 0.06 * c.u, -0.025], draw: line },
  { at: 9.2, cam: (c) => [800 - 1100 * Math.pow(1 - seg(c.lt, 0, 0.34), 3), 450, 1.04 + 0.03 * c.u, 0.03], draw: hands },
  { at: 12, cam: (c) => [800, lerp(780, -960, ease(c.u)), 1.04, 0], draw: tower },
  { at: 15, cam: (c) => [800, 440 - 30 * c.u, 1 + 0.1 * c.u, 0.05], draw: hatShot },
  { at: 18, cam: (c) => [800, 430 + 14 * c.u, 1.02 + 0.03 * c.u, -0.03], draw: pressWide },
  { at: 19.5, draw: panels },
  { at: 24.3, cam: (c) => [800 - 20 * c.u, 480 + 70 * glide((c.lt - 0.3) / 1), 1.1 + 0.12 * c.u, 0.04], draw: collapse },
  { at: 26, draw: panels },
];
