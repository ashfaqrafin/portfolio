import type { RoomKind } from "@/lib/projects/rooms";
import type { Cloth, Kit } from "./kit";
import { ROOM } from "./plan";
import type { Tint } from "./tint";

/* What's in the rooms. Every room has a desk against its back wall with a
   screen on it, and a chair; the rest is the project's own trade. A room is
   drawn in its own metres: the middle of its floor is (0, 0, 0), its back wall
   at z -1.75 and its open side at z 1.75.

   To add a furnishing: name it in lib/projects/rooms.ts, give it a cloth in
   LOOKS and its things in SETS. Keep the way from the open side to the desk
   clear: that's where the visitor comes in. */

export type Setting = RoomKind | "to-let";
type Look = { wall: Tint; cloth: Cloth; side: Tint; floor: Tint; boards: Cloth; desk: number };

export const LOOKS: Record<Setting, Look> = {
  workshop: { wall: "dusk", cloth: "pinstripe", side: "rose", floor: "page", boards: "boards", desk: -0.25 },
  newsroom: { wall: "paper", cloth: "windowpane", side: "blush", floor: "dusk", boards: "tiles", desk: 0.1 },
  council: { wall: "thread", cloth: "herringbone", side: "clay", floor: "blush", boards: "boards", desk: 0.35 },
  cafe: { wall: "rose", cloth: "gingham", side: "blush", floor: "paper", boards: "tiles", desk: -0.3 },
  atelier: { wall: "blush", cloth: "dots", side: "paper", floor: "page", boards: "boards", desk: 0.2 },
  library: { wall: "clay", cloth: "houndstooth", side: "dusk", floor: "page", boards: "boards", desk: 0.3 },
  "to-let": { wall: "page", cloth: "plain", side: "paper", floor: "page", boards: "boards", desk: 0 },
};

/** the screen on a desk: wide, or stood on end where the window is taller than it's wide */
export const screenSize = (tall: boolean) => (tall ? { w: 0.86, h: 1.4 } : { w: 1.56, h: 0.98 });
export const SCREEN_FOOT = 0.88;
export const SCREEN_Z = -1.33;
export const LAMP = { x: 0, y: 2.42, z: 0.15 };
const BACK = -ROOM.d / 2;
const LEFT = -ROOM.w / 2;

export function deskAndScreen(k: Kit, x: number, tall: boolean, dark: boolean) {
  const { w, h } = screenSize(tall);
  const wood: Tint = dark ? "page" : "clay";
  k.box(x, 0.71, -1.2, 2.05, 0.06, 0.84, wood, { top: dark ? "paper" : "dusk" });
  for (const s of [-1, 1]) {
    k.box(x + s * 0.94, 0, -0.86, 0.07, 0.71, 0.07, wood, { ink: 0.8 });
    k.box(x + s * 0.94, 0, -1.54, 0.07, 0.71, 0.07, wood, { ink: 0.6 });
  }
  // drawers, under its right end
  k.box(x + 0.66, 0.12, -1.2, 0.46, 0.59, 0.7, wood, { ink: 0.8 });
  for (const y of [0.31, 0.51]) k.line([x + 0.45, y, -0.848], [x + 0.87, y, -0.848], 0.7);
  for (const y of [0.22, 0.41, 0.61]) k.line([x + 0.61, y, -0.846], [x + 0.71, y, -0.846], 1);
  // the screen, in its frame
  k.box(x, SCREEN_FOOT - 0.045, SCREEN_Z - 0.065, w + 0.09, h + 0.09, 0.06, "ink", { side: "wine" });
  k.box(x, 0.77, SCREEN_Z - 0.06, 0.09, 0.12, 0.05, "wine", { ink: 0.6 });
  k.box(x, 0.77, SCREEN_Z - 0.03, 0.46, 0.018, 0.24, "wine", { ink: 0.7 });
  // keys and mouse
  k.box(x - 0.04, 0.77, -0.99, 0.56, 0.018, 0.18, "note", { ink: 0.7 });
  for (const z of [-0.95, -0.99, -1.03]) k.line([x - 0.29, 0.79, z], [x + 0.21, 0.79, z], 0.4);
  k.box(x + 0.38, 0.77, -0.97, 0.07, 0.022, 0.11, "note", { ink: 0.6 });
  // near enough to the screen to be seen from the chair: pencils one side, something growing the other
  const by = w / 2 + 0.13;
  k.lathe(x + by, 0.77, -1.38, [[0, 0], [0.045, 0], [0.05, 0.11], [0.042, 0.11], [0.04, 0.02]], "note", { ink: 0.7, seg: 14 });
  for (const [dx, lean, t, l] of [[-0.018, 0.16, "thread", 0.2], [0.012, -0.12, "ink", 0.23], [0.02, 0.05, "clay", 0.18], [-0.004, -0.24, "rose", 0.19]] as const)
    k.at(x + by + dx, 0.8, -1.38, () => {
      k.cyl(0, 0, 0, 0.0085, l, t, { ink: 0.5, seg: 6 });
      k.lathe(0, l, 0, [[0.0085, 0], [0, 0.026]], "page", { ink: 0.5, seg: 6 });
    }, 0, 0, lean);
  k.lathe(x - by, 0.77, -1.38, [[0, 0], [0.05, 0], [0.062, 0.075], [0, 0.075]], "thread", { ink: 0.7, seg: 14 });
  for (let i = 0; i < 7; i++)
    k.at(x - by, 0.835, -1.38, () => k.at(0, 0, 0, () => k.cut([[0, 0], [0.018, 0.05], [0.012, 0.11], [0, 0.14], [-0.012, 0.11], [-0.018, 0.05]], 0.004, i % 2 ? "clay" : "thread", { ink: 0.5 }), 0, 0.2 + (i % 3) * 0.22), i * 0.9);
}

