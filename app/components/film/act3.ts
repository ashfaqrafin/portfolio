import { flag } from "./cloth";
import { C, DAWN, DUSK, TAU, bez, brush, burst, clamp, coin, disc, dust, ease, flare, focus, hash, hat, lerp, out, poly, rays, ring, seg, shield, sky, speed, stain, tint, upTo, written } from "./draw";
import { type Ctx, type Shot, punch } from "./kit";
import { clouds, country, multitude, outcrop, stone } from "./land";
import { type Pose, act, blink, drift, fall, glide, past, reach, ringing, run, settle, slowed, stance, stride, swell } from "./move";
import { type Look, type Motion, POSE, bust, cheer, crowd, facing, fist, mover, rooted, seated } from "./people";
import { FAR, RED, SLEEVE, bearer, dusk, updraft, veil, wash, who } from "./sets";

/* Scenes 6 to 8: the wall, the tear, getting back up, and the table. The
   page darkens to ink under the hat's shadow, is torn away to bare paper at
   the impact, and comes back thin and pale: morning. */

const DUST = "#efe0d3";

/** the hat comes up over the horizon like a second, darker sun; under it the fists come down */
function hatLooms(c: Ctx) {
  const { g, t, lt, now } = c, up = glide(lt / 1.45), hy = 1330 - 660 * up;
  dusk(c, 700, 380);
  hat(g, 1000, hy, 4.6, -0.08 - 0.05 * (1 - up), now, { ember: 1, col: C.deep });
  const gl = Math.exp(-Math.pow((lt - 1.12) / 0.13, 2)) * 1.5;
  flare(g, 900, hy + 110, 150 * gl, C.rim);
  flare(g, 1090, hy + 96, 150 * gl, C.rim);
  country(g, 700, 1, now);
  // its shadow, laid across them
  poly(g, [480, 700, 1520, 700, 1520 - 2600 * up, 1500, 480 - 2600 * up, 1500], "rgba(42,10,18,0.5)");
  const fists = (late: number) => punch(t, late) * (1 - glide((lt - 0.2 - late * 4) / 0.6)), stir = 1 - 0.75 * up;
  crowd(g, -300, 1900, 860, 34, 170, "#b67a80", 4, fists, now, stir);
  crowd(g, -300, 1900, 940, 30, 250, "#a65f6b", 5, fists, now, stir);
  crowd(g, -300, 1900, 1070, 20, 380, "#9a4556", 6, fists, now, stir);
  wash(g, `rgba(42,10,18,${(0.3 * up).toFixed(3)})`);
}

/** when each slab of the wall is down */
const DOWN = [0.05, 0.07, 0.31, 0.34, 0.6, 0.63, 0.66];
/** the wall comes down in front of them, slab by slab: each falls, strikes, and rings; and the ones beside it feel it */
function shieldsSlam(c: Ctx) {
  const { g, lt } = c;
  dusk(c, 760, 300);
  for (let i = 0; i < 7; i++) {
    const a = lt - DOWN[i], x = 40 + i * 255;
    dust(g, x, 900, 130, a, i, "#ecd3c6", C.thread);
    let rot = 0.016 * ringing(a, 44, 11) * (i % 2 ? 1 : -1);
    if (a > 0) for (const d of DOWN) rot += 0.003 * ringing(lt - d, 52, 13);
    shield(g, x, 900 - 1500 * (1 - fall(a + 0.19, 0.19, 0.011)), 250, 720, { rot, flare: swell((a + 0.03) / 0.36) });
  }
}

/** the two sides, and the ground between them; one step forward */
function standoff(c: Ctx) {
  const { g, t, lt, now } = c, at = t - lt;
  dusk(c, 640, 760);
  poly(g, [1385, 640, 1475, 640, 1475, 330, 1385, 330], "rgba(255,250,240,0.5)", C.ink, 5);
  poly(g, [1389, 640, 1471, 640, 1471, 380, 1389, 380], C.gold);
  hat(g, 1430, 328, 0.85, -0.05 + 0.02 * Math.sin(now * 1.9), now, { col: C.deep });
  // the slabs are held by someone, and those breathe
  for (let i = 8; i >= 0; i--) shield(g, 1090 + i * 56, 672 + (i % 2) * 12 - 2.5 * Math.sin(now * 2.6 + i * 1.9), 62, 200, { flare: i === 0 ? 0.5 + 0.5 * Math.sin(now * 7) : 0 });
  g.save();
  g.beginPath();
  g.rect(-4000, -4000, 9600, 4692); // their coats stop at the ground they stand on
  g.clip();
  crowd(g, -400, 500, 652, 26, 150, "#9a5562", 3, 0, now, 0.4);
  g.restore();
  // they get ready
  for (let i = 0; i < 7; i++) {
    const w = 0.3 + 0.3 * hash(i * 2.3), low: Pose = { ...POSE.stand, lean: 0.22, head: -0.2, aF: [-0.25, 0.75], aB: [0.2, 0.7], ...stance(0.12, -0.14, 0.44), twist: -0.3 };
    mover(g, (q) => ({ x: 40 + i * 76, y: 696 + (i % 2) * 18, p: act({ ...POSE.stand, ...stance(0.12, -0.14, 0.456), curl: 0.02 * Math.sin(q * 3 + i) }, [[at + w, low, 9, 0.8]], q) }), t, 232, 1, who(i + 2, i % 2 ? RED : FAR, { wind: 1 }), now);
  }
  // he takes his: the weight goes onto the far foot, the near one is brought through and set down, and he stands on it
  const H = 256;
  mover(g, (q) => {
    const a = q - at, x = 640 + 80 * glide((a - 0.2) / 0.5), through = (a - 0.21) / 0.36, near = lerp(619, 765, glide(through)), high = 0.463 - 0.014 * glide((a - 0.4) / 0.3);
    const p = act(POSE.stand, [[at + 0.18, { ...POSE.stand, lean: 0.12, head: -0.12, curl: -0.03, aF: [-0.4, 0.6], aB: [0.36, 0.5], twist: -0.5 }, 11, 0.8], [at + 0.5, { ...POSE.stand, lean: 0.03, head: -0.1, curl: -0.04, aF: [0.16, 0.45], aB: [-0.18, 0.42], twist: 0.2 }, 10, 0.6]], q);
    return { x, y: 716, p: { ...p, lF: reach((near - x) / H, high - 0.08 * swell(through)), lB: reach((669 - x) / H, high), tF: undefined, tB: undefined } };
  }, t, H, 1, who(0, RED, { wind: 1 }), now);
  dust(g, 772, 716, 34, lt - 0.56, 3, "#ecd3c6", C.thread);
  // and the wind between them
  speed(g, 380, 520, 1250, 730, 12, "rgba(248,243,234,0.5)", 3, 0.4, now * 900);
  for (const k of [0, 1]) {
    const age = (now * 0.85 + k * 0.5) % 1;
    dust(g, 1040 - 210 * age, 716 + 6 * k, 60 - 16 * k, age, 1 + k, "#ecd3c6", C.thread);
  }
}

