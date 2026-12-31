import * as THREE from "three";

/* The cast, as puppets. Each is one of the drawings (design/contact, cut into
   parts by scripts/contact-art.mjs) laid on a fine mesh, and the mesh is bent
   where the figure bends: the drawing itself moves, so his sleeve creases and
   the line round it stays whole. Everything's measured in the drawing's own
   pixels, y down, on a drawing 1200 tall.

   A bend turns what's round it about one point, by a share that goes smoothly
   from nothing to all of it. Bends are applied in order, so a limb lists its
   far end first: ankle, knee, hip. */

export type XY = [number, number];
type Share = (x: number, y: number) => number;

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const DEG = Math.PI / 180;

export class Bend {
  /** how far round, in radians, clockwise */
  a = 0;
  dx = 0;
  dy = 0;
  share = new Float32Array(0);
  readonly at: XY;
  readonly of: Share;
  constructor(at: XY, of: Share) {
    this.at = at;
    this.of = of;
  }
}

export class Puppet {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private rest: Float32Array;
  private pos: THREE.BufferAttribute;
  readonly root: XY;
  readonly scale: number;
  readonly bends: Bend[];
  /** box: where the part sits in the drawing. root: the point of the drawing that's put at the mesh's own position */
  constructor(
    material: THREE.ShaderMaterial,
    box: [number, number, number, number],
    root: XY,
    scale: number,
    bends: Bend[],
    cell = 28,
  ) {
    this.root = root;
    this.scale = scale;
    this.bends = bends;
    const [l, t, w, h] = box;
    const nx = Math.ceil(w / cell);
    const ny = Math.ceil(h / cell);
    const n = (nx + 1) * (ny + 1);
    this.rest = new Float32Array(n * 2);
    const uv = new Float32Array(n * 2);
    const index: number[] = [];
    for (let j = 0, k = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++, k++) {
        this.rest.set([l + (i / nx) * w, t + (j / ny) * h], k * 2);
        uv.set([i / nx, 1 - j / ny], k * 2);
        if (i < nx && j < ny) index.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2);
      }
    for (const b of bends) {
      b.share = new Float32Array(n);
      for (let k = 0; k < n; k++) b.share[k] = b.of(this.rest[k * 2], this.rest[k * 2 + 1]);
    }
    const geo = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
    this.pos.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute("position", this.pos);
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    geo.setIndex(index);
    this.mesh = new THREE.Mesh(geo, material);
    this.mesh.frustumCulled = false;
    this.pose();
  }

  /** put the mesh where its bends say */
  pose() {
    const { rest, pos, bends, root, scale } = this;
    const out = pos.array as Float32Array;
    const turn = bends.map((b) => b.a || b.dx || b.dy);
    for (let k = 0, n = rest.length / 2; k < n; k++) {
      let x = rest[k * 2];
      let y = rest[k * 2 + 1];
      for (let i = 0; i < bends.length; i++) {
        if (!turn[i]) continue;
        const b = bends[i];
        const w = b.share[k];
        if (!w) continue;
        const c = Math.cos(b.a * w);
        const s = Math.sin(b.a * w);
        const X = x - b.at[0];
        const Y = y - b.at[1];
        x = b.at[0] + X * c - Y * s + b.dx * w;
        y = b.at[1] + X * s + Y * c + b.dy * w;
      }
      out[k * 3] = (x - root[0]) * scale;
      out[k * 3 + 1] = (root[1] - y) * scale;
    }
    pos.needsUpdate = true;
  }

  /** where a point of the drawing is now, in the scene */
  where(x: number, y: number): XY {
    const [u, v] = [x, y];
    for (const b of this.bends) {
      const w = b.of(u, v);
      const c = Math.cos(b.a * w);
      const s = Math.sin(b.a * w);
      const X = x - b.at[0];
      const Y = y - b.at[1];
      x = b.at[0] + X * c - Y * s + b.dx * w;
      y = b.at[1] + X * s + Y * c + b.dy * w;
    }
    const m = this.mesh.position;
    return [m.x + (x - this.root[0]) * this.scale, m.y + (this.root[1] - y) * this.scale];
  }
}

const round = (x: number, y: number, r: number, soft = 0.3): Share => (u, v) => 1 - smooth(r * soft, r, Math.hypot(u - x, v - y));
/** everything past a point, along a direction, coming in over `over` px either side of it */
const past = (at: XY, dir: XY, over: number): Share => {
  const d = Math.hypot(dir[0], dir[1]);
  return (x, y) => smooth(-over, over, ((x - at[0]) * dir[0] + (y - at[1]) * dir[1]) / d);
};
const all: Share = () => 1;

