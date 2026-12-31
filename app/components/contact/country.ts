/* What the letter goes past, and what it's made of, drawn in ink on canvases
   once and carried by the scene (post.ts) as pictures: the hills and huts far
   off, palms, telegraph poles, the road, clouds, the sun; the letter itself,
   the errors in its way, the coder's terminal and the needle.

   Each is drawn in the scene's units, y down, on a canvas `res` times as fine. */

import { clamp, mix } from "./cast";

export type Faces = { hand: string; mono: string; read: string; display: string };
export type Picture = { canvas: HTMLCanvasElement; w: number; h: number };

const INK = "#4a0c18";
const THREAD = "#8c2f43";
const CLAY = "#b5687a";
const DUSK = "#d7a8b1";
const ROSE = "#f2c4cb";
const BLUSH = "#f4dcd9";
const PAPER = "#f8f3ea";
const NOTE = "#fffaf0";
const NIGHT = "#2a0a12";

type Ctx = CanvasRenderingContext2D;
/** the same picture every time */
function dice(seed: number) {
  let s = seed >>> 0;
  return (a = 0, b = 1) => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return a + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (b - a);
  };
}
function sheet(w: number, h: number, res: number, draw: (c: Ctx) => void): Picture {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * res);
  canvas.height = Math.round(h * res);
  const c = canvas.getContext("2d")!;
  c.scale(canvas.width / w, canvas.height / h);
  c.lineCap = "round";
  c.lineJoin = "round";
  draw(c);
  return { canvas, w, h };
}
/** a pen stroke through some points: thin where it starts and leaves off */
function pen(c: Ctx, pts: [number, number][], width: number, taper = 0.75) {
  const n = 14;
  const at = (u: number): [number, number] => {
    const k = clamp(u, 0, 0.9999) * (pts.length - 1);
    const i = Math.floor(k);
    const t = k - i;
    const p = (j: number) => pts[clamp(j, 0, pts.length - 1)];
    const f = (d: 0 | 1) => {
      const [a, b, e, g] = [p(i - 1)[d], p(i)[d], p(i + 1)[d], p(i + 2)[d]];
      return 0.5 * (2 * b + (e - a) * t + (2 * a - 5 * b + 4 * e - g) * t * t + (3 * b - a - 3 * e + g) * t * t * t);
    };
    return [f(0), f(1)];
  };
  const steps = n * (pts.length - 1);
  let last = at(0);
  for (let i = 1; i <= steps; i++) {
    const next = at(i / steps);
    c.lineWidth = Math.max(0.25, width * (1 - taper + taper * Math.sin(Math.PI * Math.min(1, (i / steps) * 1.02)) ** 0.6));
    c.beginPath();
    c.moveTo(last[0], last[1]);
    c.lineTo(next[0], next[1]);
    c.stroke();
    last = next;
  }
}

/** a clump of leaves: paper inside, a scalloped line round it, shaded underneath */
function clump(c: Ctx, r: ReturnType<typeof dice>, x: number, y: number, w: number, h: number, line: string, fill: string) {
  const n = Math.max(7, Math.round((w + h) / 9));
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [x + Math.cos(a) * w * 0.5 * r(0.88, 1.08), y + Math.sin(a) * h * 0.5 * r(0.88, 1.08)];
  });
  c.beginPath();
  pts.forEach(([px, py], i) => {
    const [qx, qy] = pts[(i + 1) % n];
    if (!i) c.moveTo(px, py);
    const mx = (px + qx) / 2 - x;
    const my = (py + qy) / 2 - y;
    c.quadraticCurveTo(x + mx * 1.28, y + my * 1.28, qx, qy);
  });
  c.fillStyle = fill;
  c.fill();
  c.strokeStyle = line;
  c.lineWidth = 1.1;
  c.stroke();
  c.save();
  c.clip();
  for (let i = 0; i < (w * h) / 60; i++) {
    const hx = x + r(-0.5, 0.5) * w;
    const hy = y + r(-0.1, 0.55) * h;
    pen(c, [[hx, hy], [hx + 4, hy + 2.2], [hx + 7, hy + 1]], 0.9);
  }
  c.restore();
}