/** how fast they go, in strides a second; and when he leaves the ground */
const RATE = 2.45, LONG = 1.25, OFF = 0.26, pace = (h: number) => RATE * stride("run", LONG) * h;
/** how much of the charge has gone by, so long into the shot: it slows down round him as he hangs there */
const charged = (lt: number) => slowed(lt, 0.42, 0.16, 0.13);
/** where he has got to by then */
const ran = (s: number) => 520 + pace(430) * s - 1050 * Math.max(0, s - OFF) ** 2;
/** they go; he leaves the ground, the fist drawn back, and hangs there */
function charge(c: Ctx) {
  const { g, lt } = c, s = charged(lt), now = c.now - lt + s, front = ran(s);
  sky(g, DUSK, -240, 760);
  clouds(g, 560, now, 1);
  country(g, 740, 1, now);
  const air = (n: number, colour: string, seed: number, rush: number, len: number, y0 = c.cy - c.vh * 0.7, y1 = 760) => speed(g, c.cx - c.vw, y0, c.cx + c.vw, y1, n, colour, seed, len, now * rush);
  air(34, C.note, 3, 3400, 0.7);
  air(12, C.ink, 10, 3000, 0.5);
  air(26, C.ink, 5, 1600, 0.6, 770, 1300);
  // the others: each of them at their own stride, never quite level
  const runner = (behind: number, y: number, h: number, id: number, look: Look, gust = false) => {
    const own = RATE * (0.95 + 0.1 * hash(id * 3.1)), ph = (q: number) => q * own + hash(id * 1.7), x = (q: number) => ran(0) + (ran(q) - ran(0)) * (0.9 + 0.05 * hash(id)) - behind;
    if (gust)
      for (let k = 1; k >= 0; k--) {
        const n = Math.floor(ph(s) * 2) - k, age = (ph(s) * 2 - n) / (2 * own);
        dust(g, x(s - age) + 0.1 * h, y, h * 0.17, age * 2, id + n, "#ecd3c6", C.thread);
      }
    mover(g, (q) => ({ x: x(q), y, p: run(ph(q), { back: id % 2, long: LONG, lean: 0.3 + 0.08 * hash(id) }) }), s, h, 1, look, now);
  };
  for (let i = 0; i < 9; i++) runner(1150 - i * 165, 800, 250, i + 50, who(i + 50, FAR, { wind: 1 }));
  for (let i = 0; i < 5; i++) runner(1160 - i * 245, 900, 380, i + 2, who(i + 2, RED, { wind: 1 }), true);
  // him: off the far foot, up, and the arm goes back
  const m: Motion = (q) => {
    const a = q - OFF, ph = 0.213 + RATE * (a < 0 ? q : OFF + (1 - Math.exp(-7 * a)) / 7), up = a > 0 ? 2200 * a - 3600 * a * a : 0;
    return { x: ran(q), y: 900 - up, p: act(run(ph, { long: LONG }), [[OFF - 0.05, POSE.leap, 15, 0.85]], q) };
  };
  if (s > OFF) dust(g, ran(OFF) - 60, 900, 90, (s - OFF) * 2, 9, "#ecd3c6", C.thread);
  for (let i = 0; i < 3; i++) shield(g, 1735 + i * 240, 900, 240, 700, { rot: -0.03 * glide((lt - 0.25) / 0.3) });
  mover(g, m, s, 430, 1, who(0, RED, { wind: 1 }), now);
  const held = glide((lt - 0.5) / 0.14);
  if (held > 0) {
    g.globalAlpha = held;
    focus(g, lerp(front, 1615, 0.6), 480, 380, 3400, 70, "rgba(248,243,234,0.6)", 7, c.now * 0.9);
    g.globalAlpha = 1;
  }
}

/** how far the blow has got, so long after it: there at once, and then hardly moving, for as long as it is looked at */
const struck = (a: number) => 0.12 * settle(a + 0.03, 20, 1) + 0.034 * a;
const CRACKS = Array.from({ length: 6 }, (_, i) => {
  const a = -1.4 + i * 0.55, p = [0, 0];
  for (let j = 1; j <= 5; j++) p.push(Math.cos(a + (hash(i * 4 + j) - 0.5) * 0.9) * j * 74, Math.sin(a + (hash(i * 7 + j) - 0.5) * 0.9) * j * 74);
  return p;
});
/** the blow, `s` seconds into it (they are long ones) */
function impact(c: Ctx, s: number) {
  const { g, now } = c, X = 965, Y = 385, k = 1 + 0.5 * s;
  wash(g, C.paper);
  stain(g, 900, 450, 1000 + 400 * s, "#d98a90", 2, now * 0.12, 24);
  burst(g, X, Y, 500 * k, 2600, 18, C.dye, 2);
  burst(g, X, Y, 285 * k, 730 * k, 14, C.rim, 5, C.ink, 7);
  burst(g, X, Y, 140 * k, 360 * k, 12, C.paper, 8);
  focus(g, X, Y, 520, 3400, 70, "rgba(74,12,24,0.55)", 3, now * 0.05);
  // the wall gives, and it goes through the slab from where he hit it
  const sx = 1205 + 120 * s, rot = 0.07 + 0.32 * s;
  shield(g, sx, 1010, 380, 980, { rot });
  const hx = sx - 190 * Math.cos(rot) + 610 * Math.sin(rot), hy = 1010 - 190 * Math.sin(rot) - 610 * Math.cos(rot);
  for (const p of CRACKS) brush(g, upTo(p, 0.25 + 2.6 * s).map((v, i) => v + (i % 2 ? hy : hx)), 16, C.paper, 1);
  mover(g, (q) => ({ x: 424 + 130 * q, y: 905, p: act(POSE.leap, [[-0.3, { ...POSE.punch, curl: -0.04 }, 14, 0.8]], q) }), s, 760, 1, who(0, RED, { wind: 1 }), now * 0.3);
  for (let i = 0; i < 14; i++) {
    const a = hash(i * 1.9) * TAU, d = 190 + 380 * hash(i + 3) + 900 * s, x = X + Math.cos(a) * d, y = Y + Math.sin(a) * d + 200 * s * s, r = 20 + 34 * hash(i + 5), ro = i + 5 * s * (hash(i + 8) - 0.5), q = (b: number, l: number) => [x + Math.cos(ro + b) * r * l, y + Math.sin(ro + b) * r * l];
    poly(g, [...q(0, 1), ...q(2.13, 0.94), ...q(4, 0.92)], i % 2 ? C.slate : C.slateD, C.ink, 5);
  }
}
/** impact: the drawing itself tears down the middle, and light comes through */
function tear(c: Ctx) {
  const { g, lt, now, v } = c, { W, H } = v, m = g.getTransform(), s = struck(lt);
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  // it holds for a moment; then it goes, and goes on opening, slower and slower
  const rip = settle(lt - 0.1, 2.5, 1), d = W * (0.15 * rip + 0.004 * lt + 0.006 * ringing(lt - 0.1, 24, 5)), seam = W * 0.56, u = H / 900;
  g.bands(seam - d - 30, -10, seam + d + 30, H + 10, [[0, "#ead0ae"], [0.5, C.note], [1, "#ead0ae"]], true);
  rays(g, seam, H / 2, Math.max(W, H) * 1.2, now * 0.04, C.goldD, 22, 0.5);
  const jag = (y: number) => seam + (hash(Math.round(y / (26 * u)) * 0.37) - 0.5) * 60 * u;
  for (const side of [-1, 1]) {
    g.save();
    g.translate(seam + side * d, H / 2);
    g.rotate(side * (0.022 * rip + 0.004 * ringing(lt - 0.1, 17, 4)));
    g.translate(-seam, -H / 2);
    const edge = () => {
      g.beginPath();
      for (let y = -80 * u; y <= H + 80 * u; y += 26 * u) g.lineTo(jag(y), y);
    };
    edge();
    g.lineTo(side < 0 ? -W : W * 2, H + 80 * u);
    g.lineTo(side < 0 ? -W : W * 2, -80 * u);
    g.closePath();
    g.save();
    g.clip();
    g.transform(m.a, m.b, m.c, m.d, m.e, m.f);
    impact(c, s);
    g.restore();
    if (rip > 0) {
      edge();
      g.lineWidth = 8 * u * Math.min(1, rip * 12);
      g.strokeStyle = C.note;
      g.stroke();
    }
    g.restore();
  }
  // scraps of it, turning over as they come down through the light
  for (let k = 0; k < 36; k++) {
    g.save();
    g.globalAlpha = Math.min(1, d / (60 * u)) * (0.5 + 0.5 * hash(k + 3));
    g.translate(seam + (hash(k) - 0.5) * d * 1.8 + 14 * u * Math.sin(lt * 1.3 + k), ((hash(k + 9) * H * 1.2 + lt * u * (18 + 34 * hash(k + 5))) % (H * 1.2)) - H * 0.1);
    g.rotate(hash(k + 1) * 6 + 0.5 * Math.sin(lt * 1.3 + k + 1) + lt * (hash(k + 2) - 0.5) * 0.8);
    g.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(lt * (0.7 + 0.6 * hash(k + 6)) + k)));
    const r = (8 + hash(k + 4) * 22) * u;
    poly(g, [-r, -r * 0.5, r * 0.8, -r * 0.7, r, r * 0.4, -r * 0.6, r * 0.6], C.paper, C.ink, 1.5 * u);
    g.restore();
  }
  g.fillStyle = `rgba(248,243,234,${(0.96 * ease(seg(lt, 3.4, 5.9))).toFixed(3)})`;
  g.fillRect(0, 0, W, H);
  g.restore();
}