// ── the tailor ───────────────────────────────────────────────────────────────
export const TAILOR = { w: 860, h: 1200, hand: [352, 418] as XY, spool: [752, 446] as XY };
export function tailorBends() {
  return {
    // the sewing hand, from the elbow; the dark of the apron stretches behind it and doesn't show
    hand: new Bend([112, 478], (x, y) => smooth(130, 300, x) * (1 - smooth(376, 436, x)) * smooth(335, 392, y) * (1 - smooth(500, 556, y))),
    head: new Bend([322, 236], (x, y) => (1 - smooth(168, 258, y)) * smooth(228, 262, x)),
    chest: new Bend([300, 560], (x, y) => (1 - smooth(300, 545, y)) * (1 - smooth(540, 600, x))),
  };
}

// ── the coder ────────────────────────────────────────────────────────────────
export const CODER = { w: 1243, h: 1200 };
export function coderBends() {
  return {
    // two fingers of each hand, and the hand they're on
    taps: [new Bend([610, 930], round(668, 985, 78)), new Bend([700, 930], round(752, 975, 70)), new Bend([900, 900], round(935, 962, 82)), new Bend([1010, 900], round(1022, 962, 70))],
    left: new Bend([420, 900], round(660, 930, 190, 0.35)),
    right: new Bend([960, 820], round(955, 925, 170, 0.35)),
    head: new Bend([600, 410], (x, y) => 1 - smooth(318, 448, y)),
    chest: new Bend([620, 940], (x, y) => 1 - smooth(480, 900, y)),
  };
}

// ── the postman ──────────────────────────────────────────────────────────────
export const HIP: XY = [566, 588];
/** he bends at the belt */
const WAIST: XY = [560, 528];
/** he's turned a little towards us, so his legs are set side by side: how far each is from the middle of him (drawing px) */
export const SPREAD: [near: number, far: number] = [-54, 4];
const KNEE: XY = [752, 822];
const ANKLE: XY = [880, 1092];
export const LEG_BOX: [number, number, number, number] = [440, 490, 660, 710];
export const BODY_BOX: [number, number, number, number] = [0, 0, 1188, 760];
export const LANTERN_BOX: [number, number, number, number] = [1000, 225, 185, 360];
/** where the lantern hangs from his hand, and where a letter goes into his bag */
export const RING: XY = [1070, 236];
export const BAG: XY = [262, 330];

export function legBends() {
  return {
    ankle: new Bend(ANKLE, past(ANKLE, [0.55, 1], 34)),
    knee: new Bend(KNEE, past(KNEE, [145, 235], 88)),
    // cloth, not a joint: held at the belt, and turning more and more down to the thigh
    hip: new Bend(HIP, (x, y) => smooth(528, 694, y)),
    // and the belt goes with the man
    waist: new Bend(WAIST, (x, y) => 1 - smooth(528, 694, y)),
  };
}
export const legOrder = (b: ReturnType<typeof legBends>) => [b.ankle, b.knee, b.hip, b.waist];
export function bodyBends() {
  return {
    // the bag swings on its strap; the arm in front of it stays where it is
    bag: new Bend([440, 470], (x, y) => smooth(70, 300, Math.hypot(x - 440, y - 470)) * (1 - smooth(395, 450, x)) * smooth(-40, 60, y - 380 + (x - 330) * -0.9)),
    arm: new Bend([770, 300], (x) => smooth(790, 1000, x)),
    head: new Bend([650, 205], (x, y) => (1 - smooth(150, 262, y)) * smooth(585, 625, x) * (1 - smooth(840, 900, x))),
    lean: new Bend(WAIST, all),
  };
}

/* A run, one leg's worth: from the heel coming down, right round to the heel
   coming down again. Degrees: the thigh from straight down (forwards is plus),
   how far the knee's bent, and the shoe's tilt (toe up is plus). The other leg
   is half a turn behind. */