/** the chair, on its own so it can roll back when someone sits down; it faces the desk (−z) */
export function chair(k: Kit) {
  for (const a of [0.3, 1.557, 2.813, 4.07, 5.327]) k.at(0, 0.06, 0, () => k.box(0.15, 0, 0, 0.3, 0.035, 0.045, "ink", { ink: 0.7 }), a);
  k.cyl(0, 0.08, 0, 0.03, 0.34, "ink", { ink: 0.5, seg: 8 });
  k.box(0, 0.42, 0, 0.5, 0.08, 0.48, "thread", { top: "clay" });
  k.box(0, 0.5, 0.21, 0.04, 0.16, 0.03, "ink", { ink: 0.6 });
  k.at(0, 0.6, 0.2, () => k.cut([[-0.2, 0], [0.2, 0], [0.24, 0.1], [0.22, 0.36], [0.12, 0.42], [-0.12, 0.42], [-0.22, 0.36], [-0.24, 0.1]], 0.06, "thread", { edge: "wine" }), 0, -0.1);
}

/** a lamp on a flex from the ceiling */
export function pendant(k: Kit) {
  k.line([LAMP.x, ROOM.h, LAMP.z], [LAMP.x, LAMP.y + 0.2, LAMP.z], 0.9);
  k.lathe(LAMP.x, LAMP.y, LAMP.z, [[0.3, 0], [0.09, 0.17], [0.05, 0.22], [0, 0.22]], "note", { ink: 0.9 });
}

const book = (k: Kit, x: number, y: number, z: number, w: number, h: number, i: number) =>
  k.box(x, y, z, w, h, 0.2, (["thread", "paper", "clay", "rose", "ink", "dusk"] as const)[i % 6], { ink: 0.55 });

/** a shelf of books along x, `w` long */
function books(k: Kit, x: number, y: number, z: number, w: number) {
  k.box(x, y - 0.035, z, w, 0.035, 0.24, "page", { ink: 0.7 });
  let at = x - w / 2 + 0.05;
  for (let i = Math.floor(k.rnd(0, 6)); at < x + w / 2 - 0.08; i++) {
    const t = k.rnd(0.045, 0.085);
    if (k.rnd() > 0.1) book(k, at + t / 2, y, z, t, k.rnd(0.2, 0.3), i);
    at += t + 0.004;
  }
}
function plant(k: Kit, x: number, y: number, z: number, s = 1) {
  k.lathe(x, y, z, [[0, 0], [0.11 * s, 0], [0.15 * s, 0.24 * s], [0.17 * s, 0.24 * s], [0.17 * s, 0.29 * s], [0, 0.29 * s]], "clay", { ink: 0.8, seg: 14 });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + k.rnd(0, 0.5);
    const l = k.rnd(0.34, 0.62) * s;
    k.at(x, y + 0.27 * s, z, () => {
      k.at(0, 0, 0, () => k.cut([[0, 0], [0.05 * s, l * 0.35], [0.045 * s, l * 0.7], [0, l], [-0.045 * s, l * 0.7], [-0.05 * s, l * 0.35]], 0.008, i % 3 ? "thread" : "clay", { ink: 0.6 }), 0, k.rnd(0.25, 0.75));
    }, a);
  }
}
const mug = (k: Kit, x: number, y: number, z: number, t: Tint = "note") => {
  k.cyl(x, y, z, 0.045, 0.1, t, { ink: 0.6, seg: 12 });
  k.ring(x + 0.055, y + 0.05, z, 0.028, 0.6, "front", 10);
};
const frame = (k: Kit, x: number, y: number, w: number, h: number, t: Tint, cloth: Cloth = "plain") => {
  k.box(x, y, BACK + 0.02, w, h, 0.03, "ink", { ink: 0.7 });
  k.quad([[x - w / 2 + 0.04, y + 0.04, BACK + 0.037], [x + w / 2 - 0.04, y + 0.04, BACK + 0.037], [x + w / 2 - 0.04, y + h - 0.04, BACK + 0.037], [x - w / 2 + 0.04, y + h - 0.04, BACK + 0.037]], t, { cloth, ink: 0.4 });
};
/** a window in the left wall, with the light coming through it */
const sideWindow = (k: Kit, z: number, y = 1.05, w = 0.95, h = 1.2) =>
  k.at(LEFT, y, z, () => {
    k.box(0, 0, 0.02, w + 0.12, h + 0.12, 0.05, "note", { ink: 0.9 });
    k.quad([[-w / 2, 0.06, 0.05], [w / 2, 0.06, 0.05], [w / 2, h + 0.06, 0.05], [-w / 2, h + 0.06, 0.05]], "rose", { cloth: "glass", ink: 0.8 });
    k.line([0, 0.06, 0.055], [0, h + 0.06, 0.055], 1.2);
    k.line([-w / 2, h * 0.6, 0.055], [w / 2, h * 0.6, 0.055], 1.2);
    k.box(0, -0.04, 0.08, w + 0.22, 0.04, 0.17, "note", { ink: 0.8 });
  }, Math.PI / 2);
