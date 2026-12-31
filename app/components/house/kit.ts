import * as THREE from "three";
import { TINT, type Tint } from "./tint";

/* The drawing kit: everything in the house is built out of a few plain solids,
   and each is put down twice, once as the faces to be shaded (shaders.ts: cloth
   patterns, pencil hatching) and once as the lines round it, in ink. All of it
   is gathered into two meshes, so a whole house is two draw calls. */

/** what a face is made of: the numbers the shader knows them by */
export const CLOTH = { plain: 0, pinstripe: 1, gingham: 2, houndstooth: 3, herringbone: 4, dots: 5, windowpane: 6, brick: 7, boards: 8, tiles: 9, print: 10, stripes: 11, glass: 12, slates: 13, grass: 14, ashlar: 15 } as const;
export type Cloth = keyof typeof CLOTH;

const RGB = Object.fromEntries(
  Object.entries(TINT).map(([k, v]) => [k, [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16) / 255)]),
) as Record<Tint, [number, number, number]>;

type V3 = [number, number, number];
type Look = {
  cloth?: Cloth;
  /** the lines round it: how heavy, or 0 for none */
  ink?: number;
};
type BoxLook = Look & {
  /** another tint or cloth for one side */
  top?: Tint;
  side?: Tint;
  front?: Cloth;
  /** shaded into its corners, like the inside of a room */
  inner?: boolean;
  /** sides to leave out, where something else is drawn in the same place: l r u d f b */
  skip?: string;
};

export class Kit {
  private pos: number[] = [];
  private nor: number[] = [];
  private tint: number[] = [];
  /** uv in metres on the face, then the face's own size (0 when it isn't shaded into its corners) */
  private uv: number[] = [];
  /** cloth, room, round */
  private info: number[] = [];
  private index: number[] = [];
  private la: number[] = [];
  private lb: number[] = [];
  private li: number[] = [];
  private stack: THREE.Matrix4[] = [new THREE.Matrix4()];
  private nrm = new THREE.Matrix3();
  /** the room things are being put in (its lamp lights them), or -1 for outside */
  room = -1;
  /** the size of the whole drawing, for the order its lines are drawn in */
  tall = 12;

  private seed = 1;
  /** the same "random" every time, so the house is the same house on every visit */
  rnd(lo = 0, hi = 1) {
    this.seed = (this.seed * 16807) % 2147483647;
    return lo + (this.seed / 2147483647) * (hi - lo);
  }
  reseed(n: number) {
    this.seed = 1 + ((n * 7919) % 2147483000);
  }

