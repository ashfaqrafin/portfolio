/* The house's floor plan: how many rooms to a storey, and where each one is.
   Pure numbers, no three.js, so it can be tested on its own (tests/house.test.ts).

   Rooms are filled from the ground up, left to right. It's one house, about as
   tall as it's wide, with a pitched roof; when the rooms don't come out even,
   the odd ones make a lower wing on its left, with a terrace on top. A new
   project is a new room: the wing grows a storey, or the house gets a new one.
   One unit is about a metre. */

export const ROOM = { w: 4.2, h: 3, d: 3.5 };
/** the walls between rooms, and the floor between storeys (it carries the rooms' names) */
export const WALL = 0.2;
export const SLAB = 0.46;

export type Cell = {
  index: number;
  col: number;
  row: number;
  /** the middle of its floor */
  x: number;
  y: number;
};
export type Plan = {
  cols: number;
  /** rooms on each storey, from the ground up */
  rows: number[];
  cells: Cell[];
  /** the whole house, outside to outside, and up to its eaves */
  width: number;
  height: number;
};

/** storeys for this many rooms, never more than `max` to a storey: so many of the full width, and those over the wing one room narrower */
export function storeys(rooms: number, max: number): number[] {
  if (rooms < 1) return [];
  let levels = 1;
  while (Math.ceil(rooms / levels) > Math.min(max, levels + 1)) levels++;
  const cols = Math.ceil(rooms / levels);
  const full = rooms - levels * (cols - 1);
  return Array.from({ length: levels }, (_, r) => (r < full ? cols : cols - 1));
}

export function planHouse(rooms: number, max: number): Plan {
  const rows = storeys(rooms, max);
  const cols = rows[0] ?? 0;
  const pitch = ROOM.w + WALL;
  const width = cols * pitch + WALL;
  const cells: Cell[] = [];
  rows.forEach((n, row) => {
    for (let i = 0; i < n; i++) {
      const col = cols - n + i;
      cells.push({ index: cells.length, col, row, x: -width / 2 + WALL + col * pitch + ROOM.w / 2, y: SLAB + row * (ROOM.h + SLAB) });
    }
  });
  return { cols, rows, cells, width, height: rows.length * (ROOM.h + SLAB) + SLAB };
}
