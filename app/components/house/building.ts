import { Alive } from "./alive";
import { chair, furnish, LOOKS, type Setting } from "./furnish";
import { Kit } from "./kit";
import { ROOM, SLAB, WALL, type Plan } from "./plan";

/* The house round the rooms: a brick house with a tiled roof, cut open along the
   street so the rooms show, and the bit of garden it stands in. It's built from
   the plan alone, so it fits any number of rooms: the main part is roofed over,
   dormers and all, and where the plan leaves a lower wing there's a terrace on
   it, and a tree behind. Down the side a spring comes over some rocks into a
   pool, and runs off the edge of the ground. */

const D = ROOM.d;
const PITCH = ROOM.w + WALL;
/** the band under the eaves, with the name on it */
const FRIEZE = 0.62;
/** how far the roof comes out over the walls, and how high its ridge is over the eaves */
const OVER = 0.34;
const RISE = 1.72;
const RUN = D / 2 + OVER;
const SLOPE = Math.atan2(RISE, RUN);
/** room over the eaves for the roof and the chimney */
export const ROOFTOP = FRIEZE - SLAB + RISE + 0.95;

type P3 = [number, number, number];
/** something on its own, so it can move: washing on the line, a tail, a weathervane, a boat */
export type Hung = { x: number; y: number; z: number; kit: Kit; pace: number; as: "cloth" | "tail" | "vane" | "boat" };
export type House = {
  kit: Kit;
  /** everything that grows */
  green: Kit;
  shadows: Kit;
  chair: Kit;
  hung: Hung[];
  /** the water, the smoke, the leaves coming down, the birds */
  alive: Alive;
  /** where the name goes: the middle of it, and the most room it has */
  sign: { x: number; y: number; z: number; w: number; h: number };
  /** the points that have to be in the picture, and the ones that only should be where there's room */
  reach: P3[];
  loose: P3[];
};

export function raise(plan: Plan, settings: Setting[], tall: boolean): House {
  const k = new Kit();
  const s = new Kit();
  const g = new Kit();
  k.tall = g.tall = plan.height + ROOFTOP;
  const right = plan.width / 2;
  const levels = plan.rows.length;
  const leftOf = (row: number) => right - (plan.rows[row] ?? 0) * PITCH - WALL;
  const hung: Hung[] = [];
  const alive = new Alive();
  const main = leftOf(levels - 1);
  const top = levels * (ROOM.h + SLAB);

  // the garden first: everything else stands on it
  const land = garden(k, g, s, plan, main, alive, hung);

  plan.rows.forEach((n, r) => {
    const left = leftOf(r);
    const y = r * (ROOM.h + SLAB) + SLAB;
    for (let i = 0; i <= n; i++) {
      const x = left + WALL / 2 + i * PITCH;
      const out = i === 0 || i === n;
      k.box(x, y, 0, WALL, ROOM.h, D + 0.02, "dusk", { cloth: "brick", skip: i === 0 ? "udrf" : i === n ? "udlf" : "udlrf", ink: 0.9 });
      // sawn through: solid, as a wall is in a drawing
      k.quad([[x - WALL / 2, y, D / 2 + 0.012], [x + WALL / 2, y, D / 2 + 0.012], [x + WALL / 2, y + ROOM.h, D / 2 + 0.012], [x - WALL / 2, y + ROOM.h, D / 2 + 0.012]], out ? "clay" : "dusk", { cloth: "brick", ink: 0.7 });
    }
    k.box((left + right) / 2, y, -D / 2 - 0.09, right - left, ROOM.h, 0.14, "dusk", { cloth: "brick", skip: "udf", ink: 0.6 });
    // stone at the corner, long and short
    for (let i = 0; i < 7; i++) {
      const long = i % 2 === 0;
      const h = ROOM.h / 7;
      k.box(right + 0.012, y + i * h + 0.012, D / 2 - (long ? 0.26 : 0.17), 0.05, h - 0.024, long ? 0.54 : 0.36, "page", { ink: 0.7 });
    }
    if (r > 0) for (const z of [-0.95, 0.5]) window(k, g, right, y + 0.85, z);
  });
  frontDoor(k, g, s, right, SLAB);
  // rain comes down somewhere
  k.cyl(right + 0.09, 0.1, -D / 2 + 0.12, 0.05, top + 0.1, "clay", { ink: 0.8, seg: 8 });
  for (let r = 1; r <= levels; r++) k.cyl(right + 0.09, r * (ROOM.h + SLAB) - 1.1, -D / 2 + 0.12, 0.07, 0.07, "wine", { ink: 0.6, seg: 8 });

  // the floors: a course of pale stone, with the rooms' names on it
  for (let r = 0; r < levels; r++) {
    const left = leftOf(Math.max(0, r - 1));
    const y = r * (ROOM.h + SLAB);
    k.box((left + right) / 2, y, 0, right - left + 0.12, SLAB, D + 0.22, "page", { side: "page", skip: "ud", cloth: "ashlar" });
    k.box((left + right) / 2, y + SLAB - 0.05, 0, right - left + 0.2, 0.05, D + 0.3, "note", { ink: 0.6, skip: "ud" });
    if (r === 0) continue;
    // over the wing it's open to the sky
    const to = leftOf(r);
    if (to - left < 0.5) continue;
    k.quad([[left - 0.06, y + SLAB, D / 2 + 0.11], [to, y + SLAB, D / 2 + 0.11], [to, y + SLAB, -D / 2 - 0.11], [left - 0.06, y + SLAB, -D / 2 - 0.11]], "blush", { cloth: "tiles", ink: 0.8 });
    terrace(k, s, left, to, y + SLAB, hung, r % 2 === 0);
  }

  // the rooms
  plan.cells.forEach((c, i) => {
    k.room = i;
    k.reseed(i * 31 + 7);
    const kind = settings[i];
    k.at(c.x, c.y, 0, () => furnish(k, kind, tall));
    k.room = -1;
    if (kind === "to-let") {
      shadow(s, c.x + 0.35, c.y, -0.2, 1.0, 0.5);
      shadow(s, c.x - 0.98, c.y, -0.95, 1.0, 1.1);
    } else {
      shadow(s, c.x + LOOKS[kind].desk, c.y, -1.12, 2.5, 1.25);
      shadow(s, c.x + LOOKS[kind].desk + 0.05, c.y, -0.42, 0.9, 0.85);
      shadow(s, c.x + 1.5, c.y, -0.9, 1.2, 1.5);
      shadow(s, c.x - 1.35, c.y, 0.55, 1.4, 1.5);
    }
  });

  const eaves = top + FRIEZE;
  k.box((main + right) / 2, top, 0, right - main + 0.12, FRIEZE, D + 0.22, "page", { skip: "ud" });
  k.box((main + right) / 2, top, 0, right - main + 0.2, 0.06, D + 0.3, "note", { ink: 0.7 });
  hung.push(roof(k, main, right, eaves, plan.rows[levels - 1], alive));
  ivy(k, g, right, main > -right + 0.5 ? plan.rows.filter((n) => n === plan.rows[0]).length : levels, levels);
  hung.push(cat(k, main + 0.75, eaves + RISE + 0.06, 0.06));

  const seat = new Kit();
  chair(seat);
  const ridge = eaves + RISE;
  // round the chimney, and out over the garden
  for (const [i, size] of [0.44, 0.38, 0.33].entries()) alive.bird([(main + right) / 2 - 1.2 + i * 0.5, ridge + 0.85 + i * 0.3, -1.5], right * 0.95 + i * 0.7, 3.2, 0.1 + i * 0.045, size);
  for (const [x, y, w, seed] of [[-right - 0.2, ridge - 0.9, 3.4, 0.15], [right + 1.6, ridge - 2.2, 2.7, 0.62]] as const) alive.card("cloud", [x, y, -7], w, w * 0.42, seed);
  const reach: P3[] = [
    [main - OVER, ridge, 0], [right + OVER, ridge, 0], [right - 1.5, ridge + 1.05, -0.3],
    [main - OVER, eaves, RUN], [right + OVER, eaves, -RUN], [right + OVER, eaves, RUN],
    ...land.reach,
  ];
  return { kit: k, green: g, shadows: s, chair: seat, hung, alive, reach, loose: land.loose, sign: { x: (main + right) / 2, y: top + FRIEZE / 2 + 0.03, z: D / 2 + 0.125, w: (right - main) * 0.62, h: FRIEZE * 0.7 } };
}

