/* The burin: the tool the film is cut with. It is asked for shapes the way a
   canvas is (paths, fills, strokes, type), and it engraves them, in the
   manner of the lookout on the home page, on the graphics chip:

   - every shape becomes triangles, and a whole frame of them, some tens of
     thousands, goes over in one batch; so the film can move at the full rate
     of the screen, where painting it shape by shape could not;
   - every point of a shape knows where it lies on its own surface: how far
     along, how far across. The pen lines are ruled in those terms, so they
     run the way a sleeve does and travel with it when the arm moves. Nothing
     swims, and nothing flickers: a line belongs to the cloth, not the page;
   - tone is what decides a line's weight: thin in the light, thicker as it
     darkens, crossed by others in the shadows, closed to solid ink in the
     darkest places; and a tone can shade off smoothly over a surface;
   - what keeps its shape (someone in a crowd, a hill) is cut once, kept on
     the chip, and set down again wherever it has got to.

   The finished picture is then printed (`pull`): blurred along the camera's
   own movement when that is fast, as film is; on paper; inside its border.

   Where there is no WebGL 2 the same calls paint a plain canvas (`flat`):
   the drawing without its lines. */

export type Mat = { a: number; b: number; c: number; d: number; e: number; f: number };
/** a colour: as CSS writes it, or as `ink` packs it */
export type Ink = string | number;
export type Box = readonly [number, number, number, number];
/** something cut once and kept: in units of `px`, inside `box` */
export type Rec = { px: number; box: Box; cv?: HTMLCanvasElement; vao?: WebGLVertexArrayObject; n: number; solid?: number };

/** how what is loose on a kept drawing hangs just now: carried this far (x, y), stirring by so much, at such a point in its stir */
export type Live = readonly [x: number, y: number, stir: number, when: number];

export interface G {
  readonly flat: boolean;
  /** something is being cut to be kept: whatever is part of it has to be drawn there and then, not set down */
  readonly keeping: boolean;
  /** pixels to a unit of the stage, before the camera comes any closer */
  unit: number;
  /** the camera is as it is now */
  aim(): void;
  /** how many pixels a unit of what is being drawn comes to, the camera coming closer left out. How finely a thing is drawn goes by this, so that it can't change in the middle of a shot */
  px(): number;
  fillStyle: string; strokeStyle: string; globalAlpha: number;
  lineWidth: number; lineCap: CanvasLineCap; lineJoin: CanvasLineJoin;
  font: string; textAlign: CanvasTextAlign; textBaseline: CanvasTextBaseline;
  save(): void; restore(): void;
  translate(x: number, y: number): void; rotate(a: number): void; scale(x: number, y: number): void;
  transform(a: number, b: number, c: number, d: number, e: number, f: number): void;
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void;
  getTransform(): Mat;
  beginPath(): void; moveTo(x: number, y: number): void; lineTo(x: number, y: number): void; closePath(): void;
  arc(x: number, y: number, r: number, a0: number, a1: number): void;
  ellipse(x: number, y: number, rx: number, ry: number, turn: number, a0: number, a1: number): void;
  rect(x: number, y: number, w: number, h: number): void;
  quadraticCurveTo(x1: number, y1: number, x2: number, y2: number): void;
  fill(): void; stroke(): void; clip(): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  strokeRect(x: number, y: number, w: number, h: number): void;
  fillText(text: string, x: number, y: number): void; strokeText(text: string, x: number, y: number): void;
  measureText(text: string): { width: number };
  /** which way the lines run on whatever is drawn next where it doesn't say, and the point they are fixed to */
  lines(angle: number, x?: number, y?: number): void;
  /** a closed shape through points, filled */
  shape(p: ArrayLike<number>, colour: Ink): void;
  /** a stroke along points: 0 swells in the middle, 1 starts thick and runs out, 2 is even, 3 comes in from nothing and is even after */
  brush(p: ArrayLike<number>, w: number, colour: Ink, how: 0 | 1 | 2 | 3): void;
  /** a surface of `nu` by `nv` points: where they are, where they lie on the cloth (along, across), and their tones. `gap` closes the lines up on something small */
  mesh(nu: number, nv: number, at: ArrayLike<number>, on: ArrayLike<number>, tone: ArrayLike<number>, gap?: number): void;
  /** a soft shadow: an ellipse of lines, thickest in its middle */
  shade(x: number, y: number, rx: number, ry: number, turn: number, colour: string, a: number): void;
  /** a box shaded from one colour to the next: down it, or (`across`) from left to right */
  bands(x0: number, y0: number, x1: number, y1: number, stops: readonly (readonly [number, string])[], across?: boolean): void;
  once(key: string, px: number, box: Box, draw: (g: G) => void): Rec;
  /** sets a kept drawing down at the origin, one of its units `k` long */
  set(r: Rec, k: number, live?: Live): void;
  /** what is drawn next, on something kept, is loose: a stroke by `tip` (0..1) at its far end and `root` at its near one, anything else by `tip` all over. `phase` (0..1): so that no two stir together */
  loose(tip: number, phase?: number, root?: number): void;
}

