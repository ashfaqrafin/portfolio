"use client";

import type { PrefetchKind } from "next/dist/client/components/router-reducer/router-reducer-types";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";
import type { BoardData } from "@/lib/blog/data";
import ThreadBoard from "../threadboard/ThreadBoard";

/** the quick read itself, as <Link prefetch={true}> fetches it, not only the outline of its page */
const WHOLE = { kind: "full" as PrefetchKind };

/* Next.js glue for the board: a pin click soft-navigates to /blog/<slug>, which the
   @modal slot intercepts into the quick-read popup while the board stays mounted.

   The quick reads are fetched before they're asked for: once the board is on
   screen, one at a time while the browser is idle, so a tap (which has no hover
   to go by) opens as fast as a click. The popup's own code comes first. */
export default function BlogBoard({ board, headingLevel }: { board: BoardData; headingLevel?: 1 | 2 }) {
  const router = useRouter();
  const pathname = usePathname();
  const open = pathname.startsWith("/blog/") ? decodeURIComponent(pathname.slice("/blog/".length)) : null;
  const onOpen = useCallback((slug: string) => router.push(`/blog/${slug}`, { scroll: false }), [router]);
  const onIntent = useCallback((slug: string) => router.prefetch(`/blog/${slug}`, WHOLE), [router]);

  const warm = useRef({ done: new Set<string>(), queue: [] as string[], timer: 0 });
  // after a publish the router drops what it fetched: fetch again
  useEffect(() => {
    const w = warm.current;
    w.done = new Set();
    return () => window.clearTimeout(w.timer);
  }, [board]);
  const onSeen = useCallback(
    (slugs: string[]) => {
      const net = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
      if (net?.saveData || /2g/.test(net?.effectiveType ?? "")) return;
      const w = warm.current;
      w.queue = slugs.filter((s) => !w.done.has(s));
      const idle = window.requestIdleCallback ?? ((fn: () => void) => window.setTimeout(fn, 60));
      const next = () => {
        const slug = w.queue.shift();
        if (!slug) return;
        w.done.add(slug);
        router.prefetch(`/blog/${slug}`, WHOLE);
        w.timer = window.setTimeout(() => idle(next), 120);
      };
      window.clearTimeout(w.timer);
      import("../threadboard/ReaderDialog").catch(() => {});
      idle(next);
    },
    [router],
  );
  return <ThreadBoard board={board} onOpen={onOpen} onIntent={onIntent} onSeen={onSeen} openSlug={open} headingLevel={headingLevel} />;
}
