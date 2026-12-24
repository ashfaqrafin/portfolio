import { flag, tails } from "./cloth";
import { C, DUSK, TAU, brush, burst, disc, dust, ease, focus, gear, hash, lerp, out, poly, rays, ring, seg, sky, sparks, stain, tint, upTo } from "./draw";
import { BEAT, type Ctx, type Shot, beat, pumps, punch, word } from "./kit";
import { clouds, country } from "./land";
import { type Pose, act, drift, glide, past, ringing, run, settle, stance, stride, swell } from "./move";
import { type Look, type Motion, POSE, cheer, crowd, holding, mover, rig, works } from "./people";
import { FAR, GREY, PLAIN, RED, bearer, eyeScene, fistScene, grid, hall, knotScene, sideLine, updraft, veil, wash, who, wind } from "./sets";

/* Scenes 4 and 5: one of them stops, and then all of them. The first
   colour on the page is an eye; with the march, it floods in. */

const PALE = "#faf3e8";
/** skin, once it has warm light on it */
const SKINS = ["#f8eadd", "#f0d9c9", "#e2c1b0", "#cda394"];
const punchIn = (c: Ctx, amt = 0.14) => 1 + amt * Math.exp(-c.lt * 13);

/** the line; one of them stops; the world slows, and drains to white round him */
function theStop(c: Ctx) {
  const { g, t, lt, now } = c, at = t - lt;
  // he lets go; the back comes up, a little; the head stays down
  const pose = (i: number, q: number): Pose => {
    const p = works(pumps(q) - 0.015 * i);
    return i === 2 ? act(p, [[at + 0.24, { ...POSE.stand, lean: 0.3, head: 0.42, curl: 0.12, aF: [0.2, 0.3], aB: [0.1, 0.35], ...stance(0.05, -0.12, 0.464) }, 6.5, 1]], q) : p;
  };
  sideLine(c, { pose, look: (i) => who(i === 2 ? 0 : i + 20, GREY), left: (i) => (i === 2 ? lt - 0.24 : 0) });
  veil(g, 0.86 * ease(seg(lt, 0.3, 1.3)));
  mover(g, (q) => ({ x: 800, y: 800, p: pose(2, q) }), t, 340, 1, who(0, GREY), now);
}

function awaken(c: Ctx) {
  const { lt } = c, lit = glide((lt - 0.78) / 0.24), seen = glide((lt - 0.58) / 0.16);
  // something moves under the lid; and it flies open
  const open = 0.02 + 0.05 * swell((lt - 0.26) / 0.3) + 1.02 * settle(lt - 0.58, 25, 0.4) - 0.08 * seg(lt, 0.9, 1.5);
  eyeScene(c, {
    seed: 11, open, iris: "#9b747a", lit, brow: lerp(-0.3, 1, settle(lt - 0.6, 13, 0.6)), skin: PALE, hair: C.ink,
    lines: seen > 0 ? `rgba(${Math.round(lerp(74, 200, lit))},${Math.round(lerp(12, 16, lit))},${Math.round(lerp(24, 46, lit))},${(0.22 * seen + 0.33 * lit).toFixed(3)})` : undefined,
  });
}

function clench(c: Ctx) {
  const { g, lt } = c, curl = glide((lt - 0.1) / 0.42) - 0.07 * swell(lt / 0.24);
  fistScene(c, {
    bg: PALE, col: C.skin, shade: C.skinD, cloth: PLAIN, rim: tint(tint(C.skin, "#fffaf0", 0.6), C.rim, glide((lt - 0.42) / 0.2)), lines: "rgba(74,12,24,0.28)",
    curl, strain: glide((lt - 0.4) / 0.4), dy: 46 * (1 - glide(lt / 0.5)) - 10 * ringing(lt - 0.5, 22, 8), rot: -0.07 * (1 - glide(lt / 0.5)),
  });
  sparks(g, 1100, 420, 16, lt - 0.5, 3, C.red, 800, 500);
}