// ── the garden ──────────────────────────────────────────────────────────────
function garden(k: Kit, g: Kit, s: Kit, plan: Plan, main: number, alive: Alive, hung: Hung[]) {
  const hw = plan.width / 2;
  k.reseed(5);
  // a piece of ground with no straight edges
  const [gx, gz, gc] = [hw + 3.0, D / 2 + 1.7, -0.75];
  const edge: [number, number][] = [];
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2;
    const [c, n] = [Math.cos(a), Math.sin(a)];
    const q = (Math.abs(c) ** 5 + Math.abs(n) ** 5) ** (-1 / 5);
    const wob = 1 + Math.sin(a * 3 + 1) * 0.022 + k.rnd(-0.016, 0.016);
    edge.push([c * q * gx * wob + gc, n * q * gz * wob - 0.15]);
  }
  k.at(0, -0.24, 0, () => k.cut(edge, 0.24, "page", { edge: "dusk", cloth: "grass" }), 0, -Math.PI / 2);
  // flags along the front, where people come in, and round to the door
  const flag = (x: number, z: number, w: number, d: number) => {
    const j = () => k.rnd(-0.05, 0.05);
    k.quad([[x - w / 2 + j(), 0.012, z + d / 2 + j()], [x + w / 2 + j(), 0.012, z + d / 2 + j()], [x + w / 2 + j(), 0.012, z - d / 2 + j()], [x - w / 2 + j(), 0.012, z - d / 2 + j()]], "paper", { ink: 0.8 });
  };
  for (let x = -hw + 0.5; x < hw + 0.9; x += 1.02) flag(x, D / 2 + 0.55, k.rnd(0.82, 0.94), k.rnd(0.6, 0.7));
  for (const [x, z] of [[hw + 1.1, 1.25], [hw + 1.15, 0.5]]) flag(x, z, 0.85, 0.66);
  shadow(s, 0, 0.004, D / 2 + 0.35, plan.width + 0.6, 0.9);
  shadow(s, hw + 0.7, 0.004, -0.4, 1.9, D + 0.6);

  // tufts, thickest at the edge
  for (let i = 0; i < 70; i++) {
    const a = k.rnd(0, Math.PI * 2);
    const [c, n] = [Math.cos(a), Math.sin(a)];
    const q = (Math.abs(c) ** 5 + Math.abs(n) ** 5) ** (-1 / 5) * k.rnd(0.86, 0.97);
    const [x, z] = [c * q * gx + gc, -(n * q * gz - 0.15)];
    if (Math.abs(x) < hw + 0.15 && Math.abs(z) < D / 2 + 0.95) continue;
    if (x < -hw - 0.3 && z > -1.4) continue; // the pool, and the brook
    for (const lean of [-0.09, -0.02, 0.07]) k.line([x + lean * 0.4, 0, z], [x + lean, k.rnd(0.12, 0.26), z], 0.9);
  }

  // a tree: behind the terrace when there's a wing, at the side when there isn't
  const wing = main > -hw + 0.5;
  const [tx, tz] = wing ? [-hw + 1.35, -D / 2 - 1.0] : [-hw - 0.7, -D / 2 - 1.05];
  const crown = wing ? plan.rows.filter((n) => n === plan.rows[0]).length * (ROOM.h + SLAB) + 4.0 : Math.min(plan.height * 0.85, 6.4);
  tree(k, g, tx, tz, crown, wing ? 1.95 : 1.5);
  shadow(s, tx + 0.4, 0.004, tz + 0.5, 2.2, 1.5);
  for (let i = 0; i < 16; i++) alive.leaf([tx + k.rnd(-1.9, 1.3), crown - k.rnd(0.4, 2.2), k.rnd(D / 2 + 0.3, D / 2 + 1.3)], (a, b) => k.rnd(a, b));

  // bushes against the wall, and at the corner by the door
  bush(g, hw + 0.55, -1.5, 0.46);
  bush(g, hw + 1.05, -1.75, 0.6);
  // where the ground stops, straight in front of some x
  const front = (x: number) => {
    let z = -Infinity;
    edge.forEach(([x0, y0], i) => {
      const [x1, y1] = edge[(i + 1) % edge.length];
      if (Math.min(x0, x1) <= x && x <= Math.max(x0, x1) && x0 !== x1) z = Math.max(z, -(y0 + ((x - x0) / (x1 - x0)) * (y1 - y0)));
    });
    return z;
  };
  const lip = spring(k, g, s, -hw - 1.95, front, alive, hung);

  lamppost(k, hw + 1.62, D / 2 + 0.75);
  shadow(s, hw + 1.8, 0.004, D / 2 + 0.75, 1, 0.6);
  k.at(hw + 0.42, 0, -0.62, () => bicycle(k), 1.42, 0, -0.06);

  const reach: P3[] = [[gx + 0.2, -0.24, gz - 0.7], [gx * 0.82, -0.24, gz + 0.15], [gx + 0.2, 0, -1.2], [-hw - 0.2, -0.24, gz], [-hw, plan.height * 0.5, D / 2]];
  const loose: P3[] = [[-gx + gc, 0, gz - 0.6], [-gx + gc, 0, -1], [lip.x, lip.y - 1.9, lip.z], [tx - (wing ? 1.2 : 1.5), crown * 0.8, tz]];
  if (wing) reach.push([tx, crown + 0.3, tz]);
  return { reach, loose };
}

