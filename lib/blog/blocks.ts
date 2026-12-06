import { figuresBlock, figuresOf, type Figure } from "./figures.ts";

/* An article body as its top-level blocks (paragraphs, headings, lists, code,
   image rows), for the studio's Arrange view: images are moved between
   blocks, the words are never touched. Blocks are separated by blank lines; a
   fenced code block is one block, blank lines and all. */

export function splitBlocks(body: string): string[] {
  const blocks: string[] = [];
  let cur: string[] = [];
  let fence: string | null = null;
  for (const line of body.replace(/\r\n?/g, "\n").split("\n")) {
    if (fence) {
      cur.push(line);
      if (new RegExp(`^ {0,3}${fence[0]}{${fence.length},}[ \\t]*$`).test(line)) fence = null;
      continue;
    }
    const open = /^ {0,3}(`{3,}|~{3,})/.exec(line);
    if (open) {
      fence = open[1];
      cur.push(line);
    } else if (line.trim()) {
      cur.push(line);
    } else if (cur.length) {
      blocks.push(cur.join("\n"));
      cur = [];
    }
  }
  if (cur.length) blocks.push(cur.join("\n"));
  return blocks;
}

export const joinBlocks = (blocks: readonly string[]) => (blocks.length ? `${blocks.join("\n\n")}\n` : "");

/** where a figure is: block b, figure f within it */
export type FigureAt = { b: number; f: number };
/** where one goes: a new block at slot `slot` (0 = before the first block), or into block `into`'s row */
export type Place = { slot: number } | { into: number };

/** put `md` (one or more images) at a place */
export function placeImages(body: string, md: string, to: Place): string {
  const blocks = splitBlocks(body);
  if ("slot" in to) {
    blocks.splice(Math.max(0, Math.min(to.slot, blocks.length)), 0, md.trim());
    return joinBlocks(blocks);
  }
  const row = figuresOf(blocks[to.into] ?? "");
  const add = figuresOf(md);
  if (!row || !add) return body;
  blocks[to.into] = figuresBlock([...row, ...add]);
  return joinBlocks(blocks);
}

/** change, or with null take out, one figure; a row left empty goes */
export function editFigure(body: string, at: FigureAt, next: Figure | null): string {
  const blocks = splitBlocks(body);
  const row = figuresOf(blocks[at.b] ?? "");
  if (!row || !row[at.f]) return body;
  if (next) row[at.f] = next;
  else row.splice(at.f, 1);
  if (row.length) blocks[at.b] = figuresBlock(row);
  else blocks.splice(at.b, 1);
  return joinBlocks(blocks);
}

/** move a figure to another place; slots and block numbers are as they were before the move */
export function moveFigure(body: string, from: FigureAt, to: Place): string {
  const blocks = splitBlocks(body);
  const row = figuresOf(blocks[from.b] ?? "");
  const fig = row?.[from.f];
  if (!row || !fig) return body;
  if ("into" in to && to.into === from.b) return body;
  // dropped right next to where it already stands alone: nothing to do
  if ("slot" in to && row.length === 1 && (to.slot === from.b || to.slot === from.b + 1)) return body;

  const md = figuresBlock([fig]);
  row.splice(from.f, 1);
  const emptied = row.length === 0;
  if (emptied) blocks.splice(from.b, 1);
  else blocks[from.b] = figuresBlock(row);
  // slots and blocks after the emptied block move up by one
  const shift = (i: number) => (emptied && i > from.b ? i - 1 : i);
  const place: Place = "slot" in to ? { slot: shift(to.slot) } : { into: shift(to.into) };
  return placeImages(joinBlocks(blocks), md, place);
}

/** swap block i with its neighbour above (-1) or below (+1) */
export function nudgeBlock(body: string, i: number, dir: -1 | 1): string {
  const blocks = splitBlocks(body);
  const j = i + dir;
  if (i < 0 || j < 0 || i >= blocks.length || j >= blocks.length) return body;
  [blocks[i], blocks[j]] = [blocks[j], blocks[i]];
  return joinBlocks(blocks);
}