  private get m() {
    return this.stack[this.stack.length - 1];
  }
  /** put things down somewhere else: moved, then turned (radians), for as long as `draw` runs */
  at(x: number, y: number, z: number, draw: () => void, ry = 0, rx = 0, rz = 0) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, "YXZ")).setPosition(x, y, z);
    this.stack.push(this.m.clone().multiply(m));
    this.nrm.setFromMatrix4(this.m);
    draw();
    this.stack.pop();
    this.nrm.setFromMatrix4(this.m);
  }

  private v = new THREE.Vector3();
  private vert(p: V3, n: V3, t: Tint, u: number, v: number, dw: number, dh: number, cloth: number, round: number) {
    const q = this.v.set(...p).applyMatrix4(this.m);
    this.pos.push(q.x, q.y, q.z);
    q.set(...n).applyMatrix3(this.nrm).normalize();
    this.nor.push(q.x, q.y, q.z);
    this.tint.push(...RGB[t]);
    this.uv.push(u, v, dw, dh);
    this.info.push(cloth, this.room, round);
    return this.pos.length / 3 - 1;
  }

  /** one line, in ink */
  line(a: V3, b: V3, weight = 1) {
    const p = this.v.set(...a).applyMatrix4(this.m);
    this.la.push(p.x, p.y, p.z);
    const y = p.y;
    p.set(...b).applyMatrix4(this.m);
    this.lb.push(p.x, p.y, p.z);
    // drawn from the ground up, a little out of step
    const when = Math.min(1, Math.max(0, (Math.min(y, p.y) / this.tall) * 0.8 + this.rnd(0, 0.2)));
    this.li.push(weight, this.rnd(0, 100), this.room, when);
  }
  path(pts: V3[], weight = 1, closed = false) {
    for (let i = 1; i < pts.length; i++) this.line(pts[i - 1], pts[i], weight);
    if (closed && pts.length > 2) this.line(pts[pts.length - 1], pts[0], weight);
  }
  /** a loose thread or cable between two points, hanging by `sag` */
  thread(a: V3, b: V3, sag: number, weight = 1, n = 10) {
    const pts: V3[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]);
    }
    this.path(pts, weight);
  }
  ring(x: number, y: number, z: number, r: number, weight = 1, face: "up" | "front" | "side" = "front", n = 26) {
    const pts: V3[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const c = Math.cos(a) * r;
      const s = Math.sin(a) * r;
      pts.push(face === "front" ? [x + c, y + s, z] : face === "up" ? [x + c, y, z + s] : [x, y + c, z + s]);
    }
    this.path(pts, weight, true);
  }

  /** a flat piece with four corners, anticlockwise from the bottom left as you face it */
  quad(p: [V3, V3, V3, V3], t: Tint, look: Look & { inner?: boolean } = {}) {
    const [a, b, , d] = p;
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const w = Math.hypot(...e1);
    const h = Math.hypot(...e2);
    const n: V3 = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const c = CLOTH[look.cloth ?? "plain"];
    const [dw, dh] = look.inner ? [w, h] : [0, 0];
    const i = [this.vert(p[0], n, t, 0, 0, dw, dh, c, 0), this.vert(p[1], n, t, w, 0, dw, dh, c, 0), this.vert(p[2], n, t, w, h, dw, dh, c, 0), this.vert(p[3], n, t, 0, h, dw, dh, c, 0)];
    this.index.push(i[0], i[1], i[2], i[0], i[2], i[3]);
    if (look.ink !== 0) this.path(p, look.ink ?? 1, true);
  }

  /** a box standing on (x, y, z): the middle of its underside */
  box(x: number, y: number, z: number, w: number, h: number, d: number, t: Tint, look: BoxLook = {}) {
    const [l, r, b, f] = [x - w / 2, x + w / 2, z - d / 2, z + d / 2];
    const u = y + h;
    const o = { ink: 0, inner: look.inner, cloth: look.cloth };
    const side = look.side ?? t;
    const has = (c: string) => !look.skip?.includes(c);
    if (has("f")) this.quad([[l, y, f], [r, y, f], [r, u, f], [l, u, f]], t, { ...o, cloth: look.front ?? look.cloth });
    if (has("b")) this.quad([[r, y, b], [l, y, b], [l, u, b], [r, u, b]], t, o);
    if (has("r")) this.quad([[r, y, f], [r, y, b], [r, u, b], [r, u, f]], side, o);
    if (has("l")) this.quad([[l, y, b], [l, y, f], [l, u, f], [l, u, b]], side, o);
    if (has("u")) this.quad([[l, u, f], [r, u, f], [r, u, b], [l, u, b]], look.top ?? t, o);
    if (has("d")) this.quad([[l, y, b], [r, y, b], [r, y, f], [l, y, f]], side, o);
    const k = look.ink ?? 1;
    if (!k) return;
    this.path([[l, y, f], [r, y, f], [r, u, f], [l, u, f]], k, true);
    this.path([[l, y, b], [r, y, b], [r, u, b], [l, u, b]], k, true);
    for (const px of [l, r]) {
      this.line([px, y, f], [px, y, b], k);
      this.line([px, u, f], [px, u, b], k);
    }
  }

  /** something turned on a lathe, standing on (x, y, z): [radius, height] up its side.
      Corners in the profile are inked as rings; `flat` squashes it front to back;
      `leafy` frays its outline into leaves (for a kit that's put down without its depth first) */
  lathe(x: number, y: number, z: number, profile: [number, number][], t: Tint, look: Look & { flat?: number; seg?: number; soft?: boolean; leafy?: boolean | "small" } = {}) {
    const seg = look.seg ?? 20;
    const flat = look.flat ?? 1;
    const k = look.ink ?? 1;
    const c = CLOTH[look.cloth ?? "plain"];
    const slope = profile.slice(1).map(([r, h], i) => Math.atan2(profile[i][0] - r, h - profile[i][1]));
    const ringAt = (r: number, h: number, a: number): V3 => [x + Math.cos(a) * r, y + h, z + Math.sin(a) * r * flat];
    for (let s = 0; s < profile.length - 1; s++) {
      const [r0, h0] = profile[s];
      const [r1, h1] = profile[s + 1];
      if (r0 < 1e-4 && r1 < 1e-4) continue;
      // soft: the normals run on over the joints, so it shades as one curve
      const n0 = look.soft && s > 0 ? (slope[s] + slope[s - 1]) / 2 : slope[s];
      const n1 = look.soft && s < slope.length - 1 ? (slope[s] + slope[s + 1]) / 2 : slope[s];
      // a flat end (a lid) is a face, not a curve: no ink down its sides
      const round = look.leafy ? (look.leafy === "small" ? 3 : 2) : Math.abs(Math.sin(slope[s])) > 0.97 ? 0 : 1;
      const base = this.pos.length / 3;
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * Math.PI * 2;
        const put = (r: number, h: number, n: number) =>
          this.vert(ringAt(r, h, a), [Math.cos(a) * Math.cos(n), Math.sin(n), (Math.sin(a) * Math.cos(n)) / flat], t, a * Math.max(r0, r1), h + (round ? 0 : r), 0, 0, c, round);
        put(r0, h0, n0);
        put(r1, h1, n1);
      }
      for (let i = 0; i < seg; i++) {
        const v = base + i * 2;
        this.index.push(v, v + 1, v + 3, v, v + 3, v + 2);
      }
    }
    if (!k) return;
    profile.forEach(([r, h], i) => {
      if (r < 0.012) return;
      const corner = i === 0 || i === profile.length - 1 || (!look.soft && Math.abs(slope[i] - slope[i - 1]) > 0.35);
      if (!corner) return;
      const pts: V3[] = [];
      for (let j = 0; j < seg; j++) pts.push(ringAt(r, h, (j / seg) * Math.PI * 2));
      this.path(pts, k * 0.8, true);
    });
  }
  /** a plain cylinder */
  cyl(x: number, y: number, z: number, r: number, h: number, t: Tint, look: Look & { seg?: number } = {}) {
    this.lathe(x, y, z, [[0, 0], [r, 0], [r, h], [0, h]], t, look);
  }

  /** a flat shape cut out of board: its outline in x and y, `depth` thick, its back at z = 0 */
  cut(outline: [number, number][], depth: number, t: Tint, look: Look & { edge?: Tint } = {}) {
    const pts = outline.map(([x, y]) => new THREE.Vector2(x, y));
    if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
    const c = CLOTH[look.cloth ?? "plain"];
    const tris = THREE.ShapeUtils.triangulateShape(pts, []);
    for (const [z, nz] of [[depth, 1], [0, -1]] as const) {
      const base = this.pos.length / 3;
      for (const p of pts) this.vert([p.x, p.y, z], [0, 0, nz], t, p.x, p.y, 0, 0, c, 0);
      for (const [i, j, l] of tris) this.index.push(...(nz > 0 ? [base + i, base + j, base + l] : [base + i, base + l, base + j]));
    }
    const k = look.ink ?? 1;
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length];
      this.quad([[p.x, p.y, 0], [q.x, q.y, 0], [q.x, q.y, depth], [p.x, p.y, depth]], look.edge ?? t, { ink: 0 });
      if (!k) return;
      this.line([p.x, p.y, depth], [q.x, q.y, depth], k);
      this.line([p.x, p.y, 0], [q.x, q.y, 0], k * 0.7);
    });
  }

  /** the faces and the lines, ready to draw */
  build() {
    const faces = new THREE.BufferGeometry();
    const f32 = (a: number[], n: number) => new THREE.BufferAttribute(new Float32Array(a), n);
    faces.setAttribute("position", f32(this.pos, 3));
    faces.setAttribute("normal", f32(this.nor, 3));
    faces.setAttribute("aTint", f32(this.tint, 3));
    faces.setAttribute("aUv", f32(this.uv, 4));
    faces.setAttribute("aInfo", f32(this.info, 3));
    faces.setIndex(this.index);
    return { faces, lines: this.la.length ? lineGeometry(this.la, this.lb, this.li) : null };
  }
}

/** each line is one instance of a short ribbon, bent and thickened by the shader */
const JOINTS = 7;
function lineGeometry(a: number[], b: number[], info: number[]) {
  const g = new THREE.InstancedBufferGeometry();
  const strip: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= JOINTS; i++) strip.push(i / JOINTS, -1, 0, i / JOINTS, 1, 0);
  for (let i = 0; i < JOINTS; i++) index.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(strip), 3));
  g.setIndex(index);
  g.setAttribute("iA", new THREE.InstancedBufferAttribute(new Float32Array(a), 3));
  g.setAttribute("iB", new THREE.InstancedBufferAttribute(new Float32Array(b), 3));
  g.setAttribute("iInfo", new THREE.InstancedBufferAttribute(new Float32Array(info), 4));
  g.instanceCount = info.length / 4;
  return g;
}