/** a spring over some rocks, the pool under it, and the brook running off the front of the ground; gives back where it leaves */
function spring(k: Kit, g: Kit, s: Kit, x: number, front: (x: number) => number, alive: Alive, hung: Hung[]) {
  k.reseed(41);
  // flat stones, one on another
  const slab = (cx: number, cz: number, w: number, d: number, y: number, h: number, t: "page" | "paper" | "blush") => {
    const n = 11;
    const pts = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + 0.3;
      const [c, m] = [Math.cos(a), Math.sin(a)];
      const q = (Math.abs(c) ** 3 + Math.abs(m) ** 3) ** (-1 / 3) * k.rnd(0.93, 1.04);
      return [(c * q * w) / 2, (m * q * d) / 2] as [number, number];
    });
    k.at(cx, y, cz, () => k.cut(pts, h, t, { edge: "dusk", ink: 0.95 }), k.rnd(-0.05, 0.05), -Math.PI / 2);
  };
  slab(x + 0.02, -0.72, 2.05, 1.52, 0, 0.36, "page");
  slab(x - 0.05, -0.76, 1.9, 1.5, 0.36, 0.34, "blush");
  slab(x + 0.04, -0.75, 1.78, 1.44, 0.7, 0.38, "page");
  slab(x - 0.04, -0.98, 1.6, 1.12, 1.08, 0.34, "blush");
  slab(x + 0.05, -1.02, 1.46, 1.06, 1.42, 0.3, "page");
  slab(x, -1.05, 1.3, 1.02, 1.72, 0.36, "paper");
  shadow(s, x + 0.7, 0.006, -0.4, 1.4, 1.7);

  // over the top, on to a ledge, and down
  const arc = (from: P3, to: P3, out: number, n: number): P3[] => Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t * t, from[2] + (to[2] - from[2]) * t + out * Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.5) * (1 - t * 0.4)];
  });
  alive.run("brook", [[x - 0.1, 2.095, -1.4], [x + 0.02, 2.095, -1.0], [x, 2.095, -0.52]], [0.3, 0.42, 0.5], 1);
  alive.run("fall", arc([x, 2.095, -0.52], [x, 1.1, -0.36], 0.06, 9), 0.52, 2);
  alive.run("brook", [[x, 1.098, -0.4], [x + 0.02, 1.098, -0.02]], [0.56, 0.6], 4);
  alive.run("fall", arc([x + 0.02, 1.098, -0.02], [x + 0.02, 0.05, 0.16], 0.08, 10), [0.6, 0.6, 0.6, 0.61, 0.62, 0.63, 0.64, 0.65, 0.66, 0.68, 0.7], 6);
  alive.spray([x, 1.12, -0.28], 7, 0.24, 0.7, (a, b) => k.rnd(a, b));
  alive.spray([x + 0.02, 0.06, 0.26], 14, 0.34, 1.05, (a, b) => k.rnd(a, b));

  // the pool, with stones round it
  const [px, pz, rx, rz] = [x + 0.02, 0.78, 0.98, 0.72];
  const shore = Array.from({ length: 30 }, (_, i): P3 => {
    const a = (i / 30) * Math.PI * 2;
    const r = 1 + Math.sin(a * 3 + 0.6) * 0.06 + Math.sin(a * 5) * 0.03;
    return [px + Math.cos(a) * rx * r, 0.016, pz + Math.sin(a) * rz * r];
  });
  alive.pool(shore, [x + 0.02, 0.016, 0.22]);
  k.path(shore.map(([a, b, c]) => [a, b + 0.004, c]), 1.3, true);
  const stone = (sx: number, sz: number, r: number) =>
    k.at(sx, -0.02, sz, () => k.lathe(0, 0, 0, [[r * 0.92, 0], [r, r * 0.34], [r * 0.74, r * 0.8], [r * 0.3, r * 0.98], [0, r]], k.rnd() > 0.5 ? "page" : "blush", { seg: 7, flat: k.rnd(0.65, 0.9), ink: 0.9 }), k.rnd(0, 3));
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2;
    // open at the back, where the water comes in, and at the front, where it goes out
    if (Math.sin(a) < -0.62 || Math.abs(a - Math.PI * 0.56) < 0.36) continue;
    if (i % 2 === 0 || k.rnd() > 0.6) stone(px + Math.cos(a) * (rx + 0.13), pz + Math.sin(a) * (rz + 0.12), k.rnd(0.1, 0.21));
  }

  // the brook, and off the edge
  const bx = x - 0.22;
  const out = front(bx);
  const run: P3[] = [[x - 0.08, 0.02, pz + rz * 0.86], [x - 0.02, 0.02, 1.95], [x - 0.22, 0.02, 2.5], [bx, 0.02, out + 0.01]];
  const wide = [0.5, 0.4, 0.46, 0.56];
  // rounded off, so it doesn't turn corners
  const bend = (t: number, f: (i: number) => number) => {
    const u = t * (run.length - 1);
    const i = Math.min(run.length - 2, Math.floor(u));
    const v = u - i;
    const [a, b, c, d] = [f(Math.max(0, i - 1)), f(i), f(i + 1), f(Math.min(run.length - 1, i + 2))];
    return b + 0.5 * v * (c - a + v * (2 * a - 5 * b + 4 * c - d + v * (3 * (b - c) + d - a)));
  };
  const steps = Array.from({ length: 13 }, (_, i) => i / 12);
  alive.run("brook", steps.map((t): P3 => [bend(t, (i) => run[i][0]), 0.02, bend(t, (i) => run[i][2])]), steps.map((t) => bend(t, (i) => wide[i])), 8);
  for (const [t, d, r] of [[0.2, 0.34, 0.13], [0.42, -0.36, 0.16], [0.62, 0.38, 0.12], [0.8, -0.42, 0.18], [0.93, 0.42, 0.14]]) stone(bend(t, (i) => run[i][0]) + d, bend(t, (i) => run[i][2]), r);
  alive.run("spill", arc([bx, 0.02, out], [bx, -2.2, out + 0.28], 0.1, 12), [0.56, 0.56, 0.56, 0.56, 0.57, 0.58, 0.6, 0.62, 0.64, 0.67, 0.7, 0.73, 0.76], 9);

  // what likes it damp
  leaves(g, x + 0.62, 2.12, -1.15, 0.3, "dusk");
  leaves(g, x + 0.36, 2.2, -1.35, 0.34, "clay");
  leaves(g, x - 0.55, 2.1, -1.2, 0.3, "clay");
  leaves(g, x - 0.82, 1.1, -0.42, 0.22, "dusk", true);
  leaves(g, x + 0.78, 1.12, -0.42, 0.24, "clay", true);
  leaves(g, x - 0.92, 0.75, -0.2, 0.2, "clay", true);
  bush(g, x - 1.15, -0.75, 0.44);
  for (const [dx, dz] of [[-0.95, 1.22], [-0.86, 1.34], [0.86, 1.32], [-1.0, 0.5]])
    for (let i = 0; i < 4; i++) {
      const h = k.rnd(0.34, 0.66);
      const lean = k.rnd(-0.12, 0.12);
      k.line([x + dx + i * 0.05, 0, dz], [x + dx + i * 0.05 + lean, h, dz], 1);
      if (i % 2) k.cyl(x + dx + i * 0.05 + lean, h - 0.02, dz, 0.022, 0.13, "wine", { ink: 0.5, seg: 6 });
    }

  // a paper boat
  const boat = new Kit();
  boat.cut([[-0.13, 0.06], [0.13, 0.06], [0, 0.36]], 0.012, "note", { ink: 1 });
  for (const d of [-1, 1]) boat.quad([[-0.17, 0, 0.012], [0.17, 0, 0.012], [0.32, 0.15, d * 0.07], [-0.32, 0.15, d * 0.07]], d > 0 ? "note" : "page", { ink: 1 });
  hung.push({ x: x - 0.3, y: 0.02, z: 0.86, kit: boat, pace: 1, as: "boat" });
  return { x: bx, y: 0, z: out };
}