/** the far side of the fields: hills, a line of trees, thatched huts; it repeats */
export function farSide(): Picture {
  const W = 1500;
  const H = 230;
  const G = 196;
  return sheet(W, H, 1.35, (c) => {
    const r = dice(4);
    const wave = (x: number, k: number, a: number, p: number) => Math.sin((x / W) * Math.PI * 2 * k + p) * a;
    const hills = (base: number, a: number, k: number, p: number, line: string, fill: string) => {
      const y = (x: number) => base - 34 + wave(x, k, a, p) + wave(x, k * 2 + 1, a * 0.35, p * 2);
      c.beginPath();
      c.moveTo(-4, G);
      for (let x = -4; x <= W + 4; x += 6) c.lineTo(x, y(x));
      c.lineTo(W + 4, G);
      c.fillStyle = fill;
      c.fill();
      c.strokeStyle = line;
      c.lineWidth = 1.4;
      c.beginPath();
      for (let x = -4; x <= W + 4; x += 6) c.lineTo(x, y(x));
      c.stroke();
      for (let x = 0; x < W; x += r(9, 22)) {
        const top = y(x) + r(3, 9);
        const l = r(10, 30);
        pen(c, [[x, top], [x - l * 0.35, top + l * 0.5], [x - l * 0.5, top + l]], 1);
      }
    };
    c.globalAlpha = 0.75;
    hills(112, 22, 2, 0.4, DUSK, PAPER);
    c.globalAlpha = 1;
    hills(152, 13, 3, 2.1, DUSK, PAPER);
    // the tree line, and huts in it
    const trees = () => {
      for (let x = 14; x < W - 20; x += r(20, 62)) clump(c, r, x, G - r(12, 22), r(26, 52), r(20, 38), CLAY, BLUSH);
    };
    trees();
    for (const x of [250, 330, 860, 1240]) {
      const w = r(40, 52);
      c.fillStyle = PAPER;
      c.strokeStyle = CLAY;
      c.lineWidth = 1.2;
      c.fillRect(x - w * 0.38, G - 22, w * 0.76, 22);
      c.strokeRect(x - w * 0.38, G - 22, w * 0.76, 22);
      c.fillStyle = DUSK;
      c.fillRect(x - 4, G - 15, 8, 15);
      c.beginPath();
      c.moveTo(x - w * 0.6, G - 19);
      c.quadraticCurveTo(x - w * 0.2, G - 44, x, G - 45);
      c.quadraticCurveTo(x + w * 0.2, G - 44, x + w * 0.6, G - 19);
      c.closePath();
      c.fillStyle = ROSE;
      c.fill();
      c.stroke();
      for (let i = -5; i <= 5; i++) pen(c, [[x + i * 1.2, G - 42], [x + i * 3, G - 31], [x + i * w * 0.105, G - 21]], 0.9);
    }
    // the near edge of the fields
    c.strokeStyle = CLAY;
    for (let x = 0; x < W; x += r(26, 70)) pen(c, [[x, G + r(-1, 1)], [x + 24, G + r(-1, 1)], [x + r(40, 76), G]], 1.3);
    c.strokeStyle = DUSK;
    for (let i = 0; i < 90; i++) {
      const y = G + 4 + r() ** 1.4 * 28;
      const x = r(0, W);
      const l = r(12, 60);
      pen(c, [[x, y], [x + l / 2, y + r(-0.6, 0.6)], [x + l, y]], 1);
    }
  });
}