const rubbleGround = (c: Ctx, hz: number, a = "#dfc9be", b = "#cbaca6", rock = "#b58b8b") => {
  const { g } = c;
  poly(g, [-4000, hz - 200, 5600, hz - 250, 5600, 5000, -4000, 5000], a);
  poly(g, [-4000, hz, 5600, hz - 20, 5600, 5000, -4000, 5000], b);
  const line = tint(b, C.ink, 0.42);
  for (let i = 0; i < 60; i++) {
    const f = hash(i * 3.3), x = -500 + 2600 * hash(i * 1.9), y = hz - 170 + 520 * f, l = 60 + 200 * f;
    for (let k = 0; k < 4; k++) brush(g, [x + k * 14, y + k * 7, x + l * 0.5 + k * 9, y + k * 7 - 3, x + l + k * 4, y + k * 7 + 2], 1.6 + 1.6 * f, line, 0);
  }
  for (let i = 0; i < 16; i++) {
    const x = -300 + hash(i * 2.3) * 2300, y = hz + 10 + hash(i + 4) * 150, r = 30 + 70 * hash(i + 8);
    stone(g, x, y, r, i, rock);
  }
};
/** on his knees; and he sees the pole */
function rubble(c: Ctx) {
  const { g, t, lt, now } = c, at = t - lt;
  wash(g, DUST);
  rubbleGround(c, 760);
  shield(g, 330, 800, 150, 330, { rot: 1.35 });
  shield(g, 1500, 810, 150, 330, { rot: -1.2 });
  brush(g, [900, 790, 1430, 752], 16, C.ink, 2);
  // what there is of the flag, a corner of it lifting
  const lift = 9 * (0.5 + 0.5 * drift(now * 1.3, 2)) + 5 * Math.sin(now * 3.1);
  poly(g, [1160, 760, 1300, 728 - lift * 0.4, 1450, 705 - lift, 1530, 770 - lift * 0.3, 1290, 806], C.red, C.ink, 8);
  poly(g, [1290, 760, 1450, 730 - lift * 0.8, 1530, 770 - lift * 0.3, 1290, 806], C.redD);
  mover(g, (q) => {
    // out of breath: all of him goes with it
    const a = q - at, b = Math.sin(a * 3.3 - 0.4), p = act(POSE.kneel, [[at + 1.35, { ...POSE.kneel, lean: 0.47, head: 0.24, curl: 0.12 }, 5.5, 0.9], [at + 1.75, { ...POSE.kneel, lean: 0.58, head: 0.22, curl: 0.14, aF: [1.05, 0.2] }, 5, 0.9]], q);
    return { x: 760, y: 800, p: { ...p, lean: p.lean - 0.022 * b, curl: (p.curl ?? 0) - 0.05 * b, head: p.head + 0.03 * Math.sin(a * 3.3 - 1) } };
  }, t, 430, 1, who(0, { body: "#a5616f", shade: "#74303f", band: 1 }, { wind: 0.05 + 0.05 * drift(now, 3) }), now);
  // paper, still coming down
  for (let i = 0; i < 22; i++) {
    const f = (hash(i + 3) + lt * 0.06 * (1 + hash(i + 5))) % 1, s = (8 + 14 * hash(i + 7)) * Math.min(1, f * 14, (1 - f) * 14);
    g.save();
    g.translate(hash(i) * 1900 - 150 + 24 * Math.sin(now * 1.5 + i * 2), 110 + 760 * f);
    g.rotate(hash(i + 1) * 6 + 0.5 * Math.sin(now * 1.5 + i * 2 + 1));
    g.scale(1, 0.3 + 0.7 * Math.abs(Math.cos(now * (0.8 + 0.5 * hash(i + 2)) + i)));
    poly(g, [-s, -s * 0.5, s * 0.8, -s * 0.7, s, s * 0.4, -s * 0.6, s * 0.6], C.paper, C.ink, 2);
    g.restore();
  }
  veil(g, 1 - ease(seg(lt, 0, 1.3)));
}

/** his hand finds the pole: it comes down open, lies on it, and shuts, one finger after another; and takes the weight */
function grip(c: Ctx) {
  const { g, lt, now } = c, down = settle(lt + 0.04, 9.5, 0.86), hit = lt - 0.42, take = glide((lt - 0.62) / 0.6), up = -34 * take;
  wash(g, DUST);
  poly(g, [-4000, 420, 5600, 380, 5600, 5000, -4000, 5000], "#cbaca6");
  const w = (k: number) => 9 * Math.sin(now * 2.7 + k);
  poly(g, [1240, 470 + up, 1900, 384 + up + w(0), 2600, 300, 2600, 900, 2000, 838 + w(1), 1500, 760 + up], C.red, C.ink, 12);
  poly(g, [1400, 620 + up, 2600, 560, 2600, 900, 2000, 838 + w(1), 1500, 760 + up], C.redD);
  if (hit > 0) dust(g, 800, 650, 150, hit, 3, C.paper, "#dfc9be");
  const strain = glide(hit / 0.3) * (0.4 + 0.6 * take), curl = 0.1 + 0.9 * glide((lt - 0.27) / 0.24) + 0.03 * ringing(hit, 20, 8);
  const x = lerp(520, 765, down) + 5 * strain * drift(now * 15, 1), y = lerp(110, 541, down) + up + 5 * strain * drift(now * 17, 2) + 8 * ringing(hit, 26, 9), rot = 0.95 - 0.16 * (1 - down) - 0.04 * take;
  const hand = (part: 1 | 2) => fist(g, x, y, 300, rot, C.skin, C.skinD, { cloth: ["#a5616f", "#74303f"], curl, part, flex: strain });
  hand(1);
  const pole = [-600, 690 + up * 0.4, 800, 590 + up, 2400, 470 + up * 1.4];
  brush(g, pole, 78, C.ink, 2);
  brush(g, pole, 50, "#a9786b", 2);
  hand(2);
  if (hit > 0 && hit < 0.3) {
    g.globalAlpha = 1 - hit / 0.3;
    focus(g, 800, 590, 320, 3400, 50, "rgba(74,12,24,0.45)", 4, hit * 2);
    g.globalAlpha = 1;
  }
}

