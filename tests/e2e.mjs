#!/usr/bin/env node
/* End-to-end suite against a running PRODUCTION build (`npm run build && npm start`).

     AUTH_SECRET=... OWNER_GITHUB_ID=... BASE_URL=http://localhost:3000 npm run test:e2e

   Values missing from the environment are read from .env.local. Session cookies are
   minted fresh with the real secret (scripts/mint-session.mjs), so the gates are
   exercised for real; the owner "control" replay proves the minted token works, so a
   denial can never pass just because a token expired.

   It creates and deletes articles whose slugs start with "e2e-". Store-agnostic: it
   observes the store only through HTTP. Browser: CHROMIUM_PATH or /usr/bin/chromium. */

import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const env = { ...readEnvFile(path.join(ROOT, ".env.local")), ...process.env };
const BASE = (env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const COOKIE = "authjs.session-token";
const RUN = Date.now().toString(36);
const NEW_SLUG = `e2e-thread-test-${RUN}`;
const FULL_ONLY = "The full piece is where the seam allowances live.";
const IMG_NAME = `e2e-image-${RUN}`;
/** a small PNG no other run has made: noise, so its content hash is new */
const noisePng = () => sharp(randomBytes(64 * 48 * 3), { raw: { width: 64, height: 48, channels: 3 } }).png().toBuffer();
const DRAFT_SENTINEL = "DRAFT-SENTINEL";

function readEnvFile(file) {
  if (!existsSync(file)) return {};
  return Object.fromEntries(
    readFileSync(file, "utf8")
      .split("\n")
      .map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/))
      .filter((m) => m && m[2] !== "")
      .map((m) => [m[1], m[2].replace(/^["']|["']$/g, "")]),
  );
}

const mint = (kind) =>
  execFileSync(process.execPath, [path.join(ROOT, "scripts/mint-session.mjs"), kind, "4"], {
    env: { ...process.env, AUTH_SECRET: env.AUTH_SECRET, OWNER_GITHUB_ID: env.OWNER_GITHUB_ID },
    encoding: "utf8",
  });

// ── tiny harness ─────────────────────────────────────────────────────────────
const results = [];
async function check(area, name, fn) {
  try {
    await fn();
    results.push({ area, name, ok: true });
    console.log(`  ✓ ${area}: ${name}`);
  } catch (err) {
    results.push({ area, name, ok: false, err });
    console.log(`  ✗ ${area}: ${name}\n      ${String(err?.message ?? err).split("\n")[0]}`);
  }
}
function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}
const get = (p, cookie, init = {}) =>
  fetch(BASE + p, { redirect: "manual", ...init, headers: { ...(init.headers ?? {}), ...(cookie ? { cookie: `${COOKIE}=${cookie}` } : {}) } });

/** wait until React runs `sel`: it tags the elements it hydrates, and is done with them when the page next goes idle.
    (Not "networkidle": after a write, the browser never reports Next's background prefetches as finished.) */
const live = async (p, sel) => {
  await p.waitForFunction((s) => Object.keys(document.querySelector(s) ?? {}).some((k) => k.startsWith("__reactProps")), sel, { timeout: 15_000 });
  await p.evaluate(() => new Promise((ok) => requestIdleCallback(() => requestIdleCallback(ok))));
};
/** drag to a place in Arrange, letting go only once it shows it would take the drop */
const dragInto = async (p, from, to, grab) => {
  const before = await p.inputValue("#f-body");
  await to.scrollIntoViewIfNeeded();
  await from.hover({ position: grab });
  await p.mouse.down();
  try {
    for (let i = 0; i < 40 && (await to.getAttribute("data-over")) === null; i++) {
      // the bare mouse, not to.hover(): that may scroll the page mid-drag
      const at = await to.boundingBox();
      await p.mouse.move(at.x + 20 + (i % 2) * 4, at.y + 8);
      await p.waitForTimeout(50);
    }
  } finally {
    await p.mouse.up();
  }
  // the caller says what's wrong if nothing changed
  await p.waitForFunction((v) => document.querySelector("#f-body").value !== v, before, { timeout: 3000 }).catch(() => {});
};

// published / draft slugs, from the content folder when present (store-agnostic fallback below)
function contentArticles() {
  const dir = path.join(ROOT, "content/articles");
  if (!existsSync(dir)) return null;
  return readdirSync(dir)
    .filter((f) => f.endsWith(".md") && !f.startsWith("e2e-"))
    .map((f) => {
      const text = readFileSync(path.join(dir, f), "utf8");
      return { slug: f.slice(0, -3), draft: /^status:\s*draft\s*$/m.test(text), title: text.match(/^title:\s*"?(.*?)"?\s*$/m)?.[1] };
    });
}

// ── run ──────────────────────────────────────────────────────────────────────
assert(env.AUTH_SECRET && env.OWNER_GITHUB_ID, "AUTH_SECRET and OWNER_GITHUB_ID are required");
const health = await fetch(BASE + "/blog").catch(() => null);
assert(health?.ok, `no server at ${BASE} (start one with \`npm start\`)`);

const tokens = { owner: mint("owner"), stranger: mint("stranger"), forged: mint("forged") };
const articles = contentArticles();
const useDb = !!env.DATABASE_URL;
const published = articles && !useDb ? articles.filter((a) => !a.draft) : null;
const draft = articles?.find((a) => a.draft) ?? { slug: "notes-toward-a-capsule-wardrobe", title: "Notes toward a capsule wardrobe" };

const browser = await chromium.launch({
  executablePath: env.CHROMIUM_PATH ?? "/usr/bin/chromium",
  // Chrome 159 stopped drawing WebGL in software unless asked, and CI has no graphics card
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
const jsErrors = [];
const watch = (page, tag) => {
  page.on("pageerror", (e) => jsErrors.push(`${tag}: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error" && !/Failed to load resource: the server responded with a status of 404/.test(m.text())) jsErrors.push(`${tag} console: ${m.text()}`);
  });
};

console.log(`\nThread Board e2e against ${BASE} (${useDb ? "database" : "file"} store)\n`);

// ── visitor reading ─────────────────────────────────────────────────────────
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
watch(page, "visitor");

await check("visitor", "the board renders every published pin as a real link", async () => {
  const res = await page.goto(BASE + "/blog", { waitUntil: "load" });
  await live(page, "a.tb-pin");
  assert(res.status() === 200, `status ${res.status()}`);
  const pins = await page.$$eval("a.tb-pin", (as) => as.map((a) => a.getAttribute("href")));
  if (published) assert(pins.length === published.length, `${pins.length} pins, expected ${published.length}`);
  else assert(pins.length > 0, "no pins");
  assert(pins.every((h) => /^\/blog\/[a-z0-9-]+$/.test(h)), "a pin is not a /blog/<slug> link");
});

await check("visitor", "the draft appears nowhere in public HTML or payloads", async () => {
  for (const p of ["/", "/blog", `/blog/${published?.[0]?.slug ?? "drafting-a-block-pattern-from-scratch"}`]) {
    const html = await (await get(p)).text();
    assert(!html.includes(DRAFT_SENTINEL), `${p} leaks the draft body`);
    assert(!html.includes(draft.slug), `${p} leaks the draft slug`);
    if (draft.title) assert(!html.includes(draft.title), `${p} leaks the draft title`);
  }
  const rsc = await (await get("/blog", null, { headers: { RSC: "1" } })).text();
  assert(!rsc.includes(DRAFT_SENTINEL) && !rsc.includes(draft.slug), "the RSC payload leaks the draft");
});

await check("visitor", "every board sheet serves published data only; the list covers every sheet", async () => {
  let sheets = 0;
  for (; sheets < 500; sheets++) {
    const r = await get(`/api/board/${sheets}`);
    if (r.status === 404) break;
    assert(r.status === 200, `sheet ${sheets} → ${r.status}`);
    const text = await r.text();
    assert(!text.includes(DRAFT_SENTINEL) && !text.includes(draft.slug), `sheet ${sheets} leaks the draft`);
  }
  assert(sheets >= 1, "no sheets");
  for (const bad of ["-1", "abc", "1e3", "99999"]) assert((await get(`/api/board/${bad}`)).status === 404, `/api/board/${bad} is served`);
  const rows = await page.$$eval(".tb-row", (as) => as.length);
  if (published) assert(rows === published.length, `${rows} list rows, expected ${published.length}`);
  const tabs = await page.$$eval(".tb-sheet-tab", (ts) => ts.length);
  assert(tabs === (sheets > 1 ? sheets : 0), `${tabs} sheet tabs for ${sheets} sheets`);
  if (sheets > 1) {
    const before = await page.$$eval("a.tb-pin", (as) => as.map((a) => a.dataset.slug).join());
    await page.click(".tb-sheet-tab >> nth=0");
    await page.waitForFunction((b) => [...document.querySelectorAll("a.tb-pin")].map((a) => a.dataset.slug).join() !== b, before, { timeout: 5000 });
    await page.click(".tb-sheet-tab >> nth=-1");
    await page.waitForFunction((b) => [...document.querySelectorAll("a.tb-pin")].map((a) => a.dataset.slug).join() === b, before, { timeout: 5000 });
  }
});

await check("visitor", "visitors get no owner shortcuts, and don't even ask for a session", async () => {
  const p = await ctx.newPage();
  const asked = [];
  p.on("request", (r) => r.url().includes("/api/auth/session") && asked.push(r.url()));
  await p.goto(BASE + "/blog", { waitUntil: "load" });
  await p.waitForTimeout(1500);
  assert(asked.length === 0, "a visitor's page asked for the session");
  assert((await p.locator(".owner-bar").count()) === 0, "owner shortcuts shown to a visitor");
  // a stale hint in a visitor's browser is checked once and forgotten
  await p.evaluate(() => localStorage.setItem("owner-hint", String(Date.now() + 3600e3)));
  await p.reload({ waitUntil: "load" });
  await p.waitForFunction(() => localStorage.getItem("owner-hint") === null, null, { timeout: 5000 }).catch(() => {});
  assert((await p.locator(".owner-bar").count()) === 0, "a forged hint showed the shortcuts");
  assert((await p.evaluate(() => localStorage.getItem("owner-hint"))) === null, "the stale hint was kept");
  await p.close();
});

await check("visitor", "a pin click opens the popup and changes the URL", async () => {
  await page.click('a.tb-pin[data-slug="drafting-a-block-pattern-from-scratch"]');
  await page.waitForSelector('.tbr-sheet[role="dialog"]', { timeout: 10_000 });
  assert(page.url() === `${BASE}/blog/drafting-a-block-pattern-from-scratch`, `url is ${page.url()}`);
});

await check("visitor", "the board stays mounted under the popup", async () => {
  assert((await page.$$("a.tb-pin")).length > 0 && (await page.$(".tb-stage")), "board unmounted");
  assert(await page.$('a.tb-pin[data-open][data-slug="drafting-a-block-pattern-from-scratch"]'), "open pin not highlighted");
});

await check("visitor", "the popup wears the topic's skin and is an accessible modal", async () => {
  const s = await page.$eval(".tbr-sheet", (el) => ({
    topic: el.dataset.topic,
    modal: el.getAttribute("aria-modal"),
    labelled: !!document.getElementById(el.getAttribute("aria-labelledby") ?? "")?.textContent,
    focus: document.activeElement?.classList.contains("tbr-close"),
  }));
  assert(s.topic === "tailoring", `skin ${s.topic}`);
  assert(s.modal === "true" && s.labelled, "not an aria-modal dialog labelled by its title");
  assert(s.focus, "focus did not move to the close button");
});

await check("visitor", "Tab stays inside the popup", async () => {
  for (let i = 0; i < 14; i++) await page.keyboard.press("Tab");
  assert(await page.evaluate(() => !!document.activeElement?.closest(".tbr-sheet")), "focus escaped the dialog");
});

await check("visitor", "the popup shows only the quick read", async () => {
  const text = await page.$eval(".tbr-body", (el) => el.textContent ?? "");
  assert(text.includes("Every garment"), "quick read missing");
  assert(!text.includes(FULL_ONLY), "the full body leaked into the quick read");
});

await check("visitor", "following a thread swaps the article without growing history", async () => {
  const before = await page.evaluate(() => history.length);
  const href = await page.$eval(".tbr-threads a", (a) => a.getAttribute("href"));
  await page.click(".tbr-threads a");
  await page.waitForURL(BASE + href, { timeout: 10_000 });
  await page.waitForFunction((h) => document.querySelector(".tbr-title")?.textContent && location.pathname === h, href);
  assert((await page.evaluate(() => history.length)) === before, "history grew");
  assert(await page.$(".tbr-sheet"), "the popup closed instead of swapping");
});

await check("visitor", "Esc closes the popup, back to the board, focus on a pin", async () => {
  await page.keyboard.press("Escape");
  await page.waitForURL(BASE + "/blog", { timeout: 10_000 });
  await page.waitForSelector(".tbr-sheet", { state: "detached", timeout: 15_000 });
  await page.waitForTimeout(100);
  assert(await page.evaluate(() => !!document.activeElement?.classList.contains("tb-pin")), "focus not returned to the pin");
});

await check("full page", '"Read the full article" opens the separate full page', async () => {
  await page.click('a.tb-pin[data-slug="drafting-a-block-pattern-from-scratch"]');
  await page.waitForSelector(".tbr-sheet");
  await Promise.all([page.waitForNavigation({ waitUntil: "load" }), page.click(".tbr-primary")]);
  assert(!(await page.$(".tbr-sheet")), "still a popup");
  const body = await page.$eval(".art", (el) => el.textContent ?? "");
  assert(body.includes(FULL_ONLY), "full body missing");
  assert(body.includes("Threads from this piece"), "thread list missing");
});

await check("full page", "a direct visit shows the full page, no popup, with metadata", async () => {
  const p2 = await ctx.newPage();
  watch(p2, "direct");
  await p2.goto(BASE + "/blog/ricing-my-dotfiles-part-2-automate-everything", { waitUntil: "load" });
  await live(p2, ".site-mark");
  assert(await p2.$(".art") && !(await p2.$(".tbr-sheet")), "not the full page");
  const og = await p2.$eval('meta[property="og:type"]', (m) => m.content).catch(() => null);
  assert(og === "article", "missing og:type article");
  await p2.close();
});

await check("full page", "a draft URL is a 404 that leaks nothing", async () => {
  const res = await get(`/blog/${draft.slug}`);
  const html = await res.text();
  assert(res.status === 404, `status ${res.status}`);
  assert(!html.includes(DRAFT_SENTINEL), "draft body in the 404");
});

await check("full page", "an unknown or malicious slug is a 404", async () => {
  for (const p of ["/blog/no-such-piece", "/blog/..%2F..%2Fetc%2Fpasswd", "/blog/UPPER"]) {
    const res = await get(p);
    assert(res.status === 404, `${p} → ${res.status}`);
  }
});

await check("visitor", "list view lists the articles", async () => {
  await page.goto(BASE + "/blog", { waitUntil: "load" });
  await live(page, ".tb-view");
  await page.click('.tb-view:has-text("List")');
  await page.waitForSelector(".tb-row", { timeout: 15_000 });
  const rows = await page.$$eval(".tb-row", (r) => r.length);
  assert(rows === (published?.length ?? rows) && rows > 0, `${rows} rows`);
});

await check("visitor", "without JavaScript, pins are links to the full page", async () => {
  const noJs = await browser.newContext({ javaScriptEnabled: false });
  const p = await noJs.newPage();
  await p.goto(BASE + "/blog");
  await Promise.all([p.waitForNavigation(), p.click('a.tb-pin[data-slug="why-i-live-in-the-terminal"]')]);
  assert(p.url() === `${BASE}/blog/why-i-live-in-the-terminal`, p.url());
  assert(await p.$(".art"), "full page missing");
  await noJs.close();
});

// ── home page intro ─────────────────────────────────────────────────────────
await check("intro", "a first visit opens with the intro, and a click skips it", async () => {
  const c = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const p = await c.newPage();
  watch(p, "intro");
  await p.goto(BASE + "/", { waitUntil: "commit" });
  await p.waitForSelector(".intro", { state: "visible", timeout: 5000 });
  await p.mouse.click(640, 450);
  const t0 = Date.now();
  await p.waitForFunction(() => document.documentElement.dataset.intro === "seen", null, { timeout: 2500 });
  assert(Date.now() - t0 < 1500, "skipping took too long");
  assert(!(await p.locator(".intro").isVisible()), "the intro is still showing");
  await c.close();
});

await check("intro", "left alone, it opens onto the site in under 16 seconds", async () => {
  const c = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const p = await c.newPage();
  watch(p, "intro");
  await p.goto(BASE + "/", { waitUntil: "commit" });
  await p.waitForSelector(".intro", { state: "visible", timeout: 5000 });
  const t0 = Date.now();
  await p.waitForFunction(() => document.documentElement.dataset.intro === "seen", null, { timeout: 16000 });
  // ~13 s from its first frame (a short story, paced to be followed; skippable at any moment)
  assert(Date.now() - t0 < 16000, "the intro took too long");
  await c.close();
});

await check("intro", "never on a reload, a deep link or another page first", async () => {
  const c = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const p = await c.newPage();
  await p.goto(BASE + "/#projects", { waitUntil: "load" });
  assert(!(await p.locator(".intro").isVisible()), "intro on a deep link");
  const c2 = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const p2 = await c2.newPage();
  await p2.goto(BASE + "/blog", { waitUntil: "load" });
  await p2.goto(BASE + "/", { waitUntil: "load" });
  assert(!(await p2.locator(".intro").isVisible()), "intro after arriving on another page");
  const c3 = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
  const p3 = await c3.newPage();
  await p3.goto(BASE + "/", { waitUntil: "load" });
  assert(!(await p3.locator(".intro").isVisible()), "intro with reduced motion");
  await Promise.all([c.close(), c2.close(), c3.close()]);
});

// ── the world view page: ALL OF US, a film ──────────────────────────────────
const filmSeek = (p, t, pause = false) =>
  p.evaluate(([t, pause]) => document.querySelector(".film").dispatchEvent(new CustomEvent("film:seek", { detail: { t, pause } })), [t, pause]);
const filmAttr = (p, name) => p.evaluate((name) => document.querySelector(".film").getAttribute(name), name);
const filmT = async (p) => Number(await filmAttr(p, "data-t"));
/** how much of the canvas isn't bare paper (0..1) */
const filmInked = (p) =>
  p.evaluate(() => {
    const c = document.querySelector(".film-canvas");
    const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    let n = 0, all = 0;
    for (let k = 0; k < d.length; k += 4 * 97) {
      all++;
      if (Math.abs(d[k] - 251) + Math.abs(d[k + 1] - 246) + Math.abs(d[k + 2] - 234) > 150) n++;
    }
    return n / all;
  });

await check("world view", "it opens on the film's title card, with the film also there as text", async () => {
  const p = await ctx.newPage();
  watch(p, "world view");
  await p.goto(BASE + "/", { waitUntil: "load" });
  assert(await p.locator('.cnav a[href="/worldview"]').count(), "the home page doesn't link to it");
  assert((await p.locator(".look-title").innerText()).trim() === "All of us", "the door doesn't name the film");
  await p.goto(BASE + "/worldview", { waitUntil: "load" });
  await p.waitForSelector(".film[data-ready]", { timeout: 15000 });
  assert(await p.getByRole("heading", { level: 1, name: "All of us" }).isVisible(), "no title");
  assert((await filmAttr(p, "data-state")) === "title", "it isn't waiting on its title card");
  assert((await p.locator(".film-sr li").count()) === 8, "the eight scenes aren't there as text");
  // nothing plays until it is asked to
  await p.waitForTimeout(700);
  assert((await filmT(p)) === 0, "it started by itself");
  assert((await filmInked(p)) < 0.02, "something is drawn under the title card");
  await p.close();
});

await check("world view", "the home page's last page: a mark on the drawing opens the film at its scene, through the red", async () => {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  watch(p, "lookout");
  // every audio context the page makes, to see when the sound starts and stops
  await p.addInitScript(() => {
    const AC = window.AudioContext;
    window.__audio = [];
    window.AudioContext = class extends AC {
      constructor(...a) {
        super(...a);
        window.__audio.push(this);
      }
    };
  });
  const got = [];
  p.on("request", (r) => /\/worldview\/(lookout|audio\/)/.test(r.url()) && got.push(r.url().replace(BASE, "")));
  await p.goto(BASE + "/#blog", { waitUntil: "load" });
  await p.waitForTimeout(800);
  assert(got.length === 0, `the drawing loads before it's near: ${got}`);
  const hrefs = await p.locator(".look-marks a").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  assert(hrefs.join() === "/worldview#no,/worldview#all-of-us,/worldview#still-here,/worldview#one-table", `the marks open ${hrefs}`);
  assert((await p.locator(".look-door").getAttribute("href")) === "/worldview", "the rag doesn't open the film from the top");
  // near, it loads and moves
  await p.evaluate(() => document.querySelector(".look-page").scrollIntoView({ block: "center", behavior: "instant" }));
  await p.waitForFunction(() => { const v = document.querySelector(".look-film"); return !v.paused && v.currentTime > 0.2; }, null, { timeout: 10_000 });
  assert(got.some((u) => u.endsWith("/lookout.mp4")), `it played something else: ${got}`);
  // the sound: nothing until it's asked for (not even the song's file); on, the song plays; off, it stops
  const sound = p.locator(".look-sound");
  assert((await sound.getAttribute("aria-pressed")) === "false" && (await p.evaluate(() => window.__audio.length)) === 0, "there's sound before anyone asked");
  assert(!got.some((u) => u.includes("/audio/")), `the song loads before anyone asked: ${got}`);
  await sound.click();
  assert((await sound.getAttribute("aria-pressed")) === "true" && (await sound.innerText()).toLowerCase() === "sound on", "the switch didn't turn on");
  await p.waitForFunction(() => window.__audio[0]?.state === "running" && window.__audio[0].currentTime > 0.3, null, { timeout: 5000 });
  for (let k = 0; k < 20 && !got.some((u) => u.endsWith("/audio/anthem.m4a")); k++) await p.waitForTimeout(250);
  assert(got.some((u) => u.endsWith("/audio/anthem.m4a")), "the song never streamed");
  await sound.click();
  assert((await sound.getAttribute("aria-pressed")) === "false", "the switch didn't turn off");
  await p.waitForFunction(() => window.__audio[0].state === "suspended", null, { timeout: 5000 });
  await sound.click(); // on again, for the way through
  // a mark's label opens out under the pointer
  await p.hover(".look-marks li:nth-child(3) .look-dot");
  await p.waitForFunction(() => getComputedStyle(document.querySelector(".look-marks li:nth-child(3) .look-tag")).opacity === "1", null, { timeout: 2000 });
  assert((await p.locator(".look-marks li:nth-child(3) .look-tag").innerText()).includes("STILL HERE"), "the label doesn't name the scene");
  // through it: the red, then the film, waiting on its title card to start at that scene
  await Promise.all([p.waitForURL(/\/worldview#still-here$/, { timeout: 10_000 }), p.click(".look-marks li:nth-child(3) .look-dot")]);
  await p.waitForSelector(".film[data-ready]", { timeout: 15_000 });
  assert((await filmAttr(p, "data-state")) === "title", "it didn't wait on its title card");
  assert((await p.locator(".film-from").innerText()).includes("1:04"), "the title card doesn't say where it starts");
  await p.getByRole("button", { name: "play in silence" }).click();
  await p.waitForFunction(() => Number(document.querySelector(".film").dataset.t) > 64, null, { timeout: 5000 });
  // once it plays, another scene in the address is a jump there
  await p.evaluate(() => (location.hash = "#one-table"));
  await p.waitForFunction(() => Number(document.querySelector(".film").dataset.t) >= 76, null, { timeout: 5000 });
  // or, from its title card, the beginning after all
  await p.goto("about:blank");
  await p.goto(BASE + "/worldview#no", { waitUntil: "load" });
  await p.waitForSelector(".film[data-ready]", { timeout: 15_000 });
  await p.getByRole("button", { name: "or from the beginning" }).click();
  assert(await p.locator(".film-from").isHidden(), "it still says it starts at a scene");
  await p.getByRole("button", { name: "play in silence" }).click();
  await p.waitForFunction(() => { const t = Number(document.querySelector(".film").dataset.t); return t > 0.2 && t < 6; }, null, { timeout: 5000 });
  await p.close();
  // with reduced motion the drawing stays still, and a mark is a plain link
  const still = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
  const q = await still.newPage();
  watch(q, "lookout");
  await q.goto(BASE + "/#contact", { waitUntil: "load" });
  await q.evaluate(() => document.querySelector(".look-page").scrollIntoView({ block: "center", behavior: "instant" }));
  await q.waitForTimeout(1200);
  assert(await q.evaluate(() => document.querySelector(".look-film").paused), "the drawing moves, with reduced motion");
  await Promise.all([q.waitForURL(/\/worldview#no$/, { timeout: 10_000 }), q.click(".look-marks li:nth-child(1) .look-dot")]);
  await still.close();
});

await check("world view", "it plays by itself to the end; it can be paused, jumped and watched again", async () => {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  watch(p, "world view");
  await p.goto(BASE + "/worldview", { waitUntil: "load" });
  await p.waitForSelector(".film[data-ready]", { timeout: 15000 });
  await p.getByRole("button", { name: "play in silence" }).click();
  await p.waitForFunction(() => Number(document.querySelector(".film").dataset.t) > 0.5, null, { timeout: 5000 });
  assert((await filmAttr(p, "data-state")) === "playing", "it isn't playing");
  // space pauses, and plays
  await p.keyboard.press("Space");
  assert((await filmAttr(p, "data-state")) === "paused", "space didn't pause it");
  const held = await filmT(p);
  await p.waitForTimeout(500);
  assert((await filmT(p)) === held, "the clock runs while paused");
  await p.getByRole("button", { name: "Play", exact: true }).click();
  assert((await filmAttr(p, "data-state")) === "playing", "the play button didn't play it");
  // a scene mark jumps there
  await p.getByRole("button", { name: /^Scene 2: The factory/ }).click();
  await p.waitForFunction(() => document.querySelector(".film").dataset.scene === "2", null, { timeout: 3000 });
  await filmSeek(p, 14, true);
  await p.waitForTimeout(300);
  assert((await filmInked(p)) > 0.04, "the factory isn't drawn");
  // to the end: the closing buttons
  await filmSeek(p, 88.8);
  await p.waitForFunction(() => document.querySelector(".film").dataset.state === "ended", null, { timeout: 8000 });
  const back = p.getByRole("link", { name: "Back to the portfolio" });
  await back.waitFor({ state: "visible", timeout: 4000 });
  assert((await back.getAttribute("href")) === "/", "the closing link goes nowhere");
  assert((await filmInked(p)) > 0.2, "the last frame isn't drawn");
  await p.getByRole("button", { name: "Watch again" }).first().click();
  await p.waitForFunction(() => document.querySelector(".film").dataset.state === "playing" && Number(document.querySelector(".film").dataset.t) < 3, null, { timeout: 4000 });
  await p.close();
});

await check("world view", "a worker wakes when clicked, the picture tears under a drag, a frame saves as a poster, a scene loops", async () => {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  watch(p, "world view");
  await p.goto(BASE + "/worldview", { waitUntil: "load" });
  await p.waitForSelector(".film[data-ready]", { timeout: 15000 });
  await p.getByRole("button", { name: "play in silence" }).click();
  // the shot down the line: the page says where a worker's head is
  await filmSeek(p, 6.2);
  await p.waitForFunction(() => document.querySelector(".film").dataset.zone, null, { timeout: 3000 });
  const [zx, zy] = (await filmAttr(p, "data-zone")).split(",").map(Number);
  await p.mouse.click(zx, zy);
  await p.waitForFunction(() => document.querySelector(".film").dataset.stood === "1", null, { timeout: 3000 });
  assert((await filmAttr(p, "data-state")) === "playing", "clicking a worker paused the film");
  // a slash across the paper
  await p.mouse.move(300, 200);
  await p.mouse.down();
  for (let k = 1; k <= 14; k++) await p.mouse.move(300 + k * 45, 200 + k * 22);
  await p.mouse.up();
  await p.waitForFunction(() => document.querySelector(".film").dataset.torn === "1", null, { timeout: 3000 });
  assert((await filmAttr(p, "data-state")) === "playing", "tearing the paper paused the film");
  // the frame, as a picture
  const [download] = await Promise.all([p.waitForEvent("download", { timeout: 8000 }), p.getByRole("button", { name: "Poster" }).click()]);
  assert(/^all-of-us-.*\.png$/.test(download.suggestedFilename()), `the poster is called ${download.suggestedFilename()}`);
  assert(Number(await filmAttr(p, "data-poster")) > 50000, "the poster is empty");
  // explore: the scene comes round again
  await p.locator(".film-explore").click();
  assert((await p.locator(".film-explore").getAttribute("aria-pressed")) === "true", "explore didn't turn on");
  await filmSeek(p, 17.7);
  await p.waitForFunction(() => Number(document.querySelector(".film").dataset.t) < 8, null, { timeout: 4000 });
  assert((await p.locator(".film-caption").innerText()).includes("worker"), "explore doesn't say what there is to do");
  await p.close();
});

await check("world view", "sound starts only when asked, and the march comes in with the revolt", async () => {
  const p = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  watch(p, "world view");
  const audio = [];
  p.on("request", (r) => r.url().includes("/worldview/audio/") && audio.push(r.url()));
  await p.goto(BASE + "/worldview", { waitUntil: "load" });
  await p.waitForSelector(".film[data-ready]", { timeout: 15000 });
  await p.waitForTimeout(1000);
  assert(audio.length === 0, "music was fetched before anyone asked for sound");
  assert((await p.locator(".film-sound").getAttribute("aria-pressed")) === "false", "sound starts on");
  await p.getByRole("button", { name: "Play with sound" }).click();
  assert((await p.locator(".film-sound").getAttribute("aria-pressed")) === "true", "the sound button didn't turn on");
  await filmSeek(p, 35.2);
  for (let k = 0; k < 20 && !audio.some((u) => u.endsWith("march.m4a")); k++) await p.waitForTimeout(250);
  assert(audio.some((u) => u.endsWith("march.m4a")), "the march never streamed");
  await p.getByRole("button", { name: "Sound on" }).click();
  assert((await p.locator(".film-sound").getAttribute("aria-pressed")) === "false", "sound wouldn't turn off");
  await p.close();
});

await check("world view", "with reduced motion it is eight posters with captions; without JavaScript it reads as text", async () => {
  const still = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: "reduce" });
  const p = await still.newPage();
  watch(p, "world view");
  await p.goto(BASE + "/worldview", { waitUntil: "load" });
  await p.waitForSelector(".film[data-ready]", { timeout: 15000 });
  assert(!(await p.getByRole("button", { name: "Play with sound" }).isVisible()), "it offers to play, with reduced motion");
  await p.getByRole("button", { name: "see it as eight posters" }).click();
  await p.waitForFunction(() => document.querySelector(".film-caption").textContent.startsWith("1 / 8"), null, { timeout: 3000 });
  const at = await filmT(p);
  await p.waitForTimeout(500);
  assert((await filmT(p)) === at, "the poster moves");
  await p.getByRole("button", { name: "Next poster" }).click();
  await p.waitForFunction(() => document.querySelector(".film-caption").textContent.startsWith("2 / 8"), null, { timeout: 3000 });
  assert((await filmInked(p)) > 0.04, "the poster isn't drawn");
  await still.close();
  const c = await browser.newContext({ javaScriptEnabled: false });
  const q = await c.newPage();
  await q.goto(BASE + "/worldview", { waitUntil: "load" });
  const text = await q.locator(".film-plain").innerText();
  assert(text.includes("The squeeze.") && text.includes("Not a ladder. A table."), "the film isn't there as text");
  await c.close();
});

// ── the home page is one set: every section the same card, type and paper ──
await check("home", "every section has the same card edges, heading size and drafting paper, on a laptop and a phone", async () => {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const c = await browser.newContext({ viewport, reducedMotion: "reduce" });
    const p = await c.newPage();
    await p.goto(BASE + "/", { waitUntil: "load" });
    const seen = await p.evaluate(() => {
      const all = (sel, f) => [...document.querySelectorAll(sel)].map((el) => `${el.className}: ${f(el, getComputedStyle(el), el.getBoundingClientRect())}`);
      return {
        cards: all(".hero-card, .home .sheet", (_, __, r) => `${Math.round(r.left)} to ${Math.round(r.right)}`),
        headings: all(".hero-h1-main, .tb-title, .ed-h2, .hs-h2, .ct-h2, .look-title", (_, st) => st.fontSize),
        paper: all(".tb-stage, .ed-stage, .hs-stage", (_, st) => `${st.backgroundColor} ${st.backgroundSize}`),
        // the hero's card, controls and all, fits a laptop's window
        hero: document.querySelector(".hero-card").getBoundingClientRect().bottom <= innerHeight || innerWidth < 721,
      };
    });
    await c.close();
    for (const [what, found] of Object.entries(seen)) {
      if (what === "hero") continue;
      assert(found.length >= 3, `${what}: only ${found.length} found`);
      assert(new Set(found.map((f) => f.split(": ")[1])).size === 1, `${viewport.width}px, ${what} differ: ${found.join(" · ")}`);
    }
    assert(seen.hero, "the hero's controls are below the fold");
  }
});

// ── education: three subjects orbiting ─────────────────────────────────────
await check("education", "each question opens its answer in a window; Escape closes it", async () => {
  const p = await ctx.newPage();
  watch(p, "education");
  await p.goto(BASE + "/#education", { waitUntil: "load" });
  await p.locator(".ed-stage").scrollIntoViewIfNeeded();
  await p.waitForSelector(".ed-stage[data-ready] canvas.ed-gl", { timeout: 8000 });
  for (const q of ["Why computer science?", "Why economics?", "Why political science?"]) {
    // the labels ride their balls, so open them as a keyboard user would
    await p.getByRole("button", { name: q }).focus();
    await p.keyboard.press("Enter");
    const dialog = p.getByRole("dialog", { name: q });
    await dialog.waitFor({ timeout: 2000 });
    assert(((await dialog.textContent()) ?? "").length > 120, `no answer for ${q}`);
    await p.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached", timeout: 2000 });
    assert(await p.evaluate((q) => document.activeElement?.textContent?.includes(q), q), `focus didn't go back to "${q}"`);
  }
  await p.close();
});

await check("education", "the balls orbit, and hold still with reduced motion", async () => {
  const where = (p) => p.$eval(".ed-qs li:first-child .ed-q", (e) => e.style.transform);
  const p = await ctx.newPage();
  await p.goto(BASE + "/#education", { waitUntil: "load" });
  await p.locator(".ed-stage").scrollIntoViewIfNeeded();
  await p.waitForSelector(".ed-stage[data-ready]", { timeout: 8000 });
  await p.waitForTimeout(400);
  const a = await where(p);
  // drawn in software in CI, so a frame can take its time
  await p.waitForFunction((a) => document.querySelector(".ed-qs li:first-child .ed-q").style.transform !== a, a, { timeout: 8000 }).catch(() => assert(false, "the balls aren't moving"));
  await p.close();
  const c = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
  const q = await c.newPage();
  await q.goto(BASE + "/#education", { waitUntil: "load" });
  await q.locator(".ed-stage").scrollIntoViewIfNeeded();
  await q.waitForSelector(".ed-stage[data-ready]", { timeout: 8000 });
  await q.waitForTimeout(1600);
  const b = await where(q);
  await q.waitForTimeout(900);
  assert(b === (await where(q)), "the balls move with reduced motion");
  await q.getByRole("button", { name: "Why economics?" }).click();
  await q.getByRole("button", { name: "Close" }).click();
  await q.getByRole("dialog").waitFor({ state: "detached", timeout: 2000 });
  await q.getByRole("button", { name: "Why economics?" }).click();
  await q.getByRole("dialog", { name: "Why economics?" }).waitFor({ timeout: 2000 });
  await c.close();
});

// ── projects: the house ──────────────────────────────────────────────────────
const projectFiles = readdirSync(path.join(ROOT, "content/projects")).filter((f) => f.endsWith(".md"));
const draftProjects = projectFiles.filter((f) => /^draft:\s*true\s*$/m.test(readFileSync(path.join(ROOT, "content/projects", f), "utf8")));

/** the home page with the house standing (its own WebGL, so give a machine without a graphics card time) */
const atHouse = async (c, url = "/#projects") => {
  const p = await c.newPage();
  watch(p, "projects");
  await p.goto(BASE + url, { waitUntil: "load" });
  // the address glides the page to the section: a scroll of ours on the way is added to it, and lands at the foot of the page
  await p.waitForFunction(
    () => {
      const top = Math.round(document.querySelector("#projects").getBoundingClientRect().top);
      const there = top === window.wasTop && Math.abs(top) < innerHeight / 2;
      window.wasTop = top;
      return there;
    },
    null,
    { timeout: 40_000, polling: 250 },
  );
  await p.locator(".hs-stage").scrollIntoViewIfNeeded();
  await p.waitForSelector(".hs-plate[data-ready]", { timeout: 40_000 });
  return p;
};
const seated = (p) => p.waitForSelector("dialog.hs-in[data-seated]", { timeout: 40_000 });
const outside = (p) => p.waitForFunction(() => !document.querySelector("dialog.hs-in").open, null, { timeout: 40_000 });

await check("projects", "every project is on the board in the home page HTML, and links to its page; drafts are not", async () => {
  const html = await (await get("/")).text();
  for (const f of projectFiles) {
    const slug = f.slice(0, -3);
    const listed = new RegExp(`<a[^>]*id="project-${slug}"[^>]*href="/projects/${slug}"`).test(html);
    assert(listed !== draftProjects.includes(f), draftProjects.includes(f) ? `draft ${slug} is public` : `${slug} isn't on the board`);
  }
});

await check("projects", "links on a project's sheet are plain web links that open safely in a new tab", async () => {
  const p = await ctx.newPage();
  watch(p, "projects");
  for (const f of projectFiles.filter((x) => !draftProjects.includes(x))) {
    const declared = /^(links|site):/m.test(readFileSync(path.join(ROOT, "content/projects", f), "utf8"));
    await p.goto(`${BASE}/projects/${f.slice(0, -3)}`, { waitUntil: "load" });
    const found = await p.$$eval(".pj-link", (as) => as.map((a) => [a.getAttribute("href"), a.target, a.rel]));
    assert(!declared || found.length > 0, `${f}: its links are missing from the page`);
    for (const [href, target, rel] of found) {
      assert(/^https?:\/\//.test(href), `unsafe href ${href}`);
      assert(target === "_blank" && /noopener/.test(rel) && /noreferrer/.test(rel), `${href} opens without noopener`);
    }
  }
  await p.close();
});

await check("projects", "going into a room sits you down at its screen; next door, and Back gets you out where you were", async () => {
  const p = await atHouse(ctx);
  const first = p.locator(".hs-bell").first();
  const slug = (await first.getAttribute("id")).replace("project-", "");
  await first.click();
  await seated(p);
  assert(new URL(p.url()).hash === `#project-${slug}`, `the address is ${p.url()}`);
  // its home page is on the screen: the live one, or the one that keeps its place; and the notes are behind the other tab
  await p.waitForSelector(".hs-win[data-up] .hm, .hs-site iframe", { timeout: 15_000 });
  await p.locator(".hs-tabs button").nth(1).click();
  await p.waitForSelector(".hs-doc:not([hidden]) .pj-page[data-draw=go]", { timeout: 5000 });
  if (projectFiles.length - draftProjects.length > 1) {
    await p.getByRole("button", { name: "The next room" }).click();
    await p.waitForFunction(() => /^#project-/.test(location.hash) && document.querySelector("dialog.hs-in[data-seated] .hs-where span")?.textContent.startsWith("02"), null, { timeout: 40_000 });
  }
  const y = await p.evaluate(() => scrollY);
  await p.goBack();
  await outside(p);
  assert(new URL(p.url()).hash === "#projects", `Back went to ${p.url()}`);
  const after = await p.evaluate(() => [scrollY, document.documentElement.style.overflow]);
  assert(Math.abs(after[0] - y) < 2, `the page moved ${after[0] - y}px while we were in`);
  assert(after[1] === "", "the page still can't be scrolled");
  await p.close();
});

await check("projects", "Escape stands up, even on the way in, and the keyboard is back where it was", async () => {
  const p = await atHouse(ctx);
  const bell = p.locator(".hs-bell").first();
  await bell.focus();
  await p.keyboard.press("Enter");
  // (open, not "visible": drawing in software, a frame can take seconds, and this waits for several)
  await p.waitForFunction(() => document.querySelector("dialog.hs-in").open, null, { timeout: 40_000, polling: 100 });
  await p.keyboard.press("Escape");
  await outside(p);
  assert(await bell.evaluate((e) => e === document.activeElement), "the focus was lost");
  await p.close();
});

await check("projects", "with reduced motion you're simply there; with no WebGL or no JavaScript the board still leads to every project", async () => {
  const c = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
  const p = await atHouse(c);
  await p.locator(".hs-bell").first().click();
  await seated(p);
  await c.close();
  const c2 = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await c2.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...a) {
      return /webgl/.test(kind) ? null : get.call(this, kind, ...a);
    };
  });
  const c3 = await browser.newContext({ viewport: { width: 1280, height: 900 }, javaScriptEnabled: false });
  for (const [c, how] of [[c2, "without WebGL"], [c3, "without JavaScript"]]) {
    const q = await c.newPage();
    await q.goto(BASE + "/#projects", { waitUntil: "load" });
    // let the page finish gliding to the section: with JavaScript off, a click that catches it moving is never tried again
    const top = () => q.$eval(".hs-bell", (e) => e.getBoundingClientRect().top);
    for (let last = NaN, n = 0; n < 60; n++) {
      const now = await top();
      if (now === last && now < 900) break;
      last = now;
      await new Promise((ok) => setTimeout(ok, 200));
    }
    await q.locator(".hs-bell").first().click();
    await q.waitForURL(/\/projects\/[a-z0-9-]+$/, { timeout: 15_000 }).catch(() => assert(false, `${how} a bell goes nowhere`));
    await c.close();
  }
});

// ── the scissors' cutting trail ────────────────────────────────────────────
// a quick mouse stroke across what `sel` matches; the trail canvas stays 0×0
// until the first cut, so its width says whether anything was cut
const cutAcross = async (p, sel) => {
  await p.locator(sel).first().waitFor();
  return p.$eval(sel, async (el) => {
    // the page glides to its #section, so bring it here at once and wait until it has stood still for a moment
    let last = NaN;
    for (let still = 0, n = 0; still < 15 && n < 600; n++) {
      if (still === 0) el.scrollIntoView({ block: "nearest", behavior: "instant" });
      const top = el.getBoundingClientRect().top;
      still = top === last ? still + 1 : 0;
      last = top;
      await new Promise(requestAnimationFrame);
    }
    const r = el.getBoundingClientRect();
    const y = Math.min(Math.max(r.top, 0) + 60, innerHeight - 20);
    for (let i = 0; i <= 40; i++) {
      const x = r.left + 10 + ((r.width - 20) * i) / 40;
      (document.elementFromPoint(x, y) ?? document.body).dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: x, clientY: y, pointerType: "mouse" }));
    }
    return document.querySelector(".cut-trail").width;
  });
};

await check("cut trail", "the scissors cut as they move over the page", async () => {
  const p = await ctx.newPage();
  watch(p, "cut trail");
  await p.goto(BASE + "/no-such-page", { waitUntil: "load" });
  assert((await cutAcross(p, "body")) > 0, "a stroke over the page cut nothing");
  await p.close();
});

await check("cut trail", "never over reading or writing: notes, forms, the board, an article", async () => {
  for (const [url, sel] of [["/#projects", ".hs-list"], ["/#projects", ".ct-form"], ["/#projects", ".tb"], [`/blog/${published?.[0]?.slug ?? "drafting-a-block-pattern-from-scratch"}`, ".art"]]) {
    const p = await ctx.newPage();
    await p.goto(BASE + url, { waitUntil: "load" });
    assert((await cutAcross(p, sel)) === 0, `cut over ${sel} on ${url}`);
    await p.close();
  }
});

await check("cut trail", "off for touch and reduced motion", async () => {
  const c = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
  const p = await c.newPage();
  await p.goto(BASE + "/no-such-page", { waitUntil: "load" });
  assert((await cutAcross(p, "body")) === 0, "cut with reduced motion");
  await c.close();
  const t = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const q = await t.newPage();
  await q.goto(BASE + "/no-such-page", { waitUntil: "load" });
  await q.touchscreen.tap(195, 400);
  assert((await q.$eval(".cut-trail", (cv) => cv.width)) === 0, "cut on a phone");
  await t.close();
});

await check("hygiene", "security headers are set", async () => {
  const h = (await get("/blog")).headers;
  assert(h.get("x-content-type-options") === "nosniff", "nosniff");
  assert(h.get("x-frame-options") === "DENY", "frame");
  assert(/strict-origin/.test(h.get("referrer-policy") ?? ""), "referrer");
});

// ── access control ──────────────────────────────────────────────────────────
for (const [who, token] of [
  ["a visitor", null],
  ["a signed-in stranger", tokens.stranger],
  ["a forged isOwner token", tokens.forged],
]) {
  await check("access", `${who} is sent away from /studio and /studio/new`, async () => {
    for (const p of ["/studio", "/studio/new", "/studio/cv", "/studio/cv/file", "/studio/drafting-a-block-pattern-from-scratch"]) {
      const res = await get(p, token);
      const loc = res.headers.get("location") ?? "";
      assert(res.status >= 300 && res.status < 400 && /\/signin/.test(loc), `${p} → ${res.status} ${loc}`);
      const body = await res.text();
      assert(!body.includes(DRAFT_SENTINEL) && !body.includes(draft.slug), `${p} leaked studio content`);
    }
  });
}

await check("access", "the sign-in page offers GitHub only", async () => {
  const html = await (await get("/signin")).text();
  assert(html.includes("Sign in with GitHub"), "no GitHub button");
  assert(!/password|sign up|register/i.test(html), "unexpected auth options");
});

// ── contact form ────────────────────────────────────────────────────────────
const stamp = Date.now();
const API_LINE = `e2e-contact-api-${stamp}`;
const UI_LINE = `e2e-contact-ui-${stamp}`;
const BOT_LINE = `e2e-contact-bot-${stamp}`;
const contactBody = (over = {}) =>
  JSON.stringify({ message: `Hello from the test suite. ${API_LINE}`, name: "E2E", via: "email", reply: "e2e@example.com", elapsed: 9000, ...over });
const postContact = (body, headers = {}) =>
  fetch(BASE + "/api/contact", { method: "POST", headers: { "content-type": "application/json", origin: BASE, ...headers }, body });

await check("contact", "a message is accepted; bad ones are refused with a reason", async () => {
  const good = await postContact(contactBody());
  assert(good.status === 200 && (await good.json()).ok === true, `good message → ${good.status}`);
  const cases = [
    [contactBody({ message: "too short" }), {}, 400, "message"],
    [contactBody({ via: "social", reply: "https://evil.example/in/x" }), {}, 400, "reply"],
    [contactBody({ via: "whatsapp", reply: "not a number" }), {}, 400, "reply"],
    [contactBody({ isOwner: true }), {}, 400, null],
    [contactBody(), { origin: "https://evil.example" }, 403, null],
    ["x".repeat(9000), {}, 413, null],
    ["{not json", {}, 400, null],
  ];
  for (const [body, headers, status, field] of cases) {
    const res = await postContact(body, headers);
    assert(res.status === status, `expected ${status}, got ${res.status}`);
    if (field) assert((await res.json()).fields?.[field], `no reason given for ${field}`);
  }
});

await check("contact", "bots (honeypot filled, or sent too fast) get an ok and nothing is stored", async () => {
  for (const over of [{ website: "http://spam.example", message: `Buy now! ${BOT_LINE}` }, { elapsed: 300, message: `Too quick ${BOT_LINE}` }]) {
    const res = await postContact(contactBody(over));
    assert(res.status === 200 && (await res.json()).ok === true, `bot got ${res.status}`);
  }
});

for (const [who, token] of [
  ["a visitor", null],
  ["a signed-in stranger", tokens.stranger],
  ["a forged isOwner token", tokens.forged],
]) {
  await check("contact", `${who} cannot open the inbox`, async () => {
    const res = await get("/studio/inbox", token);
    const loc = res.headers.get("location") ?? "";
    assert(res.status >= 300 && res.status < 400 && /\/signin/.test(loc), `/studio/inbox → ${res.status} ${loc}`);
    assert(!(await res.text()).includes(API_LINE), "the inbox leaked a message");
  });
}

await check("contact", "the form sends a message through the pipeline", async () => {
  const p = await ctx.newPage();
  watch(p, "contact");
  await p.goto(BASE + "/#contact", { waitUntil: "load" });
  await p.locator(".ct-textarea").fill(`Hello through the pipeline. ${UI_LINE}`);
  await p.locator(".ct-input").first().fill("e2e-ui@example.com");
  await p.waitForTimeout(2700); // a person takes longer than 2.5 s
  await p.locator(".ct-btn").click();
  // the tailor starts sewing at once, and the coder takes over (hits: the errors he's torn up).
  // without a graphics card to speak of it's the still drawings that take their turns
  await p.waitForSelector(".pl[data-act='1']", { timeout: 4000 });
  await p.waitForSelector(".pl[data-hits]:not([data-hits='0'])", { timeout: 12_000 });
  await p.waitForFunction(() => /received/i.test(document.querySelector(".ct-status")?.textContent ?? ""), null, { timeout: 20_000 });
  assert(await p.locator(".pl[data-act='5'] .pl-received").isVisible(), "the scene didn't finish at the post box");
  assert(await p.locator(".ct-thanks[data-on]").isVisible(), "no thank-you after sending");
  await p.close();
});

await check("contact", "a refused letter comes back with every word, where it was written", async () => {
  const p = await ctx.newPage();
  watch(p, "contact");
  const words = "A letter that will be refused the first time.";
  await p.route("**/api/contact", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: false, error: "The box is full." }) }));
  await p.goto(BASE + "/#contact", { waitUntil: "load" });
  await p.locator(".ct-textarea").fill(words);
  await p.locator(".ct-input").first().fill("e2e-ui@example.com");
  await p.locator(".ct-btn").click();
  await p.waitForSelector(".pl", { timeout: 4000 });
  // (a likeness of the form fades off the stage: that isn't it)
  assert(!(await p.locator(".ct-body:not(.ct-ghost)").count()), "the form is still there while the letter's away");
  // the film can be hushed, and that's remembered (the still drawings, without a graphics card, make no sound)
  const sound = p.locator(".pl-sound");
  if (await sound.count()) {
    assert((await sound.getAttribute("aria-pressed")) === "true", "the sound isn't on to begin with");
    await sound.click();
    assert((await sound.getAttribute("aria-pressed")) === "false" && (await p.evaluate(() => localStorage.getItem("contact-sound"))) === "off", "the sound can't be turned off");
  } else assert(await p.locator(".pl[data-strip]").count(), "the film has no switch for its sound");
  await p.waitForSelector(".ct-body:not(.ct-ghost) .ct-textarea", { timeout: 25_000 });
  assert((await p.inputValue(".ct-textarea")) === words, "the words were lost");
  assert(/box is full/i.test((await p.locator(".ct").textContent()) ?? ""), "it doesn't say why");
  await p.close();
});

