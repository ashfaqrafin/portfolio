/* Heavy set-up (a 3D scene's shaders, its first frame) holds the page still for
   a moment. Nobody notices while they're reading; while they're scrolling it's a
   jolt. So it waits here until the scrolling has rested and the browser is idle,
   though never for ever: whoever scrolls on and on is still served in the end. */

const QUIET = 140; // ms without scrolling
const MOST = 2500; // ms it's put off at most

let moved = -Infinity;
let listening = false;

export async function calm(): Promise<void> {
  if (!listening) {
    listening = true;
    moved = performance.now(); // it may be under way already
    window.addEventListener("scroll", () => void (moved = performance.now()), { passive: true, capture: true });
  }
  const asked = performance.now();
  for (;;) {
    const now = performance.now();
    const wait = Math.min(moved + QUIET, asked + MOST) - now;
    if (wait <= 0) break;
    await new Promise((next) => setTimeout(next, wait));
  }
  await new Promise<void>((next) => (window.requestIdleCallback ? window.requestIdleCallback(() => next(), { timeout: 200 }) : setTimeout(next, 16)));
}