/** a ball of leaves: a few make a bush, a lot make a tree */
function leaves(g: Kit, x: number, y: number, z: number, r: number, t: "dusk" | "clay" | "rose" | "thread", small = false) {
  const n = 8;
  g.lathe(x, y - r, z, Array.from({ length: n + 1 }, (_, i) => [Math.sin((i / n) * Math.PI) * r, r - Math.cos((i / n) * Math.PI) * r] as [number, number]), t, { seg: 16, soft: true, ink: 0, leafy: small ? "small" : true });
}
function bush(g: Kit, x: number, z: number, r: number) {
  for (const [dx, dy, dz, q, t] of [[-0.55, 0.5, -0.1, 0.72, "dusk"], [0.5, 0.45, -0.2, 0.7, "clay"], [0, 0.78, 0, 0.85, "dusk"], [0.1, 0.4, 0.5, 0.62, "clay"]] as const) leaves(g, x + dx * r, dy * r, z + dz * r, q * r * 1.12, t);
}
function tree(k: Kit, g: Kit, x: number, z: number, h: number, w: number) {
  const fork = h - w * 1.75;
  k.lathe(x, 0, z, [[0.3, 0], [0.2, 0.22], [0.155, 0.8], [0.13, fork]], "clay", { seg: 10, soft: true, ink: 0.7, cloth: "boards" });
  for (const [dx, dy, dz] of [[-0.62, 1.05, 0.1], [0.58, 1.15, 0.15], [0.05, 1.5, -0.2], [-0.2, 0.8, 0.4]]) {
    const to: P3 = [x + dx * w, fork + dy * w * 0.75, z + dz * w];
    for (const o of [-0.035, 0, 0.035]) k.line([x + o, fork - 0.25, z + 0.06], [to[0] + o * 0.4, to[1], to[2]], 1.6);
  }
  const N = 30;
  for (let i = 0; i < N; i++) {
    // spread evenly over an egg, the lower ones further out
    const v = 1 - (i + 0.5) / (N / 2);
    const a = i * 2.39996;
    const out = Math.sqrt(1 - v * v);
    leaves(g, x + Math.cos(a) * out * w * 0.78, h - w * 0.95 + v * w * 0.82, z + Math.sin(a) * out * w * 0.5, w * k.rnd(0.36, 0.5), v < -0.35 ? "clay" : v > 0.45 ? "rose" : "dusk");
  }
}