/** from low down: he bends, gets hold of the belt, strains at it; it tears; and up he comes with a strip of it over his head */
function rise(c: Ctx) {
  const { g, t, lt, now } = c, at = t - lt, X = 700, Y = 1130, H = 980, TORN = 0.42, a = lt - TORN;
  wash(g, "#f4e8dc");
  for (let i = -2; i < 8; i++) poly(g, [i * 420 - 80, -400, i * 420 + 150, -400, i * 420 + 90, 560, i * 420 - 140, 560], PALE);
  updraft(c, 18, "rgba(74,12,24,0.1)", 3, 2200);
  const feet = (high: number) => stance(0.05, -0.12, high), strain = (q: number) => glide((q - 0.24) / 0.18);
  const bent = (q: number) => {
    const p = act(works(pumps(28.3)), [
      [0, { ...POSE.stand, lean: 1.12, head: 0.0, curl: 0.16, aF: [0.6, 0.1], aB: [0.3, 0.5], ...feet(0.398), twist: 0.6 }, 15, 0.95],
      [0.24, { ...POSE.stand, lean: 0.84, head: 0.24, curl: 0.26, aF: [0.6, 0.02], aB: [-0.5, 0.9], ...feet(0.42), twist: 0.9 }, 14, 1],
    ], q), free = rig(X, Y, H, 1, p).hand, on = glide((q - 0.06) / 0.16), s = strain(q), k = 7 * s * drift(q * 24, 1);
    return holding(X, Y, H, 1, p, lerp(free.x, lerp(1128, 1096, s) + k, on), lerp(free.y, lerp(842, 762, s) + k, on));
  };
  const UP: Pose = { ...POSE.hero, aB: [-0.44, 0.2], ...feet(0.468) };
  const m: Motion = (q) => ({ x: X, y: Y, p: q - at < TORN ? bent(q - at) : act(bent(TORN), [[TORN, UP, 13, 0.5]], q - at) });
  // the belt at his knees: it gives, and gives; then there is a piece gone out of it, and the ends fly back
  const hand = (q: number) => rig(X, Y, H, 1, m(q).p).hand, h = hand(t), s = strain(lt);
  if (a <= 0) {
    // (pulled up where he has it, and the red coming into it there)
    const top = [1000, 800, lerp(1080, h.x - 44, s), lerp(800, h.y - 6, s), lerp(1170, h.x + 44, s), lerp(800, h.y - 6, s), 1262, 800], low = [1250, 900, lerp(1190, h.x + 60, s), lerp(900, h.y + 104, s), lerp(1060, h.x - 60, s), lerp(900, h.y + 104, s), 1008, 900];
    poly(g, [-4000, 800, ...top, 5600, 800, 5600, 900, ...low, -4000, 900], C.steel);
    if (s > 0.02) {
      poly(g, [...top, ...low], tint(C.steel, C.red, 0.85 * s));
      // it starts to go at both sides
      for (const [x, d] of [[1004, 1], [1256, -1]] as const) brush(g, upTo([x, 800, x + 13 * d, 826, x - 9 * d, 850, x + 12 * d, 876, x, 900], s), 10 * s, C.ink, 1);
    }
    brush(g, [-4000, 800, ...top, 5600, 800], 10, C.ink, 2);
    brush(g, [5600, 900, ...low, -4000, 900], 10, C.ink, 2);
  } else {
    const whip = 46 * ringing(a, 30, 7), back = Math.abs(whip);
    poly(g, [-4000, 800, 1010 - back, 800 - whip, 990 - back, 850 - whip * 0.8, 1020 - back, 900 - whip * 0.5, -4000, 900], C.steel, C.ink, 10);
    poly(g, [1250 + back, 800 + whip, 5600, 800, 5600, 900, 1230 + back, 900 + whip * 0.5, 1265 + back, 850 + whip * 0.8], C.steel, C.ink, 10);
    if (a < 0.24) {
      g.globalAlpha = 1 - Math.pow(a / 0.24, 3);
      burst(g, 1130, 850, 40 + 260 * out(a / 0.24), 120 + 620 * out(a / 0.24), 9, C.note, 4, C.ink, 8 * (1 - a / 0.24));
      g.globalAlpha = 1;
    }
    tails(g, h.x, h.y, lerp(190, 680, settle(a, 9, 0.8)), 1, now, 2, 0.35 + 0.65 * glide(a / 0.4), C.red, past((q) => { const k = hand(q); return [k.x, k.y]; }, t));
  }
  mover(g, m, t, H, 1, who(0, GREY, { wind: glide((lt - 0.36) / 0.4) }), now);
  sparks(g, 1130, 850, 22, a, 9, C.gold, 1100, 700);
}

