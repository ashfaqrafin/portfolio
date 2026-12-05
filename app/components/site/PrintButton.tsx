"use client";

import type { ReactNode } from "react";

/* "Save as PDF": the browser's own print, which the CV's print styles turn
   into a clean sheet (cv.css). Hidden without JavaScript, and on paper. */
export default function PrintButton({ children }: { children: ReactNode }) {
  return (
    <button type="button" className="cv-print" onClick={() => window.print()}>
      {children}
    </button>
  );
}