// ── owner flow ──────────────────────────────────────────────────────────────
const host = new URL(BASE).hostname;
// reduced motion: the page otherwise glides when it scrolls, out from under a click or a drag
const ownerCtx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, reducedMotion: "reduce" });
await ownerCtx.addCookies([{ name: COOKIE, value: tokens.owner, domain: host, path: "/", httpOnly: true, sameSite: "Lax" }]);
const op = await ownerCtx.newPage();
watch(op, "owner");
const acceptDialogs = (d) => d.accept();
op.on("dialog", acceptDialogs);
let saveRequest = null;
op.on("request", (r) => {
  if (r.method() === "POST" && r.headers()["next-action"] && (r.postData() ?? "").includes(NEW_SLUG)) saveRequest = r;
});
const studioSlugs = async (token = tokens.owner) => {
  const html = await (await get("/studio", token)).text();
  return [...html.matchAll(/data-slug="([a-z0-9-]+)"/g)].map((m) => m[1]);
};

await check("contact", "the owner reads messages in the studio inbox, and deletes them", async () => {
  await op.goto(BASE + "/studio/inbox", { waitUntil: "load" });
  const html = await op.content();
  assert(html.includes(API_LINE) && html.includes(UI_LINE), "a message is missing from the inbox");
  assert(!html.includes(BOT_LINE), "a bot's message was stored");
  for (const line of [API_LINE, UI_LINE]) {
    await op.locator(".st-msg", { hasText: line }).getByRole("button", { name: "Delete" }).click();
    await op.waitForURL(/\/studio\/inbox\?deleted=1/, { timeout: 10_000 });
    // the refreshed list streams in after the URL changes
    await op
      .waitForFunction((l) => !document.body.innerText.includes(l), line, { timeout: 10_000 })
      .catch(() => assert(false, `${line} is still in the inbox`));
  }
});