function bandOn(c: Ctx) {
  eyeScene(c, { seed: 11, open: 0.62 - 0.22 * swell(c.lt / 0.3), iris: C.red, lit: 0.6, brow: 1, skin: PALE, hair: C.ink, band: out(seg(c.lt, 0, 0.24)), lines: "rgba(200,16,46,0.4)" });
}

/** what he does with it: the fist goes up from his chest, all of him behind it, and stays there */
const NO: Pose = { ...POSE.hero, ...stance(0.13, -0.17, 0.46) };
function no(c: Ctx) {
  const { g, t, lt, now } = c, hx = c.tall ? 800 : 500, at = t - lt;
  wash(g, C.paper);
  focus(g, hx, 420, 760, 3400, 60, "rgba(74,12,24,0.6)", 7, now * 1.3);
  // out of the strip of cloth, across the page
  stain(g, hx - 20, 470, 560 * out(seg(lt, 0, 0.5)) + 60 * lt, "#f0c3c0", 4, lt, 18);
  stain(g, hx - 40, 440, 430 * out(seg(lt, 0.02, 0.6)) + 46 * lt, "#dd6b75", 9, lt, 14);
  if (c.tall) word(c, "NO.", c.cy - c.vh * 0.29, 330, lt, C.red, -0.06);
  else word(c, "NO.", 400, 470, lt, C.red, -0.06, 1100);
  mover(g, (q) => {
    const a = q - at, p = act({ ...NO, lean: 0.34, head: 0.1, curl: 0.16, aF: [0.5, 1.7], aB: [-0.2, 0.9], ...stance(0.13, -0.17, 0.425), twist: -0.3 }, [[-0.05, NO, 13, 0.46]], a), breath = Math.sin(a * 5.4) * glide((a - 0.5) / 0.5);
    return { x: hx, y: 1100, p: { ...p, lean: p.lean + 0.012 * breath, curl: p.curl! - 0.03 * breath, head: p.head - 0.02 * breath } };
  }, t, 880, 1, who(0, RED, { wind: 1 }), now);
  // the breath before the music
  veil(g, 0.92 * ease(seg(lt, 1.62, 2)));
}

// ── the beat cuts ──
const snap = (seed: number, d: number, band = 0) => (c: Ctx) =>
  eyeScene(c, { seed, d, open: 0.12 + 0.92 * settle(c.lt + 0.012, 32, 0.42), iris: C.red, lit: 0.45 + 0.55 * Math.exp(-c.lt * 6), brow: lerp(0.4, 1, settle(c.lt, 20, 0.6)), skin: SKINS[seed % 4], hair: seed % 2 ? C.ink : C.hair, band, lines: "rgba(200,16,46,0.5)" });
/** someone at (x, y), their fist going up on the beat, or a moment `late` */
const cheerer = (c: Ctx, x: number, y: number, h: number, look: Look, late = 0) => mover(c.g, (q) => ({ x, y, p: cheer(punch(q, late), 0.05 * (hash(x) - 0.5)) }), c.t, h, 1, look, c.now);