const inks = new Map<string, number>(), names = new Map<number, string>();
/** a colour in one number: red, green, blue, alpha, a byte each */
export function ink(c: Ink): number {
  if (typeof c === "number") return c;
  let v = inks.get(c);
  if (v === undefined) {
    let r = 0, g = 0, b = 0, a = 255;
    if (c[0] === "#") {
      const n = parseInt(c.slice(1), 16);
      if (c.length < 6) [r, g, b] = [(n >> 8) * 17, ((n >> 4) & 15) * 17, (n & 15) * 17];
      else [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    } else {
      const m = c.match(/[\d.]+/g)!.map(Number);
      [r, g, b] = m;
      if (m.length > 3) a = Math.round(Math.min(1, m[3]) * 255);
    }
    v = ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
    if (inks.size > 9000) inks.clear();
    inks.set(c, v);
  }
  return v;
}
/** and back again, for the plain canvas */
function css(c: Ink): string {
  if (typeof c === "string") return c;
  let s = names.get(c);
  if (!s) {
    s = `rgba(${c & 255},${(c >> 8) & 255},${(c >> 16) & 255},${((c >>> 24) / 255).toFixed(3)})`;
    if (names.size > 4000) names.clear();
    names.set(c, s);
  }
  return s;
}

// ── the shaders ─────────────────────────────────────────────────────────────
const VERT = `#version 300 es
layout(location = 0) in vec2 aP;
layout(location = 1) in vec4 aC;
layout(location = 2) in vec2 aH;
layout(location = 3) in vec2 aE;
layout(location = 4) in uvec4 aK;
uniform mat3 uM;
uniform vec4 uSet; // alpha; how many pixels a unit of its widths is; how many units of the stage one of its own is; how near it is
uniform vec4 uLive; // what is loose: how far it is carried (x, y), how much it stirs, and when
out vec4 vC;
out vec2 vH, vE;
flat out uvec4 vK;
invariant gl_Position;
void main() {
  float ph = float(aK.z) * 0.02464;
  vec2 p = aP + float(aK.w) / 255.0 * (uLive.xy + uLive.z * vec2(sin(uLive.w + ph), 0.7 * cos(uLive.w * 1.21 + ph * 1.7)));
  gl_Position = vec4((uM * vec3(p, 1.0)).xy, uSet.w, 1.0);
  vC = vec4(aC.rgb, aC.a * uSet.x);
  vH = aH * uSet.z;
  vE = aK.x == 3u ? aE : aE * uSet.y;
  vK = aK;
}`;

const FRAG = `#version 300 es
precision highp float;
precision highp int;
in vec4 vC;
in vec2 vH, vE;
flat in uvec4 vK;
uniform sampler2D uGrain, uType;
uniform float uWet, uGap;
out vec4 o;

const vec3 INK = vec3(0.290, 0.047, 0.094);
const vec3 PAPER = vec3(0.973, 0.914, 0.820);
const float P = 0.925;

float lum(vec3 c) { return dot(c, vec3(0.30, 0.59, 0.11)); }
float hash(int x, int y, int z) {
  uvec3 v = uvec3(ivec3(x, y, z) + 65536) * uvec3(1597334677u, 3812015801u, 2798796415u);
  return float(((v.x ^ v.y ^ v.z) * 1597334677u) >> 8) / 16777215.0;
}
// lines ruled along x, one every \`gap\` of y, as heavy as \`k\` (0..1); each is a row of strokes, pressed on and run out
float ruled(vec2 q, float gap, float len, float k, int id) {
  float y = (q.y + (texture(uGrain, q * vec2(0.0011, 0.0016) + float(id) * 0.137).r - 0.5) * gap * 3.4) / gap;
  float soft = fwidth(y) * 1.15;
  int row = int(floor(y));
  float h = hash(row, id, 7), u = q.x / (len * (0.6 + 0.8 * h)) + h * 17.0;
  int cell = int(floor(u));
  float r1 = hash(row, cell, id), f = fract(u);
  float press = smoothstep(0.0, 0.16, f) * (1.0 - smoothstep(0.55 + 0.4 * r1, 1.0, f)) * (0.72 + 0.56 * hash(cell, row, id + 31));
  float w = k * mix(press, 1.0, smoothstep(0.55, 0.95, k));
  float d = abs(fract(y) - 0.5 + (r1 - 0.5) * 0.26) * 2.0;
  // where they are too close to tell apart, what they come to
  return mix(1.0 - smoothstep(w - soft, w + soft, d), k * 0.8, smoothstep(0.55, 1.1, soft));
}

void main() {
  uint kind = vK.x;
  // a line drawn thinner than a pixel is a paler one
  float half_ = vE.y, edge = 1.0;
  if (kind != 3u && half_ < 5e3) edge = clamp(half_ + 0.5 - abs(vE.x), 0.0, 1.0) * min(1.0, half_ * 2.0 + 0.12);
  if (kind == 3u) edge = texture(uType, vE).a;
  float a = vC.a * edge;
  if (a <= 0.002) discard;
  vec3 c = vC.rgb;
  float t = clamp(1.0 - lum(c) / P, 0.0, 1.0), red = smoothstep(0.40, 0.60, c.r - c.g);
  vec3 deep = mix(mix(c, INK, 0.30 + 0.62 * smoothstep(0.1, 0.7, t)), vec3(0.46, 0.03, 0.10), red * 0.85);
  if (kind == 1u) {
    // a line: ink, as it was drawn
    vec3 l = mix(c, deep, 0.45);
    o = vec4(l * a, a);
    return;
  }
  float g = uGap * float(vK.y) / 32.0;
  vec4 slow = texture(uGrain, vH * 0.0031), fine = texture(uGrain, vH * 0.0125 + 0.31);
  float w = mix(0.34, 0.66, max(uWet, red)) * (1.0 + (slow.g - 0.5) * 0.36);
  if (kind == 2u) {
    // a shadow: nothing but its lines, and a breath of tone under them
    float k = t * vC.a * 1.25 - 0.03;
    float l = k > 0.004 ? ruled(vH, 4.3 * g, 62.0 * g, min(k, 1.0), 0) * smoothstep(0.0, 0.05, k) * 0.86 : 0.0;
    float al = l + (1.0 - l) * vC.a * w * 0.8;
    o = vec4(mix(c, deep, l / max(al, 1e-4)) * al, al);
    return;
  }
  vec3 col = mix(PAPER, c, clamp(w, 0.0, 1.0));
  if (t > 0.02) {
    float on = ruled(vH, 4.3 * g, 62.0 * g, clamp((t - 0.05) * 1.08, 0.0, 1.0), 0);
    if (t > 0.465) on = max(on, 0.85 * ruled(vec2(0.8139 * vH.x + 0.5810 * vH.y, 0.8139 * vH.y - 0.5810 * vH.x), 4.9 * g, 40.0 * g, clamp((t - 0.46) * 1.25, 0.0, 1.0), 40));
    // the paper's tooth, where the pen went over lightly
    on *= smoothstep(0.02, 0.09, t) * mix(1.0, smoothstep(0.16, 0.42, fine.b), 0.42 * (1.0 - smoothstep(0.5, 0.8, t)));
    col = mix(col, deep, on * mix(0.88, 0.62, red));
    col = mix(col, mix(c, deep, 0.35), smoothstep(0.785, 0.835, t) * 0.97);
  }
  o = vec4(col * a, a);
}`;

/** what is only there to hide what is behind it */
const BLIND = `#version 300 es
precision mediump float;
void main() {}`;

/* The print. The camera's movement since the last instant smears it (only when there is enough to see); the paper's fibres show through; the border is bare paper with an inked rule. */
const PRINT_V = `#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0); }`;
const PRINT = `#version 300 es
precision highp float;
uniform sampler2D uPic, uGrain;
uniform vec2 uRes;
uniform mat3 uWas;
uniform float uUnit, uNeg, uInset, uRule, uTaps, uFlip;
out vec4 o;
const vec3 INK = vec3(0.290, 0.047, 0.094);
const vec3 PAPER = vec3(0.973, 0.914, 0.820);
void main() {
  vec2 px = vec2(gl_FragCoord.x, uFlip > 0.5 ? gl_FragCoord.y : uRes.y - gl_FragCoord.y);
  vec3 c;
  if (uTaps < 1.5) c = texture(uPic, vec2(px.x, uRes.y - px.y) / uRes).rgb;
  else {
    vec2 v = (uWas * vec3(px, 1.0)).xy - px;
    float n = clamp(ceil(length(v) / 1.6), 1.0, uTaps), j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
    c = vec3(0.0);
    for (float i = 0.0; i < n; i++) {
      vec2 q = px + v * ((i + 0.5 + (n > 1.5 ? j : 0.0)) / n - 0.5);
      c += texture(uPic, vec2(q.x, uRes.y - q.y) / uRes).rgb;
    }
    c /= n;
  }
  c = mix(c, mix(INK, PAPER, smoothstep(0.02, 0.9, 1.0 - dot(c, vec3(0.30, 0.59, 0.11)))), uNeg);
  vec2 p = px / uUnit;
  float fibre = texture(uGrain, p * vec2(0.0011, 0.0052) + 0.63).b, tooth = texture(uGrain, p * 0.0063).b;
  vec3 sheet = vec3(1.0 - 0.05 * (tooth - 0.4) - 0.06 * (fibre - 0.45));
  c *= sheet;
  if (uInset > 0.0) {
    vec2 w = (texture(uGrain, px / uUnit * 0.0045 + 0.4).rg - 0.5) * 3.0 * uUnit, q = min(px + w, uRes - px - w);
    float d = min(q.x, q.y) - uInset;
    c = mix(PAPER * sheet, c, clamp(d + 0.5, 0.0, 1.0));
    c = mix(c, INK, clamp(uRule * 0.5 + 0.5 - abs(d), 0.0, 1.0));
  }
  o = vec4(c, 1.0);
}`;

/** the noise everything hand-made about it comes from: slow (r, g), the paper's tooth (b) */
function grainTile(n: number) {
  const d = new Uint8Array(n * n * 4);
  const rnd = (x: number, y: number, k: number) => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(k, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  /** value noise that tiles: `cells` across */
  const noise = (cells: number, k: number, to: Float32Array, amp: number) => {
    const s = n / cells;
    for (let y = 0; y < n; y++) {
      const gy = y / s, iy = Math.floor(gy), fy = gy - iy, v = fy * fy * (3 - 2 * fy), y1 = (iy + 1) % cells;
      for (let x = 0; x < n; x++) {
        const gx = x / s, ix = Math.floor(gx), fx = gx - ix, u = fx * fx * (3 - 2 * fx), x1 = (ix + 1) % cells;
        const a = rnd(ix, iy, k), b = rnd(x1, iy, k), c = rnd(ix, y1, k), e = rnd(x1, y1, k);
        to[y * n + x] += amp * (a + (b - a) * u + (c - a) * v + (a - b - c + e) * u * v);
      }
    }
  };
  const layers: [number, number][][] = [[[8, 0.55], [16, 0.3], [32, 0.15]], [[8, 0.55], [16, 0.3], [32, 0.15]], [[64, 0.45], [128, 0.55]]];
  layers.forEach((ls, ch) => {
    const f = new Float32Array(n * n);
    ls.forEach(([cells, amp], i) => noise(cells, ch * 17 + i, f, amp));
    for (let i = 0; i < f.length; i++) d[i * 4 + ch] = Math.max(0, Math.min(255, f[i] * 255));
  });
  for (let i = 3; i < d.length; i += 4) d[i] = 255;
  return d;
}

// ── the tool ────────────────────────────────────────────────────────────────
const WORDS = 8; // to a vertex: x, y, colour, along, across, from the middle of the line, half its width, kind
const SURFACE = 0, LINE = 1, SHADE = 2, TYPE = 3, SOLID = 1e4;
/** a sheet being cut: its vertices and the triangles between them */
class Sheet {
  V = new Float32Array(WORDS * 16384);
  U = new Uint32Array(this.V.buffer);
  I = new Uint32Array(65536);
  nv = 0;
  ni = 0;
  room(v: number, i: number) {
    if ((this.nv + v) * WORDS > this.V.length) {
      const V = new Float32Array(Math.max(this.V.length * 2, (this.nv + v) * WORDS));
      V.set(this.V);
      this.V = V;
      this.U = new Uint32Array(V.buffer);
    }
    if (this.ni + i > this.I.length) {
      const I = new Uint32Array(Math.max(this.I.length * 2, this.ni + i));
      I.set(this.I);
      this.I = I;
    }
  }
  /** goes over `n` of its corners again, from `from`, and says once more at the end which triangles let nothing through: how many corners that is */
  solid(from: number, n: number) {
    this.room(0, n);
    const { U, V, I } = this, start = this.ni, hides = (v: number) => (U[v * WORDS + 7] & 255) === SURFACE && V[v * WORDS + 6] > 5e3 && U[v * WORDS + 2] >>> 24 === 255;
    for (let i = from; i < from + n; i += 3)
      if (hides(I[i]) && hides(I[i + 1]) && hides(I[i + 2])) {
        I[this.ni++] = I[i];
        I[this.ni++] = I[i + 1];
        I[this.ni++] = I[i + 2];
      }
    return this.ni - start;
  }
}
type Step = { do: "cut" | "clip" | "free" | "set" | "type"; from: number; n: number; /** what of it is solid: from where, and how much */ over?: number; solid?: number; rec?: Rec; tex?: WebGLTexture; m?: number[]; a?: number; k?: number; z?: number; live?: Live };
type State = { m: number[]; k: number; fill: string; stroke: string; alpha: number; lw: number; cap: CanvasLineCap; join: CanvasLineJoin; font: string; align: CanvasTextAlign; base: CanvasTextBaseline; lc: number; ls: number; lx: number; ly: number; clips: number };

/** a slow wander, for long straight lines: no hand is true */
const WANDER = Float32Array.from({ length: 65 * 65 }, (_, i) => {
  const x = (i % 65) % 64, y = Math.floor(i / 65) % 64, s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s) - 0.5;
});
const wander = (x: number, y: number) => {
  const X = ((x % 64) + 64) % 64, Y = ((y % 64) + 64) % 64, ix = X | 0, iy = Y | 0, fx = X - ix, fy = Y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), i = iy * 65 + ix;
  return (WANDER[i] * (1 - u) + WANDER[i + 1] * u) * (1 - v) + (WANDER[i + 65] * (1 - u) + WANDER[i + 66] * u) * v;
};

