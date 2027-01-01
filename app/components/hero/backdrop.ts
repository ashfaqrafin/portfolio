import * as THREE from "three";
import { STAGE_COUNT } from "./config";
import { BACK, furnishRoom, SHEET, SNUG, TALL, WIDE, type Piece } from "./rooms";
import type { Layout } from "./stage-layout";
import { clamp, easeInOutSine, lerp } from "./utils";

/* The rooms behind the figure (rooms.ts), side by side along one street. He
   stays where he is; the street goes by behind him, so the change from one of
   me to the next is one unbroken move through the walls. The fifth room is the
   first again, which is how the loop closes.

   It's looked at through the stage as through a window: whatever stands at his
   depth stays put to the pixel, and the eye moving behind the glass (after the
   pointer) shifts what's behind him and nothing else. The furniture is drawn:
   each piece is a cut-out of its drawing, stood in the room at its own depth.

   Paler than he is, and palest right behind him.

   Where that's too much for the machine (ease), they're drawn coarser, onto a
   sheet that's kept, and again only when the street or the eye moves; what
   moves by itself in them stands still. */

/** metres from the eye to him, and the height of it */
const EYE = { z: 5.2, y: 1.16 };
const NEAR = 0.6;
/** how tall he is, and how much of his drawing's height that is (the rest is the margin round it) */
const HIM = 1.8;
const OF_ART = 0.965;
const FEET = 0.982;
/** how pale the rooms are: everywhere, and behind him */
const PALE = 0.1;
const HALO = 0.3;

const COMMON = /* glsl */ `
precision highp float;
uniform vec3 uInk;
uniform vec3 uPaper;
uniform float uDraw; // 0 to 1, as they're first painted in
uniform vec4 uHalo;  // where he stands on the canvas, and how far round him it's palest (device px)
uniform vec2 uPale;
in vec2 vUv;
in vec3 vWorld;
out vec4 outColor;
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float pale() {
  vec2 d = (gl_FragCoord.xy - uHalo.xy) / uHalo.zw;
  return mix(uPale.x, uPale.y, exp(-dot(d, d)));
}
// painted in from the ground up, with a wet edge
float painted(vec2 p) { return uDraw >= 1.0 ? 1.0 : smoothstep(0.0, 0.16, uDraw * 1.5 - p.y / 3.0 - 0.3 * noise(p * 2.6)); }
`;

