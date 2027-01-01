import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  // allow opening the dev server from other devices on the LAN (phone, other machine)
  allowedDevOrigins: ["192.168.1.2", "192.168.*.*", "*.local"],
  // no Next.js badge on the page in development
  devIndicators: false,
  // don't write an AGENTS.md (instructions for AI coding tools) into the project
  agentRules: false,
  cacheComponents: true,
  // project pages and logos are read from content/ at run time; on Vercel a
  // function only has the files traced into it, so name them here
  outputFileTracingIncludes: {
    "/": ["./content/projects/**/*"],
    "/api/projects/[slug]/art": ["./content/projects/**/*"],
    "/projects/[slug]": ["./content/projects/**/*", "./public/projects/**/*"],
    "/cv": ["./content/projects/**/*"],
    // the profile is read by every page's foot; the share cards draw in these
    // faces, the home card draws the hero's last drawing and a project's card its logo
    "/**": ["./content/site/**/*", "./content/projects/**/*", "./lib/og/fonts/*.ttf", "./public/hero/avatar-4.webp"],
  },
  partialPrefetching: true,
  experimental: {
    // nudge coding agents when an installed Next.js version has a security advisory
    agentUpgrade: "security",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    // the drawings, the film and its sound: kept for a day, then shown from the cache while
    // a newer one is fetched. (Unnamed, they're asked about again on every visit.)
    const art = [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }];
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/:dir(hero|intro|contact|education|worldview|making|cursors|projects)/:file(.+\\.(?:webp|svg|mp4|m4a))", headers: art },
      { source: "/:file(desk-.+\\.webp)", headers: art },
    ];
  },
};

export default nextConfig;