await check("owner", "after the studio, the public pages offer Write, and Edit on an article", async () => {
  await op.goto(BASE + "/studio", { waitUntil: "load" });
  await op.goto(BASE + "/blog", { waitUntil: "load" });
  await op.waitForSelector(".owner-bar", { timeout: 5000 });
  assert((await op.getAttribute(".owner-bar-main", "href")) === "/studio/new", "Write doesn't lead to a new article");
  const slug = published?.[0]?.slug ?? "drafting-a-block-pattern-from-scratch";
  await op.goto(`${BASE}/blog/${slug}`, { waitUntil: "load" });
  await op.waitForSelector(`.owner-bar a[href="/studio/${slug}"]`, { timeout: 5000 });
});

await check("owner", "the owner sees the studio, drafts included", async () => {
  const res = await op.goto(BASE + "/studio", { waitUntil: "load" });
  await op.waitForSelector("tr[data-slug]", { timeout: 15_000 });
  assert(res.status() === 200 && op.url() === BASE + "/studio", `landed on ${op.url()}`);
  assert(await op.$(`tr[data-slug="${draft.slug}"] .st-badge[data-status="draft"]`), "draft not listed");
});

await check("owner", "the thread preview lists a ticked connection", async () => {
  await op.goto(BASE + "/studio/new", { waitUntil: "load" });
  await live(op, "#f-body");
  await op.fill("#f-title", `E2E thread test ${RUN}`);
  await op.fill("#f-slug", NEW_SLUG);
  await op.fill("#f-excerpt", "Written by the end-to-end suite.");
  await op.selectOption("#f-topic", "linux");
  await op.fill("#f-tags", "e2e, testing");
  await op.selectOption("#f-status", "published");
  await op.fill("#f-body", "First paragraph of the test.\n\nSecond paragraph.\n\n<!--more-->\n\nThe rest.");
  await op.check('input[name="connect"][value="why-i-live-in-the-terminal"]');
  const text = await op.$eval('[data-testid="thread-preview"]', (el) => el.textContent ?? "");
  assert(/builds on/i.test(text) && text.includes("Why I live in the terminal"), `preview: ${text}`);
});