function two(c: Ctx) {
  const { g, lt, now } = c;
  wash(g, C.paper);
  stain(g, 780, 620, 380 + 460 * out(seg(lt, 0, 0.35)), "#dda3a6", 2, lt, 16);
  focus(g, 800, 560, 800, 3400, 40, C.ink, 3, now * 1.4);
  word(c, "TWO.", 235, 320, lt, C.red, 0.05);
  cheerer(c, 520, 1040, 760, who(0, RED, { wind: 0.8 }));
  cheerer(c, 1040, 1060, 720, who(6, RED, { wind: 0.8 }), 0.045);
}
function fistUp(c: Ctx) {
  const up = 1 - settle(c.lt + 0.03, 17, 0.5);
  fistScene(c, { bg: C.dye, col: C.skin, shade: C.skinD, cloth: ["#b5687a", C.thread], lines: C.paper, curl: 1, strain: 0.6, dx: -330 * up, dy: 390 * up, rot: 0.25 * up });
}
/** up off the line in one go */
function getUp(c: Ctx) {
  const { g, t, lt, now } = c, at = t - lt, feet = (high: number) => stance(0.08, -0.13, high);
  wash(g, "#e3b3b1");
  updraft(c, 40, "rgba(255,250,240,0.95)", 5, 3400);
  mover(g, (q) => ({
    x: 720, y: 1080,
    p: act({ ...works(0.1), ...feet(0.44) }, [[-0.04, { ...POSE.crouch, lean: 0.96, ...feet(0.385) }, 24, 1], [0.075, { ...POSE.fist(1.05), ...feet(0.468) }, 17, 0.5]], q - at),
  }), t, 860, 1, who(9, RED, { wind: 0.7 }), now);
}
function ten(c: Ctx) {
  const { g, lt, now } = c;
  wash(g, C.paper);
  stain(g, 800, 900, 700 + 420 * out(seg(lt, 0, 0.35)), "#d7979d", 6, lt, 16);
  focus(g, 800, 760, 1000, 3400, 40, C.ink, 9, now * 1.4);
  word(c, "TEN.", 205, 320, lt, C.red, -0.05);
  for (let i = 0; i < 5; i++) cheerer(c, 210 + i * 300, 800, 400, who(i + 30, FAR, { wind: 0.6 }), 0.02 + 0.06 * hash(i));
  for (let i = 0; i < 5; i++) cheerer(c, 60 + i * 330, 1040, 560, who(i + 40, RED, { wind: 0.6 }), 0.06 * hash(i + 7));
}

const LAY = [[2, 1], [2, 2], [4, 2], [4, 4]], TALL = [[1, 2], [2, 2], [2, 4], [4, 4]];
const tile = (c: Ctx, i: number, k: number, lit: number, open: number) =>
  eyeScene(c, { seed: 60 + i * 7 + k * 31, d: i % 2 ? -1 : 1, open, iris: C.red, lit, brow: 1, skin: SKINS[(i + k) % 4], hair: i % 3 ? C.ink : C.hair, band: 1 });
/** two, four, eight, sixteen: every two beats the frame holds twice as many of them */
function tiles(c: Ctx) {
  const k = Math.min(3, Math.floor((c.t - 39.4) / (2 * BEAT) + 1e-6)), age = (c.t - 39.4 - k * 2 * BEAT) % BEAT, [cols, rows] = (c.tall ? TALL : LAY)[k];
  grid(c, cols, rows, (i) => tile(c, i, k, 0.4 + 0.6 * punch(c.t, 0.03 * hash(i)), 0.98 + 0.12 * punch(c.t, 0.05 * hash(i + 3))), 24 * ringing(age, 36, 9));
}
function flareOut(c: Ctx) {
  const { g, now } = c, [cols, rows] = (c.tall ? TALL : LAY)[3];
  grid(c, cols, rows, (i) => tile(c, i, 3, 1, 1.1), 10 * Math.sin(now * 46) * c.u);
  focus(g, c.cx, c.cy, 500 * (1 - c.u), 3400, 80, "rgba(248,243,234,0.8)", 2, now * 2);
  veil(g, 0.96 * ease(c.u));
}

