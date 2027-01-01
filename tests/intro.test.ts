import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url));

test("intro: the story runs in order and is over in under 14 seconds", () => {
  const source = read("app/components/crossroads/crossroads.ts").toString();
  const from = source.indexOf("const BEATS = ") + "const BEATS = ".length;
  const beats = new Function(`return ${source.slice(from, source.indexOf("\n};", from) + 2)}`)();
  const told = ["walkUp", "shrug", "turnFront", "walkBack", "idea", "turnBack", "shears", "merge", "needle", "walkOff", "drop", "bloom", "dry"];
  told.forEach((name, i) => {
    assert.ok(beats[name][1] > beats[name][0], `${name} ends before it starts`);
    if (i) assert.ok(beats[name][0] >= beats[told[i - 1]][0], `${name} is out of its place`);
  });
  assert.equal(beats.reveal, beats.bloom[0]);
  assert.ok(beats.done < 14 && beats.done >= beats.dry[1], "the end is late, or comes before the wash is dry");
});

test("intro: every drawing of me is where frames.json says", () => {
  const frames = JSON.parse(read("app/components/crossroads/frames.json").toString());
  const head = read("public/intro/crossroads.webp");
  assert.equal(head.toString("ascii", 12, 16), "VP8X");
  const [w, h] = [1 + head.readUIntLE(24, 3), 1 + head.readUIntLE(27, 3)];
  assert.deepEqual(frames.size, [w, h]); // the projects house cuts its figure from it by this size
  for (const [set, n] of Object.entries({ walkAway: 7, walkToward: 6, turn: 5, shrug: 4, shears: 5, grin: 2 })) {
    assert.equal(frames.sets[set].frames.length, n, set);
    for (const [x, y, fw, fh] of frames.sets[set].frames) assert.ok(x + fw <= w + 1 && y + fh <= h + 1, `a drawing of ${set} runs off the picture`);
  }
});
