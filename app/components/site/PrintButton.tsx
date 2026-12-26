"use client";

import type { ReactNode } from "react";

/* The browser's own print, which the CV's print styles turn into a clean sheet
   (cv.css): "Save as PDF", or, beside a CV to download, a quieter "Print this
   page". Hidden without JavaScript, and on paper. */
export default function PrintButton({ children, quiet = false }: { children: ReactNode; quiet?: boolean }) {
  return (
    <button type="button" className="cv-btn cv-print" data-quiet={quiet ? "" : undefined} onClick={() => window.print()}>
      {children}
    </button>
  );
}