/** pull back: the whole floor, on its feet */
function allOfUs(c: Ctx) {
  const { g, lt, t, now } = c, up = (late: number) => punch(t, late);
  hall(c, 800, 300);
  // the colour goes through the place
  stain(g, 800, 480, 1500 * out(seg(lt, 0, 0.9)) + 60 * lt, "rgba(214,130,138,0.62)", 3, lt, 20);
  stain(g, 800, 560, 980 * out(seg(lt, 0.05, 1.1)) + 60 * lt, "rgba(248,238,226,0.86)", 8, lt, 0);
  rays(g, 800, 420, 2400, now * 0.04, C.thread, 16, 0.6);
  word(c, "ALL OF US.", 190, 270, lt, C.red, -0.04);
  crowd(g, 60, 1540, 480, 46, 96, "#c99a98", 1, up, now);
  crowd(g, -80, 1680, 580, 34, 160, "#b67a80", 2, up, now);
  poly(g, [-4000, 690, 5600, 690, 5600, 5000, -4000, 5000], "#8d4a56"); // more of them, where there is a gap to see through
  crowd(g, -200, 1800, 720, 24, 250, "#a65f6b", 3, up, now);
  for (let i = 0; i < 9; i++) {
    const x = -40 + i * 205, look = who(i, RED, { wind: 0.5 }), late = 0.07 * hash(i * 1.9);
    if (i % 3 === 1) bearer(g, (q) => ({ x, y: 1030, p: cheer(punch(q, late)) }), t, 440, 1, look, now, { len: 330, w: 260, fh: 150, seed: i, tilt: (q) => 0.12 - 0.1 * punch(q, late + 0.05) });
    else cheerer(c, x, 1030, 440, look, late);
  }
}

/** how many strides a second they run at, and how long each is */
const RATE = 2.45, LONG = 1.25;
/** how fast that takes someone `h` tall over the ground */
const pace = (h: number) => RATE * stride("run", LONG) * h;
/** alongside them, at ground level, flat out */
function runners(c: Ctx) {
  const { g, t, lt, now } = c, at = t - lt, over = (x: number, w: number) => ((x % w) + w) % w;
  wash(g, C.wall);
  for (let i = 0; i < 9; i++) {
    const x = over(i * 420 - lt * pace(345) * 0.42, 3780) - 1000;
    poly(g, [x + 60, 60, x + 250, 60, x + 190, 480, x, 480], C.lamp);
  }
  for (let i = 0; i < 6; i++) {
    const x = over(i * 640 - lt * pace(345) * 0.8, 3840) - 1100;
    poly(g, [x + 70, -4000, x + 210, -4000, x + 140, 770, x, 770], C.wallLo);
  }
  poly(g, [-4000, 760, 5600, 760, 5600, 5000, -4000, 5000], C.floor);
  wind(c, 44, C.ink, 3, pace(420), { y0: 770, y1: 1300 });
  // The camera keeps up with them; each of them gains a little on it, and loses it again. Under them the ground goes back at the pace they run.
  const runner = (x: number, y: number, h: number, id: number, look = who(id, RED, { wind: 1 }), o: { flag?: boolean; dust?: boolean } = {}) => {
    const own = RATE * (0.95 + 0.1 * hash(id * 3.1)), ph = (q: number) => (q - at) * own + hash(id * 1.7), back = id % 3 === 0 ? 1 : 0;
    const m: Motion = (q) => ({ x: x + 40 * drift((q - at) * 0.7, id), y, p: { ...run(ph(q), { back, long: LONG, lean: 0.3 + 0.08 * hash(id) }), ...(o.flag ? { aB: [2.2 + 0.1 * Math.sin(ph(q) * TAU * 2), 0.55] as [number, number] } : null) } });
    if (o.dust)
      for (let k = 1; k >= 0; k--) {
        const f = ph(t) * 2 - Math.floor(ph(t) * 2) + k, age = f / (2 * own);
        dust(g, m(t).x + 0.1 * h - pace(h) * age, y, h * 0.17, age * 2, id + Math.floor(ph(t) * 2) - k, C.lamp, C.wallHi);
      }
    if (o.flag) bearer(g, m, t, h, 1, look, now, { len: h * 0.95, w: h * 0.9, fh: h * 0.45, seed: id, quick: 1.6, back: true, tilt: (q) => 0.16 + 0.05 * Math.sin(ph(q) * TAU * 2 - 1) });
    else mover(g, m, t, h, 1, look, now);
  };
  for (let i = 0; i < 10; i++) runner(-200 + i * 215, 772, 215, i + 50, who(i + 50, FAR, { wind: 1 }));
  for (let i = 0; i < 6; i++) runner(-80 + i * 235, 862, 345, i + 2, undefined, { flag: i === 1 || i === 4, dust: true });
  runner(1340, 890, 400, 0, undefined, { dust: true });
  for (let i = 0; i < 2; i++) runner(120 + i * 900, 1400, 760, i + 70, who(i + 70, { body: C.dyeD, shade: C.slateD, band: 1 }, { wind: 1 }));
  wind(c, 34, C.note, 11, 3600, { len: 0.6 });
  wind(c, 16, C.ink, 23, 3000, { y1: c.cy + c.vh * 0.1 });
}