/** standing, the pole in his hand */
const HOLD: Pose = { lean: -0.04, head: -0.24, aF: [1.75, 0.6], aB: [-0.5, 0.16], lF: [0.42, -0.1], lB: [-0.4, 0], twist: 0.35 };
/** up: he gathers himself, and then it is all legs; the pole comes up off the ground with him, and the flag after it */
function getsUp(c: Ctx) {
  const { g, t, lt, now } = c, at = t - lt, H = 900, FOOT = 850, UP = 0.24, up = settle(lt - UP, 6, 1), u = c.u;
  wash(g, tint(DUST, "#f8efe0", u));
  g.globalAlpha = u;
  rays(g, 2300, 250, 4600, 0.02 * lt, C.gold, 26, 0.5);
  g.globalAlpha = 1;
  rubbleGround(c, 1040, tint("#dfc9be", "#f0dcc4", u), tint("#cbaca6", "#deb9a4", u), tint("#b58b8b", "#b98679", u));
  const m: Motion = (q) => {
    const p = act({ ...POSE.kneel, head: 0.4, aF: [0.8, 0.3] }, [
      [at, { ...POSE.kneel, lean: 0.86, head: 0.12, curl: 0.24, aF: [0.62, 0.35], aB: [-0.2, 0.5], twist: 0.4 }, 12, 1],
      [at + UP, HOLD, 7, 0.68],
    ], q);
    return { x: rooted(FOOT, H, 1, p), y: 1150, p };
  };
  // the colour comes back into him by small steps (each is a set of inks of its own)
  const k = Math.round(24 * clamp(up)) / 24;
  updraft(c, 14, "rgba(248,243,234,0.55)", 5, 2400, 0.4);
  bearer(g, m, t, H, 1, who(0, { body: tint("#a5616f", C.dye, k), shade: tint("#74303f", C.dyeD, k), band: 1 }, { wind: 0.2 + 0.8 * glide((lt - UP) / 0.7) }), now, {
    len: 780, w: 520, fh: 300, seed: 1, quick: 0.6, pole: 26, to: 1210, open: 0.1 + 0.4 * up, tilt: (q) => lerp(-1.16, 0.07, settle(q - at - UP * 0.8, 6.4, 0.78)),
  });
  veil(g, 0.5 * glide((lt - 0.98) / 0.24));
}

const morning = (c: Ctx, hz: number, sx: number, spin: number, sun = 300) => {
  const { g } = c;
  sky(g, DAWN, hz - 1000, hz);
  rays(g, sx, hz - 30, 2600, spin, "#d3a093", 22, 0.45);
  stain(g, sx, hz - 30, sun * 0.96, "#f3d6b4", 2, 0, 0, 0.22);
  disc(g, sx, hz - 30, sun * 0.82, C.note);
  clouds(g, hz - 230, c.now, 0);
  country(g, hz, 0, c.now);
};

/** he stands; the flag opens over him; the sun breaks; behind him the others get up, one by one, until the valley is full of them */
function flagRise(c: Ctx) {
  const { g, t, lt, now } = c, at = t - lt;
  morning(c, 560, 1120, now * 0.05);
  ring(g, 1120, 530, 300 + 2400 * out(seg(lt, 0, 0.9)), 80 * (1 - seg(lt, 0, 0.9)), C.note);
  // the nearest first; it goes back through the valley like wind through grass
  multitude(g, 560, now, (far, late) => settle(lt - 0.5 - 1.2 * far - 0.35 * late, 6.5, 0.75));
  for (let i = 0; i < 12; i++) {
    const foot = 716 + i * 92 + 30 * hash(i), y = 800 + 70 * hash(i * 3.1), h = 190 + (y - 800) * 0.6, from = at + 0.12 + 1.45 * hash(i * 1.7);
    mover(g, (q) => {
      const p = act({ ...POSE.kneel, curl: 0.18 + 0.04 * Math.sin(q * 3 + i) }, [[from, { ...POSE.kneel, lean: 0.86, head: 0.1, curl: 0.26, aF: [0.3, 0.6], aB: [-0.2, 0.5] }, 17, 1], [from + 0.15, cheer(0.62 + 0.38 * Math.sin(q * 4.2 + i * 1.3)), 8, 0.66]], q);
      return { x: rooted(foot, h, 1, p), y, p };
    }, t, h, 1, who(i + 3, i % 2 ? RED : FAR, { wind: 0.9 }), now);
  }
  // him, on the bare rock: the pole through his fist, the flag well clear of his head, his chest going like bellows
  outcrop(g, 40, 780, 752, 0, now);
  bearer(g, (q) => {
    const p = act({ ...HOLD, lean: 0.12, head: 0.06, curl: 0.05, aF: [1.5, 0.75] }, [[at - 0.06, HOLD, 8.5, 0.55]], q), b = Math.sin((q - at) * 5), s = 0.4 + 0.6 * Math.exp(-(q - at) * 0.5);
    return { x: 420, y: 768, p: { ...p, lean: p.lean + 0.014 * b * s, curl: (p.curl ?? 0) - 0.03 * b * s, head: p.head - 0.02 * Math.sin((q - at) * 5 - 0.7) * s } };
  }, t, 500, 1, who(0, RED, { wind: 1 }), now, { len: 330, w: 470, fh: 215, seed: 1, open: settle(lt + 0.03, 5.2, 0.5), quick: 0.5, pole: 12, to: 790 });
}