export type Print = {
  /** pixels to a unit of the stage, before the shot's own zoom */
  unit: number;
  /** how much colour lies under the lines, 0 .. 1 */
  wet: number;
  /** 0 .. 1: the page as its own negative, paper lines on ink */
  neg: number;
  /** where each pixel was an instant ago, as the camera has it (none: it hasn't moved to speak of) */
  was: number[] | null;
  /** the bare paper round the picture, in pixels, and the rule inside it */
  inset: number; rule: number;
};

export class Burin implements G {
  readonly flat = false;
  private gl: WebGL2RenderingContext;
  private prog!: WebGLProgram;
  private print!: WebGLProgram;
  private blind!: WebGLProgram;
  private at: Record<string, WebGLUniformLocation | null> = {};
  private pat: Record<string, WebGLUniformLocation | null> = {};
  private bat: Record<string, WebGLUniformLocation | null> = {};
  private vao!: WebGLVertexArrayObject;
  private vbo!: WebGLBuffer;
  private ibo!: WebGLBuffer;
  private vroom = 0;
  private iroom = 0;
  private big: { w: number; h: number; ms: WebGLFramebuffer; mc: WebGLRenderbuffer; md: WebGLRenderbuffer; fb: WebGLFramebuffer; tex: WebGLTexture } | null = null;
  private kept = new Map<string, Rec>();
  private types = new Map<string, { tex: WebGLTexture; x: number; y: number; w: number; h: number }>();
  private pen = document.createElement("canvas").getContext("2d")!;
  private widths = new Map<string, number>();
  lost = false;
  /** how many triangles the last frame took (for measuring) */
  count = 0;

  private s = new Sheet();
  private steps: Step[] = [];
  private from = 0;
  private W = 1;
  private H = 1;
  private recording = false;
  get keeping() {
    return this.recording;
  }
  /** the camera's scale: what a unit of the stage comes to in pixels */
  private base = 1;
  unit = 1;

  // the path in hand, in its own coordinates
  private p = new Float64Array(8192);
  private np = 0;
  private subs: number[] = [];
  private shut: boolean[] = [];
  private X = new Float64Array(4096);
  private Y = new Float64Array(4096);
  private L = new Int32Array(4096);

  // the state, as a canvas keeps it
  private a = 1; private b = 0; private c = 0; private d = 1; private e = 0; private f = 0;
  private k = 1;
  fillStyle = "#000"; strokeStyle = "#000"; globalAlpha = 1;
  lineWidth = 1; lineCap: CanvasLineCap = "butt"; lineJoin: CanvasLineJoin = "miter";
  font = "10px serif"; textAlign: CanvasTextAlign = "start"; textBaseline: CanvasTextBaseline = "alphabetic";
  private lc = 1; private ls = 0; private lx = 0; private ly = 0;
  /** what each vertex says of how loose it is, already in its place */
  private mark = 0; private tip = 0; private root = 0;
  private stack: State[] = [];
  private depth = 0;
  private clips: { from: number; n: number }[] = [];