/** a palm: a ringed trunk with a lean to it, and fronds combed down either side of their ribs */
export function palm(seed: number, lean: number): Picture {
  const W = 230;
  const H = 300;
  return sheet(W, H, 1.9, (c) => {
    const r = dice(seed);
    const foot: [number, number] = [W / 2 - lean * 38, H - 3];
    const head: [number, number] = [W / 2 + lean * 30, 88];
    const bend: [number, number] = [mix(foot[0], head[0], 0.25), mix(foot[1], head[1], 0.55)];
    const at = (t: number): [number, number] => [
      (1 - t) ** 2 * foot[0] + 2 * t * (1 - t) * bend[0] + t * t * head[0],
      (1 - t) ** 2 * foot[1] + 2 * t * (1 - t) * bend[1] + t * t * head[1],
    ];
    const half = (t: number) => mix(6.2, 3.1, t) + 4 * Math.max(0, 0.08 - t) * 12;
    c.beginPath();
    for (let i = 0; i <= 30; i++) c.lineTo(at(i / 30)[0] - half(i / 30), at(i / 30)[1]);
    for (let i = 30; i >= 0; i--) c.lineTo(at(i / 30)[0] + half(i / 30), at(i / 30)[1]);
    c.closePath();
    c.fillStyle = PAPER;
    c.fill();
    c.strokeStyle = THREAD;
    c.lineWidth = 1.5;
    c.stroke();
    for (let t = 0.02; t < 0.99; t += r(0.018, 0.03)) {
      const [x, y] = at(t);
      const h = half(t);
      pen(c, [[x + h * r(-0.9, -0.1), y + 1], [x + h * 0.4, y + 2], [x + h, y]], 1.4);
    }
    const frond = (a: number, len: number, front: boolean) => {
      const rib = Array.from({ length: 13 }, (_, i): [number, number] => {
        const t = i / 12;
        return [head[0] + Math.cos(a) * len * t, head[1] + Math.sin(a) * len * t + t * t * len * 0.62];
      });
      c.strokeStyle = front ? THREAD : CLAY;
      for (let i = 1; i < 12; i++)
        for (const s of [-1, 1])
          for (const o of [0, 0.5]) {
            const [x0, y0] = rib[i];
            const [x1, y1] = rib[i + 1];
            const x = mix(x0, x1, o);
            const y = mix(y0, y1, o);
            const l = 25 * Math.sin(Math.PI * (0.12 + ((i + o) / 13) * 0.82)) * r(0.8, 1.1);
            const d = Math.atan2(y1 - y0, x1 - x0) + s * r(0.75, 1);
            pen(c, [[x, y], [x + Math.cos(d) * l * 0.55, y + Math.sin(d) * l * 0.55 + 1.5], [x + Math.cos(d) * l, y + Math.sin(d) * l + 6]], 1.5, 0.9);
          }
      c.strokeStyle = front ? INK : THREAD;
      pen(c, rib, front ? 2 : 1.5, 0.6);
    };
    for (const a of [-2.7, -0.5, -1.95, -1.2]) frond(a + r(-0.1, 0.1), r(74, 88), false);
    for (const a of [-3.25, 0.12, -2.35, -0.85, -1.57]) frond(a + r(-0.1, 0.1), r(70, 86), true);
    c.fillStyle = THREAD;
    c.strokeStyle = INK;
    c.lineWidth = 1.1;
    for (const [x, y] of [[-6, 6], [5, 8], [0, 11]]) {
      c.beginPath();
      c.ellipse(head[0] + x, head[1] + y, 5, 5.8, 0, 0, 7);
      c.fill();
      c.stroke();
    }
  });
}

/** one telegraph pole and the wires to the next; `perched` puts birds on them */
export function pole(perched: boolean): Picture {
  const W = 400;
  const H = 250;
  return sheet(W, H, 1.7, (c) => {
    const r = dice(perched ? 9 : 8);
    const X = 40;
    c.strokeStyle = THREAD;
    c.fillStyle = PAPER;
    const arms = [26, 46];
    const sag = (x: number, y: number) => y + Math.sin((((x - X + W) % W) / W) * Math.PI) * 20;
    for (const y of arms)
      for (const d of [-15, 15]) {
        c.beginPath();
        for (let x = 0; x <= W; x += 5) c.lineTo(x, sag(x - d * 0.35, y - 6));
        c.lineWidth = 0.9;
        c.stroke();
      }
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(X - 3, 12);
    c.lineTo(X + 3, 12);
    c.lineTo(X + 4.4, H);
    c.lineTo(X - 4.4, H);
    c.closePath();
    c.fill();
    c.stroke();
    for (let y = 16; y < H; y += r(3, 7)) pen(c, [[X + r(-0.5, 1.5), y], [X + 2.6, y + 3], [X + 3, y + 7]], 1.2);
    for (const y of arms) {
      c.fillStyle = PAPER;
      c.fillRect(X - 22, y, 44, 4.6);
      c.strokeRect(X - 22, y, 44, 4.6);
      c.fillStyle = THREAD;
      for (const d of [-15, 15]) c.fillRect(X + d - 2, y - 6, 4, 6);
    }
    if (!perched) return;
    for (const [x, d] of [[150, 1], [166, 1], [203, -1], [262, 1]]) {
      const y = sag(x + 15 * 0.35, arms[0] - 6);
      c.fillStyle = INK;
      c.beginPath();
      c.ellipse(x, y - 5, 4.6, 3.2, -0.6 * d, 0, 7);
      c.fill();
      c.beginPath();
      c.arc(x + 3.2 * d, y - 9, 2.2, 0, 7);
      c.fill();
      c.beginPath();
      c.moveTo(x - 2 * d, y - 4);
      c.lineTo(x - 9 * d, y + 2.5);
      c.lineTo(x - 1 * d, y - 1.5);
      c.fill();
    }
  });
}