type Shard = { x: number; y: number; p: number[]; dark: boolean; near: number; k: number };
/** a slab in pieces, standing on (0, 0): they fit together exactly, until they fly; the furthest first */
function pieces(w: number, h: number, nx: number, ny: number, seed: number): Shard[] {
  const at = (i: number, j: number) => [(i / nx - 0.5) * w + (i % nx ? ((hash(seed + i * 7.3 + j * 3.1) - 0.5) * 0.8 * w) / nx : 0), (-j / ny) * h + (j % ny ? ((hash(seed + i * 5.1 + j * 9.7) - 0.5) * 0.8 * h) / ny : 0)], all: Shard[] = [];
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++) {
      const [a, b, c, d] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], k = seed + i * 13.7 + j * 4.3;
      for (const q of hash(k) < 0.5 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]) {
        const x = (q[0][0] + q[1][0] + q[2][0]) / 3, y = (q[0][1] + q[1][1] + q[2][1]) / 3, id = k + all.length;
        all.push({ x, y, p: q.flatMap(([px, py]) => [px - x, py - y]), dark: x > w * 0.08, near: hash(id * 1.9), k: id });
      }
    }
  return all.sort((a, b) => a.near - b.near);
}
const WALL = Array.from({ length: 7 }, (_, i) => pieces(250, 720, 3, 6, i * 41 + 3).map((s) => ({ ...s, x: s.x + 40 + i * 255, y: s.y + 900 }))).flat().sort((a, b) => a.near - b.near);
/** pieces flying from (x, y), `b` seconds after it burst; where each of them is, and how it lies */
function fly(all: Shard[], x: number, y: number, b: number, power: number, draw: (s: Shard, x: number, y: number, p: number[], turn: number) => void) {
  const go = (1 - Math.exp(-3 * b)) / 3 + 0.05 * b;
  for (const s of all) {
    const dx = s.x - x, dy = s.y - y, d = Math.hypot(dx, dy) || 1, v = power * (0.45 + hash(s.k + 2)), turn = go * (hash(s.k + 5) - 0.5) * 11, k = 1 + go * (2.6 * s.near - 0.6), co = Math.cos(turn) * k, si = Math.sin(turn) * k, thin = 1 - Math.min(1, go * 5) * (0.5 - 0.5 * Math.cos(turn * 1.7 + s.k)) * 0.6;
    const px = s.x + ((dx / d) * 0.8 + (hash(s.k + 7) - 0.5) * 0.7) * v * go, py = s.y + ((dy / d) * 0.8 + (hash(s.k + 9) - 0.6) * 0.7) * v * go + 170 * b * b, p: number[] = [];
    for (let i = 0; i < 6; i += 2) p.push(px + (s.p[i] * co - s.p[i + 1] * si) * thin, py + s.p[i] * si + s.p[i + 1] * co);
    draw(s, px, py, p, turn);
  }
}
/** the wall cracks, and goes to pieces, slowly */
function shatter(c: Ctx) {
  const { g, lt, now } = c, b = lt - 0.45, grow = Math.pow(seg(lt, 0, 0.45), 0.8);
  morning(c, 900, 800, now * 0.05, 380);
  if (b < 0)
    for (let i = 0; i < 7; i++) {
      const x = 40 + i * 255 + 7 * grow * drift(now * 21, i);
      shield(g, x, 900 + 3 * grow * drift(now * 19, i + 9), 250, 720);
      for (let k = 0; k < 3; k++) {
        const p = [x + (hash(i + k) - 0.5) * 80, 560];
        for (let j = 1; j <= 5; j++) p.push(p[0] + (hash(i * 3 + k * 5 + j) - 0.5) * 190, 560 + (k - 1) * j * 62 + (hash(i + j) - 0.5) * 50);
        const q = upTo(p, grow * (0.75 + 0.5 * hash(i * 2 + k)));
        if (q.length > 2) brush(g, q, 8 + 9 * grow, C.note, 1);
      }
    }
  else {
    ring(g, 800, 560, 200 + 2600 * out(seg(b, 0, 1.05)), 90 * (1 - seg(b, 0, 1.05)), C.note);
    fly(WALL, 800, 600, b, 1350, (s, x, y, p, turn) => {
      poly(g, p, s.dark ? C.slateD : C.slate, C.ink, 5);
      // a face of it catches the sun as it comes round
      if (s.k % 5 < 0.6) flare(g, x, y, 80 * Math.pow(Math.sin(turn * 1.3 + now * 2.4 + s.k), 6), C.goldHi);
    });
    veil(g, 0.75 * Math.pow(1 - seg(b, 0, 0.35), 1.6), "255,250,240");
  }
}

const GLASS = pieces(240, 610, 2, 6, 9).map((s) => ({ ...s, x: s.x + 1000, y: s.y + 800 }));
/** the tower goes; the gold comes down as light; the hat leaves */
function towerBurst(c: Ctx) {
  const { g, lt, now } = c, a = lt - 0.35;
  morning(c, 800, 420, now * 0.04, 260);
  if (a < 0) {
    const f = seg(lt, 0, 0.33), x = 5 * f * drift(now * 19, 1);
    poly(g, [880 + x, 800, 1120 + x, 800, 1120 + x, 190, 880 + x, 190], "rgba(255,250,240,0.55)", C.ink, 9);
    poly(g, [888 + x, 800, 1112 + x, 800, 1112 + x, 250, 888 + x, 250], C.gold);
    const crack = upTo([930, 190, 1010, 330, 950, 470, 1060, 610, 990, 800], Math.pow(f, 0.7));
    if (crack.length > 2) brush(g, crack.map((v, i) => (i % 2 ? v : v + x)), 5 + 11 * f, C.ink, 2);
    hat(g, 1000 + x, 188 - 9 * f * (1 + drift(now * 14, 4)), 1.5, 0.07 * f * drift(now * 12, 2), now, {});
  } else {
    // what was in it slumps, and runs out over the ground
    const low = glide(a / 0.6), flash = 1 - seg(a, 0.12, 0.5);
    if (low < 1) poly(g, [1000 - 112 - 360 * low, 800, 1000 - 112 + 60 * low, lerp(250, 800, low), 1000 + 112 - 60 * low, lerp(250, 800, low), 1000 + 112 + 360 * low, 800], C.gold);
    if (flash > 0) burst(g, 1000, 480, 200 + 500 * out(seg(a, 0, 0.3)), 400 + 900 * out(seg(a, 0, 0.3)), 14, `rgba(255,250,240,${(0.9 * flash).toFixed(3)})`, 4);
    fly(GLASS, 1000, 560, a, 1500, (_, __, y, p) => y < 1100 && poly(g, p, "rgba(255,250,240,0.7)", C.ink, 4));
    // the gold: up, over, and on the way down it stops being money
    for (let i = 0; i < 90; i++) {
      const ag = a - hash(i) * 0.9;
      if (ag < 0) continue;
      const vx = (hash(i + 3) - 0.5) * 1500, vy = -700 - 800 * hash(i + 7), turn = 0.7 + 0.5 * hash(i + 9), lit = glide((ag - turn + 0.16) / 0.32), y0 = 640 - 260 * hash(i + 11);
      // (light has no weight: it loses its way in the air, and floats)
      const h = Math.min(ag, turn), f = Math.max(0, ag - turn), slow = (1 - Math.exp(-3.6 * f)) / 3.6;
      const x = 1000 + vx * (h + slow) + 26 * lit * Math.sin(now * 1.7 + i), y = y0 + vy * h + 900 * h * h + (vy + 1800 * turn) * slow - 110 * (f - slow);
      if (lit < 1) coin(g, x, y, 22 * (1 - lit), Math.cos(ag * 9 + i));
      if (lit > 0) {
        g.globalAlpha = Math.max(0, 1 - f * 0.55);
        flare(g, x, y, lit * (36 + 18 * Math.sin(now * 5 + i)), C.goldHi);
        g.globalAlpha = 1;
      }
    }
    const hx = 1000 + 430 * a, hy = 179 - 760 * a + 150 * a * a, sc = 1.5 * (1 - a * 0.48);
    if (sc > 0.02) hat(g, hx, hy, sc, 5.2 * a + 0.4 * a * a, now, {});
    flare(g, hx, hy, 150 * Math.exp(-Math.pow((a - 2.1) / 0.15, 2)), C.note);
  }
  const up = (late: number) => 0.5 + 0.5 * Math.sin((now - late * 3) * 5.4);
  crowd(g, -300, 1900, 890, 34, 180, "#bd858a", 4, up, now);
  crowd(g, -300, 1900, 970, 30, 260, "#a65f6b", 5, up, now);
  crowd(g, -300, 1900, 1090, 20, 380, "#9a4556", 6, up, now);
}