let mediaUrl = null;
await check("owner", "an uploaded image goes on the shelf and into the body, and references are numbered as cited", async () => {
  await op.setInputFiles('[data-testid="asset-input"]', { name: `${IMG_NAME}.png`, mimeType: "image/png", buffer: await noisePng() });
  await op.waitForFunction((n) => [...document.querySelectorAll(".st-asset-name")].some((e) => e.textContent === n), IMG_NAME, { timeout: 15_000 });
  const id = await op.$$eval(".st-asset", (els, n) => els.find((e) => e.querySelector(".st-asset-name")?.textContent === n)?.dataset.id ?? null, IMG_NAME);
  assert(/^[a-f0-9]{16}-64x48$/.test(id ?? ""), `asset id ${id}`);
  mediaUrl = `/media/${id}.webp`;
  await op.fill(`.st-asset[data-id="${id}"] .st-asset-cap`, "A test caption");
  await op.click(`.st-asset[data-id="${id}"] .st-chip-strong`);

  const rows = op.locator('[data-testid="source-row"]');
  await op.click('button:has-text("+ Add a reference")');
  await rows.nth(0).locator('input[name="source-title"]').fill("E2E source");
  await rows.nth(0).locator('input[name="source-url"]').fill("https://example.org/e2e");
  await op.click('button:has-text("+ Add a reference")');
  await rows.nth(1).locator('input[name="source-title"]').fill("E2E later");
  await rows.nth(1).locator('input[name="source-url"]').fill("https://example.org/later");
  const caretAfter = (text) =>
    op.$eval(
      "#f-body",
      (el, t) => {
        const i = el.value.indexOf(t) + t.length;
        el.focus();
        el.setSelectionRange(i, i);
      },
      text,
    );
  // the second reference cited first becomes [1]; citing the other earlier in the text swaps them back
  await caretAfter("Second paragraph.");
  await rows.nth(1).locator('button:has-text("cite")').click();
  let body = await op.inputValue("#f-body");
  assert(body.includes("Second paragraph.[1](#src-1)"), `not renumbered as cited: ${JSON.stringify(body.slice(0, 90))}`);
  assert((await rows.nth(0).locator(".st-src-sum").textContent()) === "E2E later", "the first-cited reference isn't first");
  await caretAfter("of the test.");
  await rows.nth(1).locator('button:has-text("cite")').click();

  body = await op.inputValue("#f-body");
  assert(body.includes("First paragraph of the test.[1](#src-1)\n") && body.includes("Second paragraph.[2](#src-2)"), `no citations in order: ${JSON.stringify(body.slice(0, 90))}`);
  assert(body.includes(`![${IMG_NAME}](${mediaUrl} "A test caption")`), `no image in the body: ${JSON.stringify(body.slice(-120))}`);
  assert((await rows.nth(0).locator(".st-src-sum").textContent()) === "E2E source", "references not in citation order");
  assert((await rows.nth(0).locator(".st-src-count").textContent()) === "cited 1×", "the reference doesn't count its citation");

  await op.click('button[role="tab"]:has-text("Preview")');
  await op.waitForSelector('.st-preview .md-cite a[href="#src-1"]', { timeout: 5000 });
  await op.waitForSelector(".st-preview .srcs #src-1", { timeout: 5000 });
  await op.waitForSelector(`.st-preview img[src="${mediaUrl}"][width="64"][height="48"]`, { timeout: 5000 });
  await op.click('button[role="tab"]:has-text("Write")');
});