  /** null where there is no WebGL 2 to cut with, or where it would only be pretended, without a graphics chip: that is far too slow */
  static on(canvas: HTMLCanvasElement): Burin | null {
    try {
      const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true });
      if (!gl) return null;
      // (some browsers don't say so when asked, but the name gives it away)
      const named = gl.getExtension("WEBGL_debug_renderer_info");
      if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(String(gl.getParameter(named ? named.UNMASKED_RENDERER_WEBGL : gl.RENDERER)))) {
        gl.getExtension("WEBGL_lose_context")?.loseContext();
        return null;
      }
      return new Burin(gl, canvas);
    } catch {
      return null;
    }
  }
  private constructor(gl: WebGL2RenderingContext, private canvas: HTMLCanvasElement) {
    this.gl = gl;
    canvas.addEventListener("webglcontextlost", this.lose);
    canvas.addEventListener("webglcontextrestored", this.found);
    this.ready();
  }
  private lose = (e: Event) => {
    e.preventDefault();
    this.lost = true;
  };
  private found = () => {
    this.kept.clear();
    this.types.clear();
    this.big = null;
    this.vroom = this.iroom = 0;
    this.ready();
    this.lost = false;
  };

  private ready() {
    const gl = this.gl;
    const program = (vert: string, frag: string) => {
      const prog = gl.createProgram()!;
      for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, src);
        gl.compileShader(s);
        gl.attachShader(prog, s);
      }
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS) && !gl.isContextLost())
        throw new Error([gl.getProgramInfoLog(prog), ...gl.getAttachedShaders(prog)!.map((s) => gl.getShaderInfoLog(s))].join("\n"));
      return prog;
    };
    this.prog = program(VERT, FRAG);
    this.print = program(PRINT_V, PRINT);
    this.blind = program(VERT, BLIND);
    for (const u of ["uM", "uSet", "uLive", "uGrain", "uType", "uWet", "uGap"]) this.at[u] = gl.getUniformLocation(this.prog, u);
    for (const u of ["uM", "uSet", "uLive"]) this.bat[u] = gl.getUniformLocation(this.blind, u);
    for (const u of ["uPic", "uGrain", "uRes", "uWas", "uUnit", "uNeg", "uInset", "uRule", "uTaps", "uFlip"]) this.pat[u] = gl.getUniformLocation(this.print, u);
    this.vbo = gl.createBuffer()!;
    this.ibo = gl.createBuffer()!;
    this.vao = this.array(this.vbo, this.ibo);
    const n = 256;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, grainTile(n));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.useProgram(this.prog);
    gl.uniform1i(this.at.uGrain, 1);
    gl.uniform1i(this.at.uType, 2);
    gl.useProgram(this.print);
    gl.uniform1i(this.pat.uPic, 0);
    gl.uniform1i(this.pat.uGrain, 1);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.DITHER);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  private array(vbo: WebGLBuffer, ibo: WebGLBuffer) {
    const gl = this.gl, vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    for (let i = 0; i < 5; i++) gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 32, 0);
    gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 32, 8);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 12);
    gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 32, 20);
    gl.vertexAttribIPointer(4, 4, gl.UNSIGNED_BYTE, 32, 28);
    gl.bindVertexArray(null);
    return vao;
  }

  /** nothing on the sheet but a colour */
  blank(c: string) {
    const gl = this.gl, v = ink(c);
    if (this.lost) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.clearColor((v & 255) / 255, ((v >> 8) & 255) / 255, ((v >> 16) & 255) / 255, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  // ── a frame ──
  /** a clean sheet, `w` by `h` pixels; `unit` of them to a unit of the stage */
  begin(w: number, h: number, unit: number) {
    this.W = w;
    this.H = h;
    this.unit = unit;
    this.base = unit;
    this.s.nv = this.s.ni = this.from = 0;
    this.steps.length = this.clips.length = this.depth = 0;
    this.setTransform(1, 0, 0, 1, 0, 0);
    this.globalAlpha = 1;
    this.lines(0);
  }
  /** (lines are spaced in its units) */
  aim() {
    this.base = this.k;
  }
  px() {
    return (this.k / this.base) * this.unit;
  }
  private step(what: Step["do"], more: Partial<Step> = {}) {
    if (this.recording) return;
    if (this.s.ni > this.from) this.steps.push({ do: "cut", from: this.from, n: this.s.ni - this.from });
    this.from = this.s.ni;
    if (what !== "cut") this.steps.push({ do: what, from: 0, n: 0, ...more });
  }

  private frame(w: number, h: number) {
    if (this.big?.w === w && this.big.h === h) return this.big;
    const gl = this.gl, old = this.big;
    if (old) {
      gl.deleteFramebuffer(old.ms);
      gl.deleteFramebuffer(old.fb);
      gl.deleteRenderbuffer(old.mc);
      gl.deleteRenderbuffer(old.md);
      gl.deleteTexture(old.tex);
    }
    const ms = gl.createFramebuffer()!, fb = gl.createFramebuffer()!, mc = gl.createRenderbuffer()!, md = gl.createRenderbuffer()!, tex = gl.createTexture()!;
    const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) as number);
    gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
    gl.bindRenderbuffer(gl.RENDERBUFFER, mc);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA8, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, mc);
    gl.bindRenderbuffer(gl.RENDERBUFFER, md);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH24_STENCIL8, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, md);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return (this.big = { w, h, ms, mc, md, fb, tex });
  }

  /** the box a window lies in, in the chip's own terms (from the bottom left), and inside the one it is cut in, if it is in one */
  private within(q: Step, out: readonly number[] = [0, 0, this.W, this.H]): [number, number, number, number] {
    const { V, I } = this.s;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = q.from; i < q.from + q.n; i++) {
      const v = I[i] * WORDS;
      x0 = Math.min(x0, V[v]);
      x1 = Math.max(x1, V[v]);
      y0 = Math.min(y0, V[v + 1]);
      y1 = Math.max(y1, V[v + 1]);
    }
    const l = Math.max(out[0], Math.floor(x0) - 1), b = Math.max(out[1], this.H - Math.ceil(y1) - 1), r = Math.min(out[0] + out[2], Math.ceil(x1) + 1), t = Math.min(out[1] + out[3], this.H - Math.floor(y0) + 1);
    return [l, b, Math.max(0, r - l), Math.max(0, t - b)];
  }

  /** cuts everything that has been asked for, and prints it: on the canvas, or (`to`) as pixels, top row first */
  pull(p: Print, to?: Uint8ClampedArray) {
    const gl = this.gl, { W, H, s } = this;
    if (this.lost || gl.isContextLost()) return;
    this.step("cut");
    this.count = s.ni / 3;
    const big = this.frame(W, H), { steps } = this;
    /* Where a frame is a great many things one over another, as a crowd is, most of what would be cut is hidden by what comes after. So what is
       solid in each is put down first, nearest first, as nothing but how near it is; and then only what will be seen is cut. */
    const deep = steps.reduce((n, q) => n + (q.do === "set" ? 1 : 0), 0) > 20, near = (i: number) => (deep ? 1 - (2 * (i + 1)) / (steps.length + 1) : 0);
    if (deep) {
      let inside = 0;
      steps.forEach((q, i) => {
        if (q.do === "clip") inside++;
        else if (q.do === "free") inside--;
        if (inside || !i) return;
        if (q.do === "set") {
          q.over = q.rec!.n;
          q.solid = q.a! >= 1 ? q.rec!.solid : 0;
        } else if (q.do === "cut") {
          q.over = s.ni;
          q.solid = s.solid(q.from, q.n);
        }
      });
    }
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    if (s.nv * 32 > this.vroom) gl.bufferData(gl.ARRAY_BUFFER, (this.vroom = Math.ceil(s.nv * 1.5) * 32), gl.STREAM_DRAW);
    else gl.bufferData(gl.ARRAY_BUFFER, this.vroom, gl.STREAM_DRAW);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.V, 0, s.nv * WORDS);
    gl.bindVertexArray(this.vao);
    if (s.ni * 4 > this.iroom) this.iroom = Math.ceil(s.ni * 1.5) * 4;
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.iroom, gl.STREAM_DRAW);
    gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, s.I, 0, s.ni);

    gl.bindFramebuffer(gl.FRAMEBUFFER, big.ms);
    gl.viewport(0, 0, W, H);
    gl.clearColor(0.973, 0.914, 0.82, 1);
    gl.clearStencil(0);
    gl.clearDepth(1);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const px = [2 / W, 0, 0, 0, -2 / H, 0, -1, 1, 1];
    let whole = false, level = 0;
    const boxes: [number, number, number, number][] = [];
    /** what is drawn next is on this frame's own sheet, `z` near */
    const home = (z: number, at = this.at) => {
      if (!whole) {
        gl.bindVertexArray(this.vao);
        gl.uniformMatrix3fv(at.uM, false, px);
        gl.uniform4f(at.uLive, 0, 0, 0, 0);
      }
      if (!whole || deep) gl.uniform4f(at.uSet, 1, 1, 1, z);
      whole = true;
    };
    /** or it is a kept drawing, set down there */
    const away = (q: Step, z: number, at = this.at) => {
      const m = q.m!, X = 2 / W, Y = -2 / H, v = q.live, px1 = q.rec!.px;
      gl.bindVertexArray(q.rec!.vao!);
      gl.uniformMatrix3fv(at.uM, false, [m[0] * X, m[1] * Y, 0, m[2] * X, m[3] * Y, 0, m[4] * X - 1, m[5] * Y + 1, 1]);
      gl.uniform4f(at.uSet, q.a!, q.k!, q.z!, z);
      if (v) gl.uniform4f(at.uLive, v[0] * px1, v[1] * px1, v[2] * px1, v[3]);
      else gl.uniform4f(at.uLive, 0, 0, 0, 0);
      whole = false;
    };
    if (deep) {
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LESS);
      gl.colorMask(false, false, false, false);
      gl.useProgram(this.blind);
      for (let i = steps.length - 1; i > 0; i--) {
        const q = steps[i];
        if (!q.solid) continue;
        if (q.do === "set") away(q, near(i), this.bat);
        else home(near(i), this.bat);
        gl.drawElements(gl.TRIANGLES, q.solid, gl.UNSIGNED_INT, q.over! * 4);
      }
      gl.colorMask(true, true, true, true);
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(false);
      whole = false;
    }
    gl.enable(gl.BLEND);
    gl.useProgram(this.prog);
    gl.uniform1f(this.at.uWet, p.wet);
    // lines never closer than three pixels: past that they are only grey
    gl.uniform1f(this.at.uGap, Math.max(1, 3.1 / (4.3 * p.unit)));
    for (const [i, q] of steps.entries()) {
      if (q.do === "cut") {
        home(near(i));
        gl.drawElements(gl.TRIANGLES, q.n, gl.UNSIGNED_INT, q.from * 4);
      } else if (q.do === "type") {
        home(near(i));
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, q.tex!);
        gl.drawElements(gl.TRIANGLES, q.n, gl.UNSIGNED_INT, q.from * 4);
      } else if (q.do === "set") {
        away(q, near(i));
        gl.drawElements(gl.TRIANGLES, q.rec!.n, gl.UNSIGNED_INT, 0);
        this.count += q.rec!.n / 3;
      } else {
        // a window cut in the picture: only where the count is right is anything drawn, and nothing at all is tried outside the box it lies in
        home(-1);
        const open = q.do === "clip";
        if (open) boxes.push(this.within(q, boxes[boxes.length - 1]));
        if (!level) {
          gl.enable(gl.STENCIL_TEST);
          gl.enable(gl.SCISSOR_TEST);
        }
        gl.scissor(...boxes[boxes.length - 1]);
        gl.colorMask(false, false, false, false);
        gl.stencilFunc(gl.EQUAL, level, 255);
        gl.stencilOp(gl.KEEP, gl.KEEP, open ? gl.INCR : gl.DECR);
        gl.drawElements(gl.TRIANGLES, q.n, gl.UNSIGNED_INT, q.from * 4);
        level += open ? 1 : -1;
        gl.colorMask(true, true, true, true);
        gl.stencilFunc(gl.EQUAL, level, 255);
        gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
        if (!open) {
          boxes.pop();
          if (level) gl.scissor(...boxes[boxes.length - 1]);
        }
        if (!level) {
          gl.disable(gl.STENCIL_TEST);
          gl.disable(gl.SCISSOR_TEST);
        }
      }
    }
    if (level) {
      gl.disable(gl.STENCIL_TEST);
      gl.disable(gl.SCISSOR_TEST);
    }
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, big.ms);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, big.fb);
    gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_STENCIL_ATTACHMENT]);

    let proof: WebGLFramebuffer | null = null, sheet: WebGLTexture | null = null;
    if (to) {
      proof = gl.createFramebuffer();
      sheet = gl.createTexture();
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, sheet);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, W, H);
      gl.bindFramebuffer(gl.FRAMEBUFFER, proof);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sheet, 0);
    } else gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(this.print);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, big.tex);
    gl.uniform2f(this.pat.uRes, W, H);
    gl.uniformMatrix3fv(this.pat.uWas, false, p.was ?? [1, 0, 0, 0, 1, 0, 0, 0, 1]);
    gl.uniform1f(this.pat.uTaps, p.was ? 14 : 1);
    gl.uniform1f(this.pat.uUnit, p.unit);
    gl.uniform1f(this.pat.uNeg, p.neg);
    gl.uniform1f(this.pat.uInset, p.inset);
    gl.uniform1f(this.pat.uRule, p.rule);
    gl.uniform1f(this.pat.uFlip, to ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (to) {
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(to.buffer));
      gl.deleteFramebuffer(proof);
      gl.deleteTexture(sheet);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
  }

  // ── the state ──
  save() {
    const s = (this.stack[this.depth] ??= {} as State);
    s.m = [this.a, this.b, this.c, this.d, this.e, this.f];
    s.k = this.k;
    s.fill = this.fillStyle;
    s.stroke = this.strokeStyle;
    s.alpha = this.globalAlpha;
    s.lw = this.lineWidth;
    s.cap = this.lineCap;
    s.join = this.lineJoin;
    s.font = this.font;
    s.align = this.textAlign;
    s.base = this.textBaseline;
    s.lc = this.lc;
    s.ls = this.ls;
    s.lx = this.lx;
    s.ly = this.ly;
    s.clips = this.clips.length;
    this.depth++;
  }
  restore() {
    if (!this.depth) return;
    const s = this.stack[--this.depth];
    [this.a, this.b, this.c, this.d, this.e, this.f] = s.m;
    this.k = s.k;
    this.fillStyle = s.fill;
    this.strokeStyle = s.stroke;
    this.globalAlpha = s.alpha;
    this.lineWidth = s.lw;
    this.lineCap = s.cap;
    this.lineJoin = s.join;
    this.font = s.font;
    this.textAlign = s.align;
    this.textBaseline = s.base;
    this.lc = s.lc;
    this.ls = s.ls;
    this.lx = s.lx;
    this.ly = s.ly;
    while (this.clips.length > s.clips) this.step("free", this.clips.pop());
  }
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number) {
    this.a = a;
    this.b = b;
    this.c = c;
    this.d = d;
    this.e = e;
    this.f = f;
    this.k = Math.sqrt(Math.abs(a * d - b * c));
  }
  transform(a: number, b: number, c: number, d: number, e: number, f: number) {
    this.setTransform(this.a * a + this.c * b, this.b * a + this.d * b, this.a * c + this.c * d, this.b * c + this.d * d, this.a * e + this.c * f + this.e, this.b * e + this.d * f + this.f);
  }
  translate(x: number, y: number) {
    this.e += this.a * x + this.c * y;
    this.f += this.b * x + this.d * y;
  }
  rotate(t: number) {
    const c = Math.cos(t), s = Math.sin(t);
    this.transform(c, s, -s, c, 0, 0);
  }
  scale(x: number, y: number) {
    this.transform(x, 0, 0, y, 0, 0);
  }
  getTransform(): Mat {
    return { a: this.a, b: this.b, c: this.c, d: this.d, e: this.e, f: this.f };
  }
  lines(angle: number, x = 0, y = 0) {
    this.lc = Math.cos(angle);
    this.ls = Math.sin(angle);
    this.lx = x;
    this.ly = y;
  }

  loose(tip: number, phase = 0, root = 0) {
    this.tip = Math.round(Math.max(0, Math.min(1, tip)) * 255);
    this.root = Math.round(Math.max(0, Math.min(1, root)) * 255);
    this.mark = (((this.tip << 24) >>> 0) + (Math.floor((phase - Math.floor(phase)) * 255) << 16)) >>> 0;
  }

  // ── points ──
  private colour(c: Ink) {
    const v = ink(c), g = this.globalAlpha;
    return g >= 1 ? v : ((Math.round((v >>> 24) * Math.max(0, g)) << 24) | (v & 0xffffff)) >>> 0;
  }
  /** one vertex, at pixels (x, y) */
  private put(x: number, y: number, col: number, h: number, v: number, e: number, w: number, kind: number) {
    const s = this.s, i = s.nv * WORDS, V = s.V;
    V[i] = x;
    V[i + 1] = y;
    s.U[i + 2] = col;
    V[i + 3] = h;
    V[i + 4] = v;
    V[i + 5] = e;
    V[i + 6] = w;
    s.U[i + 7] = (kind + this.mark) >>> 0;
    s.nv++;
  }
  /** one point of a flat shape, whose lines lie as the ground's do */
  private spot(x: number, y: number, col: number, kind: number) {
    const q = this.k / this.base, dx = (x - this.lx) * q, dy = (y - this.ly) * q;
    this.put(this.a * x + this.c * y + this.e, this.b * x + this.d * y + this.f, col, this.lc * dx + this.ls * dy, this.lc * dy - this.ls * dx, 0, SOLID, kind);
  }
  private tri(a: number, b: number, c: number) {
    const s = this.s;
    s.I[s.ni++] = a;
    s.I[s.ni++] = b;
    s.I[s.ni++] = c;
  }
  /** a simple polygon, however it bends, from `n` points of `p` starting at the `i0`th */
  private polygon(p: ArrayLike<number>, i0: number, n: number, col: number, kind: number) {
    const at = i0 * 2;
    while (n > 3 && Math.abs(p[at] - p[at + n * 2 - 2]) < 1e-6 && Math.abs(p[at + 1] - p[at + n * 2 - 1]) < 1e-6) n--;
    if (n < 3) return;
    const s = this.s;
    s.room(n + 1, n * 3 + 3);
    const v0 = s.nv;
    let area = 0, cx = 0, cy = 0, left = 0, right = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, k = (i + 2) % n, x0 = p[at + i * 2], y0 = p[at + i * 2 + 1], x1 = p[at + j * 2], y1 = p[at + j * 2 + 1];
      area += x0 * y1 - x1 * y0;
      cx += x0;
      cy += y0;
      const z = (x1 - x0) * (p[at + k * 2 + 1] - y1) - (y1 - y0) * (p[at + k * 2] - x1);
      if (z > 1e-7) left++;
      else if (z < -1e-7) right++;
      this.spot(x0, y0, col, kind);
    }
    if (!left || !right) {
      for (let i = 1; i < n - 1; i++) this.tri(v0, v0 + i, v0 + i + 1);
      return;
    }
    cx /= n;
    cy /= n;
    // seen whole from its middle, as most things are: a fan from there
    const turn = area > 0 ? 1 : -1;
    let star = true;
    for (let i = 0; i < n && star; i++) {
      const j = (i + 1) % n;
      if (((p[at + i * 2] - cx) * (p[at + j * 2 + 1] - cy) - (p[at + i * 2 + 1] - cy) * (p[at + j * 2] - cx)) * turn < 0) star = false;
    }
    if (star) {
      this.spot(cx, cy, col, kind);
      for (let i = 0; i < n; i++) this.tri(v0 + n, v0 + i, v0 + ((i + 1) % n));
      return;
    }
    // otherwise its ears are cut off, one at a time
    if (n > this.L.length) this.L = new Int32Array(n * 2);
    const L = this.L;
    for (let i = 0; i < n; i++) L[i] = i;
    let m = n, i = 0, stuck = 0;
    while (m > 3 && stuck < m) {
      const a = L[(i + m - 1) % m], b = L[i % m], c = L[(i + 1) % m];
      const ax = p[at + a * 2], ay = p[at + a * 2 + 1], bx = p[at + b * 2], by = p[at + b * 2 + 1], ex = p[at + c * 2], ey = p[at + c * 2 + 1];
      let ear = ((bx - ax) * (ey - by) - (by - ay) * (ex - bx)) * turn > 0;
      for (let q = 0; q < m && ear; q++) {
        const o = L[q];
        if (o === a || o === b || o === c) continue;
        const x = p[at + o * 2], y = p[at + o * 2 + 1];
        if (((bx - ax) * (y - ay) - (by - ay) * (x - ax)) * turn > 0 && ((ex - bx) * (y - by) - (ey - by) * (x - bx)) * turn > 0 && ((ax - ex) * (y - ey) - (ay - ey) * (x - ex)) * turn > 0) ear = false;
      }
      if (ear) {
        this.tri(v0 + a, v0 + b, v0 + c);
        L.copyWithin(i % m, (i % m) + 1, m);
        m--;
        i = (i + 1) % m;
        stuck = 0;
      } else {
        i = (i + 1) % m;
        stuck++;
      }
    }
    for (let q = 1; q < m - 1; q++) this.tri(v0 + L[0], v0 + L[q], v0 + L[q + 1]);
  }

  // ── shapes ──
  shape(p: ArrayLike<number>, colour: Ink) {
    this.polygon(p, 0, p.length >> 1, this.colour(colour), 0x2000 | SURFACE);
  }
  fillRect(x: number, y: number, w: number, h: number) {
    this.s.room(4, 6);
    const col = this.colour(this.fillStyle), v = this.s.nv, kind = 0x2000 | SURFACE;
    this.spot(x, y, col, kind);
    this.spot(x + w, y, col, kind);
    this.spot(x + w, y + h, col, kind);
    this.spot(x, y + h, col, kind);
    this.tri(v, v + 1, v + 2);
    this.tri(v, v + 2, v + 3);
  }
  bands(x0: number, y0: number, x1: number, y1: number, stops: readonly (readonly [number, string])[], across = false) {
    const n = stops.length + 2, v = this.s.nv, kind = 0x2000 | SURFACE;
    this.s.room(n * 2, n * 6);
    for (let i = 0; i < n; i++) {
      // the first colour goes on above the first stop, the last below the last
      const q = Math.max(0, Math.min(n - 3, i - 1)), col = this.colour(stops[q][1]), f = i === 0 ? -9 : i === n - 1 ? 10 : stops[q][0];
      const x = x0 + (x1 - x0) * f, y = y0 + (y1 - y0) * f;
      this.spot(across ? x : x0, across ? y0 : y, col, kind);
      this.spot(across ? x : x1, across ? y1 : y, col, kind);
      if (i) {
        this.tri(v + i * 2 - 2, v + i * 2 - 1, v + i * 2);
        this.tri(v + i * 2 - 1, v + i * 2 + 1, v + i * 2);
      }
    }
  }
  shade(x: number, y: number, rx: number, ry: number, turn: number, colour: string, a: number) {
    const n = 28, rings = [0.18, 0.42, 0.7, 1], how = [0.94, 0.76, 0.32, 0], c = Math.cos(turn), s = Math.sin(turn), v = this.s.nv, was = this.globalAlpha;
    this.s.room(1 + n * rings.length, n * 3 * (rings.length * 2 - 1));
    this.globalAlpha = was * a;
    this.spot(x, y, this.colour(colour), 0x2000 | SHADE);
    for (let r = 0; r < rings.length; r++) {
      this.globalAlpha = was * a * how[r];
      const col = this.colour(colour);
      for (let i = 0; i < n; i++) {
        const t = (i / n) * 6.2831853, px = Math.cos(t) * rx * rings[r], py = Math.sin(t) * ry * rings[r], j = (i + 1) % n, q = v + 1 + (r - 1) * n, o = v + 1 + r * n;
        this.spot(x + c * px - s * py, y + s * px + c * py, col, 0x2000 | SHADE);
        if (!r) this.tri(v, o + i, o + j);
        else {
          this.tri(q + i, o + i, o + j);
          this.tri(q + i, o + j, q + j);
        }
      }
    }
    this.globalAlpha = was;
  }
  mesh(nu: number, nv: number, at: ArrayLike<number>, on: ArrayLike<number>, tone: ArrayLike<number>, gap = 1) {
    const s = this.s, v0 = s.nv, kind = (Math.max(1, Math.min(255, Math.round(gap * 32))) << 8) | SURFACE, { a, b, c, d, e, f } = this, q = this.k / this.base, dim = this.globalAlpha < 1;
    s.room(nu * nv, (nu - 1) * (nv - 1) * 6);
    for (let i = 0; i < nu * nv; i++) {
      const x = at[i * 2], y = at[i * 2 + 1];
      this.put(a * x + c * y + e, b * x + d * y + f, dim ? this.colour(tone[i]) : tone[i], on[i * 2] * q, on[i * 2 + 1] * q, 0, SOLID, kind);
    }
    for (let i = 0; i < nu - 1; i++)
      for (let j = 0; j < nv - 1; j++) {
        const o = v0 + i * nv + j;
        this.tri(o, o + 1, o + nv);
        this.tri(o + 1, o + nv + 1, o + nv);
      }
  }
  brush(p: ArrayLike<number>, w: number, colour: Ink, how: 0 | 1 | 2 | 3) {
    const n = p.length >> 1;
    if (n < 2 || w <= 0) return;
    if (n > this.X.length) {
      this.X = new Float64Array(n * 2);
      this.Y = new Float64Array(n * 2);
    }
    const { a, b, c, d, e, f, X, Y } = this, hw = (w * this.k) / 2;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < n; i++) {
      const x = p[i * 2], y = p[i * 2 + 1], u = (X[i] = a * x + c * y + e), v = (Y[i] = b * x + d * y + f);
      if (u < x0) x0 = u;
      if (u > x1) x1 = u;
      if (v < y0) y0 = v;
      if (v > y1) y1 = v;
    }
    if (!this.recording && (x1 < -hw || y1 < -hw || x0 > this.W + hw || y0 > this.H + hw)) return;
    // a broad stroke is a surface, with lines of its own; a thin one is a line
    const units = (w * this.k) / this.base, kind = 0x2000 | (units > 13 ? SURFACE : LINE), col = this.colour(colour);
    this.strip(n, hw, how, col, kind, false);
  }
  /** a strip of ink along the points in X and Y (in pixels), `hw` to each side */
  private strip(n: number, hw: number, how: 0 | 1 | 2 | 3, col: number, kind: number, ring: boolean) {
    const s = this.s, { X, Y, base } = this, soft = 0.75 * (this.recording ? this.k : 1);
    s.room(n * 2, n * 6);
    const v0 = s.nv;
    let len = 0;
    for (let i = 0; i < n; i++) {
      const i0 = i ? i - 1 : ring ? n - 2 : 0, i1 = i < n - 1 ? i + 1 : ring ? 1 : n - 1;
      let dx = X[i1] - X[i0], dy = Y[i1] - Y[i0];
      const l = Math.sqrt(dx * dx + dy * dy) || 1;
      dx /= l;
      dy /= l;
      if (i) len += Math.sqrt((X[i] - X[i - 1]) ** 2 + (Y[i] - Y[i - 1]) ** 2) / base;
      const u = i / (n - 1), t = how === 2 ? 1 : how === 1 ? 1 - u * 0.94 : how === 3 ? Math.min(1, u * 5) : Math.pow(Math.sin(Math.PI * u), 0.6), h = hw * Math.max(0.05, t || 0), r = h + soft, v = h / base;
      if (this.tip) this.mark = ((this.mark & 0xffffff) + ((Math.round(this.root + (this.tip - this.root) * Math.pow(u, 1.3)) << 24) >>> 0)) >>> 0;
      this.put(X[i] - dy * r, Y[i] + dx * r, col, len, v, r, h, kind);
      this.put(X[i] + dy * r, Y[i] - dx * r, col, len, -v, -r, h, kind);
      if (i) {
        const o = v0 + i * 2;
        this.tri(o - 2, o - 1, o);
        this.tri(o - 1, o + 1, o);
      }
    }
  }
  /** a round end, or the outside of a corner */
  private dot(x: number, y: number, hw: number, col: number, kind: number) {
    const s = this.s, n = hw < 3 ? 8 : 14, soft = 0.75 * (this.recording ? this.k : 1), v0 = s.nv;
    s.room(n + 1, n * 3);
    this.put(x, y, col, 0, 0, 0, hw, kind);
    for (let i = 0; i < n; i++) {
      const t = (i / n) * 6.2831853;
      this.put(x + Math.cos(t) * (hw + soft), y + Math.sin(t) * (hw + soft), col, 0, 0, hw + soft, hw, kind);
      this.tri(v0, v0 + 1 + i, v0 + 1 + ((i + 1) % n));
    }
  }

  // ── paths ──
  beginPath() {
    this.np = 0;
    this.subs.length = this.shut.length = 0;
  }
  moveTo(x: number, y: number) {
    this.subs.push(this.np);
    this.shut.push(false);
    this.lineToo(x, y);
  }
  private lineToo(x: number, y: number) {
    if (this.np * 2 + 2 > this.p.length) {
      const p = new Float64Array(this.p.length * 2);
      p.set(this.p);
      this.p = p;
    }
    this.p[this.np * 2] = x;
    this.p[this.np * 2 + 1] = y;
    this.np++;
  }
  lineTo(x: number, y: number) {
    if (!this.subs.length) this.moveTo(x, y);
    else this.lineToo(x, y);
  }
  closePath() {
    if (this.shut.length) this.shut[this.shut.length - 1] = true;
  }
  rect(x: number, y: number, w: number, h: number) {
    this.moveTo(x, y);
    this.lineToo(x + w, y);
    this.lineToo(x + w, y + h);
    this.lineToo(x, y + h);
    this.closePath();
  }
  arc(x: number, y: number, r: number, a0: number, a1: number) {
    this.ellipse(x, y, r, r, 0, a0, a1);
  }
  ellipse(x: number, y: number, rx: number, ry: number, turn: number, a0: number, a1: number) {
    // the way a canvas does it: clockwise, on past the start if it has to
    const span = Math.min(a1 < a0 ? 6.2831853 - ((a0 - a1) % 6.2831853) : a1 - a0, 6.2831853), n = Math.max(4, Math.ceil((span / 6.2831853) * Math.min(120, 10 + Math.sqrt(Math.max(rx, ry) * this.k) * 3.4)));
    const c = Math.cos(turn), s = Math.sin(turn);
    for (let i = 0; i <= n; i++) {
      const t = a0 + (span * i) / n, px = Math.cos(t) * rx, py = Math.sin(t) * ry;
      this.lineTo(x + c * px - s * py, y + s * px + c * py);
    }
    if (span > 6.283) this.closePath();
  }
  quadraticCurveTo(x1: number, y1: number, x2: number, y2: number) {
    const i = this.np - 1, x0 = this.p[i * 2], y0 = this.p[i * 2 + 1];
    for (let j = 1; j <= 8; j++) {
      const u = j / 8, v = 1 - u;
      this.lineToo(v * v * x0 + 2 * v * u * x1 + u * u * x2, v * v * y0 + 2 * v * u * y1 + u * u * y2);
    }
  }
  private parts(f: (from: number, n: number, shut: boolean) => void) {
    for (let i = 0; i < this.subs.length; i++) f(this.subs[i], (this.subs[i + 1] ?? this.np) - this.subs[i], this.shut[i]);
  }
  fill() {
    const col = this.colour(this.fillStyle);
    this.parts((from, n) => this.polygon(this.p, from, n, col, 0x2000 | SURFACE));
  }
  clip() {
    if (this.recording) return;
    this.step("cut");
    const from = this.s.ni;
    this.parts((i, n) => this.polygon(this.p, i, n, 0xffffffff, 0x2000 | LINE));
    const it = { from, n: this.s.ni - from };
    this.from = this.s.ni;
    this.steps.push({ do: "clip", ...it });
    this.clips.push(it);
  }
  strokeRect(x: number, y: number, w: number, h: number) {
    this.beginPath();
    this.rect(x, y, w, h);
    this.stroke();
  }
  stroke() {
    const col = this.colour(this.strokeStyle), hw = (this.lineWidth * this.k) / 2, units = (this.lineWidth * this.k) / this.base, kind = 0x2000 | (units > 13 ? SURFACE : LINE);
    const { a, b, c, d, e, f, p } = this, step = 46 * this.base, sway = 1.5 * this.base, far = hw + 60;
    this.parts((from, n, shut) => {
      // in pixels; long straight runs are broken up, and wander a little
      let m = 0;
      const add = (x: number, y: number) => {
        if (m >= this.X.length) {
          const X = new Float64Array(m * 2), Y = new Float64Array(m * 2);
          X.set(this.X);
          Y.set(this.Y);
          this.X = X;
          this.Y = Y;
        }
        this.X[m] = x;
        this.Y[m++] = y;
      };
      const all = shut ? n + 1 : n;
      let x0 = 0, y0 = 0, lx = 0, ly = 0;
      for (let i = 0; i < all; i++) {
        const q = (from + (i % n)) * 2, x = p[q], y = p[q + 1], X = a * x + c * y + e, Y = b * x + d * y + f;
        if (i) {
          const l = Math.hypot(X - x0, Y - y0);
          if (l < 1e-3) continue;
          if (l > step * 1.6) {
            // only the part of it that can be seen
            let u0 = 0, u1 = 1;
            if (!this.recording)
              for (const [o, dd, lo, hi] of [[x0, X - x0, -far, this.W + far], [y0, Y - y0, -far, this.H + far]]) {
                if (Math.abs(dd) < 1e-6) {
                  if (o < lo || o > hi) u1 = -1;
                  continue;
                }
                const s = (lo - o) / dd, t = (hi - o) / dd;
                u0 = Math.max(u0, Math.min(s, t));
                u1 = Math.min(u1, Math.max(s, t));
              }
            if (u1 > u0) {
              const k = Math.min(90, Math.max(1, Math.round(((u1 - u0) * l) / step))), nx = -(Y - y0) / l, ny = (X - x0) / l;
              for (let j = 0; j <= k; j++) {
                const u = u0 + ((u1 - u0) * j) / k, px = lx + (x - lx) * u, py = ly + (y - ly) * u, w = u < 1e-4 || u > 0.9999 ? 0 : wander(px * 0.021 + 3.7, py * 0.021 + 9.2) * 2 * sway;
                if (u > 1e-4) add(x0 + (X - x0) * u + nx * w, y0 + (Y - y0) * u + ny * w);
              }
            }
            if (u1 < 0.9999) add(X, Y);
          } else add(X, Y);
        } else add(X, Y);
        x0 = X;
        y0 = Y;
        lx = x;
        ly = y;
      }
      this.trace(m, hw, col, kind, shut);
    });
  }
  /** the line along X and Y, with proper corners */
  private trace(m: number, hw: number, col: number, kind: number, shut: boolean) {
    if (m < 2) return;
    const { X, Y, s } = this, soft = 0.75 * (this.recording ? this.k : 1), r = hw + soft;
    s.room(m * 4 + 40, m * 6);
    let last = -1, len = 0;
    const round = this.lineJoin === "round" || hw > 2;
    for (let i = 0; i < m; i++) {
      const p0 = i ? i - 1 : shut ? m - 2 : -1, p1 = i < m - 1 ? i + 1 : shut ? 1 : -1;
      let ax = 0, ay = 0, bx = 0, by = 0;
      if (p0 >= 0) {
        ax = X[i] - X[p0];
        ay = Y[i] - Y[p0];
        const l = Math.sqrt(ax * ax + ay * ay) || 1;
        ax /= l;
        ay /= l;
        if (i) len += l / this.base;
      }
      if (p1 >= 0) {
        bx = X[p1] - X[i];
        by = Y[p1] - Y[i];
        const l = Math.sqrt(bx * bx + by * by) || 1;
        bx /= l;
        by /= l;
      }
      if (p0 < 0) [ax, ay] = [bx, by];
      if (p1 < 0) [bx, by] = [ax, ay];
      const dot = ax * bx + ay * by, side = (nx: number, ny: number) => {
        s.room(2, 6);
        const o = s.nv;
        this.put(X[i] - ny * r, Y[i] + nx * r, col, len, hw / this.base, r, hw, kind);
        this.put(X[i] + ny * r, Y[i] - nx * r, col, len, -hw / this.base, -r, hw, kind);
        return o;
      };
      const join = (o: number) => {
        if (last >= 0) {
          this.tri(last, last + 1, o);
          this.tri(last + 1, o + 1, o);
        }
      };
      if (dot > 0.35) {
        // a bend: the two sides meet on its bisector
        const mx = ax + bx, my = ay + by, l = 2 / (mx * mx + my * my), o = side(mx * l, my * l);
        join(o);
        last = o;
      } else {
        join(side(ax, ay));
        if (round) this.dot(X[i], Y[i], hw, col, kind);
        last = side(bx, by);
      }
    }
    if (!shut && this.lineCap === "round" && hw > 0.8) {
      this.dot(X[0], Y[0], hw, col, kind);
      this.dot(X[m - 1], Y[m - 1], hw, col, kind);
    }
  }

  // ── type ──
  measureText(text: string) {
    const key = `${this.font}|${text}`;
    let width = this.widths.get(key);
    if (width === undefined) {
      this.pen.font = this.font;
      width = this.pen.measureText(text).width;
      // (only what the real face measures is worth remembering: it may still be on its way)
      if (document.fonts.check(this.font)) this.widths.set(key, width);
    }
    return { width };
  }
  private letter(text: string, x: number, y: number, lw: number, colour: string) {
    if (this.recording) return;
    const gl = this.gl, size = parseFloat(this.font.match(/([\d.]+)px/)![1]), wide = this.measureText(text).width;
    // set at the size it is meant for, not the size it is passing through on its way there
    const sc = Math.min(this.unit * 1.3, 2000 / (wide + size), 1000 / (size * 1.7)), key = `${this.font}|${text}|${lw.toFixed(2)}|${sc.toFixed(2)}`;
    let q = this.types.get(key);
    if (!q) {
      const pad = lw + size * 0.12, cv = this.pen.canvas, x2 = this.pen, w = Math.ceil((wide + pad * 2) * sc), h = Math.ceil((size * 1.5 + pad * 2) * sc);
      cv.width = w;
      cv.height = h;
      x2.setTransform(sc, 0, 0, sc, 0, 0);
      x2.font = this.font;
      x2.textBaseline = "alphabetic";
      x2.fillStyle = x2.strokeStyle = "#fff";
      if (lw) {
        x2.lineJoin = "round";
        x2.lineWidth = lw;
        x2.strokeText(text, pad, pad + size * 1.08);
      } else x2.fillText(text, pad, pad + size * 1.08);
      const tex = gl.createTexture()!;
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      q = { tex, x: -pad, y: -pad - size * 1.08, w: w / sc, h: h / sc };
      if (this.types.size > 40)
        for (const [k, o] of [...this.types].slice(0, 20)) {
          gl.deleteTexture(o.tex);
          this.types.delete(k);
        }
      this.types.set(key, q);
    }
    if (this.textAlign === "center") x -= wide / 2;
    // the middle of its small letters' height, near enough
    if (this.textBaseline === "middle") y += size * 0.33;
    this.step("cut");
    const s = this.s, v = s.nv, col = this.colour(colour), kind = 0x2000 | TYPE;
    s.room(4, 6);
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      this.spot(x + q.x + q.w * i, y + q.y + q.h * j, col, kind);
      s.V[(s.nv - 1) * WORDS + 5] = i;
      s.V[(s.nv - 1) * WORDS + 6] = j;
    }
    this.tri(v, v + 1, v + 2);
    this.tri(v, v + 2, v + 3);
    this.steps.push({ do: "type", from: s.ni - 6, n: 6, tex: q.tex });
    this.from = s.ni;
  }
  fillText(text: string, x: number, y: number) {
    this.letter(text, x, y, 0, this.fillStyle);
  }
  strokeText(text: string, x: number, y: number) {
    this.letter(text, x, y, this.lineWidth, this.strokeStyle);
  }

  // ── what is kept ──
  once(key: string, px: number, box: Box, draw: (g: G) => void): Rec {
    const had = this.kept.get(key);
    if (had) return had;
    const gl = this.gl, was = { s: this.s, base: this.base, recording: this.recording, from: this.from };
    if (this.kept.size > 1400) {
      // (nothing cut in this frame can still be waiting to be set down: a frame uses a few hundred at most)
      for (const [k, r] of [...this.kept].slice(0, 500)) {
        if (r.vao) gl.deleteVertexArray(r.vao);
        this.kept.delete(k);
      }
    }
    this.save();
    this.s = new Sheet();
    this.recording = true;
    this.base = 1;
    this.setTransform(1, 0, 0, 1, 0, 0);
    this.globalAlpha = 1;
    this.lines(Math.atan2(this.ls, this.lc));
    this.loose(0);
    draw(this);
    this.loose(0);
    const s = this.s, n = s.ni, solid = s.solid(0, n), vbo = gl.createBuffer()!, ibo = gl.createBuffer()!, vao = this.array(vbo, ibo);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, s.V.subarray(0, s.nv * WORDS), gl.STATIC_DRAW);
    gl.bindVertexArray(vao);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, s.I.subarray(0, s.ni), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    const rec: Rec = { px, box, vao, n, solid };
    this.s = was.s;
    this.recording = was.recording;
    this.base = was.base;
    this.from = was.from;
    this.restore();
    this.kept.set(key, rec);
    return rec;
  }
  set(r: Rec, k: number, live?: Live) {
    if (this.recording || this.globalAlpha <= 0.003) return;
    const q = k / r.px, { a, b, c, d, e, f } = this, [x0, y0, x1, y1] = r.box;
    // out of the frame altogether?
    let l = 1e9, t = 1e9, rt = -1e9, bt = -1e9;
    for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) {
      const X = a * x * k + c * y * k + e, Y = b * x * k + d * y * k + f;
      l = Math.min(l, X);
      rt = Math.max(rt, X);
      t = Math.min(t, Y);
      bt = Math.max(bt, Y);
    }
    if (rt < 0 || bt < 0 || l > this.W || t > this.H) return;
    this.step("set", { rec: r, m: [a * q, b * q, c * q, d * q, e, f], a: this.globalAlpha, k: q * this.k, z: (q * this.k) / this.base, live });
  }

  /** `gone`: the canvas goes too, and what it held of the chip's memory is given back now (a canvas that stays may be started on again) */
  dispose(gone = false) {
    this.canvas.removeEventListener("webglcontextlost", this.lose);
    this.canvas.removeEventListener("webglcontextrestored", this.found);
    if (gone) this.gl.getExtension("WEBGL_lose_context")?.loseContext();
    this.lost = true;
  }
}