// ── the table ──
/** where the ground meets the sky; the table's far edge and its near one; and how many sit at each */
const HZ = 596, TY = 636, TN = 682, FARN = 18, NEARN = 15;
/** how far one of them still has to walk who is there in `x` seconds, in their own heights; and how much of a walk it still is, 1 .. 0 */
const togo = (x: number) => (x > 0 ? (0.84 * x * x) / (x + 0.3) : 0), going = (x: number) => (x > 0 ? (x * x + 0.6 * x) / (x + 0.3) ** 2 : 0);
/** a loaf on the table, its middle at x, `s` times the usual */
function loaf(g: Ctx["g"], x: number, y: number, s: number) {
  g.beginPath();
  g.ellipse(x + 3 * s, y, 31 * s, 5 * s, 0, 0, TAU);
  g.fillStyle = "#dcbfa6";
  g.fill();
  g.beginPath();
  g.ellipse(x, y, 26 * s, 17 * s, 0, Math.PI, 0);
  g.closePath();
  g.fillStyle = C.gold;
  g.fill();
  g.lineWidth = 3.6 * s;
  g.strokeStyle = C.ink;
  g.stroke();
  for (const o of [-13, -2, 9]) brush(g, [x + o * s, y - 5.5 * s, x + (o + 6) * s, y - 12 * s], 2.8 * s, C.ink, 2);
}
/** a cup of something */
function cup(g: Ctx["g"], x: number, y: number) {
  poly(g, [x - 6, y - 13, x + 6, y - 13, x + 5, y, x - 5, y], C.paper, C.ink, 2.6);
  poly(g, [x + 1, y - 12, x + 5, y - 12, x + 4, y - 1, x + 1, y - 1], "#d9b9a4");
}
/** The long table in the morning. Each of them comes to it on foot, those on the far side toward us, those on the near side past us with their backs turned; and sits. `there(i)` is how long ago (or, less than 0, in how long) one of them gets to their place; `bread`, how long the bread has been going round */
function table(c: Ctx, there: (i: number) => number, bread: number) {
  const { g, now } = c;
  morning(c, HZ, 800, now * 0.02, 215);
  const people = Array.from({ length: FARN + NEARN }, (_, i) => {
    const near = i >= FARN, n = near ? i - FARN : i, ago = there(i), way = togo(-ago), away = (near ? -0.15 : 0.17) * way, h = near ? 232 : 206;
    return { i, near, ago, way, away, h, seat: near ? 114 + n * 98 : 86 + n * 84, feet: (near ? TN + 104 : TY + 10) + seated(1) * h };
  }).sort((a, b) => b.away - a.away);
  const down = (near: boolean, part?: 1 | 2) => {
    for (const { i, near: side, ago, way, away, seat, feet, h } of people) {
      // (until they are at the bench, all of them is on our side of it)
      if (side !== near || (part === 1 && way > 0)) continue;
      const s = 1 / (1 + away), H = h * s, own = hash(i * 3.7 + 2), x = 800 + (seat - 800 + (own - 0.5) * 150 * way) * s, y = HZ + (feet - HZ) * s, sit = settle(ago - 0.05, 7.4, 0.82), home = clamp(sit), idle = now * (0.4 + 0.15 * own) + i * 3.3;
      // their hands: at their sides, then on the table; now and then one goes up, to someone further down
      const top = y - seated(sit) * H, wave = near ? 0 : home * glide((Math.sin(now * 0.7 + i * 2.3) - 0.8) * 6), hand = (v: number) => {
        const hx = x + v * lerp(0.112, near ? 0.1 : 0.06, home) * H, hy = lerp(top + 0.05 * H, near ? top : TY - 3, home), u = v > 0 ? wave : 0;
        return [lerp(hx, x + (0.13 + 0.02 * Math.sin(now * 9)) * H, u), lerp(hy, top - 0.5 * H, u)];
      };
      facing(g, x, y, H, who(i + 100, RED), {
        behind: near, part: way > 0 ? undefined : part, now, steps: own - way / 0.66, going: going(-ago), sit, hands: ago > -0.02 ? [...hand(-1), ...hand(1)] : undefined,
        sway: 0.5 * home * drift(idle, i), turn: home * drift(idle * 1.3, i + 40), tilt: 0.09 * home * drift(idle * 1.1, i + 80), breath: 0.5 + 0.5 * Math.sin(now * 1.9 + i),
        blink: blink((now + 5 * own) % (2.7 + 2 * own)), laugh: 0.12 + 0.75 * clamp(1.7 * drift(idle * 0.8, i + 120)),
      });
    }
  };
  brush(g, [1420, TY + 80, 1411, 352], 11, C.ink, 2);
  flag(g, 1411, 352, 200, 120, -1, now, 4, { quick: 0.5 });
  down(false);
  // the table: longer than the picture is wide
  for (const x of [150, 580, 1010, 1440]) brush(g, [x, TN, x, TN + 84], 13, C.ink, 2);
  poly(g, [-160, TY, 1760, TY, 1800, TN, -200, TN], C.paper, C.ink, 5);
  poly(g, [-200, TN, 1800, TN, 1800, TN + 13, -200, TN + 13], "#dcc3ab", C.ink, 5);
  for (let i = 0; i < 26; i++) {
    const x = 40 + i * 60 + 24 * hash(i), y = TY + 9 + 30 * hash(i * 2.3);
    brush(g, [x, y, x + 60 + 60 * hash(i + 4), y + 0.5], 1.5, "#d9bfa8", 0);
  }
  for (let i = 0; i < 17; i++) cup(g, 128 + i * 84 + 8 * hash(i * 1.3), TY + 16 + 3 * hash(i));
  // the bread, handed down it from the end: the first loaf goes furthest
  for (let k = 0; k < 11; k++) {
    const f = settle(bread - k * 0.13, 3.4 + 0.14 * k, 1);
    if (f > 0) loaf(g, lerp(1640, 164 + k * 127, f), TY + 34 - 3 * swell(f), 1.12);
  }
  // the bench, over their legs and under their coats
  const by = TN + 108;
  down(true, 1);
  for (const x of [120, 460, 800, 1140, 1480]) brush(g, [x, by, x, by + 88], 12, C.ink, 2);
  poly(g, [-200, by, 1800, by, 1800, by + 17, -200, by + 17], C.paper, C.ink, 5);
  poly(g, [-200, by + 11, 1800, by + 11, 1800, by + 17, -200, by + 17], "#dcc3ab");
  down(true, 2);
}
const arrive = (c: Ctx) => table(c, (i) => c.lt - 1.15 - 1.35 * hash(i * 2.7 + 5), c.lt - 1.7);