await check("owner", "Arrange: an image is set to the right and dragged to another gap; the words stay", async () => {
  await op.click('button[role="tab"]:has-text("Arrange")');
  const fig = op.locator('[data-testid="arrange-figure"]');
  assert((await fig.count()) === 1, `figures: ${await fig.count()}`);
  await fig.locator("select").selectOption("right");
  let body = await op.inputValue("#f-body");
  assert(body.includes(`(${mediaUrl}#right "A test caption")`), `no placement: ${JSON.stringify(body.slice(-120))}`);
  const words = (t) => t.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\s+/g, " ").trim();
  const before = words(body);
  await dragInto(op, fig, op.locator(".st-ar-slot").nth(1));
  body = await op.inputValue("#f-body");
  assert(body.split("\n\n")[1].startsWith(`![${IMG_NAME}](${mediaUrl}#right`), `not moved: ${JSON.stringify(body.slice(0, 160))}`);
  assert(words(body) === before, "the words changed");
  await op.click('button[role="tab"]:has-text("Write")');
});

await check("owner", "the editor downloads the article as it stands, as a file the importer reads", async () => {
  const [dl] = await Promise.all([op.waitForEvent("download", { timeout: 10_000 }), op.click("button.st-download")]);
  assert(dl.suggestedFilename() === `${NEW_SLUG}.md`, `file name ${dl.suggestedFilename()}`);
  const text = readFileSync(await dl.path(), "utf8");
  for (const want of [`title: E2E thread test ${RUN}`, "status: published", "sources:", "url: https://example.org/e2e", `(${mediaUrl}#right "A test caption")`]) {
    assert(text.includes(want), `missing ${want}`);
  }
});