/** up the back corner of the house, thinning as it climbs; and some hanging over the front from `top` storeys up, the terrace or the eaves: every floor between has a room's name on it */
function ivy(k: Kit, g: Kit, right: number, top: number, levels: number) {
  k.reseed(23);
  const high = Math.min(2, levels) * (ROOM.h + SLAB) - 0.3;
  for (const [z0, sway, tall] of [[-1.35, 0.16, high], [-1.05, 0.3, high * 0.66], [-1.55, 0.1, high * 0.84]]) {
    let last: P3 = [right + 0.03, 0.05, z0];
    for (let i = 1; i <= 18; i++) {
      const t = i / 18;
      const p: P3 = [right + 0.03, 0.05 + tall * t, z0 + Math.sin(t * 5 + z0 * 7) * sway * t + t * 0.18];
      k.line(last, p, 1.4);
      last = p;
      leaves(g, right - 0.04, p[1] + k.rnd(-0.08, 0.08), p[2] + k.rnd(-0.12, 0.12), (0.4 - t * 0.16) * k.rnd(0.85, 1.15), i % 3 === 0 ? "clay" : i % 3 === 1 ? "dusk" : "thread", true);
    }
  }
  const x0 = -right;
  const y0 = top * (ROOM.h + SLAB) + SLAB - 0.04;
  for (const [dx, drop] of [[0, 1.7], [0.18, 1.05], [0.42, 0.55], [0.7, 0.2], [0.98, 0.1]]) {
    k.thread([x0 + dx, y0, D / 2 + 0.13], [x0 + dx + 0.04, y0 - drop, D / 2 + 0.13], 0, 1, 4);
    for (let y = 0; y < drop; y += 0.17) leaves(g, x0 + dx + k.rnd(-0.05, 0.05), y0 - y, D / 2 + 0.04, (0.25 - 0.11 * (y / drop)) * k.rnd(0.85, 1.15), k.rnd() > 0.5 ? "clay" : "dusk", true);
  }
}

/** a patch of hatching on a floor */
function shadow(s: Kit, x: number, y: number, z: number, w: number, d: number, lift = 0.006) {
  const u = y + lift;
  s.quad([[x - w / 2, u, z + d / 2], [x + w / 2, u, z + d / 2], [x + w / 2, u, z - d / 2], [x - w / 2, u, z - d / 2]], "ink", { inner: true, ink: 0 });
}

/** a sash window in the end wall: shutters either side, and something growing on the sill */
function window(k: Kit, g: Kit, x: number, y: number, z: number) {
  k.at(x, y, z, () => {
    k.box(0, 0, 0.02, 0.74, 1.36, 0.07, "note");
    k.quad([[-0.29, 0.09, 0.06], [0.29, 0.09, 0.06], [0.29, 1.27, 0.06], [-0.29, 1.27, 0.06]], "rose", { cloth: "glass", ink: 0.8 });
    k.line([0, 0.09, 0.065], [0, 1.27, 0.065], 1.2);
    k.line([-0.29, 0.7, 0.065], [0.29, 0.7, 0.065], 1.5);
    k.box(0, -0.07, 0.08, 0.9, 0.07, 0.2, "note");
    k.box(0, 1.36, 0.03, 0.86, 0.14, 0.1, "page", { ink: 0.8 });
    for (const d of [-1, 1]) {
      k.box(d * 0.53, 0.02, 0.03, 0.27, 1.32, 0.05, "thread", { ink: 0.8 });
      for (let i = 1; i < 11; i++) k.line([d * 0.53 - 0.1, 0.02 + i * 0.12, 0.057], [d * 0.53 + 0.1, 0.02 + i * 0.12, 0.057], 0.5);
    }
    k.box(0, 0, 0.15, 0.72, 0.17, 0.17, "clay", { ink: 0.8, front: "boards" });
  }, Math.PI / 2);
  g.at(x, y, z, () => {
    for (let i = 0; i < 6; i++) leaves(g, -0.29 + i * 0.116, 0.23 + (i % 2) * 0.05, 0.16, 0.12, i % 3 === 1 ? "rose" : "clay");
  }, Math.PI / 2);
}

/** the way in, round the side: steps, a door with a light over it, a little roof */
function frontDoor(k: Kit, g: Kit, s: Kit, x: number, y: number) {
  k.at(x, 0, 0.62, () => {
    for (let i = 0; i < 3; i++) k.box(0, i * (y / 3), 0.28 - i * 0.02 + (2 - i) * 0.13, 1.25, y / 3, 0.56 + (2 - i) * 0.26, "paper", { side: "page", top: "note", ink: 0.8 });
    k.box(0, y, 0.02, 1.06, 2.36, 0.08, "note", { ink: 0.9 });
    k.box(0, y, 0.05, 0.84, 1.86, 0.07, "thread", { ink: 0.9 });
    for (const [px, py, w, h] of [[-0.19, 0.18, 0.27, 0.5], [0.19, 0.18, 0.27, 0.5], [-0.19, 0.84, 0.27, 0.84], [0.19, 0.84, 0.27, 0.84]]) k.box(px, y + py, 0.085, w, h, 0.02, "thread", { ink: 0.7 });
    k.quad([[-0.4, y + 1.95, 0.065], [0.4, y + 1.95, 0.065], [0.4, y + 2.26, 0.065], [-0.4, y + 2.26, 0.065]], "rose", { cloth: "glass", ink: 0.8 });
    for (const t of [-0.13, 0.13]) k.line([t, y + 1.95, 0.07], [t, y + 2.26, 0.07], 0.9);
    k.lathe(0.32, y + 0.86, 0.13, [[0, 0], [0.032, 0.01], [0.035, 0.045], [0, 0.06]], "note", { ink: 0.7, seg: 10 });
    // the hood, on brackets
    k.at(0, y + 2.42, 0.02, () => k.box(0, 0, 0.36, 1.42, 0.07, 0.78, "wine", { cloth: "slates", ink: 0.9 }), 0, 0.3);
    for (const d of [-0.56, 0.56]) k.path([[d, y + 1.95, 0.05], [d, y + 2.1, 0.32], [d, y + 2.27, 0.6]], 2);
    // someone keeps bay trees
    for (const d of [-0.86, 0.86]) {
      k.box(d, 0, 0.3, 0.32, 0.34, 0.32, "clay", { ink: 0.8 });
      k.cyl(d, 0.34, 0.3, 0.02, 0.42, "ink", { ink: 0.5, seg: 6 });
    }
  }, Math.PI / 2);
  g.at(x, 0, 0.62, () => [-0.86, 0.86].forEach((d) => leaves(g, d, 0.98, 0.3, 0.32, "dusk")), Math.PI / 2);
  shadow(s, x + 0.9, 0.006, 0.62, 1.1, 1.6);
}