/** a loaf goes from one hand to another */
function bread(c: Ctx) {
  const { g, lt, now } = c, x = 590 + 190 * glide(lt / 0.46) + 235 * glide((lt - 0.48) / 0.5), y = 520 + 9 * swell((lt - 0.36) / 0.34);
  wash(g, "#f3e1ca");
  rays(g, 800, 1400, 3000, now * 0.03, "#c98f86", 18, 0.6);
  poly(g, [-4000, 720, 5600, 720, 5600, 5000, -4000, 5000], C.paper, C.ink, 9);
  // the one who has it brings it, and lets go; the other reaches in, and takes the weight
  const gone = glide((lt - 0.54) / 0.42), come = 1 - glide((lt + 0.02) / 0.42);
  fist(g, lerp(x, 780, seg(lt, 0.48, 0.5)) - 300 - 300 * gone, y + 4 + 16 * gone, 210, 0.04 * gone, "#f3dccb", "#d9b3a2", { cloth: SLEEVE, curl: 0.72 - 0.5 * glide((lt - 0.44) / 0.16), flex: gone });
  fist(g, x + 300 + 340 * come, y + 20 + 26 * come, 210, Math.PI - 0.06 * come, "#cda394", "#a8786c", { cloth: ["#b5687a", C.thread], curl: 0.2 + 0.52 * glide((lt - 0.34) / 0.16), flex: 1 - come });
  // a loaf: flat where it sat, scored across the top
  const at = (p: number[]) => p.map((v, i) => v + (i % 2 ? y - 520 : x));
  const crust = [...bez(-270, 575, -300, 440, -170, 392, 0, 388, 12), ...bez(0, 388, 170, 392, 300, 440, 270, 575, 12), ...bez(270, 575, 250, 632, -250, 632, -270, 575, 12)];
  poly(g, at(crust), "#dcb47c", C.ink, 9);
  poly(g, at([...bez(-276, 545, -140, 590, 140, 590, 276, 545, 12), ...bez(270, 575, 250, 632, -250, 632, -270, 575, 12)]), "#b9875a");
  for (const dx of [-150, -50, 50, 150]) {
    const cut = at(bez(dx - 34, 500, dx - 44, 456, dx + 6, 424, dx + 30, 414, 8));
    brush(g, cut, 34, C.ink, 0);
    brush(g, cut, 23, C.goldHi, 0);
  }
}
/** two of them, laughing; one brings a hand down on the table */
function laugh(c: Ctx) {
  const { g, lt, now } = c, SLAP = 0.5, slap = lt - SLAP;
  wash(g, "#efd9c0");
  rays(g, 800, 300, 2600, now * 0.03, "#c98f86", 18, 0.6);
  for (const [x, h, id, ph] of [[530, 900, 3, 0], [1090, 860, 8, 1.3]] as const) {
    // it comes in fits: the shoulders shake with it, the head goes back, and forward again
    const fit = 0.5 + 0.5 * Math.sin(now * 27 + ph), roll = Math.sin(now * 4.2 + ph), side = x < 800 ? -1 : 1, y = 832 - 13 * fit - 8 * roll;
    const raise = glide((lt + 0.1) / 0.32), hit = Math.pow(seg(lt, SLAP - 0.13, SLAP), 2), right = side < 0 ? [x + 0.13 * h, 800 - 6 * fit] : [x + lerp(lerp(0.17, 0.2, raise), 0.17, hit) * h, lerp(y - lerp(0.36, 0.47, raise) * h, 794, hit) - 14 * swell(slap / 0.2)];
    bust(g, x, y, h, who(id, RED), { now, sway: -side * 0.35 + 0.28 * roll, tip: 0.06 * roll, tilt: side * -0.05 + 0.08 * Math.sin(now * 4.2 + ph - 0.6), turn: -side * 0.35, laugh: 0.86 + 0.14 * fit, breath: fit, hands: [x - 0.13 * h, 800 - 6 * fit, ...right] });
    // little strokes thrown off the head, on the side away from the other
    const hx = x - side * 8 * roll, hy = y - h * 0.4;
    for (let k = 0; k < 3; k++) {
      const a = -0.95 + k * 0.42, r0 = h * (0.12 + 0.012 * fit), r1 = h * (0.15 + 0.03 * fit);
      if (side < 0 || slap > 0.05) brush(g, [hx + side * Math.cos(a) * r0, hy + Math.sin(a) * r0, hx + side * Math.cos(a) * r1, hy + Math.sin(a) * r1], 12 * (side < 0 ? 1 : glide((slap - 0.05) / 0.1)), C.ink, 1);
    }
  }
  poly(g, [-4000, 800, 5600, 800, 5600, 5000, -4000, 5000], C.paper, C.ink, 10);
  if (slap > 0 && slap < 0.3) for (let k = 0; k < 5; k++) {
    const a = -1.75 + k * 0.38, r = 70 + 120 * out(slap / 0.3), l = 60 * (1 - slap / 0.3);
    brush(g, [1236 + Math.cos(a) * r, 796 + Math.sin(a) * r, 1236 + Math.cos(a) * (r + l), 796 + Math.sin(a) * (r + l)], 12 * (1 - slap / 0.3), C.ink, 1);
  }
  // (the bread jumps, the nearest of it highest)
  for (const [bx, up] of [[330, 7], [800, 15], [1390, 24]]) {
    g.beginPath();
    g.ellipse(bx, 800 - up * swell((slap - 0.01) / 0.24), 120, 70, 0, Math.PI, 0);
    g.closePath();
    g.fillStyle = C.gold;
    g.fill();
    g.lineWidth = 9;
    g.strokeStyle = C.ink;
    g.stroke();
  }
}
/** the child is in a lighter cloth */
const KID = "#e0b4b2", KIDD = "#b97f86";
/** a child on someone's shoulders, facing us with the sun behind: ankles held, one hand on the grown-up's head, the other waving a flag */
function kid(c: Ctx) {
  const { g, t, lt, now } = c, u = 640, x = 800, by = 1130, H = 1.06 * u, h = 0.86 * u;
  morning(c, 800, 800, now * 0.03, 340);
  // the table, a little way behind them
  for (let n = 0; n < 14; n++) if (n < 5 || n > 8) bust(g, -60 + n * 130, 818, 300, who(n + 100, { body: C.far, shade: C.redD, band: 1 }), { now, arms: false, sway: 0.8 * drift(now * 0.5 + n, n), turn: drift(now * 0.6 + n, n + 9), laugh: 0.5 });
  poly(g, [-4000, 800, 5600, 800, 5600, 828, -4000, 828], C.paper, C.ink, 6);
  // the two of them move as one: the grown-up bounces, the child follows a beat late, and the flag after the child's arm
  const pose = (q: number) => {
    const a = q - t + lt, bob = Math.sin(a * 6.2) * 0.012 * u, late = Math.sin(a * 6.2 - 1) * 0.012 * u, sway = Math.sin(a * 3.1), ax = x + sway * 0.014 * u, seat = by - 0.524 * H + bob, sh = seat - 0.3 * H, kx = ax + Math.sin(a * 3.1 - 0.6) * 0.012 * u, ks = sh - 0.045 * H + late, wave = Math.sin(a * 7.4), fx = kx - 0.17 * h + 0.045 * u * wave, fy = ks - 0.53 * h + 0.012 * u * Math.cos(a * 14.8), tilt = 0.09 - 0.2 * Math.sin(a * 7.4 - 0.7);
    return { a, bob, sway, ax, sh, kx, ks, fx, fy, tx: fx - Math.sin(tilt) * 0.4 * u, ty: fy - Math.cos(tilt) * 0.3 * u, tilt };
  };
  const { a, bob, sway, ax, sh, kx, ks, fx, fy, tx, ty, tilt } = pose(t);
  brush(g, [fx + Math.sin(tilt) * 0.08 * u, fy + 0.07 * u, tx, ty], Math.max(5, 0.011 * u), C.ink, 2);
  flag(g, tx, ty, 0.36 * u, 0.2 * u, -1, now, 3, { quick: 1.4, was: past((q) => { const k = pose(q); return [k.tx, k.ty]; }, t) });
  // (it sits on the shoulders, behind the grown-up's head)
  poly(g, [kx - 0.094 * h, ks - 0.02 * h, kx + 0.094 * h, ks - 0.02 * h, ax + 0.1 * H, sh + 0.05 * H, ax - 0.1 * H, sh + 0.05 * H], KIDD, C.ink, 4);
  bust(g, kx, ks, h, { body: KID, shade: KIDD, hair: 3, seed: 5, band: 1 }, { sway: sway * 0.6, tilt: 0.05 * Math.sin(a * 3.1 - 1), now, laugh: 0.85 + 0.15 * Math.sin(a * 9), hands: [fx, fy, ax + 0.045 * u, sh - 0.165 * H] });
  facing(g, ax, by + bob, H, who(4, RED, { hair: 0 }), { sway: sway * 0.4, now, laugh: 0.6, turn: 0.3 * Math.sin(a * 2.2), hands: [ax - 0.075 * H, sh + 0.13 * H, ax + 0.075 * H, sh + 0.13 * H] });
  // its legs, over the shoulders and down the chest, with a hand round each ankle
  for (const s of [-1, 1]) {
    const p = [ax + s * 0.066 * H, sh - 0.008 * H, ax + s * 0.077 * H, sh + 0.03 * H, ax + s * 0.076 * H, sh + 0.09 * H, ax + s * 0.072 * H + Math.sin(a * 6.2 + s) * 0.006 * u, sh + 0.15 * H];
    // (the knee is toward us, and round)
    disc(g, p[0], p[1], 0.031 * H, C.ink);
    brush(g, p, 0.062 * H, C.ink, 2);
    disc(g, p[0], p[1], 0.026 * H, KID);
    brush(g, p, 0.052 * H, KID, 2);
    brush(g, p.map((v, i) => (i % 2 ? v : v - 0.012 * H)), 0.02 * H, KIDD, 0);
    const bx = p[6], y0 = p[7];
    poly(g, [bx - 0.03 * H, y0 - 0.006 * H, bx + 0.03 * H, y0 - 0.006 * H, bx + 0.034 * H + s * 0.008 * H, y0 + 0.036 * H, bx - 0.034 * H + s * 0.008 * H, y0 + 0.036 * H], C.hair, C.ink, H * 0.005);
    poly(g, [bx - 0.036 * H, y0 - 0.045 * H, bx + 0.036 * H, y0 - 0.048 * H, bx + 0.038 * H, y0 - 0.014 * H, bx - 0.034 * H, y0 - 0.01 * H], C.skin, C.ink, H * 0.005);
    for (const f of [-0.014, 0.002, 0.018]) brush(g, [bx + f * H, y0 - 0.044 * H, bx + f * H, y0 - 0.014 * H], H * 0.004, C.ink, 2);
  }
}