/** the road: its edge, tufts and stones, and what's under it hatched away; it repeats */
export function road(): Picture {
  const W = 900;
  const H = 86;
  const G = 30;
  return sheet(W, H, 1.8, (c) => {
    const r = dice(21);
    c.strokeStyle = THREAD;
    for (let x = -10; x < W; ) {
      const l = r(50, 130);
      pen(c, [[x, G + r(-0.8, 0.8)], [x + l * 0.35, G + r(-1.2, 1.2)], [x + l * 0.7, G + r(-1, 1)], [x + l, G + r(-0.8, 0.8)]], 2, 0.45);
      x += l * r(0.9, 1.02);
    }
    c.strokeStyle = DUSK;
    for (let i = 0; i < 260; i++) {
      const x = r(0, W);
      const d = r() ** 1.7;
      const y = G + 5 + d * 44;
      const l = r(8, 30) * (1 - d * 0.6);
      c.globalAlpha = 1 - d * 0.75;
      pen(c, [[x, y], [x + l / 2, y + 0.6], [x + l, y - 0.4]], 1.2);
    }
    c.globalAlpha = 1;
    for (let x = 12; x < W; x += r(34, 120)) {
      if (r() < 0.65) {
        c.strokeStyle = r() < 0.5 ? CLAY : THREAD;
        const n = Math.round(r(4, 8));
        for (let i = 0; i < n; i++) {
          const b = x + r(-7, 7);
          const l = r(7, 19);
          const d = r(-0.7, 0.7);
          pen(c, [[b, G + 1], [b + d * l * 0.3, G - l * 0.6], [b + d * l * 0.9, G - l]], 1.5, 0.9);
        }
      } else {
        const w = r(5, 12);
        c.fillStyle = PAPER;
        c.strokeStyle = CLAY;
        c.lineWidth = 1.2;
        c.beginPath();
        c.ellipse(x, G + r(4, 14), w, w * 0.5, 0, 0, 7);
        c.fill();
        c.stroke();
      }
    }
  });
}

export function cloud(seed: number): Picture {
  const W = 220;
  const H = 86;
  return sheet(W, H, 1.5, (c) => {
    const r = dice(seed);
    const n = 7;
    c.beginPath();
    c.moveTo(12, 66);
    for (let i = 0; i < n; i++) {
      const x0 = 12 + (i / n) * 196;
      const x1 = 12 + ((i + 1) / n) * 196;
      const top = 66 - Math.sin(((i + 0.5) / n) * Math.PI) * r(40, 62);
      const y1 = i === n - 1 ? 66 : 66 - Math.sin(((i + 1) / n) * Math.PI) * r(26, 38);
      c.bezierCurveTo(x0 - 4, top, x1 + 4, top, x1, y1);
    }
    c.closePath();
    c.fillStyle = NOTE;
    c.fill();
    c.strokeStyle = DUSK;
    c.lineWidth = 1.5;
    c.stroke();
    c.clip();
    for (let i = 0; i < 46; i++) {
      const x = r(8, W - 30);
      const y = r(46, 66);
      pen(c, [[x, y], [x + 9, y - 1.5], [x + r(14, 26), y - 3]], 1.1);
    }
  });
}

