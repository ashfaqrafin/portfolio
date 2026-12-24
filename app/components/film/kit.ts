import type { Burin } from "./burin";
import { C, type G, TAU, slam } from "./draw";
import { glide, ringing, swell } from "./move";

/* What the film's shots share: its clock's landmarks, the machine's rhythm,
   and the types a shot is written against. */

export const END = 90;
/** the march's beat (Warszawianka, measured): cuts, fists and words land on it */
export const BEAT = 0.425;
export const beat = (k: number) => 36 + k * BEAT;
export const MUSIC = { march: { from: 36, to: 58, offset: 14.225 }, anthem: { from: 68.8, offset: 2.6 } };
/** when the press comes down */
export const SLAMS = [19.5, 20.9, 22.2, 23.3, 24.3, 25.2, 26.0, 26.7, 27.3, 27.9];
export const slamsBy = (t: number) => SLAMS.filter((s) => s <= t).length;
/** seconds since the press last came down */
export const slamAge = (t: number) => {
  let a = 99;
  for (const s of SLAMS) if (s <= t) a = t - s;
  return a;
};
/** how far down the press is, 0 .. 1 (on the belt): it falls so as to land on the beat, shudders, and is wound up again */
export function press(t: number) {
  const a = slamAge(t), left = (SLAMS.find((s) => s > t) ?? 999) - t;
  const up = a > 90 ? 0 : 1 - glide((a - 0.06) / 0.44) - 0.03 * Math.abs(ringing(a, 42, 14)), down = left < 0.14 ? Math.pow(1 - left / 0.14, 2.4) : 0;
  return Math.max(0, up, down);
}
/** a fist going up with the march, 0 .. 1: it is thrown up to be there on the beat, and comes down slower. `late`: someone is always a moment behind */
export function punch(t: number, late = 0) {
  const b = (t - late - 36) / BEAT, f = b - Math.floor(b);
  return f > 0.56 ? glide((f - 0.56) / 0.44) : 1 - glide((f - 0.1) / 0.46) + 0.07 * swell(f / 0.22);
}
/** how many pumps the machine has made by `t` (it speeds up under the press; it stops when he does) */
export function pumps(t: number) {
  const u = Math.min(t, 28.3);
  if (u < 5) return 0;
  if (u < 18) return u - 5;
  const a = Math.min(u, 26) - 18;
  return 13 + a + (1.2 * a * a) / 16 + Math.max(0, u - 26) * 2.2;
}

/** where the levers are, -1 (up) .. 1 (down), so many pumps in: leant on hard, and let up slower */
export const lever = (ph: number) => {
  const a = ph * TAU;
  return Math.sin(a + 0.4 * Math.sin(a));
};

export type Zone = { id: number; x: number; y: number; r: number };
export type Tear = { pts: number[]; born: number };
export type View = {
  /** what it is drawn with: the burin (burin.ts), or where there is no WebGL 2 a plain canvas that answers to the same calls */
  g: G; burin: Burin | null; plain: CanvasRenderingContext2D | null;
  W: number; H: number; t: number; now: number; reduced: boolean;
  fonts: { hand: string; mono: string; display: string };
  /** workers a visitor has woken (by a click), and when */
  poked: Map<number, number>;
  pressHeld: boolean;
  tears: Tear[];
  /** the paper's grain, for the plain canvas */
  grit: CanvasPattern | null;
  /** for a poster: where to put the pixels, instead of on the screen */
  proof?: Uint8ClampedArray;
  /** what can be clicked in this frame, in canvas pixels; and whether the press can be held */
  zones: Zone[];
  holdable: boolean;
};
/** what a shot draws with: its own time, and the frame it is seen through */
export type Ctx = {
  g: G; v: View;
  /** the film's time; the shot's own, its length, and how far through it is (0..1); and a clock that never stops */
  t: number; lt: number; dur: number; u: number; now: number;
  /** where the camera looks, and how much of the stage it sees */
  cx: number; cy: number; vw: number; vh: number; tall: boolean;
  zone: (id: number, x: number, y: number, r: number) => void;
};
/** x, y, zoom, tilt */
export type Cam = [number, number, number, number?];
/** `lean`: which way the lines run on whatever doesn't say, where that isn't the usual way */
export type Shot = { at: number; fx?: number; lean?: number; cam?: (c: Ctx) => Cam; draw: (c: Ctx) => void };

/** a word slammed in `age` seconds ago, never wider than the frame */
export function word(c: Ctx, text: string, y: number, size: number, age: number, colour: string = C.red, rot = -0.05, x = c.cx) {
  const { g } = c;
  g.font = `400 ${size}px ${c.v.fonts.display}`;
  const fit = Math.min(1, (c.vw * 0.9) / g.measureText(text).width);
  slam(g, text, x, y, size, age, c.v.fonts.display, colour, rot, fit);
}