function terrace(k: Kit, s: Kit, left: number, right: number, y: number, hung: Hung[], garden: boolean) {
  const front = D / 2 + 0.02;
  const back = -D / 2 - 0.02;
  const l = left + 0.02;
  // a railing round the open sides
  for (const h of [0.44, 0.78]) {
    k.line([l, y + h, front], [right, y + h, front], h > 0.5 ? 2 : 1.2);
    k.line([l, y + h, front], [l, y + h, back], h > 0.5 ? 2 : 1.2);
    k.line([l, y + h, back], [right, y + h, back], h > 0.5 ? 1.6 : 1);
  }
  for (let x = l; x < right; x += 0.42) k.line([x, y, front], [x, y + 0.78, front], 1.1);
  for (let z = front; z > back; z -= 0.42) k.line([l, y, z], [l, y + 0.78, z], 1);
  if (garden) return beds(k, s, left, right, y);
  // the washing: a line from a pole to the wall of the storey above
  const pole = l + 0.42;
  const high = y + 2.5;
  const z = -0.95;
  k.cyl(pole, y, z, 0.035, 2.62, "ink", { ink: 0.7, seg: 8 });
  k.box(pole, y, z, 0.3, 0.09, 0.3, "clay", { ink: 0.8 });
  const run = right - pole;
  k.thread([pole, high, z], [right, high + 0.05, z], 0.14, 1.1, 14);
  const at = (t: number) => high + 0.05 * t - 0.14 * 4 * t * (1 - t);
  const washing: [number, (g: Kit) => void][] = [
    [0.2, (g) => g.cut([[-0.2, -0.78], [0.2, -0.78], [0.21, -0.3], [0.4, -0.42], [0.46, -0.24], [0.2, 0], [0.08, 0], [0, -0.07], [-0.08, 0], [-0.2, 0], [-0.46, -0.24], [-0.4, -0.42], [-0.21, -0.3]], 0.015, "note")],
    [0.47, (g) => g.cut([[-0.22, 0], [0.22, 0], [0.26, -1.02], [0.06, -1.02], [0, -0.4], [-0.06, -1.02], [-0.26, -1.02]], 0.015, "clay", { cloth: "pinstripe" })],
    [0.74, (g) => g.quad([[-0.3, -0.62, 0], [0.3, -0.62, 0], [0.3, 0, 0], [-0.3, 0, 0]], "rose", { cloth: "gingham" })],
  ];
  washing.forEach(([t, draw], i) => {
    const kit = new Kit();
    draw(kit);
    for (const x of [-0.14, 0.14]) kit.box(x, -0.045, 0.01, 0.03, 0.09, 0.03, "ink", { ink: 0 });
    hung.push({ x: pole + run * t, y: at(t), z, kit, pace: 0.8 + i * 0.17, as: "cloth" });
  });
  // a table under an umbrella
  const cx = left + (right - left) * 0.52;
  shadow(s, cx + 0.1, y, 0.62, 2.1, 1.7);
  k.lathe(cx, y, 0.6, [[0, 0], [0.2, 0], [0.18, 0.05], [0.03, 0.08], [0.03, 0.62], [0.4, 0.64], [0.4, 0.69], [0, 0.69]], "note", { seg: 22 });
  k.cyl(cx, y + 0.69, 0.6, 0.022, 1.12, "ink", { ink: 0.6, seg: 8 });
  k.lathe(cx, y + 1.6, 0.6, [[0.98, 0], [0.98, 0.05], [0.03, 0.42], [0.02, 0.5], [0, 0.5]], "thread", { cloth: "stripes", seg: 26 });
  for (const [dx, a] of [[-0.85, 1.35], [0.85, -1.5]] as const)
    k.at(cx + dx, y, 0.66, () => {
      k.box(0, 0.36, 0, 0.42, 0.045, 0.42, "clay", { ink: 0.8 });
      k.at(0, 0.4, 0.2, () => k.box(0, 0, 0, 0.42, 0.44, 0.04, "clay", { ink: 0.8, cloth: "stripes" }), 0, -0.2);
      for (const [x, zz] of [[-0.18, -0.18], [0.18, -0.18], [0.18, 0.18], [-0.18, 0.18]]) k.line([x, 0.36, zz], [x, 0, zz], 1.6);
    }, a);
  // pots along the rail
  for (const [x, zz, h] of [[left + 0.45, 1.25, 0.5], [right - 0.4, 1.2, 0.72], [right - 0.42, -0.3, 0.6]]) {
    k.box(x, y, zz, 0.36, 0.3, 0.36, "wine", { top: "ink", ink: 0.8 });
    k.lathe(x, y + 0.3, zz, [[0.06, 0], [h * 0.36, h * 0.22], [h * 0.38, h * 0.5], [h * 0.22, h * 0.85], [0, h]], "clay", { cloth: "dots", seg: 14, soft: true, ink: 0.7 });
  }
}