/** the sun, low: a disc of ruled strokes that thins out towards the ground */
export function sun(): Picture {
  const R = 130;
  return sheet(R * 2, R * 2, 1.6, (c) => {
    const r = dice(2);
    const g = c.createLinearGradient(0, 0, 0, R * 2);
    g.addColorStop(0, "rgba(242,196,203,.95)");
    g.addColorStop(0.55, "rgba(242,196,203,.6)");
    g.addColorStop(1, "rgba(244,220,217,0)");
    c.fillStyle = g;
    c.beginPath();
    c.arc(R, R, R - 3, 0, 7);
    c.fill();
    c.clip();
    for (let y = 8; y < R * 2; y += mix(3.4, 9, y / (R * 2))) {
      const h = Math.sqrt(Math.max(0, R * R - (y - R) ** 2));
      c.strokeStyle = CLAY;
      c.globalAlpha = 0.5 * (1 - (y / (R * 2)) ** 1.5);
      for (let x = R - h; x < R + h; ) {
        const l = r(40, 120);
        pen(c, [[x, y + r(-0.5, 0.5)], [x + l / 2, y + r(-0.7, 0.7)], [x + l, y]], 1.4, 0.7);
        x += l * r(0.94, 1.06);
      }
    }
  });
}

/** washing on a line beside the tailor's bench: what he's made this week */
export function washing(): Picture {
  const W = 330;
  const H = 210;
  return sheet(W, H, 1.7, (c) => {
    const r = dice(31);
    c.strokeStyle = THREAD;
    c.fillStyle = PAPER;
    for (const x of [14, W - 14]) {
      c.lineWidth = 1.4;
      c.fillRect(x - 3, 14, 6, H - 14);
      c.strokeRect(x - 3, 14, 6, H - 10);
      for (let y = 20; y < H; y += r(5, 10)) pen(c, [[x, y], [x + 1.6, y + 4], [x + 2, y + 8]], 1.1);
    }
    const line = (x: number) => 24 + Math.sin(((x - 14) / (W - 28)) * Math.PI) * 16;
    c.lineWidth = 1.1;
    c.beginPath();
    for (let x = 14; x <= W - 14; x += 6) c.lineTo(x, line(x));
    c.stroke();
    const cut = (x: number, pts: [number, number][], fill: string, stripe?: string) => {
      const y = line(x);
      c.save();
      c.translate(x, y);
      c.beginPath();
      pts.forEach(([a, b]) => c.lineTo(a, b));
      c.closePath();
      c.fillStyle = fill;
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 1.5;
      c.stroke();
      c.clip();
      c.strokeStyle = stripe ?? CLAY;
      if (stripe) for (let k = -46; k < 46; k += 7) pen(c, [[k, -4], [k + 1, 50], [k, 110]], 1.2, 0.2);
      else for (let i = 0; i < 34; i++) {
        const a = r(-34, 34);
        const b = r(8, 90);
        pen(c, [[a, b], [a + 2.5, b + 9], [a + 1, b + 17]], 1.1);
      }
      c.restore();
      c.fillStyle = INK;
      for (const d of [-14, 14]) c.fillRect(x + d - 1.2, y - 4, 2.4, 8);
    };
    cut(76, [[-15, 0], [-6, 5], [6, 5], [15, 0], [37, 17], [28, 31], [20, 25], [21, 74], [-21, 74], [-20, 25], [-28, 31], [-37, 17]], NOTE, ROSE);
    cut(164, [[-19, 0], [19, 0], [24, 92], [6, 92], [0, 24], [-6, 92], [-24, 92]], THREAD, INK);
    cut(252, [[-13, 0], [-6, 4], [6, 4], [13, 0], [34, 22], [26, 33], [17, 23], [28, 98], [-28, 98], [-17, 23], [-26, 33], [-34, 22]], BLUSH);
  });
}