/** a belt goes; what it drove comes straight at us */
function explode(c: Ctx) {
  const { g, t, lt, now } = c, at = t - lt;
  /** how far something thrown gets: fast at first, and then the air has it */
  const flung = (rest = 1.7) => (1 - Math.exp(-rest * lt)) / rest;
  wash(g, C.dye);
  focus(g, 800, 470, 500, 3400, 50, C.rim, 4, now * 1.2);
  burst(g, 800, 470, 260 + 900 * out(seg(lt, 0, 0.3)) + 60 * lt, 480 + 1700 * out(seg(lt, 0, 0.3)) + 120 * lt, 16, C.paper, 3);
  ring(g, 800, 470, 200 + 1900 * out(seg(lt, 0, 0.8)), 70 * (1 - seg(lt, 0, 0.8)), C.paper);
  for (const side of [-1, 1]) {
    // the two ends of it, thrashing: the wave goes down them and off the end
    const p: number[] = [];
    for (let j = 0; j <= 16; j++) {
      const u = j / 16, lash = Math.sin(lt * 11 - u * 6.5 + side) * 230 * u * Math.exp(-0.5 * lt);
      p.push(800 + side * (60 + 1500 * u) + lash * 0.3, 470 - 520 * u * (1 - u) * out(seg(lt, 0, 0.5)) + 60 * u + lash);
    }
    brush(g, p, 110, C.ink, 1);
    brush(g, p, 76, C.steel, 1);
  }
  for (let i = 0; i < 5; i++) {
    const a = hash(i * 3.3) * TAU, d = flung(0.9) * (420 + 620 * hash(i)), sc = 1 + lt * (0.7 + 2 * hash(i + 4));
    gear(g, 800 + Math.cos(a) * d, 470 + Math.sin(a) * d - 260 * lt + 420 * lt * lt, 80 * sc, flung(0.6) * (5 + 5 * hash(i + 1)) * (i % 2 ? 1 : -1));
  }
  for (let i = 0; i < 14; i++) {
    const a = hash(i * 1.7 + 2) * TAU, d = flung() * (800 + 1300 * hash(i + 9)), x = 800 + Math.cos(a) * d, y = 470 + Math.sin(a) * d + 360 * lt * lt, r = 24 + 40 * hash(i + 5), ro = flung(1) * 9 + i;
    poly(g, [x + Math.cos(ro) * r, y + Math.sin(ro) * r, x + Math.cos(ro + 2.2) * r * 0.8, y + Math.sin(ro + 2.2) * r * 0.8, x + Math.cos(ro + 4) * r, y + Math.sin(ro + 4) * r], i % 2 ? C.wallLo : C.steel, C.ink, 5);
  }
  sparks(g, 800, 470, 34, lt, 5, C.ink, 1900, 500);
  // three of them come over the top of it
  for (let i = 0; i < 3; i++) {
    const m: Motion = (q) => {
      const a = q - at - i * 0.05, f = (a + 0.1) / 1.75;
      return {
        x: -330 + a * 1080 + i * 420, y: 1010 - i * 60 - 1180 * f * (1 - f),
        p: { ...act(run(0.42, { long: 1.2 }), [[-0.1, POSE.leap, 10, 0.75], [0.62, { ...POSE.leap, lean: 0.2, head: -0.2, curl: 0.12, aF: [1.9, 0.5], aB: [-0.9, 0.7], lF: [1.25, -0.75], lB: [0.5, -1.2], twist: 0.9, tF: 0.1, tB: 0.6 }, 6, 0.85]], a), air: 0 },
      };
    };
    mover(g, m, t, 520, 1, who(i + 3, RED, { wind: 1 }), now);
  }
  focus(g, 800, 470, 760, 3400, 50, "rgba(74,12,24,0.3)", 8, now * 1.6);
}