const paper = (k: Kit, x: number, y: number, z: number, w: number, h: number, turn = 0, t: Tint = "note") =>
  k.at(x, y, z, () => k.quad([[-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0]], t, { cloth: "print", ink: 0.6 }), 0, 0, turn);

const SETS: Record<Setting, (k: Kit, desk: number) => void> = {
  // machines talking to each other, with nothing in the middle
  workshop(k, d) {
    for (const [x, h] of [[1.68, 2.05], [1.02 + 0.02, 1.35]] as const) {
      k.box(x, 0, -1.38, 0.62, h, 0.6, "ink", { side: "wine" });
      for (let y = 0.12, i = 0; y < h - 0.2; y += 0.2, i++) {
        k.box(x, y, -1.075, 0.52, 0.15, 0.03, i % 3 === 1 ? "thread" : "wine", { ink: 0.5 });
        for (let j = 0; j < 3; j++) k.box(x - 0.18 + j * 0.07, y + 0.06, -1.055, 0.028, 0.028, 0.012, j === i % 3 ? "note" : "clay", { ink: 0 });
        k.line([x + 0.05, y + 0.075, -1.058], [x + 0.2, y + 0.075, -1.058], 0.6);
      }
    }
    // three small ones on a shelf, wired straight to one another
    k.box(d - 1.05 + 0.02, 1.94, BACK + 0.17, 1.5, 0.04, 0.3, "page");
    const at = [-1.75, -1.28, -0.81];
    at.forEach((x, i) => {
      k.box(x, 1.98, BACK + 0.17, 0.3, 0.17, 0.22, "note", { ink: 0.8 });
      k.box(x - 0.08, 2.03, BACK + 0.285, 0.03, 0.03, 0.01, "thread", { ink: 0 });
      k.line([x + 0.11, 2.15, BACK + 0.12], [x + 0.13, 2.36, BACK + 0.12], 0.8);
      if (i) k.thread([at[i - 1] + 0.1, 2.02, BACK + 0.29], [x - 0.1, 2.02, BACK + 0.29], 0.16, 1.1);
    });
    k.thread([-0.7, 2.02, BACK + 0.29], [1.04, 1.36, -1.3], 0.32, 1.3, 14);
    k.thread([1.04, 1.36, -1.25], [1.68, 2.06, -1.3], 0.22, 1.3);
    k.thread([d + 0.5, 0.8, -1.5], [1.04, 0.5, -1.06], 0.34, 1.2);
    // tools on the side wall
    k.at(LEFT, 1.15, 0.2, () => {
      k.box(0, 0, 0.02, 1.5, 1.05, 0.03, "page", { ink: 0.9, front: "dots" });
      for (const [x, y, l] of [[-0.55, 0.85, 0.5], [-0.35, 0.85, 0.6], [-0.12, 0.85, 0.42]]) {
        k.box(x, y - l, 0.05, 0.035, l * 0.62, 0.03, "ink", { ink: 0.6 });
        k.box(x, y - l * 0.4, 0.05, 0.07, l * 0.4, 0.04, "thread", { ink: 0.6 });
      }
      k.ring(0.32, 0.58, 0.06, 0.2, 1.6, "front", 18);
      k.ring(0.32, 0.58, 0.07, 0.15, 1.1, "front", 16);
    }, Math.PI / 2);
    for (const [x, y, s, t] of [[-1.62, 0, 0.52, "page"], [-1.2, 0, 0.36, "dusk"], [-1.68, 0.52, 0.34, "blush"]] as const) {
      k.at(x, y, 0.75, () => {
        k.box(0, 0, 0, s, s, s, t);
        k.line([-s / 2, s * 0.82, s / 2 + 0.004], [s / 2, s * 0.82, s / 2 + 0.004], 0.6);
        k.line([0, s * 0.82, s / 2 + 0.004], [0, s, s / 2 + 0.004], 0.6);
      }, k.rnd(-0.25, 0.25));
    }
    mug(k, d - 0.78, 0.77, -1.05);
  },

  // the day's paper: pinned up, hung to dry, stacked by the door
  newsroom(k, d) {
    const line = 2.5;
    k.thread([LEFT, line + 0.08, -0.55], [-LEFT, line + 0.08, -0.55], 0.1, 1.1, 16);
    for (const [x, w] of [[-1.55, 0.36], [-1.02, 0.42], [0.95, 0.42], [1.5, 0.36]]) {
      const y = line + 0.08 - 0.4 * ((x + 2.1) / 4.2) * (1 - (x + 2.1) / 4.2);
      paper(k, x, y - 0.27, -0.55, w, 0.52, k.rnd(-0.06, 0.06));
      k.box(x, y - 0.04, -0.55, 0.035, 0.08, 0.03, "thread", { ink: 0.5 });
    }
    // the board: who said what, and what it hangs on
    k.box(-1.32, 1.05, BACK + 0.02, 1.2, 0.98, 0.04, "clay", { ink: 1 });
    const pins: [number, number][] = [[-1.7, 1.82], [-1.28, 1.7], [-0.94, 1.84], [-1.62, 1.28], [-1.1, 1.26]];
    pins.forEach(([x, y], i) => paper(k, x, y - 0.08, BACK + 0.05 + i * 0.002, 0.27, 0.32, k.rnd(-0.14, 0.14), i % 2 ? "note" : "blush"));
    for (const [a, b] of [[0, 1], [1, 2], [1, 3], [3, 4], [2, 4]]) k.line([pins[a][0], pins[a][1] + 0.04, BACK + 0.075], [pins[b][0], pins[b][1] + 0.04, BACK + 0.075], 1.1);
    // the press
    k.at(1.52, 0, -0.95, () => {
      k.box(0, 0, 0, 0.78, 0.62, 0.95, "ink", { side: "wine" });
      k.box(0, 0.62, 0.05, 0.86, 0.09, 1.1, "clay", { top: "note" });
      for (const s of [-1, 1]) k.box(s * 0.36, 0.71, -0.12, 0.08, 0.62, 0.32, "ink", { ink: 0.8, side: "wine" });
      k.at(-0.32, 1.0, -0.12, () => k.cyl(0, 0, 0, 0.15, 0.64, "dusk", { seg: 16 }), 0, 0, -Math.PI / 2);
      k.box(0, 1.33, -0.12, 0.86, 0.09, 0.36, "wine", { ink: 0.9 });
      k.ring(-0.44, 0.98, -0.12, 0.42, 2.2, "side");
      k.ring(-0.44, 0.98, -0.12, 0.36, 1, "side");
      for (let i = 0; i < 6; i++) k.line([-0.44, 0.98, -0.12], [-0.44, 0.98 + Math.cos(i * 1.047) * 0.38, -0.12 + Math.sin(i * 1.047) * 0.38], 1.1);
      k.at(0.02, 0.72, 0.4, () => k.quad([[-0.3, 0, 0.18], [0.3, 0, 0.18], [0.3, 0, -0.18], [-0.3, 0, -0.18]], "note", { cloth: "print", ink: 0.7 }));
    });
    // bundles, tied and stacked
    for (const [x, z, n] of [[-1.62, 0.35, 7], [-1.5, 1.05, 4], [-1.0, 0.95, 3]]) {
      for (let i = 0; i < n; i++) k.at(x, i * 0.085, z, () => k.box(0, 0, 0, 0.44, 0.08, 0.36, i % 3 === 1 ? "blush" : "note", { ink: 0.6, front: "plain" }), k.rnd(-0.12, 0.12));
      k.at(x, n * 0.085 + 0.004, z, () => {
        k.quad([[-0.2, 0, 0.16], [0.2, 0, 0.16], [0.2, 0, -0.16], [-0.2, 0, -0.16]], "note", { cloth: "print", ink: 0.4 });
        k.line([0, 0.004, 0.18], [0, 0.004, -0.18], 1);
      });
    }
    sideWindow(k, -0.45);
    mug(k, d + 0.8, 0.77, -1.05, "rose");
  },

  // a round table, so that nobody sits at the head of it
  council(k, d) {
    k.at(-1.18, 0, 0.42, () => {
      k.lathe(0, 0, 0, [[0, 0], [0.3, 0], [0.3, 0.04], [0.06, 0.1], [0.05, 0.66], [0.66, 0.68], [0.66, 0.74], [0, 0.74]], "page", { seg: 28 });
      for (let i = 0; i < 5; i++) {
        const a = i * 1.2566 + 0.5;
        k.at(Math.cos(a) * 0.86, 0, Math.sin(a) * 0.86, () => {
          k.lathe(0, 0, 0, [[0, 0], [0.13, 0], [0.13, 0.03], [0.03, 0.06], [0.03, 0.38], [0.17, 0.4], [0.17, 0.46], [0, 0.46]], i % 2 ? "rose" : "clay", { ink: 0.7, seg: 14 });
        });
        k.at(Math.cos(a) * 0.45, 0.745, Math.sin(a) * 0.45, () => k.quad([[-0.09, 0, 0.12], [0.09, 0, 0.12], [0.09, 0, -0.12], [-0.09, 0, -0.12]], "note", { cloth: "print", ink: 0.5 }), -a + Math.PI / 2);
      }
      k.box(0, 0.74, 0, 0.22, 0.2, 0.2, "thread", { ink: 0.9 });
      k.box(0, 0.94, 0, 0.12, 0.006, 0.02, "night", { ink: 0.4 });
    });
    // the count, on the wall: strokes in fives
    k.box(-1.15, 1.25, BACK + 0.02, 1.35, 0.98, 0.04, "night", { ink: 1 });
    k.box(-1.15, 1.2, BACK + 0.05, 1.42, 0.05, 0.08, "page", { ink: 0.7 });
    const chalk = (x: number, y: number, n: number) => {
      for (let i = 0; i < Math.min(n, 4); i++) k.box(x + i * 0.055, y, BACK + 0.045, 0.012, 0.17, 0.004, "note", { ink: 0 });
      if (n > 4) k.at(x + 0.083, y + 0.085, BACK + 0.05, () => k.box(0, -0.006, 0, 0.27, 0.012, 0.004, "note", { ink: 0 }), 0, 0, 0.5);
    };
    for (const [x, y, n] of [[-1.68, 1.92, 5], [-1.34, 1.92, 5], [-1.0, 1.92, 3], [-1.68, 1.62, 5], [-1.34, 1.62, 2], [-1.68, 1.34, 5], [-1.34, 1.34, 5], [-1.0, 1.34, 5], [-0.66, 1.34, 1]]) chalk(x, y, n);
    // a clock with no hurry in it
    k.at(d + 1.18, 2.12, BACK + 0.02, () => {
      k.at(0, 0, 0, () => k.cyl(0, 0, 0, 0.27, 0.05, "note", { seg: 26 }), 0, Math.PI / 2);
      for (let i = 0; i < 12; i++) k.line([Math.sin(i * 0.5236) * 0.2, Math.cos(i * 0.5236) * 0.2, 0.055], [Math.sin(i * 0.5236) * 0.235, Math.cos(i * 0.5236) * 0.235, 0.055], 0.8);
      k.line([0, 0, 0.056], [0.09, 0.11, 0.056], 1.6);
      k.line([0, 0, 0.056], [-0.04, 0.19, 0.056], 1.1);
    });
    // pigeonholes, one for everybody
    k.box(1.72, 0, -1.4, 0.66, 1.5, 0.5, "page", { side: "dusk" });
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 2; c++) {
        k.box(1.56 + c * 0.3, 0.12 + r * 0.34, -1.16, 0.25, 0.28, 0.03, "ink", { ink: 0.6 });
        if ((r * 2 + c) % 3) k.box(1.56 + c * 0.3, 0.13 + r * 0.34, -1.15, 0.2, k.rnd(0.05, 0.16), 0.03, "note", { ink: 0.5 });
      }
    plant(k, 1.72, 1.5, -1.4, 0.8);
    plant(k, 1.72, 0, 0.7, 1.5);
  },

  // two strangers, one table
  cafe(k, d) {
    k.at(1.3, 0, 0.28, () => {
      k.lathe(0, 0, 0, [[0, 0], [0.22, 0], [0.2, 0.04], [0.035, 0.08], [0.035, 0.68], [0.42, 0.7], [0.42, 0.74], [0, 0.74]], "note", { seg: 24 });
      mug(k, -0.16, 0.74, 0.08, "thread");
      mug(k, 0.16, 0.74, -0.04, "clay");
      k.lathe(0.0, 0.74, -0.2, [[0, 0], [0.05, 0], [0.06, 0.08], [0.025, 0.16], [0.035, 0.2]], "rose", { ink: 0.6, seg: 10, soft: true });
      k.line([0, 0.92, -0.2], [0.03, 1.12, -0.19], 0.8);
      k.ring(0.035, 1.15, -0.19, 0.04, 1.4, "front", 8);
      for (const s of [-1, 1])
        k.at(s * 0.62, 0, s * 0.12, () => {
          k.cyl(0, 0.42, 0, 0.2, 0.05, "thread", { ink: 0.9, seg: 16 });
          for (const [x, z] of [[-0.14, -0.14], [0.14, -0.14], [0.14, 0.14], [-0.14, 0.14]]) k.line([x, 0.42, z], [x * 1.3, 0, z * 1.3], 1.5);
          const back: [number, number, number][] = [];
          for (let i = 0; i <= 8; i++) back.push([Math.cos((i / 8) * Math.PI) * 0.18, 0.47 + Math.sin((i / 8) * Math.PI) * 0.44, 0.17]);
          k.path(back, 1.7);
          k.path(back.map(([x, y, z]) => [x * 0.55, 0.47 + (y - 0.47) * 0.62, z]), 1.1);
        }, s * 1.45);
    });
    // the map: here to there
    k.box(1.18, 1.12, BACK + 0.02, 1.5, 1.12, 0.04, "note", { ink: 1 });
    for (const [a, b] of [[[0.5, 1.4], [1.88, 1.62]], [[0.5, 1.92], [1.88, 1.86]], [[0.82, 1.16], [0.98, 2.2]], [[1.5, 1.16], [1.4, 2.2]], [[0.5, 1.2], [1.2, 2.2]], [[1.7, 1.16], [1.78, 2.2]]] as const)
      k.line([a[0], a[1], BACK + 0.045], [b[0], b[1], BACK + 0.045], 0.55);
    const way: [number, number][] = [[0.72, 1.36], [0.88, 1.44], [0.93, 1.66], [1.15, 1.74], [1.42, 1.77], [1.47, 1.98], [1.66, 2.04]];
    way.slice(1).forEach(([x, y], i) => k.line([way[i][0], way[i][1], BACK + 0.05], [x, y, BACK + 0.05], 2));
    for (const [x, y] of [way[0], way[way.length - 1]]) {
      k.at(x, y, BACK + 0.045, () => k.cut([[0, 0], [0.055, 0.09], [0.05, 0.15], [0, 0.18], [-0.05, 0.15], [-0.055, 0.09]], 0.03, "thread", { ink: 0.9 }));
    }
    // the bar: jars and a coffee machine
    k.box(-1.66, 0, -1.3, 0.8, 1.02, 0.8, "clay", { side: "thread", front: "stripes" });
    k.box(-1.66, 1.02, -1.3, 0.88, 0.05, 0.88, "note");
    k.box(-1.66, 1.07, -1.38, 0.56, 0.42, 0.42, "ink", { side: "wine" });
    k.box(-1.66, 1.38, -1.15, 0.5, 0.05, 0.06, "dusk", { ink: 0.7 });
    k.line([-1.74, 1.36, -1.13], [-1.74, 1.28, -1.13], 1.6);
    k.cyl(-1.44, 1.49, -1.38, 0.06, 0.09, "note", { ink: 0.6, seg: 12 });
    k.cyl(-1.62, 1.49, -1.38, 0.06, 0.09, "rose", { ink: 0.6, seg: 12 });
    // little lights across the ceiling
    k.thread([LEFT, 2.86, 0.9], [-LEFT, 2.86, 0.9], 0.24, 1, 18);
    for (let i = 1; i < 9; i++) {
      const t = i / 9;
      k.lathe(LEFT + 4.2 * t, 2.78 - 0.96 * t * (1 - t), 0.9, [[0, -0.05], [0.045, 0.0], [0.03, 0.06], [0, 0.07]], "note", { ink: 0.6, seg: 8, soft: true });
    }
    plant(k, -1.68, 0, 0.75, 1.7);
    sideWindow(k, 0.1, 1.05, 1.1, 1.25);
    mug(k, d + 0.82, 0.77, -1.04, "rose");
  },

  // where the clothes are
  atelier(k) {
    k.at(-1.3, 0, 0.1, () => {
      k.lathe(0, 0, 0, [[0, 0], [0.26, 0], [0.24, 0.04], [0.03, 0.09], [0.03, 0.82]], "ink", { ink: 0.8, seg: 16 });
      k.lathe(0, 0.8, 0, [[0.21, 0], [0.24, 0.1], [0.25, 0.2], [0.19, 0.34], [0.165, 0.42], [0.2, 0.54], [0.245, 0.68], [0.22, 0.78], [0.12, 0.86], [0.065, 0.89], [0.06, 0.96], [0, 0.96]], "note", { flat: 0.72, seg: 26, soft: true });
      k.lathe(0, 1.76, 0, [[0.07, 0], [0.07, 0.02], [0.02, 0.07], [0, 0.09]], "thread", { ink: 0.7, seg: 12 });
      k.line([0, 0.82, 0.175], [0, 1.6, 0.17], 0.7);
      for (const y of [1.02, 1.22, 1.5]) k.ring(0, y, 0, y === 1.22 ? 0.175 : 0.24, 0.5, "up");
    });
    // bolts of cloth
    k.box(1.62, 0.02, -1.42, 0.86, 0.05, 0.5, "ink", { ink: 0.7 });
    for (const [x, h, t, c] of [[1.34, 1.55, "thread", "plain"], [1.56, 1.75, "rose", "stripes"], [1.78, 1.45, "ink", "plain"], [1.98, 1.65, "dusk", "pinstripe"]] as const) {
      k.cyl(x, 0.07, -1.45, 0.105, h, t, { cloth: c, seg: 14 });
      k.cyl(x, 0.07 + h, -1.45, 0.035, 0.05, "page", { ink: 0.7, seg: 8 });
    }
    // pattern pieces, hung from a rail
    k.line([-1.95, 2.42, BACK + 0.14], [-0.7, 2.42, BACK + 0.14], 1.8);
    const pieces: [number, [number, number][]][] = [
      [-1.68, [[-0.17, 0], [0.17, 0], [0.18, 0.4], [0.12, 0.52], [0.13, 0.68], [0.05, 0.72], [-0.07, 0.64], [-0.17, 0.66]]],
      [-1.26, [[-0.1, 0], [0.13, 0], [0.17, 0.5], [0.08, 0.7], [-0.08, 0.7], [-0.16, 0.46]]],
      [-0.9, [[-0.14, 0.02], [0.14, 0], [0.11, 0.72], [-0.09, 0.72]]],
    ];
    for (const [x, p] of pieces) {
      k.at(x, 1.62, BACK + 0.13, () => k.cut(p, 0.012, "page", { ink: 0.9 }));
      k.line([x, 2.42, BACK + 0.14], [x, 2.34, BACK + 0.14], 0.8);
    }
    sideWindow(k, -0.6);
    k.box(-1.66, 0, 1.1, 0.5, 0.42, 0.42, "clay", { cloth: "windowpane" });
  },

  // everything I haven't read yet
  library(k, d) {
    for (const [x, w] of [[-1.42, 1.3], [1.78, 0.6]]) {
      k.box(x, 0, -1.56, w, 2.55, 0.36, "wine", { side: "ink" });
      k.quad([[x - w / 2 + 0.05, 0.08, -1.375], [x + w / 2 - 0.05, 0.08, -1.375], [x + w / 2 - 0.05, 2.48, -1.375], [x - w / 2 + 0.05, 2.48, -1.375]], "night", { ink: 0.6 });
      for (let i = 0; i < 6; i++) books(k, x, 0.13 + i * 0.4, -1.28, w - 0.1);
    }
    for (const s of [-1, 1]) k.at(-1.2 + s * 0.2, 0, -0.72, () => k.box(0, 0, 0, 0.045, 2.35, 0.05, "page", { ink: 0.8 }), 0, -0.17);
    for (let i = 1; i < 8; i++) k.line([-1.4, i * 0.29, -0.72 - i * 0.05], [-1.0, i * 0.29, -0.72 - i * 0.05], 1.8);
    // the good chair
    k.at(-1.35, 0, 0.72, () => {
      k.box(0, 0.12, 0, 0.72, 0.3, 0.7, "thread", { top: "clay" });
      k.box(0, 0.42, -0.28, 0.72, 0.6, 0.16, "thread");
      for (const s of [-1, 1]) k.box(s * 0.36, 0.12, 0, 0.13, 0.5, 0.72, "wine");
    }, 0.7);
    k.at(1.45, 0, 0.55, () => {
      k.lathe(0, 0, 0, [[0, 0], [0.2, 0], [0.18, 0.04], [0.03, 0.09], [0.03, 0.6]], "ink", { ink: 0.8, seg: 14 });
      k.lathe(0, 0.6, 0, Array.from({ length: 11 }, (_, i) => [Math.sin((i / 10) * Math.PI) * 0.27, 0.27 - Math.cos((i / 10) * Math.PI) * 0.27] as [number, number]), "dusk", { seg: 24, soft: true, ink: 0.8 });
      k.at(0, 0.87, 0, () => k.ring(0, 0, 0, 0.31, 1.4), 0.4, 0, 0.4);
    });
    frame(k, d, 2.1, 0.62, 0.5, "note", "print");
    for (let i = 0; i < 4; i++) k.at(d - 0.82, 0.77 + i * 0.045, -1.1, () => k.box(0, 0, 0, 0.28, 0.042, 0.2, (["thread", "note", "clay", "paper"] as const)[i], { ink: 0.6 }), k.rnd(-0.3, 0.3));
  },

  // the next one: bare plaster, and the first strip of paper going up
  "to-let"(k) {
    k.quad([[-2.05, 0.02, BACK + 0.012], [-1.35, 0.02, BACK + 0.012], [-1.35, 2.98, BACK + 0.012], [-2.05, 2.98, BACK + 0.012]], "rose", { cloth: "dots", ink: 0.8 });
    k.quad([[-1.35, 0.95, BACK + 0.014], [-0.65, 0.95, BACK + 0.05], [-0.65, 2.98, BACK + 0.012], [-1.35, 2.98, BACK + 0.012]], "rose", { cloth: "dots", ink: 0.8 });
    k.at(-1.36, 0.9, BACK + 0.09, () => k.cyl(0, 0, 0, 0.075, 0.74, "page", { seg: 12, ink: 0.8 }), 0, 0, -Math.PI / 2);
    // where the plaster's off
    k.at(1.2, 0.9, BACK + 0.012, () => k.cut([[-0.42, 0.1], [0.05, -0.06], [0.5, 0.12], [0.56, 0.5], [0.22, 0.74], [-0.24, 0.62], [-0.5, 0.4]], 0.006, "dusk", { cloth: "brick", ink: 0.7 }));
    // measured up in pencil: the desk that's coming
    for (const [a, b] of [[[0.1, 0.72], [1.9, 0.72]], [[0.1, 0.72], [0.1, 0.02]], [[1.9, 0.72], [1.9, 0.02]]] as const) {
      const n = 9;
      for (let i = 0; i < n; i++) {
        const f = (t: number) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, BACK + 0.02] as [number, number, number];
        k.line(f(i / n), f((i + 0.55) / n), 1);
      }
    }
    // the steps, a tin of paste, the next rolls
    k.at(-0.98, 0, -0.85, () => {
      for (const s of [-1, 1]) {
        k.at(s * 0.25, 0, 0.02, () => k.box(0, 0, 0.2, 0.05, 1.75, 0.05, "page", { ink: 0.9 }), 0, -0.2);
        k.at(s * 0.25, 0, -0.56, () => k.box(0, 0, 0, 0.04, 1.72, 0.04, "page", { ink: 0.7 }), 0, 0.16);
      }
      for (let i = 1; i < 6; i++) k.box(0, i * 0.29, 0.2 - i * 0.058, 0.5, 0.035, 0.12, "dusk", { ink: 0.8 });
      k.box(0, 1.71, -0.17, 0.58, 0.04, 0.3, "page", { ink: 0.9 });
    });
    k.cyl(-1.05, 1.75, -1.02, 0.1, 0.17, "clay", { ink: 0.8, seg: 14 });
    k.lathe(1.42, 0, 0.35, [[0, 0], [0.15, 0], [0.18, 0.3], [0.16, 0.3], [0.15, 0.26], [0, 0.26]], "dusk", { seg: 16 });
    k.box(1.5, 0.3, 0.35, 0.05, 0.36, 0.03, "page", { ink: 0.8 });
    for (const [x, z, a, t] of [[-1.55, 0.62, 0.2, "rose"], [-1.5, 0.82, -0.12, "clay"], [-1.52, 0.7, 0.05, "note"]] as const)
      k.at(x, t === "note" ? 0.24 : 0.085, z, () => k.at(-0.42, 0, 0, () => k.cyl(0, 0, 0, 0.085, 0.84, t, { seg: 12, ink: 0.8 }), 0, 0, -Math.PI / 2), a);
    sideWindow(k, -0.2);
  },
};

