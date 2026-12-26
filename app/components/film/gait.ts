import { type G, type Look, POSE, type Pose, TAU, clamp, figure, lerp } from "./draw";
import { pumps } from "./kit";

/* How people move: walking, running, working, and the two things all of it
   rests on: a foot that stays where it was put, and a hand that stays on
   what it holds. Everything here is in heights of the person (0.2 is a fifth
   of their height), seen from their hip: ahead of them, and up. */

/** the bones, as `rig` has them: thigh, shin, back, and each half of an arm */
const THIGH = 0.245, SHIN = 0.25, BACK = 0.3, ARM = 0.17;
type Joint = [number, number];
type Spot = [ahead: number, up: number];

/** a pose, and how far its lower foot is off the ground */
export type Stance = { pose: Pose; up: number };

/** the hip and knee that put a foot `ahead` of the hip and `down` below it */
function legTo(ahead: number, down: number): Joint {
  const d = clamp(Math.hypot(ahead, down), 0.03, 0.4945);
  const hip = Math.atan2(ahead, down) + Math.acos(clamp((THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d), -1, 1));
  return [hip, Math.acos(clamp((THIGH * THIGH + SHIN * SHIN - d * d) / (2 * THIGH * SHIN), -1, 1)) - Math.PI];
}
/** the shoulder and elbow that put a hand at a spot (from the hip), for someone leaning by `lean` */
export function armTo(lean: number, [ahead, up]: Spot): Joint {
  const x = ahead - Math.sin(lean) * BACK, y = up - Math.cos(lean) * BACK + 0.03, bend = 2 * Math.acos(clamp(Math.hypot(x, y) / (2 * ARM), 0, 1));
  return [Math.atan2(x, -y) - bend / 2, bend];
}
const reach = (l: Joint) => THIGH * Math.cos(l[0]) + SHIN * Math.cos(l[0] + l[1]);
/** someone whose hip is `hip` off the ground, whatever their legs are doing */
export const hung = (pose: Pose, hip: number): Stance => ({ pose, up: hip - Math.max(0.08, reach(pose.lF), reach(pose.lB)) });
/** the same, with each foot at a spot (ahead of the hip, and off the ground) */
export const planted = (pose: Pose, hip: number, front: Spot, back: Spot): Stance => hung({ ...pose, lF: legTo(front[0], hip - front[1]), lB: legTo(back[0], hip - back[1]) }, hip);
export const person = (g: G, x: number, y: number, h: number, dir: number, s: Stance, k: Look, now = 0) => figure(g, x, y - s.up * h, h, dir, s.pose, k, now);

// ── a foot's way round ──
/** [when in the stride, how far ahead, how high, and how fast each of those is changing, where it matters] */
type Step = [number, number, number, number?, number?];
const RUN: Step[] = [
  [0, 0.2, 0, -1.75, 0], // lands
  [0.24, -0.22, 0.012, -1.75, 0.15], // pushes off
  [0.38, -0.4, 0.18], // trails
  [0.55, -0.22, 0.27], // folds up behind
  [0.74, 0.14, 0.16], // the knee drives through
  [0.88, 0.35, 0.15], // reaches
];
/** how far a walk goes in one stride */
export const WALK_LENGTH = 0.667;
const WALK: Step[] = [
  [0, 0.2, 0, -WALK_LENGTH, 0], // the heel comes down
  [0.6, -0.2, 0.01, -WALK_LENGTH, 0.2], // the toe leaves
  [0.73, -0.15, 0.07],
  [0.87, 0.1, 0.05],
];
/** where the foot is at `p` (in strides), as one smooth curve through those drawings */
function footAt(way: Step[], p: number): Spot {
  const n = way.length, q = p - Math.floor(p), at = (k: number) => way[(k + n) % n], when = (k: number) => at(k)[0] + Math.floor(k / n);
  let i = n - 1;
  while (way[i][0] > q) i--;
  const w = when(i + 1) - when(i), f = (q - when(i)) / w, f2 = f * f, f3 = f2 * f;
  const along = (d: 1 | 2) => {
    const rate = (k: number) => at(k)[d + 2] ?? (at(k + 1)[d]! - at(k - 1)[d]!) / (when(k + 1) - when(k - 1));
    return at(i)[d] * (2 * f3 - 3 * f2 + 1) + at(i + 1)[d] * (3 * f2 - 2 * f3) + w * (rate(i) * (f3 - 2 * f2 + f) + rate(i + 1) * (f3 - f2));
  };
  return [along(1), along(2)];
}