// ── the letter ───────────────────────────────────────────────────────────────
/** break the words into lines the way the box they were typed in did */
function wrap(c: Ctx, words: string, width: number) {
  const lines: string[] = [];
  for (const para of words.split("\n")) {
    let line = "";
    for (const word of para.split(/(?<=\s)/)) {
      if (line && c.measureText((line + word).trimEnd()).width > width) {
        lines.push(line);
        line = "";
      }
      line += word;
    }
    lines.push(line);
  }
  return lines;
}
/** the sheet as it was typed: the box's own size, face and ruling, in its own pixels */
export function sheetOf(words: string, w: number, h: number, faces: Faces): Picture {
  return sheet(w, h, 2, (c) => {
    c.fillStyle = NOTE;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "rgba(140,47,67,.16)";
    c.lineWidth = 1;
    for (let y = 5 + 27.5; y < h; y += 28) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(w, y);
      c.stroke();
    }
    c.strokeStyle = "rgba(74,12,24,.7)";
    c.lineWidth = 1.5;
    c.strokeRect(0.75, 0.75, w - 1.5, h - 1.5);
    c.fillStyle = INK;
    c.font = `17px ${faces.read}`;
    c.textBaseline = "alphabetic";
    wrap(c, words, w - 35).forEach((line, i) => {
      if (28 * i + 28 < h) c.fillText(line, 17.5, 7.5 + 28 * i + 19.5);
    });
  });
}
/** the outside of it once it's folded: an envelope's back, its flap down */
export function envelope(faces: Faces): Picture {
  return sheet(144, 92, 4, (c) => {
    const r = dice(5);
    c.fillStyle = NOTE;
    c.fillRect(0, 0, 144, 92);
    c.strokeStyle = CLAY;
    for (let i = 0; i < 40; i++) {
      const x = r(4, 136);
      const y = r(56, 88);
      pen(c, [[x, y], [x + 5, y - 2], [x + 10, y - 3]], 0.8);
    }
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(2, 90);
    c.lineTo(58, 44);
    c.moveTo(142, 90);
    c.lineTo(86, 44);
    c.stroke();
    c.beginPath();
    c.moveTo(1, 1);
    c.lineTo(66, 57);
    c.quadraticCurveTo(72, 61, 78, 57);
    c.lineTo(143, 1);
    c.closePath();
    c.fillStyle = PAPER;
    c.fill();
    c.stroke();
    c.lineWidth = 3;
    c.strokeRect(1.5, 1.5, 141, 89);
    // sealed with a button
    c.fillStyle = THREAD;
    c.lineWidth = 1.6;
    c.beginPath();
    c.arc(72, 55, 9.5, 0, 7);
    c.fill();
    c.stroke();
    c.strokeStyle = ROSE;
    c.lineWidth = 1;
    c.beginPath();
    c.arc(72, 55, 6.8, 0, 7);
    c.stroke();
    c.fillStyle = NIGHT;
    for (const [x, y] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]]) {
      c.beginPath();
      c.arc(72 + x, 55 + y, 1.15, 0, 7);
      c.fill();
    }
    c.fillStyle = THREAD;
    c.font = `15px ${faces.hand}`;
    c.fillText("for Ashfaq", 9, 86);
  });
}
export function returned(faces: Faces): Picture {
  return sheet(150, 44, 4, (c) => {
    c.strokeStyle = INK;
    c.fillStyle = "rgba(255,250,240,.94)";
    c.fillRect(2, 2, 146, 40);
    c.lineWidth = 2.6;
    c.strokeRect(2.5, 2.5, 145, 39);
    c.lineWidth = 1;
    c.strokeRect(6, 6, 138, 32);
    c.fillStyle = INK;
    c.font = `700 11.5px ${faces.mono}`;
    c.textAlign = "center";
    c.fillText("RETURNED", 75, 20);
    c.fillText("TO SENDER", 75, 33);
  });
}

