/* The camera's way through the house. Pure numbers (tests/house.test.ts).

   A view is where the camera looks, from what angle, and how big a metre is on
   screen there (`scale`, in px). Flying between two views, it's the scale that
   moves evenly, not the distance: each moment brings things nearer by the same
   proportion, so going in never seems to crawl and then lunge. The sideways
   move is spread so it crosses the screen at one speed the whole way, which
   puts most of it while the camera is still outside, in front of the house. */

export type Rect = { x: number; y: number; w: number; h: number };
export type View = {
  /** what it looks at */
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  fov: number;
  /** px to a metre, at what it looks at */
  scale: number;
  /** the part of the canvas the view is composed in (it's drawn beyond it too) */
  frame: Rect;
};

export type Path = {
  from: View;
  to: View;
  /** how far it draws back on the way, as a scale to pass through (room to room), or null */
  via: number | null;
  /** the sideways move done by each step */
  pan: number[];
};

const STEPS = 96;
/** exact at both ends */
const lerp = (a: number, b: number, t: number) => a * (1 - t) + b * t;
export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function scaleAt(p: Omit<Path, "pan">, s: number) {
  const straight = lerp(Math.log(p.from.scale), Math.log(p.to.scale), s);
  if (p.via === null) return Math.exp(straight);
  const up = Math.sin(Math.PI * s) ** 2;
  return Math.exp(lerp(straight, Math.log(p.via), up));
}

export function makePath(from: View, to: View, via: number | null = null): Path {
  const p = { from, to, via };
  const pan = [0];
  for (let i = 1; i <= STEPS; i++) pan.push(pan[i - 1] + 1 / scaleAt(p, (i - 0.5) / STEPS));
  const all = pan[STEPS];
  return { ...p, pan: pan.map((v) => v / all) };
}

/** the view a part of the way along (0 → 1) */
export function along(p: Path, s: number): View {
  const { from: a, to: b } = p;
  const k = clamp(s) * STEPS;
  const i = Math.min(STEPS - 1, Math.floor(k));
  const m = lerp(p.pan[i], p.pan[i + 1], k - i);
  // squared up to the desk before it's inside the room
  const turn = p.via === null ? smooth(0, 0.86, s) : s;
  const e = smooth(0, 1, s);
  return {
    x: lerp(a.x, b.x, m),
    y: lerp(a.y, b.y, m),
    z: lerp(a.z, b.z, m),
    yaw: lerp(a.yaw, b.yaw, turn),
    pitch: lerp(a.pitch, b.pitch, turn),
    fov: lerp(a.fov, b.fov, e),
    scale: scaleAt(p, clamp(s)),
    frame: { x: lerp(a.frame.x, b.frame.x, e), y: lerp(a.frame.y, b.frame.y, e), w: lerp(a.frame.w, b.frame.w, e), h: lerp(a.frame.h, b.frame.h, e) },
  };
}

/** how far back the camera stands for this view */
export const distance = (v: View) => v.frame.h / (2 * v.scale * Math.tan(v.fov / 2));

/** a CSS-style cubic-bezier(x1, y1, x2, y2), as a function of time */
export function bezier(x1: number, y1: number, x2: number, y2: number) {
  const at = (a: number, b: number, t: number) => ((1 - 3 * b + 3 * a) * t + (3 * b - 6 * a)) * t * t + 3 * a * t;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (at(x1, x2, mid) < x) lo = mid;
      else hi = mid;
    }
    return at(y1, y2, (lo + hi) / 2);
  };
}

/** the CSS matrix3d that lays a w × h box over four points (clockwise from top left) */
export function overQuad(w: number, h: number, q: [number, number][]): string {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const dx1 = x1 - x2;
  const dx2 = x3 - x2;
  const dy1 = y1 - y2;
  const dy2 = y3 - y2;
  const sx = x0 - x1 + x2 - x3;
  const sy = y0 - y1 + y2 - y3;
  const det = dx1 * dy2 - dx2 * dy1 || 1e-9;
  const g = (sx * dy2 - dx2 * sy) / det;
  const i = (dx1 * sy - sx * dy1) / det;
  const a = x1 - x0 + g * x1;
  const b = x3 - x0 + i * x3;
  const d = y1 - y0 + g * y1;
  const e = y3 - y0 + i * y3;
  const m = [a / w, d / w, 0, g / w, b / h, e / h, 0, i / h, 0, 0, 1, 0, x0, y0, 0, 1];
  return `matrix3d(${m.map((v) => +v.toFixed(8)).join(",")})`;
}