const RUN: [at: number, thigh: number, knee: number, shoe: number][] = [
  [0, 33, 17, 14],
  [0.08, 27, 33, 1],
  [0.18, 9, 40, 0],
  [0.28, -15, 27, -14],
  [0.36, -31, 17, -46],
  [0.46, -34, 48, -78],
  [0.57, -15, 96, -96],
  [0.68, 16, 116, -76],
  [0.78, 41, 101, -40],
  [0.87, 50, 64, -8],
  [0.94, 44, 28, 13],
];
export type Step = [thigh: number, knee: number, shoe: number];
/** the run at some point of the turn, through every key without a corner */
export function stride(p: number): Step {
  p -= Math.floor(p);
  const n = RUN.length;
  let i = n - 1;
  while (RUN[i][0] > p) i--;
  const key = (k: number): [number, Step] => {
    const r = RUN[((k % n) + n) % n];
    return [r[0] + Math.floor(k / n), [r[1], r[2], r[3]]];
  };
  const [t0, a] = key(i - 1);
  const [t1, b] = key(i);
  const [t2, c] = key(i + 1);
  const [t3, d] = key(i + 2);
  const w = t2 - t1;
  const u = (p - t1) / w;
  return b.map((_, j) => {
    const m1 = ((c[j] - a[j]) / (t2 - t0)) * w;
    const m2 = ((d[j] - b[j]) / (t3 - t1)) * w;
    const u2 = u * u;
    const u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * b[j] + (u3 - 2 * u2 + u) * m1 + (3 * u2 - 2 * u3) * c[j] + (u3 - u2) * m2;
  }) as Step;
}
export const blend = (a: Step, b: Step, t: number): Step => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

// how the leg stands in the drawing
const THIGH0 = Math.atan2(KNEE[0] - HIP[0], KNEE[1] - HIP[1]) / DEG;
const SHIN0 = Math.atan2(ANKLE[0] - KNEE[0], ANKLE[1] - KNEE[1]) / DEG;
const SHOE0 = 37;

export function setLeg(b: ReturnType<typeof legBends>, [thigh, knee, shoe]: Step) {
  const hip = THIGH0 - thigh;
  const kn = knee - (THIGH0 - SHIN0);
  b.hip.a = hip * DEG;
  b.knee.a = kn * DEG;
  b.ankle.a = (SHOE0 - hip - kn - shoe) * DEG;
}

/** the sole, from heel to toe, to see how far down a leg reaches */
const SOLE: XY[] = [
  [900, 1196],
  [960, 1165],
  [1030, 1105],
  [1078, 1050],
];
/** how far below the hip the lowest of the sole is, and how far in front of it the middle is (drawing px) */
export function reach(step: Step): XY {
  const b = legBends();
  setLeg(b, step);
  let low = -Infinity;
  let mid = 0;
  for (const p of SOLE) {
    let [x, y] = p;
    for (const k of [b.ankle, b.knee, b.hip]) {
      const w = k.of(p[0], p[1]);
      const c = Math.cos(k.a * w);
      const s = Math.sin(k.a * w);
      const X = x - k.at[0];
      const Y = y - k.at[1];
      x = k.at[0] + X * c - Y * s;
      y = k.at[1] + X * s + Y * c;
    }
    low = Math.max(low, y - HIP[1]);
    mid += (x - HIP[0]) / SOLE.length;
  }
  return [mid, low];
}

/** stood still: his weight on the near leg, and the far foot a little forward */
export const STAND: [near: Step, far: Step] = [
  [-4, 3, 0],
  [12, 8, 0],
];

/** the run, measured: how far the ground goes by in one turn if the shoe on it isn't to slide, and how high the hip rides through it */
export function gait() {
  const N = 96;
  const on = [0.06, 0.3];
  const far = (reach(stride(on[0]))[0] - reach(stride(on[1]))[0]) / (on[1] - on[0]);
  const raw = Array.from({ length: N }, (_, i) => Math.max(reach(stride(i / N))[1], reach(stride(i / N + 0.5))[1]));
  const ride = raw.map((_, i) => {
    let sum = 0;
    let all = 0;
    for (let d = -10; d <= 10; d++) {
      const w = Math.exp((-d * d) / 40);
      sum += raw[(i + d + N) % N] * w;
      all += w;
    }
    // and off the ground twice a turn, between one shoe leaving it and the other coming down
    return sum / all + 40 * Math.max(0, Math.sin((i / N) * Math.PI * 4 - 1.26 * Math.PI)) ** 1.5;
  });
  return {
    far,
    ride: (p: number) => {
      const v = (p - Math.floor(p)) * N;
      const i = Math.floor(v) % N;
      return mix(ride[i], ride[(i + 1) % N], v - Math.floor(v));
    },
  };
}