await check("owner", "the editor saves the article as it stands as a PDF: the print dialog gets just the article", async () => {
  // the real dialog would block the test: record the call; the test closes it below
  await op.evaluate(() => {
    window.__printed = null;
    window.print = () => {
      window.__printed = {
        title: document.title,
        imgs: [...document.querySelectorAll(".st-print img")].map((i) => i.complete && i.naturalWidth > 0),
      };
    };
  });
  await op.click('[data-testid="download-pdf"]');
  await op.waitForFunction(() => window.__printed, null, { timeout: 15_000 });
  await op.emulateMedia({ media: "print" });
  const paper = await op.evaluate(() => ({
    printed: window.__printed,
    title: document.querySelector(".st-print .art-title")?.textContent,
    refs: !!document.querySelector(".st-print .art-refs #src-1"),
    studioHidden: getComputedStyle(document.querySelector("main.st")).display === "none",
    shown: getComputedStyle(document.querySelector(".st-print")).display !== "none",
  }));
  await op.emulateMedia({ media: "screen" });
  await op.evaluate(() => window.dispatchEvent(new Event("afterprint")));
  assert(paper.printed.title === NEW_SLUG, `the PDF would be named ${paper.printed.title}`);
  assert(paper.printed.imgs.length === 1 && paper.printed.imgs[0], "the image wasn't loaded before printing");
  assert(paper.title?.endsWith(`E2E thread test ${RUN}`) && paper.refs, `on paper: title ${JSON.stringify(paper.title)}, references ${paper.refs}`);
  assert(paper.studioHidden && paper.shown, `on paper: studio hidden ${paper.studioHidden}, article shown ${paper.shown}`);
  await op.waitForSelector('[data-testid="print-article"]', { state: "detached", timeout: 5000 });
  assert((await op.textContent('[data-testid="download-pdf"]')) === "Download PDF", "the button didn't come back");
  assert(!(await op.evaluate(() => document.title)).startsWith(NEW_SLUG), "the page title wasn't put back");
});

await check("owner", "saving publishes the article and its pin appears on the board", async () => {
  await Promise.all([op.waitForURL(/\/studio\?saved=/, { timeout: 15_000 }), op.click('button[type="submit"].st-primary')]);
  assert((await studioSlugs()).includes(NEW_SLUG), "not in the store");
  const html = await (await get("/blog")).text();
  assert(html.includes(`data-slug="${NEW_SLUG}"`), "no pin on the board");
  const art = await get(`/blog/${NEW_SLUG}`);
  assert(art.status === 200, `article page ${art.status}`);
});

await check("article", "the page shows the image where it was put, the citations, and the references on their own sheet", async () => {
  const html = await (await get(`/blog/${NEW_SLUG}`)).text();
  assert(html.includes('id="src-1"') && html.includes('href="https://example.org/e2e"'), "no reference 1");
  assert(/class="md-cite"><a href="#src-1" id="cite-1"[^>]*title="E2E source"/.test(html), "no citation with its anchor and name");
  assert(html.includes('href="#cite-1"') && html.includes('href="#cite-2"'), "no links back to the citations");
  const refs = html.indexOf('id="srcs-h"');
  assert(refs > html.indexOf("</article>") && /class="srcs sheet art-refs"/.test(html), "the references aren't on their own sheet after the article");
  assert(html.includes("example.org/later</a>"), "the reference's link isn't spelled out");
  assert(new RegExp(`<span class="md-fig" data-layout="right"><img src="${mediaUrl}"[^>]*width="64"[^>]*height="48"`).test(html), "no placed image with its size");
  assert(html.includes("A test caption"), "no caption");
  const img = await get(mediaUrl);
  assert(img.status === 200 && img.headers.get("content-type") === "image/webp", `image ${img.status} ${img.headers.get("content-type")}`);
  assert(/immutable/.test(img.headers.get("cache-control") ?? ""), "image not cacheable");
  assert(Buffer.from(await img.arrayBuffer()).subarray(8, 12).toString() === "WEBP", "not WebP bytes");
  for (const bad of ["/media/0000000000000000-1x1.webp", "/media/..%2F..%2Fpackage.json", `/media/${mediaUrl.slice(7, -5)}.png`]) {
    assert((await get(bad)).status === 404, `${bad} is not a 404`);
  }
});

await check("article", "it downloads as Markdown and prints as just the article; drafts don't download", async () => {
  const res = await get(`/blog/${NEW_SLUG}/download`);
  assert(res.status === 200, `download ${res.status}`);
  assert((res.headers.get("content-disposition") ?? "").includes(`attachment; filename="${NEW_SLUG}.md"`), "not an attachment");
  const md = await res.text();
  assert(md.startsWith(`# E2E thread test ${RUN}\n`), md.slice(0, 60));
  assert(md.includes("## References\n\n1. [E2E source](https://example.org/e2e)\n2. [E2E later](https://example.org/later)"), "no references list");
  assert(md.includes(`](${BASE}${mediaUrl} "A test caption")`), "image link not absolute");
  assert(md.includes("of the test.[1]") && !md.includes("#src-1"), "citation not plain");
  assert((await get(`/blog/${draft.slug}/download`)).status === 404, "a draft downloads");

  const p = await ctx.newPage();
  watch(p, "visitor");
  await p.goto(`${BASE}/blog/${NEW_SLUG}`, { waitUntil: "load" });
  assert(await p.$(`.art-tools a[href="/blog/${NEW_SLUG}/download"][download]`), "no download link");
  assert(await p.$(".art-tools button"), "no PDF button");
  await p.emulateMedia({ media: "print" });
  const hidden = await p.$$eval(".site-masthead, .art-top, .art-threads, .art-pager, .foot", (els) => els.map((e) => getComputedStyle(e).display));
  const shown = await p.$$eval(".art-head, .art-body, .art-refs", (els) => els.map((e) => getComputedStyle(e).display));
  await p.close();
  assert(hidden.length >= 4 && hidden.every((d) => d === "none"), `on paper: ${hidden}`);
  assert(shown.length === 3 && shown.every((d) => d !== "none"), `missing on paper: ${shown}`);
});

