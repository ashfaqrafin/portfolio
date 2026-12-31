import assert from "node:assert/strict";
import { test } from "node:test";
import { along, bezier, distance, makePath, overQuad, type View } from "../app/components/house/flight.ts";
import { fold, HOMES } from "../app/components/house/homepage.ts";
import { planHouse, ROOM, storeys } from "../app/components/house/plan.ts";
import { ROOMS } from "../lib/projects/rooms.ts";
import { refusal } from "../scripts/sites.mjs";

test("house: every project gets a room, whatever their number", () => {
  assert.deepEqual(storeys(2, 4), [2]);
  assert.deepEqual(storeys(5, 4), [3, 2]);
  assert.deepEqual(storeys(5, 2), [2, 2, 1]);
  assert.deepEqual(storeys(4, 4), [2, 2]);
  assert.deepEqual(storeys(10, 4), [4, 3, 3]);
  for (const max of [2, 3, 4, 5]) {
    for (let n = 1; n <= 40; n++) {
      const rows = storeys(n, max);
      assert.equal(rows.reduce((a, b) => a + b, 0), n, `${n} rooms, ${max} to a storey`);
      assert.ok(rows.every((r, i) => r >= 1 && r <= (rows[i - 1] ?? max)), `${n}/${max}: ${rows} overhangs`);
      // one house with at most one lower wing, not a flight of steps
      assert.ok(rows[0] - rows[rows.length - 1] <= 1, `${n}/${max}: ${rows} climbs like stairs`);
    }
  }
});

test("house: no two rooms share a place, and none hangs over nothing", () => {
  for (let n = 1; n <= 30; n++) {
    const { cells } = planHouse(n, 4);
    const taken = new Set(cells.map((c) => `${c.col},${c.row}`));
    assert.equal(taken.size, n);
    for (const c of cells) assert.ok(c.row === 0 || taken.has(`${c.col},${c.row - 1}`), `room ${c.index} of ${n} floats`);
  }
});

const frame = { x: 0, y: 0, w: 1440, h: 900 };
const outside: View = { x: 0, y: 4, z: 0, yaw: 0.4, pitch: 0.15, fov: 0.4, scale: 50, frame: { x: 400, y: 100, w: 700, h: 600 } };
const seat = (x: number, y: number): View => ({ x, y, z: -1.3, yaw: 0, pitch: 0, fov: 0.77, scale: 830, frame });

test("flight: starts and lands exactly, and only ever comes nearer on the way in", () => {
  const p = makePath(outside, seat(-4, 1.3));
  assert.deepEqual(along(p, 1), { ...seat(-4, 1.3), scale: along(p, 1).scale });
  assert.ok(Math.abs(along(p, 1).scale - 830) < 1e-6 && Math.abs(along(p, 0).scale - 50) < 1e-6);
  let last = Infinity;
  for (let s = 0; s <= 1.0001; s += 0.01) {
    const d = distance(along(p, s));
    assert.ok(d < last, `drew back at ${s.toFixed(2)}`);
    last = d;
  }
});

test("flight: from room to room it goes round by the front, never through a wall", () => {
  const p = makePath(seat(-4.4, 1.3), seat(4.4, 4.8), 78);
  for (let s = 0; s <= 1.0001; s += 0.005) {
    const v = along(p, s);
    const z = v.z + distance(v) * Math.cos(v.yaw);
    const home = Math.min(Math.abs(v.x + 4.4), Math.abs(v.x - 4.4));
    if (z < ROOM.d / 2 + 0.1) assert.ok(home < 1.2, `inside the house at x ${v.x.toFixed(2)}, z ${z.toFixed(2)}`);
  }
});

test("flight: easing runs 0 to 1, and a page laid over the screen meets its corners", () => {
  const e = bezier(0.5, 0, 0.15, 1);
  assert.equal(e(0), 0);
  assert.equal(e(1), 1);
  for (let i = 1; i <= 50; i++) assert.ok(e(i / 50) >= e((i - 1) / 50));
  const q: [number, number][] = [[10, 20], [210, 30], [200, 150], [5, 140]];
  const m = overQuad(100, 50, q).slice(9, -1).split(",").map(Number);
  [[0, 0], [100, 0], [100, 50], [0, 50]].forEach(([x, y], i) => {
    const w = m[3] * x + m[7] * y + m[15];
    assert.ok(Math.hypot((m[0] * x + m[4] * y + m[12]) / w - q[i][0], (m[1] * x + m[5] * y + m[13]) / w - q[i][1]) < 0.01, `corner ${i}`);
  });
});

test("sites: knows which sites refuse to be shown on a screen", () => {
  const home = "https://me.dev";
  const says = (h: Record<string, string>) => refusal(new Headers(h), home);
  assert.equal(says({}), null);
  assert.match(says({ "x-frame-options": "DENY" }) ?? "", /X-Frame-Options/);
  assert.match(says({ "content-security-policy": "default-src 'self'; frame-ancestors 'self'" }) ?? "", /frame-ancestors/);
  assert.equal(says({ "content-security-policy": "frame-ancestors 'self' https://me.dev" }), null);
  assert.equal(says({ "content-security-policy": "frame-ancestors *.me.dev https://me.dev", "x-frame-options": "DENY" }), null);
  assert.match(says({ "content-security-policy": "frame-ancestors https://notme.dev" }) ?? "", /notme/);
});

test("home page: what's at the top of it fits the screen, and nothing lies on anything else", () => {
  for (const room of ROOMS) {
    assert.ok(HOMES[room], `${room} has no look`);
    for (const tall of [false, true]) {
      for (const title of ["Go", "ogGIT", "nextGENjournalism", "A Rather Longer Name Than Most"]) {
        for (const tagline of ["Hail a friend.", "One letter after another, ".repeat(5) + "to the end."]) {
          const l = fold({ title, tagline }, room, tall);
          const lines = Math.ceil((tagline.length * 0.42 * l.tagline.size) / l.tagline.w);
          const where = `${title} in the ${room}${tall ? ", tall" : ""}`;
          const end = (b: { y: number; size: number }, lines: number, lh: number) => b.y + b.size * lh * lines;
          assert.ok(end(l.kicker, 1, 1.3) <= l.title.y + 0.6, `${where}: the title is on the line over it`);
          assert.ok(end(l.title, 1, 1.1) <= l.tagline.y, `${where}: the tagline is on the title`);
          assert.ok(end(l.tagline, lines, 1.3) <= l.go.y, `${where}: the buttons are on the tagline`);
          assert.ok(l.go.y + l.go.h <= l.h, `${where}: the buttons are off the screen`);
          assert.ok(l.art.y + l.art.h <= l.h && l.art.h > 12 && l.art.x + l.art.w <= 100, `${where}: the drawing is off the screen`);
          if (tall) assert.ok(l.go.y + l.go.h < l.art.y, `${where}: the buttons are on the drawing`);
          assert.ok(l.title.size * title.length * 0.5 <= 100 - l.title.x, `${where}: the title is wider than the screen`);
        }
      }
    }
  }
});