/** everyone, at one table; and the words, set the way the site's own headline is: a line in type, and the answer to it written after by hand and sewn under */
function last(c: Ctx) {
  const { g, lt, v } = c;
  table(c, () => 20, 20);
  // (the letters are always cut at one size, and the lot of them scaled to what the camera sees)
  const size = 100, y2 = c.tall ? size * 1.3 : -size * 0.02;
  const type = `400 ${size}px ${v.fonts.display}`, hand = `700 ${size * 1.24}px ${v.fonts.hand}`;
  g.font = type;
  const w1 = g.measureText("Not a ladder.").width;
  g.font = hand;
  const w2 = g.measureText("A table.").width, gap = size * 0.34;
  // on one line where there's room for it, on two where there isn't
  const x1 = c.tall ? -w1 / 2 : -(w1 + gap + w2) / 2, x2 = c.tall ? -w2 / 2 : x1 + w1 + gap, k = Math.min(1.04, c.vw * (c.tall ? 0.001 : 0.00072));
  g.save();
  g.translate(c.cx, c.cy - c.vh * (c.tall ? 0.3 : 0.27));
  g.scale(k, k);
  written(g, "Not a ladder.", x1, 0, type, size, ease(seg(lt, 0.3, 1.5)), C.ink);
  written(g, "A table.", x2, y2, hand, size * 1.24, ease(seg(lt, 2.5, 3.3)), C.red, { rot: -0.05, sewn: seg(lt, 3.4, 4.2), thread: C.thread });
  written(g, "\u2014 Ashfaq", x2 - size * (c.tall ? 0 : 0.35), y2 + size * 1.06, `600 ${size * 0.62}px ${v.fonts.hand}`, size * 0.62, ease(seg(lt, 4.8, 5.8)), C.ink);
  g.restore();
}

export const ACT3: Shot[] = [
  { at: 54, cam: (c) => [c.tall ? 940 : 800, 470, 1.02 + 0.05 * c.u, 0.03], draw: hatLooms },
  { at: 55.6, cam: (c) => [800, 480, 1.04 + 0.02 * c.u, 0.04], draw: shieldsSlam },
  { at: 56.4, cam: (c) => [c.tall ? 900 : 800, 540, 1.14 + 0.06 * ease(c.u), 0], draw: standoff },
  { at: 57.2, lean: -0.06, cam: (c) => [ran(charged(c.lt)) + (c.tall ? 60 : -130), 480, 1.04 + 0.3 * glide((c.lt - 0.38) / 0.42), -0.07], draw: charge },
  { at: 58, cam: () => [800, 450, 1, 0.05], draw: tear },
  { at: 64, cam: (c) => [800, 580, 1 + 0.2 * ease(c.u), 0], draw: rubble },
  { at: 66.4, cam: (c) => [800, 520, 1.04 + 0.12 * ease(c.u), 0.05], draw: grip },
  { at: 67.6, cam: (c) => [720, lerp(700, 420, glide((c.lt - 0.14) / 1.02)), 1, -0.04], draw: getsUp },
  { at: 68.8, cam: (c) => [c.tall ? 520 : 780, 440 - 20 * c.u, 1.35 - 0.35 * settle(c.lt, 7, 1) + 0.03 * c.u, -0.05], draw: flagRise },
  { at: 71.5, cam: (c) => [800, 520, 1.1 - 0.06 * c.u, 0.03], draw: shatter },
  { at: 73.2, cam: (c) => [c.tall ? 1000 : 900, 480 - 60 * ease(c.u), 1.04, -0.03], draw: towerBurst },
  { at: 76, cam: (c) => [800, lerp(330, 560, ease(c.u)), lerp(1.3, 1.14, ease(c.u)), 0], draw: arrive },
  { at: 79.5, cam: (c) => [800, 500, 1.04 + 0.04 * c.u, -0.03], draw: bread },
  { at: 80.47, cam: (c) => [800, 520, 1.02 + 0.04 * c.u, 0.03], draw: laugh },
  { at: 81.43, cam: (c) => [800, 470, 1 + 0.05 * c.u, -0.02], draw: kid },
  { at: 82.4, cam: (c) => [800, c.tall ? 560 : 520, (c.tall ? 1.55 : 1.32) - 0.14 * ease(c.u), 0], draw: last },
];