// ── without it ──────────────────────────────────────────────────────────────
/** a plain canvas taught the same calls: flat shapes, no lines */
export function flat(x: CanvasRenderingContext2D, keeping = false): G {
  const kept = new Map<string, Rec>(), scale = () => {
    const m = x.getTransform();
    return Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) || 1;
  };
  let base = 1;
  const trail = (p: ArrayLike<number>) => {
    x.beginPath();
    x.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]);
  };
  const more = {
    flat: true,
    keeping,
    unit: 1,
    aim() {
      base = scale();
    },
    px: () => (scale() / base) * (x as unknown as G).unit,
    lines() {},
    loose() {},
    shape(p: ArrayLike<number>, colour: Ink) {
      trail(p);
      x.closePath();
      x.fillStyle = css(colour);
      x.fill();
    },
    brush(p: ArrayLike<number>, w: number, colour: Ink, how: 0 | 1 | 2 | 3) {
      const n = p.length >> 1, q: number[] = [];
      if (n < 2) return;
      for (const side of [1, -1])
        for (let j = 0; j < n; j++) {
          const i = side > 0 ? j : n - 1 - j, a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = p[b * 2] - p[a * 2], dy = p[b * 2 + 1] - p[a * 2 + 1], l = Math.hypot(dx, dy) || 1, u = i / (n - 1);
          const h = (w / 2) * side * Math.max(0.05, how === 2 ? 1 : how === 1 ? 1 - u * 0.94 : how === 3 ? Math.min(1, u * 5) : Math.pow(Math.sin(Math.PI * u), 0.6) || 0);
          q.push(p[i * 2] - (dy / l) * h, p[i * 2 + 1] + (dx / l) * h);
        }
      more.shape(q, colour);
    },
    mesh(nu: number, nv: number, at: ArrayLike<number>, _on: ArrayLike<number>, tone: ArrayLike<number>) {
      for (let i = 0; i < nu - 1; i++)
        for (let j = 0; j < nv - 1; j++) {
          const o = (i * nv + j) * 2, r = o + nv * 2;
          x.beginPath();
          x.moveTo(at[o], at[o + 1]);
          x.lineTo(at[o + 2], at[o + 3]);
          x.lineTo(at[r + 2], at[r + 3]);
          x.lineTo(at[r], at[r + 1]);
          x.closePath();
          x.fillStyle = x.strokeStyle = css(tone[i * nv + j]);
          x.lineWidth = 0.6;
          x.fill();
          x.stroke();
        }
    },
    shade(cx: number, cy: number, rx: number, ry: number, turn: number, colour: string, a: number) {
      const [r, g, b] = colour.match(/[\d.]+/g)!, f = x.createRadialGradient(0, 0, 0, 0, 0, 1);
      for (const [at, k] of [[0, 1], [0.35, 0.82], [0.7, 0.3], [1, 0]]) f.addColorStop(at, `rgba(${r},${g},${b},${(a * k).toFixed(3)})`);
      x.save();
      x.translate(cx, cy);
      x.rotate(turn);
      x.scale(rx, ry);
      x.fillStyle = f;
      x.fillRect(-1, -1, 2, 2);
      x.restore();
    },
    bands(x0: number, y0: number, x1: number, y1: number, stops: readonly (readonly [number, string])[], across = false) {
      const f = across ? x.createLinearGradient(x0, 0, x1, 0) : x.createLinearGradient(0, y0, 0, y1);
      for (const [at, c] of stops) f.addColorStop(at, c);
      x.fillStyle = f;
      x.fillRect(across ? -1e4 : x0, across ? y0 : -1e4, across ? 3e4 : x1 - x0, across ? y1 - y0 : 3e4);
    },
    once(key: string, px: number, box: Box, draw: (g: G) => void): Rec {
      let r = kept.get(key);
      if (!r) {
        const cv = document.createElement("canvas"), [x0, y0, x1, y1] = box, g = cv.getContext("2d")!;
        cv.width = Math.min(4096, Math.ceil((x1 - x0) * px));
        cv.height = Math.min(4096, Math.ceil((y1 - y0) * px));
        g.translate(-x0 * px, -y0 * px);
        draw(flat(g, true));
        r = { px, box, cv, n: 0 };
        if (kept.size > 900) kept.clear();
        kept.set(key, r);
      }
      return r;
    },
    set(r: Rec, k: number) {
      const [x0, y0, x1, y1] = r.box;
      x.drawImage(r.cv!, x0 * k, y0 * k, (x1 - x0) * k, (y1 - y0) * k);
    },
  };
  return Object.assign(x, more) as unknown as G;
}