/** looking up: the roof comes off, the sunset pours in, the flags open */
function roof(c: Ctx) {
  const { g, lt, t, now } = c;
  sky(g, DUSK, -700, 860);
  stain(g, 800, 760, 325, "#fae9cf", 2, 0, 0, 0.22);
  disc(g, 800, 760, 270, C.note);
  clouds(g, 560, now, 1);
  country(g, 830, 1, now);
  rays(g, 800, 760, 2600, now * 0.03, C.note, 18, 0.6);
  for (let i = 0; i < 5; i++) {
    const x = 150 + i * 325, y = 250 + 90 * hash(i + 2), top = (q: number): [number, number] => [x + 16 * Math.sin(q * 1.7 + i * 2) + 10 * Math.sin(q * BEAT * 9 + i), y + 700 * (1 - glide((q - t + lt - 0.05 - i * 0.09) / 0.7))], [fx, fy] = top(t);
    brush(g, [x - 30, 1100, fx, fy], 16, C.ink, 2);
    flag(g, fx, fy, 340, 200, -1, now, i, { open: settle(lt - 0.45 - i * 0.14, 4.6, 0.62), quick: 0.55, was: past(top, t) });
  }
  // the roof, in sheets: each rattles, lifts at one edge, and is gone; from the middle outward
  for (let j = -2; j < 2; j++)
    for (let i = -3; i < 6; i++) {
      const x = -200 + i * 500, y = -500 + j * 560, k = i * 11 + j * 5, d = Math.hypot(i - 1.5, j + 0.5), a = lt - (0.1 + 0.2 * d + 0.22 * hash(k)), loose = glide((a + 0.22) / 0.22), off = Math.max(0, a), s = 1 / (1 + 1.1 * off + off * off);
      if (y - 1500 * off * off < -2600) continue;
      g.save();
      g.translate(x + 253 + (i - 1.5) * 620 * off * off, y + 283 - 1500 * off * off);
      g.rotate((hash(k + 1) - 0.5) * 6 * off * Math.sqrt(off) + loose * (off ? Math.exp(-6 * off) : 1) * 0.012 * Math.sin(now * 43 + k));
      g.scale(s, s * lerp(1, 0.55 + 0.45 * Math.cos(off * (5 + 3 * hash(k + 2))), Math.min(1, off * 2.5)));
      g.translate(-x - 253, -y - 283);
      poly(g, [x, y, x + 506, y, x + 506, y + 566, x, y + 566], C.roof, C.ink, 9);
      poly(g, [x + 40, y + 40, x + 466, y + 40, x + 466, y + 110, x + 40, y + 110], C.wallLo);
      g.restore();
    }
  const up = (late: number) => punch(t, late);
  crowd(g, -200, 1800, 900, 34, 190, "#b67a80", 9, up, now);
  crowd(g, -200, 1800, 970, 30, 270, "#a65f6b", 7, up, now);
  crowd(g, -200, 1800, 1080, 20, 380, "#9a4556", 8, up, now);
}