// ── the errors, and what clears them ─────────────────────────────────────────
export const ERRORS = ["CORS_ERROR", "KERNEL_PANIC", "404_BLOCKAGE", "TRANSMISSION_ERROR"];
const COMMANDS = ["$ git push origin main", "$ curl -I → 200 OK", "$ rm -rf bugs/", "$ deploy --prod ✓"];
export const SLAB = 33;
export function slab(text: string, faces: Faces): Picture {
  const probe = document.createElement("canvas").getContext("2d")!;
  const font = `700 14px ${faces.mono}`;
  probe.font = font;
  const w = Math.round(probe.measureText(text).width + text.length * 0.9 + 34);
  return sheet(w, SLAB, 3, (c) => {
    const r = dice(text.length * 7);
    c.fillStyle = THREAD;
    c.fillRect(1, 1, w - 2, SLAB - 2);
    c.strokeStyle = INK;
    c.globalAlpha = 0.6;
    for (let x = -10; x < w; x += r(2.6, 5)) pen(c, [[x, SLAB], [x + 3, SLAB - r(3, 7)], [x + 6, SLAB - r(6, 13)]], 1.3);
    c.globalAlpha = 1;
    c.lineWidth = 2.4;
    c.strokeRect(1.2, 1.2, w - 2.4, SLAB - 2.4);
    c.fillStyle = PAPER;
    c.font = font;
    c.letterSpacing = "0.9px";
    c.fillText(text, 17, 21.5);
    for (const x of [8, w - 8]) {
      c.beginPath();
      c.arc(x, SLAB / 2, 2, 0, 7);
      c.fill();
    }
  });
}
/** the terminal with everything already typed: the scene uncovers it letter by letter */
export const TERM = { w: 236, h: 118, line: 18.5, top: 19, left: 15, char: 8.4 };
export function terminal(faces: Faces): Picture & { chars: number[] } {
  const lines = [...COMMANDS, "path clear"];
  const p = sheet(TERM.w, TERM.h, 3, (c) => {
    c.fillStyle = NIGHT;
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.roundRect(2, 2, TERM.w - 4, TERM.h - 4, 7);
    c.fill();
    c.stroke();
    c.textBaseline = "alphabetic";
    lines.forEach((t, i) => {
      const y = TERM.top + TERM.line * i + 8;
      c.fillStyle = i === 4 ? ROSE : PAPER;
      c.font = `${i === 4 ? 700 : 400} 13.5px ${faces.mono}`;
      [...t].forEach((ch, k) => c.fillText(ch, TERM.left + k * TERM.char, y));
    });
  });
  return { ...p, chars: lines.map((l) => l.length) };
}

export function needle(): Picture {
  return sheet(58, 10, 5, (c) => {
    c.beginPath();
    c.moveTo(1, 5);
    c.bezierCurveTo(1, 2, 5, 1.8, 11, 2.4);
    c.quadraticCurveTo(40, 3.6, 57, 5);
    c.quadraticCurveTo(40, 6.4, 11, 7.6);
    c.bezierCurveTo(5, 8.2, 1, 8, 1, 5);
    c.fillStyle = INK;
    c.fill();
    c.strokeStyle = PAPER;
    c.lineWidth = 0.7;
    c.stroke();
    c.beginPath();
    c.ellipse(8, 5, 4.4, 1.25, 0, 0, 7);
    c.fillStyle = PAPER;
    c.fill();
    c.strokeStyle = DUSK;
    c.lineWidth = 0.6;
    c.beginPath();
    c.moveTo(16, 4.4);
    c.lineTo(46, 4.7);
    c.stroke();
  });
}
/** light from the lantern */
export function glow(): Picture {
  return sheet(200, 200, 0.7, (c) => {
    const g = c.createRadialGradient(100, 100, 0, 100, 100, 100);
    g.addColorStop(0, "rgba(242,196,203,.85)");
    g.addColorStop(0.35, "rgba(242,196,203,.38)");
    g.addColorStop(1, "rgba(242,196,203,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 200, 200);
  });
}
/** a shadow on the road: a patch of hatching */
export function shade(): Picture {
  return sheet(120, 26, 2, (c) => {
    const r = dice(3);
    c.beginPath();
    c.ellipse(60, 13, 58, 11, 0, 0, 7);
    c.clip();
    c.strokeStyle = CLAY;
    for (let x = -10; x < 130; x += 4.2) pen(c, [[x, 26], [x + 7 + r(-1, 1), 13], [x + 14, 0]], 1.5, 0.3);
  });
}
/** little things that fly: a scrap of paper, a scrap of an error, a puff of dust, a snip of thread */
export function bits(): Picture {
  return sheet(128, 32, 3, (c) => {
    c.lineWidth = 1.6;
    for (const [i, fill] of [NOTE, THREAD].entries()) {
      c.fillStyle = fill;
      c.strokeStyle = INK;
      c.beginPath();
      for (const [x, y] of [[7, 8], [22, 5], [26, 20], [13, 26], [6, 19]]) c.lineTo(x + i * 32, y);
      c.closePath();
      c.fill();
      c.stroke();
    }
    c.strokeStyle = CLAY;
    c.fillStyle = PAPER;
    c.beginPath();
    c.arc(80, 16, 11, 0.4, 5.9);
    c.fill();
    c.stroke();
    c.beginPath();
    c.arc(82, 17, 5.5, 1.2, 5.2);
    c.stroke();
    c.strokeStyle = THREAD;
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(101, 21);
    c.bezierCurveTo(106, 4, 114, 30, 122, 11);
    c.stroke();
  });
}
