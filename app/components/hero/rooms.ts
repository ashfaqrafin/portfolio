import ART from "./rooms.json" with { type: "json" };

/* Where each of me lives: a room behind every stage of the hero. Each is a
   plain wall, a floor and two or three things, no more: enough to say whose
   room it is, and the rest is left as paper, so that he's what's looked at.
   Every thing in them is a drawing, in pen and watercolour, and none of them
   is quite straight (scripts/hero-rooms-art.mjs draws them; `npm run
   hero:rooms`). Nothing stands behind the note at the top left, and on a stage
   with the width for it there's a cat in every one.

   A room is laid out in metres round the figure: he stands at (0, 0, 0), 1.8
   tall, and the back wall is at z -1.75. */

/** a drawing stood in a room: where, how big, and how it moves about its own (0, 0), if it does (radians) */
export type Piece = { art: keyof typeof DRAWN; x: number; y: number; z: number; s: number; sx: number; sway?: (t: number) => number };
export type Tint = readonly [number, number, number];
export type Room = { wall: Tint; floor: Tint; pieces: Piece[] };

const { ppm, size, ...DRAWN } = ART;
/** the picture they're all in, and where */
export const SHEET = { url: "/hero/rooms.webp", ppm, size, at: DRAWN as unknown as Record<Piece["art"], [x: number, y: number, w: number, h: number, ax: number, ay: number]> };

export const BACK = -1.75;
export const TALL = 3.1;
/** how much further off the back wall is than he is: the room is this much wider than the stage, so its ends are out of sight */
export const WIDE = 1.38;
/** no room is narrower than this to either side of him, however narrow the stage */
export const SNUG = 1.2;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as unknown as Tint;
const PAPER = rgb("#f8f3ea"), PAGE = rgb("#eddcc0"), BLUSH = rgb("#f0cdcc");

/** l, r: how far the stage reaches to either side of him; suitX: where the suit hangs, on the boutique's stage */
export function furnishRoom(i: number, l: number, r: number, suitX: number): Room {
  const pieces: Piece[] = [];
  const put = (art: Piece["art"], x: number, y: number, z: number, more: Partial<Piece> = {}) => void pieces.push({ art, x, y, z, s: 1, sx: 1, ...more });
  const cat = (art: "cat" | "catback", x: number, y: number, z: number) => {
    put("tail", x + 0.11, y + 0.02, z - 0.01, { sway: (t) => Math.sin(t * 1.5 + x) * 0.13 });
    put(art, x, y, z);
  };
  /** something wide, from `to` leftwards: drawn in a little where there isn't the room, or left out (0) */
  const fits = (w: number, to: number) => {
    const k = (l * 1.16 - to) / w;
    return k < 0.7 ? 0 : Math.min(1, k);
  };
  /** there's the width for more than him */
  const roomy = r > 1.5;

  if (i === 0) {
    // the tailor's: his table, and the morning
    const k = fits(1.66, 1.02), x = -1.02 - 0.83 * k;
    if (k) {
      put("table", x, 0, -1.05, { sx: k });
      put("machine", x + 0.36 * k, 0.838, -1.04);
      put("cloth", x - 0.36 * k, 0.805, -1.03);
    }
    if (roomy) {
      const wx = Math.min(1.98, r * 1.33 - 0.52);
      put("window", wx, 0.86, BACK + 0.03, { s: 0.88 });
      cat("cat", wx + 0.22, 0.825, BACK + 0.06);
    }
    return { wall: PAPER, floor: PAGE, pieces };
  }
  if (i === 1) {
    // the clothes: a rail of them, a mirror, and somewhere to sit
    const x = -0.94, z = -0.95, s = 0.86;
    put("rail", x, 0, z, { s });
    (["dress", "shirt", "coat"] as const).forEach((art, n) => put(art, x + [-0.25, 0.0, 0.24][n], [1.335, 1.32, 1.33][n], z + 0.01 * (n + 1), { s: 0.84, sway: (t) => Math.sin(t * 1.1 + n * 0.9) * 0.016 }));
    if (l > 2) {
      const at = -Math.min(2.2, l * 1.17 - 0.56);
      put("ottoman", at, 0, -1.0);
      put("curled", at - 0.03, 0.4, -0.99);
    }
    put("mirror", roomy ? Math.min(suitX + 0.84, r * 1.22 - 0.46) : suitX + 0.66, 0, -1.25);
    return { wall: BLUSH, floor: PAPER, pieces };
  }
  if (i === 2) {
    // the machines: a desk, a screen, and a rack with somebody on it
    const k = fits(1.66, 0.68), x = -0.68 - 0.83 * k;
    if (k) {
      put("desk", x, 0, -1.1, { sx: k });
      put("screen", x + 0.5 * k, 0.79, -1.09, { s: 0.88 });
      put("keys", x + 0.48 * k, 0.758, -1.08, { s: 0.88 });
      put("penguin", x - 0.42 * k, 0.785, -1.09, { s: 0.8 });
    }
    if (roomy) {
      const rx = Math.min(1.72, r * 1.22 - 0.5);
      put("rack", rx, 0, -1.2);
      cat("cat", rx - 0.02, 1.15, -1.19);
    }
    return { wall: PAPER, floor: BLUSH, pieces };
  }
  // all of it in one room, at night: the code is what's being sewn
  const k = fits(1.66, 0.8), x = -0.8 - 0.83 * k;
  if (k) {
    put("table", x, 0, -1.05, { sx: k });
    put("screen", x - 0.44 * k, 0.835, -1.05, { s: 0.74 });
    put("machine", x + 0.36 * k, 0.838, -1.04);
    put("codecloth", x + 0.13 * k, 0.805, -1.03, { s: 0.94 });
  }
  const wx = roomy ? Math.min(1.84, r * 1.33 - 0.62) : 1.12;
  put("night", wx, 0.84, BACK + 0.03);
  if (roomy) cat("catback", wx - 0.2, 0.8, BACK + 0.06);
  return { wall: BLUSH, floor: PAGE, pieces };
}
