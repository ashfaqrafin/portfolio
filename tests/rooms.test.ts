import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { BACK, furnishRoom, SHEET } from "../app/components/hero/rooms.ts";

test("hero: every room can be furnished, for a phone's stage and a wide one's", () => {
  for (const [l, r, suit] of [[0.87, 0.87, 0.6], [2.1, 1.6, 0.9], [2.5, 1.85, 1], [5.5, 3.9, 1.1]] as const)
    for (let i = 0; i < 4; i++) {
      const { pieces } = furnishRoom(i, l, r, suit);
      for (const p of pieces) {
        assert.ok(SHEET.at[p.art], `there's no drawing of "${p.art}"`);
        assert.ok([p.x, p.y, p.z, p.s, p.sx, p.sway?.(3.3) ?? 0].every(Number.isFinite), `the ${p.art} in room ${i} is nowhere`);
        assert.ok(p.z > BACK && p.z < 0, `the ${p.art} in room ${i} is in the wall, or in front of me`);
      }
      const cats = pieces.filter((p) => ["cat", "catback", "curled"].includes(p.art)).length;
      assert.equal(cats, l > 1 ? 1 : i === 1 && l > 2 ? 1 : 0, `${cats} cats in room ${i}`);
      // few things: this is the whole idea
      assert.ok(pieces.length <= 7, `room ${i} is getting crowded`);
    }
});

test("hero: every drawing is where rooms.json says", () => {
  const head = readFileSync(new URL("../public/hero/rooms.webp", import.meta.url));
  assert.equal(head.toString("ascii", 12, 16), "VP8X");
  const [w, h] = [1 + head.readUIntLE(24, 3), 1 + head.readUIntLE(27, 3)];
  assert.deepEqual(SHEET.size, [w, h]);
  for (const [name, [x, y, pw, ph]] of Object.entries(SHEET.at)) assert.ok(x >= 0 && y >= 0 && x + pw <= w && y + ph <= h, `the ${name} runs off the picture`);
});