export function furnish(k: Kit, kind: Setting, tall: boolean) {
  const look = LOOKS[kind];
  const w = ROOM.w / 2;
  const h = ROOM.h;
  const [b, f] = [BACK, ROOM.d / 2];
  k.quad([[-w, 0, b], [w, 0, b], [w, h, b], [-w, h, b]], look.wall, { cloth: look.cloth, inner: true, ink: 0.9 });
  k.quad([[-w, 0, f], [-w, 0, b], [-w, h, b], [-w, h, f]], look.side, { inner: true, ink: 0.7 });
  k.quad([[w, 0, b], [w, 0, f], [w, h, f], [w, h, b]], look.side, { inner: true, ink: 0.7 });
  k.quad([[-w, 0, f], [w, 0, f], [w, 0, b], [-w, 0, b]], look.floor, { cloth: look.boards, inner: true, ink: 0.7 });
  k.quad([[-w, h, b], [w, h, b], [w, h, f], [-w, h, f]], "paper", { inner: true, ink: 0.5 });
  if (kind !== "to-let") {
    k.box(0, 0, b + 0.02, ROOM.w, 0.13, 0.035, "note", { ink: 0.7 });
    deskAndScreen(k, look.desk, tall, look.wall === "thread" || look.wall === "clay");
  }
  pendant(k);
  SETS[kind](k, look.desk);
}