const VERT = /* glsl */ `
uniform vec2 uUv0;
uniform vec2 uUv1;
out vec2 vUv;
out vec3 vWorld;
void main() {
  vUv = mix(uUv0, uUv1, uv);
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

/** a drawing (its colours are already multiplied by how much of it there is) */
const ART_FRAG = /* glsl */ `
${COMMON}
uniform sampler2D uSheet;
void main() {
  vec4 c = texture(uSheet, vUv) * painted(vWorld.xy);
  outColor = vec4(mix(c.rgb, uPaper * c.a, pale()), c.a);
}
`;

/** a wall or a floor: a loose wash, and the lines drawn along its edges (vUv: metres across it from its bottom left) */
const WALL_FRAG = /* glsl */ `
${COMMON}
uniform vec3 uTint;
uniform vec2 uSize;
uniform vec4 uLines; // how heavy the line is along its left, right and bottom edge, and above its skirting
uniform float uSeed;
float pen(float d, float along, float weight) {
  if (weight <= 0.0) return 0.0;
  d += (noise(vec2(along * 1.6, uSeed)) - 0.5) * 0.016 + (noise(vec2(along * 9.0, uSeed + 4.0)) - 0.5) * 0.004;
  float w = weight * 0.0042 * (0.45 + 1.1 * noise(vec2(along * 2.7, uSeed + 9.0))), f = fwidth(d);
  return (1.0 - smoothstep(w - f * 0.5, w + f * 0.9, abs(d))) * min(1.0, w / f + 0.35);
}
void main() {
  vec2 p = vUv + uSeed * 3.7;
  float wet = noise(p * 0.9) * 0.55 + noise(p * 2.3) * 0.3 + noise(p * 6.1) * 0.15;
  vec3 col = mix(uPaper, uTint, 0.42 + 0.6 * wet);
  float ink = max(max(pen(vUv.x, vUv.y, uLines.x), pen(uSize.x - vUv.x, vUv.y, uLines.y)), max(pen(vUv.y, vUv.x, uLines.z), pen(vUv.y - 0.15, vUv.x + 7.0, uLines.w)));
  col = mix(col, uInk, ink * 0.85);
  outColor = vec4(mix(mix(uPaper, col, painted(vWorld.xy)), uPaper, pale()), 1.0);
}
`;

/** where the street is at stage position p (clock.ts): each room is stood in a while before it goes by */
export const along = (k: number, u: number) => k + easeInOutSine(clamp((u - 0.1) / 0.8));

export interface Backdrop {
  /** draw them with less work from here on: "card", a slow graphics card; "none", no graphics card at all */
  ease(how: "card" | "none"): void;
  resize(L: Layout): void;
  /** p: along the street, in rooms; t: seconds, for what moves by itself; eye: -1 to 1 each way; drawn: 0 to 1, as it's first drawn in */
  render(p: number, t: number, eye: { x: number; y: number }, drawn: number): void;
  /** the furniture has come */
  readonly ready: boolean;
  compile(): Promise<unknown>;
  dispose(): void;
}

/** `sheet`: the drawings, on their way; `onReady`: they've come, and there's something new to draw */
export function createBackdrop(renderer: THREE.WebGLRenderer, sheet: Promise<ImageBitmap>, onReady: () => void): Backdrop {
  const N = STAGE_COUNT + 1;
  const rgb = (hex: string) => new THREE.Vector3(...([1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number]));
  const shared = {
    uInk: { value: rgb("#54101f") },
    uPaper: { value: rgb("#f8f3ea") },
    uDraw: { value: 1 },
    uHalo: { value: new THREE.Vector4(0, 0, 1, 1) },
    uPale: { value: new THREE.Vector2(PALE, HALO) },
    uSheet: { value: null as THREE.Texture | null },
  };
  const look = { glslVersion: THREE.GLSL3, vertexShader: VERT, depthTest: false, depthWrite: false, side: THREE.DoubleSide } as const;
  const artLook = { ...look, fragmentShader: ART_FRAG, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;
  const flat = new THREE.PlaneGeometry(1, 1);

  let gone = false;
  let drawings: THREE.Texture | null = null;
  sheet.then(
    (image) => {
      if (gone) return image.close();
      drawings = new THREE.Texture(image);
      drawings.flipY = false;
      drawings.generateMipmaps = true;
      drawings.minFilter = THREE.LinearMipmapLinearFilter;
      drawings.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      drawings.needsUpdate = true;
      shared.uSheet.value = drawings;
      kept = "";
      onReady();
    },
    () => {}, // no furniture, then: nothing's painted in, and he stands on plain paper
  );

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.matrixAutoUpdate = true;

  type Slot = { g: THREE.Group; art: THREE.Group; moving: { m: THREE.Object3D; sway: NonNullable<Piece["sway"]> }[] };
  let slots: Slot[] = [];
  let pitch = 1;
  let view = { left: -1, right: 1, top: 1, bottom: -1 };
  let size = { w: 0, h: 0 };
  let dpr = 1;
  let halo = new THREE.Vector4(0, 0, 1, 1);

  /** a wall, from its bottom left, w across along `turn` and h up (or back, for a floor) */
  const wall = (into: THREE.Object3D, x: number, y: number, z: number, w: number, h: number, tint: readonly number[], lines: [number, number, number, number], seed: number, order: number, turn: [number, number] = [0, 0]) => {
    const m = new THREE.Mesh(
      flat,
      new THREE.ShaderMaterial({
        ...look,
        fragmentShader: WALL_FRAG,
        uniforms: { ...shared, uUv0: { value: new THREE.Vector2(0, 0) }, uUv1: { value: new THREE.Vector2(w, h) }, uTint: { value: new THREE.Vector3(...tint) }, uSize: { value: new THREE.Vector2(w, h) }, uLines: { value: new THREE.Vector4(...lines) }, uSeed: { value: seed } },
      }),
    );
    const g = new THREE.Group();
    m.position.set(w / 2, h / 2, 0);
    m.scale.set(w, h, 1);
    m.renderOrder = order;
    m.frustumCulled = false;
    g.add(m);
    g.position.set(x, y, z);
    g.rotation.set(turn[0], turn[1], 0);
    into.add(g);
  };
  const stand = (into: THREE.Object3D, p: Piece) => {
    const [x, y, w, h, ax, ay] = SHEET.at[p.art], [W, H] = SHEET.size, k = p.s / SHEET.ppm;
    const m = new THREE.Mesh(flat, new THREE.ShaderMaterial({ ...artLook, uniforms: { ...shared, uUv0: { value: new THREE.Vector2(x / W, (y + h) / H) }, uUv1: { value: new THREE.Vector2((x + w) / W, y / H) } } }));
    m.scale.set(w * k * p.sx, h * k, 1);
    m.position.set((w / 2 - ax) * k * p.sx, (ay - h / 2) * k, 0);
    m.frustumCulled = false;
    // what's further off is drawn first
    m.renderOrder = 10 + (p.z - BACK) * 10;
    const g = new THREE.Group();
    g.position.set(p.x, p.y, p.z);
    g.add(m);
    into.add(g);
    return g;
  };
  const clear = () => {
    scene.traverse((o) => ((o as THREE.Mesh).material as THREE.Material | undefined)?.dispose());
    scene.clear();
    slots = [];
  };

  /** the sheet they're kept on, once eased, and what was last drawn on it */
  let eased: "card" | "none" | null = null;
  let keep: THREE.WebGLRenderTarget | null = null;
  let kept = "";
  const lay = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: "out vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: "in vec2 vUv; uniform sampler2D uSheet; out vec4 outColor; void main() { outColor = vec4(texture(uSheet, vUv).rgb, 1.0); }",
    uniforms: { uSheet: { value: null as THREE.Texture | null } },
    depthTest: false,
    depthWrite: false,
  });
  const laid = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), lay);
  laid.frustumCulled = false;
  const table = new THREE.Scene().add(laid);

  /** how fine they're drawn */
  const fit = () => {
    const fine = eased === "none" ? 0.5 : eased === "card" ? Math.min(1, 1 / dpr) : 1;
    shared.uHalo.value.copy(halo).multiplyScalar(fine);
    keep?.dispose();
    keep = eased ? new THREE.WebGLRenderTarget(Math.max(1, Math.round(size.w * fine)), Math.max(1, Math.round(size.h * fine)), { depthBuffer: false }) : null;
    lay.uniforms.uSheet.value = keep?.texture ?? null;
    kept = "";
  };

  return {
    resize(L) {
      clear();
      const s = (L.fig.h * OF_ART) / HIM; // px to a metre, where he stands
      const ground = L.fig.y + L.fig.h * FEET;
      view = { left: -L.figCx / s, right: (L.sw - L.figCx) / s, top: ground / s, bottom: -(L.sh - ground) / s };
      size = { w: L.sw * L.dpr, h: L.sh * L.dpr };
      dpr = L.dpr;
      halo = new THREE.Vector4(L.figCx * L.dpr, size.h * 0.52, L.fig.w * (L.mobile ? 0.3 : 0.42) * L.dpr, size.h * 0.62);
      fit();
      const l = -view.left, r = view.right;
      const a = -Math.max(SNUG, l) * WIDE, b = Math.max(SNUG, r) * WIDE, thick = 0.12, front = -0.12;
      pitch = b - a + thick;
      for (let i = 0; i < N; i++) {
        const n = i % STAGE_COUNT, room = furnishRoom(n, l, r, (L.suitRight * L.sw) / s);
        const g = new THREE.Group(), art = new THREE.Group();
        wall(g, a, 0, BACK, b - a, TALL, room.wall, [0, 0, 1, 0.6], n + 1, 0);
        wall(g, a, 0, 1.2, b - a, 1.2 - BACK, room.floor, [0, 0, 0, 0], n + 5, 1, [-Math.PI / 2, 0]);
        // the wall between this room and the next, cut through: its two sides and its end
        const rose = [0.91, 0.69, 0.72];
        wall(g, b, 0, front, front - BACK, TALL, rose, [1, 1, 1, 0.6], n + 9, 50, [0, Math.PI / 2]);
        wall(g, b + thick, 0, front, front - BACK, TALL, rose, [1, 1, 1, 0.6], n + 13, 50, [0, Math.PI / 2]);
        wall(g, b, 0, front, thick, TALL, [0.84, 0.56, 0.62], [1, 1, 1, 0], n + 17, 51);
        const moving: Slot["moving"] = [];
        for (const p of room.pieces) {
          const m = stand(art, p);
          if (p.sway) moving.push({ m, sway: p.sway });
        }
        g.add(art);
        scene.add(g);
        slots.push({ g, art, moving });
      }
    },

    ease(how) {
      if (eased === how) return;
      eased = how;
      if (size.w) fit();
    },

    render(p, t, eye, drawn) {
      if (keep) {
        const now = [p, eye.x, eye.y, drawn].map((v) => v.toFixed(4)).join();
        if (now === kept) return void renderer.render(table, camera);
        kept = now;
        t = 0;
      }
      const ex = lerp(view.left, view.right, 0.5) * 0.55 + eye.x * 0.5;
      const ey = EYE.y + eye.y * 0.16;
      camera.position.set(ex, ey, EYE.z);
      const n = NEAR / EYE.z;
      camera.projectionMatrix.makePerspective((view.left - ex) * n, (view.right - ex) * n, (view.top - ey) * n, (view.bottom - ey) * n, NEAR, 14);
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      shared.uDraw.value = drawn;
      slots.forEach((slot, i) => {
        slot.g.visible = Math.abs(i - p) < 1.001;
        slot.g.position.x = (i - p) * pitch;
        slot.art.visible = !!drawings;
        if (slot.g.visible) for (const { m, sway } of slot.moving) m.rotation.z = sway(t);
      });
      if (!keep) return void renderer.render(scene, camera);
      renderer.setRenderTarget(keep);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(table, camera);
    },

    get ready() {
      return !!drawings;
    },

    compile: () => {
      slots.forEach((s) => (s.g.visible = s.art.visible = true));
      return renderer.compileAsync(scene, camera);
    },

    dispose() {
      gone = true;
      clear();
      flat.dispose();
      drawings?.dispose();
      (drawings?.image as ImageBitmap | undefined)?.close();
      keep?.dispose();
      lay.dispose();
      laid.geometry.dispose();
    },
  };
}
