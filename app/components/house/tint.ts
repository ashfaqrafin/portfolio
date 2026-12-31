// the site's palette (globals.css), from the paper down to the ink
export const TINT = {
  note: "#fffaf0",
  paper: "#f8f3ea",
  page: "#f0e6d2",
  blush: "#f4dcd9",
  rose: "#f2c4cb",
  dusk: "#d7a8b1",
  clay: "#b5687a",
  thread: "#8c2f43",
  wine: "#6a1c2e",
  ink: "#4a0c18",
  night: "#2a0a12",
} as const;
export type Tint = keyof typeof TINT;
