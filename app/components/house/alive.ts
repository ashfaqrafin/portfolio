import * as THREE from "three";

/* What moves by itself round the house: the water, the smoke, clouds, falling
   leaves, birds, spray. The shapes are plain (strips, and points); the drawing
   and the moving are done in the shaders (FLOW and MOTE in shaders.ts), from the
   clock alone, so there's nothing to work out for each frame. */

type V3 = [number, number, number];
/** what a strip is: the numbers the shader knows them by */
const FLOW = { fall: 0, brook: 1, pool: 2, smoke: 3, cloud: 4, spill: 5 } as const;
const MOTE = { drop: 0, leaf: 1, bird: 2 } as const;

export class Alive {
  private pos: number[] = [];
  private uv: number[] = [];
  /** kind, half its width, its length, seed */
  private info: number[] = [];
  private index: number[] = [];
  private at: number[] = [];
  private go: number[] = [];
  /** kind, seed, how long it lasts, size */
  private mote: number[] = [];

  private vert(p: V3, u: number, v: number, kind: number, half: number, long: number, seed: number) {
    this.pos.push(...p);
    this.uv.push(u, v);
    this.info.push(kind, half, long, seed);
    return this.pos.length / 3 - 1;
  }
  private quad(a: number, b: number, c: number, d: number) {
    this.index.push(a, b, c, a, c, d);
  }

  /** water running along a path, `w` wide (or as wide as `w` says at each point of it) */
  run(kind: "fall" | "brook" | "spill", path: V3[], w: number | number[], seed = 0) {
    const far = [0];
    for (let i = 1; i < path.length; i++) far.push(far[i - 1] + Math.hypot(...path[i].map((v, j) => v - path[i - 1][j])));
    let last: [number, number] | null = null;
    path.forEach((p, i) => {
      const half = (typeof w === "number" ? w : w[i]) / 2;
      // across the way it's going, and level
      const [a, b] = [path[Math.max(0, i - 1)], path[Math.min(path.length - 1, i + 1)]];
      const [dx, dz] = kind === "brook" ? [b[0] - a[0], b[2] - a[2]] : [0, 1];
      const l = Math.hypot(dx, dz) || 1;
      const [ox, oz] = [(dz / l) * half, (-dx / l) * half];
      const n: [number, number] = [
        this.vert([p[0] - ox, p[1], p[2] - oz], -half, far[i], FLOW[kind], half, far[far.length - 1], seed),
        this.vert([p[0] + ox, p[1], p[2] + oz], half, far[i], FLOW[kind], half, far[far.length - 1], seed),
      ];
      if (last) this.quad(last[0], last[1], n[1], n[0]);
      last = n;
    });
  }
  /** a pool with this shoreline; its rings spread from where the water comes in */
  pool(shore: V3[], from: V3) {
    const uv = (p: V3): [number, number] => [p[0] - from[0], p[2] - from[2]];
    const c: V3 = [0, 1, 2].map((j) => shore.reduce((n, p) => n + p[j], 0) / shore.length) as V3;
    const mid = this.vert(c, ...uv(c), FLOW.pool, 1, 1, 0);
    const ring = shore.map((p) => this.vert(p, ...uv(p), FLOW.pool, 1, 1, 0));
    ring.forEach((v, i) => this.index.push(mid, v, ring[(i + 1) % ring.length]));
  }
  /** something flat that faces the street: the smoke, a cloud. (x, y, z) is the middle of its foot */
  card(kind: "smoke" | "cloud", [x, y, z]: V3, w: number, h: number, seed: number) {
    const v = ([[-1, 0], [1, 0], [1, 1], [-1, 1]] as const).map(([a, b]) => this.vert([x + (a * w) / 2, y + b * h, z], (a * w) / 2, b * h, FLOW[kind], w / 2, h, seed));
    this.quad(v[0], v[1], v[2], v[3]);
  }

  private put(kind: number, at: V3, go: V3, seed: number, life: number, size: number) {
    this.at.push(...at);
    this.go.push(...go);
    this.mote.push(kind, seed, life, size);
  }
  /** spray, thrown up at `at` */
  spray(at: V3, n: number, wide: number, up: number, rnd: (a: number, b: number) => number) {
    for (let i = 0; i < n; i++) this.put(MOTE.drop, [at[0] + rnd(-wide, wide), at[1], at[2] + rnd(-0.05, 0.08)], [rnd(-0.35, 0.35), up * rnd(0.6, 1.1), rnd(0.05, 0.4)], rnd(0, 1), rnd(0.55, 0.85), rnd(0.03, 0.055));
  }
  /** a leaf coming down from `at`, on the wind */
  leaf(at: V3, rnd: (a: number, b: number) => number) {
    this.put(MOTE.leaf, at, [rnd(0.12, 0.42), -rnd(0.34, 0.5), rnd(0.06, 0.24)], rnd(0, 1), rnd(11, 17), rnd(0.2, 0.3));
  }
  /** a bird going round `at`: `round` wide, `deep` front to back */
  bird(at: V3, round: number, deep: number, seed: number, size: number) {
    this.put(MOTE.bird, at, [round, 0.35, deep], seed, 26, size);
  }

  build() {
    const f = (a: number[], n: number) => new THREE.BufferAttribute(new Float32Array(a), n);
    const flow = new THREE.BufferGeometry();
    flow.setAttribute("position", f(this.pos, 3));
    flow.setAttribute("aUv", f(this.uv, 2));
    flow.setAttribute("aInfo", f(this.info, 4));
    flow.setIndex(this.index);
    const motes = new THREE.BufferGeometry();
    motes.setAttribute("position", f(this.at, 3));
    motes.setAttribute("aGo", f(this.go, 3));
    motes.setAttribute("aMote", f(this.mote, 4));
    return { flow, motes };
  }
}