const cut = (k: number, draw: (c: Ctx) => void, amt = 0.14, tilt = 0): Shot => ({ at: beat(k), cam: (c) => [800, 460, punchIn(c, amt), tilt], draw });

export const ACT2: Shot[] = [
  { at: 28, cam: (c) => [800, lerp(450, 610, ease(c.u)), lerp(1.04, 1.75, ease(c.u)), 0], draw: theStop },
  { at: 29.4, cam: (c) => [800, 490, 1 + 0.2 * ease(c.u) + 0.12 * ringing(c.lt - 0.78, 11, 7), 0.03], draw: awaken },
  { at: 31.2, cam: (c) => [860, 460, 1.02 + 0.16 * c.u, -0.05], draw: clench },
  { at: 32.2, cam: (c) => [760, lerp(740, 420, glide((c.lt - 0.26) / 0.6)), 1, -0.06], draw: rise },
  { at: 33.2, cam: (c) => [800, 400, 0.96 * punchIn(c), 0.04], draw: bandOn },
  { at: 33.6, cam: (c) => [860, 520, 1.02 * punchIn(c), -0.05], draw: (c) => knotScene(c, c.lt * 2.2, 2, PALE) },
  { at: 34, cam: (c) => [lerp(800, c.tall ? 800 : 530, glide((c.lt - 1.5) / 0.6)), lerp(470, 300, glide((c.lt - 1.5) / 0.6)), 1 + 0.3 * Math.exp(-c.lt * 12) + 0.05 * c.u + 1.4 * Math.pow(seg(c.lt, 1.5, 2), 2.4), 0.06], draw: no },
  cut(0, snap(21, 1), 0.2, 0.03),
  cut(1, two, 0.14, -0.04),
  cut(2, fistUp, 0.2, -0.06),
  cut(3, (c) => knotScene(c, 0.3 + c.lt * 2.2, 4, "#e3b3b1", { body: C.dye, shade: C.dyeD }), 0.14, 0.05),
  cut(4, snap(34, -1), 0.2, -0.03),
  cut(5, getUp, 0.1, 0.06),
  cut(6, snap(47, 1, 1), 0.2, 0.03),
  cut(7, ten, 0.14, -0.03),
  { at: 39.4, draw: tiles },
  { at: 42.8, cam: (c) => [800, 450, 1 + 0.12 * c.u, 0], draw: flareOut },
  { at: 43.65, cam: (c) => [800, 450 + 50 * Math.exp(-c.lt * 5), 1 + 0.5 * Math.exp(-c.lt * 6) + 0.04 * c.u, -0.03], draw: allOfUs },
  { at: 46.2, lean: -0.05, cam: (c) => [c.tall ? 1040 : 800, 474 + 7 * Math.sin(c.lt * TAU * RATE * 2) + 9 * drift(c.lt * 2.2, 5), 1.04 + 0.03 * c.u, -0.04 + 0.01 * drift(c.lt * 1.6, 6)], draw: runners },
  { at: 49.6, cam: (c) => [800, 470, 1.25 - 0.25 * settle(c.lt, 9, 0.8) + 0.03 * c.u, 0.08 - 0.03 * c.u], draw: explode },
  { at: 51.3, cam: (c) => [800, 540 - 90 * ease(c.u), 1.02, 0.03], draw: roof },
];