// ── replay attacks ─────────────────────────────────────────────────────────
async function replay(token, slug, target = "/blog") {
  assert(saveRequest, "the owner's save request was not captured");
  const headers = { ...saveRequest.headers() };
  for (const h of ["cookie", "content-length", "host", "connection", "origin", "referer"]) delete headers[h];
  headers.origin = BASE;
  const body = saveRequest.postDataBuffer().toString("latin1").split(NEW_SLUG).join(slug);
  const res = await fetch(BASE + target, {
    method: "POST",
    redirect: "manual",
    headers: { ...headers, ...(token ? { cookie: `${COOKIE}=${token}` } : {}) },
    body: Buffer.from(body, "latin1"),
  });
  await res.text();
  return res;
}

for (const [who, token] of [
  ["no cookie", null],
  ["a stranger's session", tokens.stranger],
  ["a forged isOwner session", tokens.forged],
]) {
  await check("replay", `the save request replayed with ${who} writes nothing`, async () => {
    const slug = `e2e-replay-${who.replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "")}-${RUN}`;
    const res = await replay(token, slug);
    assert(!(await studioSlugs()).includes(slug), "the article was written!");
    assert(!res.headers.get("x-action-redirect"), `the action redirected as if it succeeded (${res.status})`);
  });
}

const CONTROL = `e2e-replay-control-${RUN}`;
await check("replay", "control: the same replay with the owner session does write", async () => {
  const res = await replay(tokens.owner, CONTROL);
  assert((await studioSlugs()).includes(CONTROL), `the owner replay did not write (status ${res.status}), so the denials above prove nothing`);
});

// ── image uploads: owner only, same site only ──────────────────────────────
let controlAsset = null;
for (const [who, token, origin, control] of [
  ["no cookie", null, BASE, false],
  ["a stranger's session", tokens.stranger, BASE, false],
  ["a forged isOwner session", tokens.forged, BASE, false],
  ["the owner session, sent from another site", tokens.owner, "https://evil.example", false],
  ["the owner session (control)", tokens.owner, BASE, true],
]) {
  await check("replay", control ? "control: an image upload with the owner session is stored" : `an image upload with ${who} stores nothing`, async () => {
    const name = `e2e-upload-${who.replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "")}-${RUN}`;
    const fd = new FormData();
    fd.append("file", new Blob([await noisePng()], { type: "image/png" }), `${name}.png`);
    const res = await fetch(BASE + "/studio/assets", { method: "POST", redirect: "manual", headers: { origin, ...(token ? { cookie: `${COOKIE}=${token}` } : {}) }, body: fd });
    const text = await res.text();
    const stored = (await (await get("/studio/new", tokens.owner)).text()).includes(name);
    if (control) {
      assert(res.status === 201 && stored, `the owner upload was not stored (status ${res.status}), so the denials above prove nothing`);
      controlAsset = JSON.parse(text).asset;
    } else assert(!stored, `the image was stored! (status ${res.status})`);
  });
}

await check("owner", "an image an article shows can't be deleted, nor deleted from another site", async () => {
  const id = mediaUrl.slice(7, -5);
  const inUse = await get(`/studio/assets?id=${id}`, tokens.owner, { method: "DELETE" });
  assert(inUse.status === 409 && (await inUse.text()).includes(`E2E thread test ${RUN}`), `in-use delete gave ${inUse.status}`);
  const cross = await get(`/studio/assets?id=${controlAsset?.id}`, tokens.owner, { method: "DELETE", headers: { origin: "https://evil.example" } });
  assert(cross.status === 403, `cross-site delete gave ${cross.status}`);
  assert((await get(mediaUrl)).status === 200 && (await get(`/media/${controlAsset?.id}.webp`)).status === 200, "an image went");
});

// ── uploads ────────────────────────────────────────────────────────────────
const IMPORT_SLUG = `e2e-import-${RUN}`;
// Chromium doesn't expose request bodies that contain files, so record the upload
// inside the page: wrap fetch and serialise the action's FormData exactly as sent.
let importRequest = null;
const recordUploads = () =>
  op.evaluate(() => {
    const orig = window.fetch;
    window.fetch = async function (input, init) {
      try {
        const h = new Headers(init?.headers);
        if (init?.method === "POST" && h.get("next-action") && init.body instanceof FormData) {
          const r = new Response(init.body);
          const bytes = new Uint8Array(await r.arrayBuffer());
          let bin = "";
          for (const x of bytes) bin += String.fromCharCode(x);
          window.__upload = { headers: Object.fromEntries(h), type: r.headers.get("content-type"), body: btoa(bin) };
        }
      } catch {}
      return orig.call(this, input, init);
    };
  });

await check("owner", "uploading a .md file creates a draft that stays private", async () => {
  await op.goto(BASE + "/studio/import", { waitUntil: "load" });
  await live(op, 'input[type="file"][name="files"]');
  await op.setInputFiles('input[type="file"][name="files"]', {
    name: `${IMPORT_SLUG}.md`,
    mimeType: "text/markdown",
    buffer: Buffer.from(`---\ntopic: economics\ntags: [e2e]\n---\n# Imported ${RUN}\n\nFirst paragraph.\n\nSecond paragraph.\n`),
  });
  await recordUploads();
  await op.click('button[type="submit"].st-primary');
  await op.waitForSelector(`tr[data-slug="${IMPORT_SLUG}"][data-outcome="created"]`, { timeout: 15_000 });
  importRequest = await op.evaluate(() => window.__upload ?? null);
  assert((await studioSlugs()).includes(IMPORT_SLUG), "not in the store");
  assert((await get(`/blog/${IMPORT_SLUG}`)).status === 404, "an imported draft is public");
});

await check("owner", "a draft is published from the list in one click (after a confirm), and taken back to draft", async () => {
  const row = `tr[data-slug="${IMPORT_SLUG}"]`;
  await op.goto(BASE + "/studio", { waitUntil: "load" });
  await live(op, `${row} [data-testid="publish"]`);
  // cancelling the confirm changes nothing
  op.off("dialog", acceptDialogs);
  try {
    op.once("dialog", (d) => d.dismiss());
    await op.click(`${row} [data-testid="publish"]`);
    await op.waitForTimeout(600);
  } finally {
    op.on("dialog", acceptDialogs);
  }
  assert((await get(`/blog/${IMPORT_SLUG}`)).status === 404, "published despite cancelling");

  await Promise.all([op.waitForURL(/\/studio\?published=/, { timeout: 15_000 }), op.click(`${row} [data-testid="publish"]`)]);
  assert(await op.$(`${row} .st-badge[data-status="published"]`), "not published in the list");
  assert((await op.textContent(".st-toast"))?.includes(`Imported ${RUN}`), "no toast");
  assert((await get(`/blog/${IMPORT_SLUG}`)).status === 200, "not public");
  assert((await (await get("/blog")).text()).includes(`data-slug="${IMPORT_SLUG}"`), "no pin on the board");

  await Promise.all([op.waitForURL(/\/studio\?unpublished=/, { timeout: 15_000 }), op.click(`${row} [data-testid="unpublish"]`)]);
  assert(await op.$(`${row} .st-badge[data-status="draft"]`), "not a draft in the list");
  assert((await get(`/blog/${IMPORT_SLUG}`)).status === 404, "still public");
  assert(!(await (await get("/blog")).text()).includes(`data-slug="${IMPORT_SLUG}"`), "pin still on the board");
});

const IMPORT_CONTROL = `e2e-import-replay-control-${RUN}`;
for (const [who, token, control] of [
  ["no cookie", null, false],
  ["a stranger's session", tokens.stranger, false],
  ["the owner session (control)", tokens.owner, true],
]) {
  await check("replay", control ? "control: the same upload replay with the owner session does write" : `the upload replayed with ${who} writes nothing`, async () => {
    assert(importRequest, "the owner's upload request was not captured");
    const slug = control ? IMPORT_CONTROL : `e2e-import-replay-${who.replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "")}-${RUN}`;
    const headers = { ...importRequest.headers, "content-type": importRequest.type, origin: BASE };
    const body = Buffer.from(importRequest.body, "base64").toString("latin1").split(IMPORT_SLUG).join(slug);
    const res = await fetch(BASE + "/blog", {
      method: "POST",
      redirect: "manual",
      headers: { ...headers, ...(token ? { cookie: `${COOKIE}=${token}` } : {}) },
      body: Buffer.from(body, "latin1"),
    });
    await res.text();
    const written = (await studioSlugs()).includes(slug);
    if (control) assert(written, `the owner replay did not write (status ${res.status}), so the denials above prove nothing`);
    else assert(!written, "the upload was written!");
  });
}

const EMBED_SLUG = `e2e-embedded-${RUN}`;
let embeddedId = null;
await check("owner", "a .md file with embedded images and links imports: images to the shelf, links to numbered references", async () => {
  const png = (await noisePng()).toString("base64");
  await op.goto(BASE + "/studio/import", { waitUntil: "load" });
  await live(op, 'input[type="file"][name="files"]');
  await op.setInputFiles('input[type="file"][name="files"]', {
    name: `${EMBED_SLUG}.md`,
    mimeType: "text/markdown",
    buffer: Buffer.from(
      `---\ntopic: geopolitics\n---\n# Embedded ${RUN}\n\nFirst paragraph cites [a report](https://example.org/report).\n\n![A noisy picture](data:image/png;base64,${png} "Noise")\n\nSecond paragraph.\n\n## Sources\n\n- [A paper](https://example.org/paper) (A Journal)\n`,
    ),
  });
  assert(await op.isChecked('[data-testid="import-refs"]'), "turning links into references isn't the default");
  await op.click('button[type="submit"].st-primary');
  await op.waitForSelector(`tr[data-slug="${EMBED_SLUG}"][data-outcome="created"] [data-testid="moved-images"]`, { timeout: 20_000 });
  const msg = await op.textContent(`tr[data-slug="${EMBED_SLUG}"] .st-result-msg`);
  assert(msg?.includes("2 links moved into numbered references"), `result: ${msg}`);
  const html = await (await get(`/studio/${EMBED_SLUG}`, tokens.owner)).text();
  assert(html.includes("First paragraph cites a report[1](#src-1).") && !html.includes("## Sources"), "the links weren't moved out of the text");
  assert(html.includes('value="https://example.org/report"') && html.includes('value="A Journal"'), "the references weren't kept");
  assert(/<option value="geopolitics" selected=""/.test(html), "not in the geopolitics lane");
  const m = html.match(/\/media\/([a-f0-9]{16}-64x48)\.webp/);
  assert(m, "no /media link in the imported body");
  assert(!html.includes(png.slice(0, 60)), "the body still holds the image data");
  embeddedId = m[1];
  assert((await get(`/media/${embeddedId}.webp`)).status === 200, "the image isn't served");
});