/** the other kind of terrace: things growing, and a bench to look at them from */
function beds(k: Kit, s: Kit, left: number, right: number, y: number) {
  const mid = (left + right) / 2;
  for (const [x, z, w] of [[mid - 0.55, -1.15, 2.5], [mid - 0.2, 0.95, 1.9]]) {
    shadow(s, x, y, z + 0.1, w + 0.5, 1);
    k.box(x, y, z, w, 0.32, 0.56, "clay", { top: "ink", front: "boards" });
    for (let i = 0; i < w / 0.27; i++) {
      const px = x - w / 2 + 0.17 + i * 0.27;
      const h = k.rnd(0.3, 0.72);
      k.line([px, y + 0.32, z], [px + k.rnd(-0.06, 0.06), y + 0.32 + h, z], 1.2);
      k.lathe(px, y + 0.3 + h, z, [[0, -0.03], [0.1, 0.05], [0.085, 0.14], [0, 0.18]], i % 3 ? "clay" : "rose", { seg: 9, soft: true, ink: 0.6 });
    }
  }
  k.box(right - 0.75, y + 0.4, -0.35, 0.44, 0.06, 1.3, "page", { ink: 0.9 });
  for (const z of [-0.88, 0.18]) k.box(right - 0.75, y, z, 0.38, 0.4, 0.07, "ink", { ink: 0.7 });
  shadow(s, right - 0.8, y, -0.35, 0.9, 1.6);
  k.lathe(left + 0.55, y, 0.15, [[0.13, 0], [0.15, 0.22], [0.15, 0.24], [0, 0.24]], "dusk", { seg: 14, ink: 0.9 });
  k.line([left + 0.69, y + 0.08, 0.15], [left + 0.92, y + 0.3, 0.15], 2.4);
  k.ring(left + 0.43, y + 0.17, 0.15, 0.09, 1.4, "front", 12);
}

function roof(k: Kit, left: number, right: number, y: number, bays: number, alive: Alive): Hung {
  const mid = (left + right) / 2;
  const w = right - left + OVER * 2;
  const long = Math.hypot(RISE, RUN);
  // the gable walls, brick up to the ridge
  for (const [x, d] of [[right, 1], [left, -1]] as const) {
    k.at(x, y, 0, () => {
      k.cut([[-D / 2 - 0.1, 0], [D / 2 + 0.1, 0], [0, RISE * ((D / 2 + 0.1) / RUN)]], 0.02, "dusk", { cloth: "brick", ink: 0.8 });
      k.cut(Array.from({ length: 18 }, (_, i) => [Math.cos((i / 9) * Math.PI) * 0.34, 0.62 + Math.sin((i / 9) * Math.PI) * 0.34] as [number, number]), 0.06, "note", { ink: 0.9 });
      k.cut(Array.from({ length: 18 }, (_, i) => [Math.cos((i / 9) * Math.PI) * 0.25, 0.62 + Math.sin((i / 9) * Math.PI) * 0.25] as [number, number]), 0.075, "rose", { cloth: "glass", ink: 0.8 });
      k.line([-0.25, 0.62, 0.08], [0.25, 0.62, 0.08], 1.1);
      k.line([0, 0.37, 0.08], [0, 0.87, 0.08], 1.1);
    }, (d * Math.PI) / 2);
  }
  // two slopes of tile, a board along each edge, and the ridge
  k.at(mid, y, RUN, () => k.box(0, 0, -long / 2, w, 0.09, long, "thread", { cloth: "slates", side: "note" }), 0, SLOPE);
  k.at(mid, y, -RUN, () => k.box(0, 0, long / 2, w, 0.09, long, "wine", { cloth: "slates", side: "note" }), 0, -SLOPE);
  for (const x of [left - OVER, right + OVER]) {
    k.at(x, y, RUN, () => k.box(0, -0.1, -long / 2, 0.06, 0.22, long + 0.05, "note", { ink: 0.8 }), 0, SLOPE);
    k.at(x, y, -RUN, () => k.box(0, -0.1, long / 2, 0.06, 0.22, long + 0.05, "note", { ink: 0.8 }), 0, -SLOPE);
  }
  for (let x = left - OVER + 0.02; x < right + OVER - 0.1; x += 0.42) k.at(Math.min(x, right + OVER - 0.42), y + RISE + 0.03, 0, () => k.at(0, 0, 0, () => k.cyl(0, 0, 0, 0.085, 0.42, "wine", { ink: 0.6, seg: 10 }), 0, 0, -Math.PI / 2));
  // the gutter
  k.box(mid, y - 0.05, RUN + 0.05, w, 0.09, 0.1, "clay", { ink: 0.9 });
  k.box(mid, y - 0.05, -RUN - 0.05, w, 0.09, 0.1, "clay", { ink: 0.6 });

  // a dormer over each room, or one in the middle of a narrow house
  for (let i = 0; i < bays; i++) dormer(k, left + WALL + i * PITCH + ROOM.w / 2, y);

  // the chimney, through the ridge between the last two dormers
  const cx = bays > 1 ? right - WALL - PITCH + 0.05 : right - 0.75;
  const cz = -0.3;
  k.box(cx, y + RISE - 0.5, cz, 0.62, 1.12, 0.5, "dusk", { cloth: "brick", side: "clay" });
  k.box(cx, y + RISE + 0.62, cz, 0.74, 0.1, 0.62, "page");
  for (const [dx, h] of [[-0.16, 0.26], [0.16, 0.2]]) k.lathe(cx + dx, y + RISE + 0.72, cz, [[0.1, 0], [0.075, h - 0.05], [0.09, h - 0.05], [0.09, h], [0, h]], "clay", { ink: 0.8, seg: 12 });
  alive.card("smoke", [cx + 0.02, y + RISE + 0.93, cz], 1.1, 1.5, 0.3);

  // a needle for a weathervane, and its thread
  const vx = left - OVER + 0.34;
  k.cyl(vx, y + RISE + 0.1, 0, 0.018, 0.72, "ink", { ink: 0.6, seg: 6 });
  const kit = new Kit();
  kit.line([-0.42, 0, 0], [0.5, 0.03, 0], 2.4);
  kit.ring(-0.47, 0, 0, 0.05, 1.3, "front", 10);
  kit.thread([-0.5, 0, 0], [-0.24, -0.2, 0], 0.14, 1, 8);
  return { x: vx, y: y + RISE + 0.64, z: 0, kit, pace: 1, as: "vane" };
}

