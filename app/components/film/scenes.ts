/* The film's eight scenes: where each begins (`at`, seconds), the moment
   its poster shows (`key`), its name, and what happens in it, in words.
   On its own, without the film, so the home page can name and link a scene
   (site/Lookout.tsx: /worldview#still-here) without loading the film. */

export const SCENES = [
  { id: "the-clock", at: 0, key: 0.6, name: "The clock", line: "A clock, close up. Between its ticks: tired, half-closed eyes." },
  { id: "the-factory", at: 5, key: 7.2, name: "The factory", line: "An endless line of grey workers pumping in step under cold light. Every pump sends a coin up a pipe into a glass tower, and on the tower sits a top hat with a cigar. Fourteen hours; pay: two." },
  { id: "the-squeeze", at: 18, key: 23, name: "The squeeze", line: "A press comes down on the line, and with every slam the picture splits into more, narrower panels. One worker's hand slips from the lever; he falls. Nobody looks." },
  { id: "no", at: 28, key: 34.7, name: "No.", line: "One of them stops. His eye opens, and it is red: the first colour. He tears a strip from the belt, ties it round his head, and stands. No." },
  { id: "all-of-us", at: 36, key: 44.6, name: "All of us", line: "The march begins, and on every beat another one wakes: two, ten, a screen full of red eyes. All of us. They run; the belts burst; the roof tears away to a sunset full of flags." },
  { id: "the-wall", at: 54, key: 56.9, name: "The wall", line: "The hat rises over the horizon and its shadow falls on them. Shields slam down in a wall. They charge, and at the blow the picture itself tears in half. Silence." },
  { id: "still-here", at: 64, key: 70.2, name: "Still here", line: "In the rubble he is on his knees. His hand closes on the flagpole. He gets up, the flag opens over him, the sun breaks, and behind him the others rise. The wall shatters; the gold comes down as light; the hat is gone." },
  { id: "one-table", at: 76, key: 89, name: "One table", line: "Morning. One long table, everyone at it at the same height, bread passed along, someone laughing, a child on someone's shoulders. Not a ladder. A table." },
] as const;

/** the scene a link names (/worldview#no), or -1 */
export const sceneById = (id: string) => SCENES.findIndex((s) => s.id === id);

export function sceneAt(t: number) {
  let k = 0;
  for (let i = 0; i < SCENES.length; i++) if (SCENES[i].at <= t) k = i;
  return k;
}
