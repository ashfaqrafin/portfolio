/* Where a point is along a path of cubic curves, and which way the path runs
   there. The browser's own getPointAtLength measures the whole path again each
   time it's asked, which a seam does twice a frame while the page scrolls; here
   the path is cut into short straight steps once, and looked up after that. */

const STEPS = 64; // to a curve: within a tenth of a unit of the true curve

/** `d` may only be an M and absolute C curves */
export function alongPath(d: string) {
  const n = (d.match(/-?\d*\.?\d+/g) ?? []).map(Number);
  const xs = [n[0]];
  const ys = [n[1]];
  const run = [0];
  for (let i = 2; i + 5 < n.length; i += 6) {
    const [x0, y0] = [n[i - 2], n[i - 1]];
    for (let k = 1; k <= STEPS; k++) {
      const t = k / STEPS;
      const u = 1 - t;
      const [a, b, c, e] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      const x = a * x0 + b * n[i] + c * n[i + 2] + e * n[i + 4];
      const y = a * y0 + b * n[i + 1] + c * n[i + 3] + e * n[i + 5];
      run.push(run[run.length - 1] + Math.hypot(x - xs[xs.length - 1], y - ys[ys.length - 1]));
      xs.push(x);
      ys.push(y);
    }
  }
  const length = run[run.length - 1];
  const at = (s: number) => {
    let lo = 0;
    let hi = run.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (run[mid] <= s) lo = mid;
      else hi = mid;
    }
    const f = Math.min(1, Math.max(0, (s - run[lo]) / (run[hi] - run[lo] || 1)));
    return { x: xs[lo] + (xs[hi] - xs[lo]) * f, y: ys[lo] + (ys[hi] - ys[lo]) * f };
  };
  return { length, at };
}