function dormer(k: Kit, x: number, y: number) {
  const at = (z: number) => y + (RUN - z) * Math.tan(SLOPE);
  const front = 1.28;
  const [w, h, up] = [0.98, 0.86, 0.42];
  const foot = at(front) - 0.02;
  // back to where the slope is as high as its walls, and its ridge back to where the slope is as high as that
  const deep = (h + 0.08) / Math.tan(SLOPE);
  const ridge = (h + up) / Math.tan(SLOPE);
  k.box(x, foot, front - deep / 2, w, h, deep, "note", { side: "page", skip: "udb" });
  k.box(x, foot + 0.12, front + 0.02, 0.62, 0.66, 0.05, "note", { ink: 0.8 });
  k.quad([[x - 0.26, foot + 0.17, front + 0.05], [x + 0.26, foot + 0.17, front + 0.05], [x + 0.26, foot + 0.73, front + 0.05], [x - 0.26, foot + 0.73, front + 0.05]], "rose", { cloth: "glass", ink: 0.8 });
  k.line([x, foot + 0.17, front + 0.055], [x, foot + 0.73, front + 0.055], 1.2);
  k.line([x - 0.26, foot + 0.45, front + 0.055], [x + 0.26, foot + 0.45, front + 0.055], 1.2);
  k.box(x, foot + 0.05, front + 0.06, 0.78, 0.06, 0.14, "note", { ink: 0.8 });
  const e = foot + h;
  const o = 0.13;
  const z = front + 0.12;
  k.at(x, e, front, () => k.cut([[-w / 2, 0], [w / 2, 0], [0, up]], 0.02, "note", { ink: 0.8 }));
  for (const d of [-1, 1]) {
    const lip: P3 = [x + d * (w / 2 + o), e - o * (up / (w / 2)), z];
    const top: P3 = [x, e + up + 0.03, z];
    const lipBack: P3 = [lip[0], lip[1], front - deep + 0.1];
    const topBack: P3 = [x, top[1], front - ridge];
    k.quad(d > 0 ? [lip, lipBack, topBack, top] : [lipBack, lip, top, topBack], "thread", { cloth: "slates", ink: 1 });
    k.path([[lip[0], lip[1] - 0.07, z], [x, top[1] - 0.08, z]], 1.6);
    k.line(lip, [lip[0], lip[1] - 0.07, z], 1);
  }
}

/** someone else who lives here, watching the birds */
function cat(k: Kit, x: number, y: number, z: number): Hung {
  k.at(x, y - 0.04, z - 0.05, () => {
    k.cut([[-0.11, 0], [0.17, 0], [0.21, 0.08], [0.17, 0.23], [0.07, 0.34], [0.05, 0.4], [0.07, 0.52], [0.01, 0.475], [-0.07, 0.475], [-0.13, 0.52], [-0.14, 0.4], [-0.11, 0.32], [-0.1, 0.18]], 0.13, "ink", { edge: "night", ink: 0.9 });
    for (const dx of [-0.085, -0.005]) k.box(dx, 0.405, 0.135, 0.026, 0.02, 0.006, "note", { ink: 0 });
  }, 0.35);
  const kit = new Kit();
  kit.cut([[-0.03, 0], [0.03, 0], [0.045, -0.2], [0.1, -0.33], [0.07, -0.37], [0.0, -0.24]], 0.035, "ink", { ink: 0.8 });
  return { x: x + 0.17, y, z: z + 0.1, kit, pace: 0.55, as: "tail" };
}

function lamppost(k: Kit, x: number, z: number) {
  k.lathe(x, 0, z, [[0, 0], [0.16, 0], [0.16, 0.09], [0.09, 0.16], [0.07, 0.34], [0.04, 0.4], [0.035, 2.7], [0.07, 2.74], [0.07, 2.78]], "ink", { ink: 0.8, seg: 14 });
  k.lathe(x, 2.78, z, [[0.09, 0], [0.17, 0.36], [0.17, 0.38], [0.04, 0.52], [0.02, 0.6], [0, 0.6]], "note", { seg: 6, ink: 1.1 });
}

function bicycle(k: Kit) {
  const R = 0.34;
  for (const x of [-0.52, 0.52]) {
    k.ring(x, R, 0, R, 2.1, "front", 24);
    k.ring(x, R, 0, R * 0.9, 0.7, "front", 22);
    for (let i = 0; i < 7; i++) k.line([x, R, 0], [x + Math.cos(i * 0.9) * R * 0.9, R + Math.sin(i * 0.9) * R * 0.9, 0], 0.45);
  }
  const seat: [number, number, number] = [-0.2, 0.86, 0];
  const pedal: [number, number, number] = [-0.08, 0.3, 0];
  const head: [number, number, number] = [0.36, 0.84, 0];
  k.path([[-0.52, R, 0], pedal, head, [-0.17, 0.78, 0], [-0.52, R, 0]], 2);
  k.line(pedal, seat, 2);
  k.path([[0.52, R, 0], [0.35, 0.88, 0], [0.33, 1.0, 0]], 2);
  k.path([[0.33, 1.0, -0.22], [0.33, 1.0, 0.22], [0.22, 0.98, 0.25]], 2);
  k.box(-0.22, 0.86, 0, 0.26, 0.05, 0.12, "thread", { ink: 0.9 });
  k.ring(-0.08, 0.3, 0.03, 0.09, 1.3, "front", 14);
  k.box(0.5, 0.82, 0, 0.26, 0.2, 0.3, "page", { cloth: "windowpane" });
}