/** running, `p` strides in, the front foot landing on every whole one; `back` trails both arms */
export function sprint(p: number, back = 0): Stance {
  // the body sinks onto each landing and is thrown up off it; the back and the head follow a little after
  const sway = (late: number) => Math.cos(2 * TAU * (p - 0.15 - late)), lean = 0.62 + 0.035 * sway(0.05);
  // each arm against its own leg, the elbow closing as it comes forward; or both left behind, shaken a little by every step
  const arm = (q: number, trail: number, bend: number): Joint => [lerp(-1.1 * Math.cos(TAU * (q - 0.9)), trail + 0.05 * sway(0.1), back), lerp(1.3 - 0.25 * Math.cos(TAU * (q - 0.96)), bend + 0.07 * sway(0.16), back)];
  return planted({ ...POSE.stand, lean, head: -0.42 - 0.7 * (lean - 0.62), aF: arm(p, -1.25, -0.25), aB: arm(p + 0.5, -1.05, -0.3) }, 0.445 - 0.02 * sway(0), footAt(RUN, p), footAt(RUN, p + 0.5));
}
/** walking, `p` strides in; `go` (0..1) is how much of a walk it is: at 0 they stand */
export function walk(p: number, go = 1): Stance {
  const foot = (q: number, rest: number): Spot => {
    const [x, y] = footAt(WALK, q);
    return [lerp(rest, x, go), y * go];
  };
  const swing = (q: number): Joint => [-0.5 * go * Math.cos(TAU * (q - 0.95)), 0.2 + 0.2 * go - 0.12 * go * Math.cos(TAU * (q - 1))];
  const lean = 0.03 + 0.05 * go;
  return planted({ ...POSE.stand, lean, head: -0.02, aF: swing(p), aB: swing(p + 0.5) }, lerp(0.488, 0.452 - 0.012 * Math.cos(2 * TAU * (p - 0.05)), go), foot(p, 0.034), foot(p + 0.5, -0.034));
}

/** where the pump is (-1..1) at a moment: shoved down, let up more slowly */
export const stroke = (t: number) => {
  const a = pumps(t) * TAU;
  return Math.sin(a + 0.45 * Math.sin(a));
};
/** bent over, pumping: the hands lead, the back follows them, the head nods after */
export function working(t: number): Pose {
  return { ...POSE.work(stroke(t)), lean: 0.9 + 0.09 * stroke(t - 0.07), head: 0.3 + 0.06 * stroke(t - 0.16) };
}
/** the same, with both hands on a lever whose pivot is at a spot (from their feet). `dip` is how far the bar hangs below level */
export function atLever(t: number, ahead: number, up: number): { pose: Pose; dip: number } {
  const dip = 0.22 + 0.27 * stroke(t), pose = working(t), hip = Math.max(reach(pose.lF), reach(pose.lB)) + 0.02;
  const hand = (r: number) => armTo(pose.lean, [ahead - r * Math.cos(dip), up - r * Math.sin(dip) - hip]);
  return { dip, pose: { ...pose, aF: hand(ahead - 0.23), aB: hand(ahead - 0.17) } };
}
/** a lever that was let go of at `dip`, `age` seconds ago: it drops, swings past, and comes to rest hanging */
export const letGo = (dip: number, age: number) => Math.PI / 2 + (dip - Math.PI / 2) * Math.exp(-2.4 * age) * Math.cos(8 * age);
