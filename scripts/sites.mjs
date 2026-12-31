#!/usr/bin/env node
/* npm run sites
   Visits every live site in content/projects/ (`site:`) and

   1. asks whether it may be shown on the screen in its room. A site can refuse to
      appear inside another page, and the browser doesn't tell the page when it
      does: the visitor just sees a blank;
   2. photographs its home page, as a wide screen and a tall one show it, into
      public/projects/<slug>/home.webp and home-tall.webp. That's what its
      computer shows from across the room. Run it again when the site changes.

   PORTFOLIO_ORIGIN is where the portfolio itself lives; it defaults to
   NEXT_PUBLIC_SITE_URL, and is only needed for sites that allow it by name.
   CHROMIUM_PATH is the browser to photograph with, if it isn't found by itself. */

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { parse } from "yaml";

const ROOT = path.join(import.meta.dirname, "..");
const DIR = path.join(ROOT, "content", "projects");
const HOME = process.env.PORTFOLIO_ORIGIN ?? process.env.NEXT_PUBLIC_SITE_URL ?? "";
/** the part of each kind of screen that's under the browser's bar, at a size sites are designed for (furnish.ts: screenSize) */
export const SHOTS = [
  { name: "home.webp", width: 1280, height: 757, mobile: false },
  { name: "home-tall.webp", width: 390, height: 591, mobile: true },
];

/** a browser that's already here: the one asked for, the system's, or one Playwright has fetched */
function browserPath() {
  const cache = path.join(os.homedir(), ".cache", "ms-playwright");
  const fetched = existsSync(cache)
    ? readdirSync(cache)
        .filter((d) => /^chromium-\d+$/.test(d))
        .sort((a, b) => Number(b.slice(9)) - Number(a.slice(9)))
        .map((d) => path.join(cache, d, "chrome-linux64", "chrome"))
    : [];
  const names = ["chromium", "google-chrome-stable", "google-chrome", "brave", "microsoft-edge"].map((n) => `/usr/bin/${n}`);
  return [process.env.CHROMIUM_PATH, ...names, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", ...fetched].find((p) => p && existsSync(p));
}

async function photograph(found) {
  const executablePath = browserPath();
  if (!executablePath) {
    console.log("\nNo browser to photograph them with: set CHROMIUM_PATH to a Chrome or Chromium.");
    return false;
  }
  const [{ chromium }, { default: sharp }] = await Promise.all([import("playwright-core"), import("sharp")]);
  const browser = await chromium.launch({ executablePath });
  const done = await Promise.all(
    found.map(async ([slug, site]) => {
      const to = path.join(ROOT, "public", "projects", slug);
      try {
        await mkdir(to, { recursive: true });
        for (const { name, width, height, mobile } of SHOTS) {
          const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile, reducedMotion: "reduce" });
          const page = await ctx.newPage();
          await page.goto(site, { waitUntil: "load", timeout: 30_000 });
          // whatever's still arriving, or fading in
          await page.waitForLoadState("networkidle", { timeout: 6000 }).catch(() => {});
          await page.waitForTimeout(900);
          await sharp(await page.screenshot()).webp({ quality: 82 }).toFile(path.join(to, name));
          await ctx.close();
        }
        console.log(`  photographed ${slug}: public/projects/${slug}/home.webp, home-tall.webp`);
        return true;
      } catch (err) {
        console.log(`✗ ${slug}: couldn't photograph ${site} (${String(err?.message ?? err).split("\n")[0]})`);
        return false;
      }
    }),
  );
  await browser.close();
  return done.every(Boolean);
}

/** why these headers keep the site off the screen, or null when they don't */
export function refusal(headers, home = HOME) {
  const csp = headers.get("content-security-policy") ?? "";
  const rule = /(?:^|[;,])\s*frame-ancestors\s+([^;,]*)/i.exec(csp)?.[1].trim();
  // when both are there, browsers go by frame-ancestors alone
  if (rule !== undefined) {
    const host = home ? new URL(home).host : "";
    const ok = rule.split(/\s+/).some((s) => {
      if (s === "*" || s === "https:") return true;
      const h = s.replace(/^https?:\/\//, "").replace(/\/.*$/, "");
      return !!host && (h === host || (h.startsWith("*.") && host.endsWith(h.slice(1))));
    });
    return ok ? null : `its Content-Security-Policy says frame-ancestors ${rule}`;
  }
  const xfo = headers.get("x-frame-options");
  return xfo ? `it sends X-Frame-Options: ${xfo}` : null;
}

async function main() {
  const sites = readdirSync(DIR)
    .filter((f) => f.endsWith(".md"))
    .map((f) => [f.slice(0, -3), parse(/^---\r?\n([\s\S]*?)\r?\n---/.exec(readFileSync(path.join(DIR, f), "utf8"))?.[1] ?? "")?.site])
    .filter(([, site]) => site);
  if (!sites.length) return console.log("No project has a live site yet (site: https://… in its file).");
  const answers = await Promise.all(
    sites.map(async ([slug, site]) => {
      let why;
      let up = false;
      try {
        const res = await fetch(site, { redirect: "follow", signal: AbortSignal.timeout(15_000) });
        up = res.ok;
        why = up ? refusal(res.headers) : `it answered ${res.status}`;
      } catch (err) {
        why = `it can't be reached (${err?.cause?.code ?? err?.message})`;
      }
      console.log(why ? `✗ ${slug}: ${site} won't show: ${why}` : `✓ ${slug}: ${site}`);
      return { slug, site, up, why };
    }),
  );
  // one that's up but refuses to be shown still has a home page to photograph
  const up = answers.filter((a) => a.up).map((a) => [a.slug, a.site]);
  if (up.length && !(await photograph(up))) process.exitCode = 1;
  if (!answers.some((a) => a.why)) return;
  process.exitCode = 1;
  if (!answers.some((a) => a.up && a.why)) return;
  console.log(`\nTo let the portfolio show a site, have that site send
  Content-Security-Policy: frame-ancestors 'self' ${HOME || "https://your-portfolio.example"}
and take out X-Frame-Options if it sends one.`);
}

if (process.argv[1] === import.meta.filename) await main();