await check("owner", "the editor moves links into references, and shelf images go to a chosen gap and side by side", async () => {
  await op.goto(BASE + "/studio/new", { waitUntil: "load" });
  await live(op, '[data-testid="move-links"]');
  await op.fill("#f-body", "Text with [a link](https://example.org/a) here.\n\nMore text.\n\n## Further reading\n\n- [B](https://example.org/b) (Pub)\n");
  await op.click('[data-testid="move-links"]');
  const body = await op.inputValue("#f-body");
  assert(body === "Text with a link[1](#src-1) here.\n\nMore text.\n", JSON.stringify(body));
  const rows = op.locator('[data-testid="source-row"]');
  assert((await rows.count()) === 2, `rows: ${await rows.count()}`);
  assert((await rows.nth(1).locator(".st-src-sub").textContent()) === "Pub · example.org", "publisher and site not shown");
  assert((await op.textContent('[data-testid="move-links-note"]'))?.startsWith("2 links moved"), "no note");

  await op.click('button[role="tab"]:has-text("Arrange")');
  const asset = op.locator(".st-asset").first();
  await asset.locator(".st-chip-strong").click();
  await op.locator(".st-ar-place").nth(1).click();
  let blocks = (await op.inputValue("#f-body")).split("\n\n");
  assert(blocks.length === 3 && blocks[0] === "Text with a link[1](#src-1) here." && blocks[1].startsWith("![") && blocks[2] === "More text.\n", JSON.stringify(blocks));
  // picked up by its picture (in the middle of the card is the caption box)
  await dragInto(op, asset, op.locator(".st-ar-row").first(), { x: 40, y: 40 });
  blocks = (await op.inputValue("#f-body")).split("\n\n");
  assert(blocks.length === 3 && /^!\[[^\]]*\]\([^)]+\)\n!\[/.test(blocks[1]), `not side by side: ${JSON.stringify(blocks[1])}`);
  assert((await op.locator('[data-testid="arrange-figure"]').count()) === 2, "two figures expected in Arrange");
});

await check("owner", "deleting removes the article and its pin", async () => {
  for (const slug of [NEW_SLUG, CONTROL, IMPORT_SLUG, IMPORT_CONTROL, EMBED_SLUG]) {
    await op.goto(BASE + "/studio", { waitUntil: "load" });
    const sel = `tr[data-slug="${slug}"] button.st-danger`;
    const btn = await op.waitForSelector(sel, { timeout: 10_000 }).catch(() => null);
    assert(btn, `no delete button for ${slug}`);
    await live(op, sel);
    await Promise.all([op.waitForURL(/\/studio\?deleted=1/, { timeout: 15_000 }), btn.click()]);
  }
  const slugs = await studioSlugs();
  for (const s of [NEW_SLUG, CONTROL, IMPORT_SLUG, IMPORT_CONTROL, EMBED_SLUG]) assert(!slugs.includes(s), `${s} still in the store`);
  assert(!(await (await get("/blog")).text()).includes(`data-slug="${NEW_SLUG}"`), "pin still on the board");
  assert((await get(`/blog/${NEW_SLUG}`)).status === 404, "article page still served");
});

await check("owner", "once no article shows an image, the shelf deletes it", async () => {
  await op.goto(BASE + "/studio/new", { waitUntil: "load" });
  const id = mediaUrl.slice(7, -5);
  const del = `.st-asset[data-id="${id}"] .st-chip-danger`;
  const btn = await op.waitForSelector(del, { timeout: 10_000 }).catch(() => null);
  assert(btn, "the image is not on the shelf");
  await live(op, del);
  await btn.click();
  await op.waitForSelector(`.st-asset[data-id="${id}"]`, { state: "detached", timeout: 10_000 });
  assert((await get(mediaUrl)).status === 404, "the image is still served");
  for (const id of [controlAsset?.id, embeddedId]) {
    const res = await get(`/studio/assets?id=${id}`, tokens.owner, { method: "DELETE" });
    assert(res.status === 200 && (await get(`/media/${id}.webp`)).status === 404, `deleting image ${id} gave ${res.status}`);
  }
});

// ── the CV: I upload a PDF, visitors download it ───────────────────────────
const CV_NAME = `e2e-cv-${RUN}.pdf`;
const pdf = (line) => Buffer.from(`%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\n% ${line} ${RUN}\ntrailer<</Root 1 0 R>>\n%%EOF\n`);
const sendCv = (token, origin, buf, name = CV_NAME) => {
  const fd = new FormData();
  fd.append("file", new Blob([buf], { type: "application/pdf" }), name);
  return fetch(BASE + "/studio/cv/file", { method: "POST", redirect: "manual", headers: { origin, ...(token ? { cookie: `${COOKIE}=${token}` } : {}) }, body: fd });
};
const cvBytes = async () => {
  const res = await get("/cv/download");
  return res.status === 200 ? Buffer.from(await res.arrayBuffer()) : null;
};
// a CV that's already up is put back at the end, under its own name
const cvBefore = await cvBytes();
let cvBeforeName = null;
if (cvBefore) {
  await op.goto(BASE + "/studio/cv", { waitUntil: "load" });
  cvBeforeName = (await op.textContent('[data-testid="cv-now"] .st-file')) ?? "cv.pdf";
  await get("/studio/cv/file", tokens.owner, { method: "DELETE" });
}

for (const [who, token, origin] of [
  ["no cookie", null, BASE],
  ["a stranger's session", tokens.stranger, BASE],
  ["a forged isOwner session", tokens.forged, BASE],
  ["the owner session, sent from another site", tokens.owner, "https://evil.example"],
]) {
  await check("cv", `an upload with ${who} puts nothing up`, async () => {
    const res = await sendCv(token, origin, pdf("not mine"));
    assert(res.status !== 201, "the upload was accepted");
    assert((await cvBytes()) === null, `the CV was stored! (status ${res.status})`);
  });
}

await check("cv", "with none uploaded, /cv offers its own print and the download is a 404", async () => {
  const html = await (await get("/cv")).text();
  assert(html.includes("Save as PDF") && !html.includes("/cv/download"), "a download is offered");
  const res = await get("/cv/download");
  assert(res.status === 404 && /no-store/.test(res.headers.get("cache-control") ?? ""), `download ${res.status}`);
});

await check("cv", "the studio puts a PDF up, and a visitor downloads exactly that file", async () => {
  await op.goto(BASE + "/studio", { waitUntil: "load" });
  assert(await op.$('.st-nav a[href="/studio/cv"]'), "the studio doesn't link to it");
  await op.goto(BASE + "/studio/cv", { waitUntil: "load" });
  await live(op, '[data-testid="cv-input"]');
  const send = op.locator('button[type="submit"].st-primary');
  // something else, named like a PDF: refused before it's sent
  await op.setInputFiles('[data-testid="cv-input"]', { name: "cv.pdf", mimeType: "application/pdf", buffer: Buffer.from("<html>not a pdf</html>") });
  await op.waitForSelector('.st-alert:has-text("isn’t a PDF")', { timeout: 5000 });
  assert(await send.isDisabled(), "it can be sent");
  await op.setInputFiles('[data-testid="cv-input"]', { name: CV_NAME, mimeType: "application/pdf", buffer: pdf("first") });
  await op.waitForSelector(".st-alert", { state: "detached", timeout: 5000 });
  await send.click();
  await op.waitForSelector('.st-toast:has-text("It’s up")', { timeout: 15_000 });
  await op.waitForFunction((n) => document.querySelector('[data-testid="cv-now"] .st-file')?.textContent === n, CV_NAME, { timeout: 10_000 });

  const p = await ctx.newPage();
  watch(p, "visitor");
  await p.goto(BASE + "/cv", { waitUntil: "load" });
  const link = p.locator('[data-testid="cv-download"]');
  assert(await link.isVisible(), "no download on the CV page");
  const [dl] = await Promise.all([p.waitForEvent("download", { timeout: 10_000 }), link.click()]);
  assert(/^[\w-]+-CV\.pdf$/.test(dl.suggestedFilename()), `file name ${dl.suggestedFilename()}`);
  assert(readFileSync(await dl.path()).equals(pdf("first")), "not the file I uploaded");
  await p.emulateMedia({ media: "print" });
  assert(!(await p.locator(".cv-take").isVisible()), "the buttons print");
  await p.close();
  const h = (await get("/cv/download")).headers;
  assert(h.get("content-type") === "application/pdf" && /^attachment; filename=/.test(h.get("content-disposition") ?? ""), "not a PDF attachment");
});

await check("cv", "the server checks the file itself: not a PDF, cut short, or too big is refused, and the one that's up stays", async () => {
  for (const [buf, status] of [
    [Buffer.from("<html><script>alert(1)</script></html>"), 415],
    [Buffer.from("%PDF-1.7\nno end to it"), 415],
    [Buffer.concat([pdf("big"), Buffer.alloc(4_100_000), Buffer.from("%%EOF")]), 413],
  ]) {
    const res = await sendCv(tokens.owner, BASE, buf);
    assert(res.status === status && (await res.json()).error, `expected ${status}, got ${res.status}`);
  }
  assert((await cvBytes())?.equals(pdf("first")), "the CV changed");
});

await check("cv", "a new one replaces it; taken down, it's gone from the page at once", async () => {
  assert((await sendCv(tokens.owner, BASE, pdf("second"))).status === 201, "not replaced");
  assert((await cvBytes())?.equals(pdf("second")), "still the first one");
  const cross = await get("/studio/cv/file", tokens.owner, { method: "DELETE", headers: { origin: "https://evil.example" } });
  assert(cross.status === 403 && (await cvBytes()), `cross-site delete gave ${cross.status}`);
  await op.goto(BASE + "/studio/cv", { waitUntil: "load" });
  await live(op, '[data-testid="cv-now"] .st-danger');
  await op.click('[data-testid="cv-now"] .st-danger');
  await op.waitForSelector('[data-testid="cv-now"]:not([data-has])', { timeout: 15_000 });
  assert((await cvBytes()) === null, "still downloads");
  assert(!(await (await get("/cv")).text()).includes("/cv/download"), "the page still offers it");
});
if (cvBefore) {
  const back = await sendCv(tokens.owner, BASE, cvBefore, cvBeforeName);
  console.log(back.status === 201 ? `  · put ${cvBeforeName} back` : `  ! could not put ${cvBeforeName} back (${back.status})`);
}

await check("hygiene", "no JavaScript errors during the run", async () => {
  assert(jsErrors.length === 0, jsErrors.join("\n      "));
});

await browser.close();

// leftovers from an aborted run (file store only)
if (!useDb) {
  const left = readdirSync(path.join(ROOT, "content/articles")).filter((f) => f.startsWith("e2e-"));
  if (left.length) console.log(`\n  note: leftover test files: ${left.join(", ")}`);
  const assetsDir = path.join(ROOT, "content/assets");
  const stray = existsSync(assetsDir) ? readdirSync(assetsDir).filter((f) => f.endsWith(".json") && readFileSync(path.join(assetsDir, f), "utf8").includes('"e2e-')) : [];
  if (stray.length) console.log(`\n  note: leftover test images: ${stray.join(", ")}`);
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
