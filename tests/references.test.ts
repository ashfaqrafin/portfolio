import assert from "node:assert/strict";
import { test } from "node:test";
import { editFigure, joinBlocks, moveFigure, nudgeBlock, placeImages, splitBlocks } from "../lib/blog/blocks.ts";
import { figureMarkdown, figuresOf, splitLayout, withLayout } from "../lib/blog/figures.ts";
import { parseImport } from "../lib/blog/import.ts";
import { LANES } from "../lib/blog/layout.ts";
import { articleSchema } from "../lib/blog/schema.ts";
import { TOPIC_ANNOT, TOPIC_LABEL, TOPIC_SKIN, TOPICS } from "../lib/blog/topics.ts";
import { linksToCitations, numberByCitation, referencesFromItem, smartReferences, takeReferenceList } from "../lib/blog/refs.ts";

/* Numbered references (lib/blog/refs.ts) and placed images (figures.ts, blocks.ts). */

const defaults = { topic: "geopolitics", status: "draft", today: "2026-12-07" } as const;

test("every topic has a lane, a label, a skin and a caption, and saves", () => {
  assert.deepEqual([...LANES], [...TOPICS]);
  assert.deepEqual(TOPICS.slice(-2), ["economics", "geopolitics"]);
  for (const t of TOPICS) {
    assert.ok(TOPIC_LABEL[t] && TOPIC_SKIN[t] && TOPIC_ANNOT[t], t);
    const ok = articleSchema.safeParse({ slug: "s", title: "T", date: "2026-12-07", readMins: 2, topic: t, status: "draft", body: "" });
    assert.ok(ok.success, t);
  }
  assert.equal(articleSchema.safeParse({ slug: "s", title: "T", date: "2026-12-07", readMins: 2, topic: "sports", status: "draft", body: "" }).success, false);
});

test("references are numbered by first citation; uncited ones follow in their order", () => {
  const r = numberByCitation("A[3](#src-3) b[1](#src-1) c[3](#src-3).", ["one", "two", "three", "four"]);
  assert.equal(r.body, "A[1](#src-1) b[2](#src-2) c[1](#src-1).");
  assert.deepEqual(r.items, ["three", "one", "two", "four"]);
  const same = numberByCitation("x[1](#src-1) y[2](#src-2)", ["a", "b"]);
  assert.deepEqual(same.items, ["a", "b"]);
  // a number with no reference is left for the editor to flag
  assert.equal(numberByCitation("z[9](#src-9) w[2](#src-2)", ["a", "b"]).body, "z[9](#src-9) w[1](#src-1)");
});

test("a list item becomes one reference per link, with publisher and note", () => {
  assert.deepEqual(referencesFromItem("[CPC membership](https://a.example/x) (Xinhua via China Daily)"), [
    { title: "CPC membership", url: "https://a.example/x", by: "Xinhua via China Daily" },
  ]);
  assert.deepEqual(referencesFromItem("[Li and Zhou (2005), Turnover](https://b.example/), *Journal of Public Economics*"), [
    { title: "Li and Zhou (2005), Turnover", url: "https://b.example/", by: "Journal of Public Economics" },
  ]);
  assert.deepEqual(referencesFromItem("Jane Doe: [*A Book*](https://c.example/b) — chapter 3"), [
    { title: "A Book", url: "https://c.example/b", by: "Jane Doe", note: "chapter 3" },
  ]);
  assert.deepEqual(
    referencesFromItem("[Rail at 50,400 km](https://d.example/1), [97% coverage](https://d.example/2) and [target](https://e.example/3)").map((r) => r.title),
    ["Rail at 50,400 km", "97% coverage", "target"],
  );
  assert.deepEqual(referencesFromItem("[https://f.example/page/](https://f.example/page/)"), [{ title: "f.example/page", url: "https://f.example/page/" }]);
  assert.deepEqual(referencesFromItem("A talk I heard"), [{ title: "A talk I heard" }]);
});

test("a closing Sources list leaves the text and becomes references; a list of notes stays", () => {
  const body = "Intro.\n\n## Where I land\n\nText.\n\n---\n\n## Sources and further reading\n\n- [One](https://one.example) (Pub)\n- [Two](https://two.example)\n\n*Drawn by hand.*\n";
  const r = takeReferenceList(body);
  assert.equal(r.body, "Intro.\n\n## Where I land\n\nText.\n\n---\n\n*Drawn by hand.*\n");
  assert.deepEqual(r.refs, [{ title: "One", url: "https://one.example", by: "Pub" }, { title: "Two", url: "https://two.example" }]);
  // not the last section: a heading of its rank follows
  const mid = "## Links\n\n- [a](https://a.example)\n\n## More text\n\nHi.\n";
  assert.deepEqual(takeReferenceList(mid), { body: mid, refs: [] });
  // mostly plain notes: not a reference list
  const notes = "## Notes\n\n- one thing\n- another\n- [a](https://a.example)\n";
  assert.deepEqual(takeReferenceList(notes).refs, []);
});

test("links in the text keep their words and gain a number; code and images are left alone", () => {
  const body = [
    "See [the IMF](https://imf.example/r) and [it again](https://imf.example/r/).",
    "A bare https://bare.example/x, and <https://auto.example>.",
    "![map](https://img.example/m.png) and `[c](https://code.example)`",
    "```\n[f](https://fence.example)\n```",
    "[ref]: https://def.example",
  ].join("\n\n");
  const r = linksToCitations(body, [{ title: "Old", url: "https://old.example" }]);
  assert.equal(
    r.body,
    [
      "See the IMF[2](#src-2) and it again[2](#src-2).",
      "A bare [3](#src-3), and [4](#src-4).",
      "![map](https://img.example/m.png) and `[c](https://code.example)`",
      "```\n[f](https://fence.example)\n```",
      "[ref]: https://def.example",
    ].join("\n\n"),
  );
  assert.deepEqual(
    r.refs.map((x) => x.url),
    ["https://old.example", "https://imf.example/r", "https://bare.example/x", "https://auto.example"],
  );
  assert.equal(r.moved, 4);
});

test("smart references: the list and the links together, numbered as cited", () => {
  const body = "Fact [one](https://b.example). Old claim[1](#src-1).\n\n## References\n\n- [A](https://a.example)\n- [B again](https://b.example)\n";
  const r = smartReferences(body, [{ title: "Kept", url: "https://kept.example" }]);
  assert.equal(r.body, "Fact one[1](#src-1). Old claim[2](#src-2).\n");
  assert.deepEqual(
    r.refs.map((x) => x.title),
    ["B again", "Kept", "A"],
  );
});

test("import: links become numbered references unless turned off", () => {
  const file = "# The piece\n\nSays [this](https://x.example/1).\n\n## Sources\n\n- [Paper](https://y.example/2) (Journal)\n";
  const on = parseImport("p.md", file, { ...defaults, references: true });
  assert.ok(on.ok, on.ok ? "" : on.error);
  if (on.ok) {
    assert.equal(on.article.body, "Says this[1](#src-1).\n");
    assert.deepEqual(on.article.sources, [
      { title: "this", url: "https://x.example/1" },
      { title: "Paper", url: "https://y.example/2", by: "Journal" },
    ]);
    assert.equal(on.movedLinks, 2);
    assert.equal(on.article.topic, "geopolitics");
  }
  const off = parseImport("p.md", file, defaults);
  assert.ok(off.ok && off.article.body.includes("## Sources") && off.article.sources.length === 0 && off.movedLinks === 0);
});

test("figures: the link's fragment places an image; parsed and written back", () => {
  assert.deepEqual(splitLayout("/media/0123456789abcdef-4x3.webp#right"), { url: "/media/0123456789abcdef-4x3.webp", layout: "right" });
  assert.deepEqual(splitLayout("https://x.example/a.png#frag"), { url: "https://x.example/a.png#frag", layout: "" });
  assert.equal(withLayout("/media/a.webp#left", "wide"), "/media/a.webp#wide");
  assert.equal(withLayout("/media/a.webp#left", ""), "/media/a.webp");
  const figs = figuresOf('![A \\[map\\]](/m/a.webp#left "The map")\n![B](/m/b.webp)');
  assert.deepEqual(figs, [
    { alt: "A [map]", url: "/m/a.webp", layout: "left", caption: "The map" },
    { alt: "B", url: "/m/b.webp", layout: "", caption: "" },
  ]);
  assert.equal(figureMarkdown(figs![0]), '![A \\[map\\]](/m/a.webp#left "The map")');
  assert.equal(figuresOf("Text and ![B](/m/b.webp)"), null, "an image inside a paragraph isn't a figure block");
});

const doc = ["# T", "Para one.", "![A](/m/a.webp)", "```\ncode\n\nmore\n```", "Para two.", "![B](/m/b.webp)\n![C](/m/c.webp)"];

test("blocks: split on blank lines, a code fence kept whole", () => {
  const body = doc.join("\n\n") + "\n";
  assert.deepEqual(splitBlocks(body), doc);
  assert.equal(joinBlocks(splitBlocks(body)), body);
  assert.deepEqual(splitBlocks("a\n\n\n\nb\n"), ["a", "b"]);
  assert.equal(joinBlocks([]), "");
});

test("blocks: images are placed, moved, paired and taken out; the words never change", () => {
  const body = joinBlocks(doc);
  // a shelf image into a gap, and onto a row
  assert.deepEqual(splitBlocks(placeImages(body, "![N](/m/n.webp)", { slot: 1 })).slice(0, 3), ["# T", "![N](/m/n.webp)", "Para one."]);
  assert.equal(splitBlocks(placeImages(body, "![N](/m/n.webp)", { into: 2 }))[2], "![A](/m/a.webp)\n![N](/m/n.webp)");
  // A (block 2) to the end: its block goes, the slot after it counts as it was
  assert.deepEqual(splitBlocks(moveFigure(body, { b: 2, f: 0 }, { slot: 6 })), ["# T", "Para one.", "```\ncode\n\nmore\n```", "Para two.", "![B](/m/b.webp)\n![C](/m/c.webp)", "![A](/m/a.webp)"]);
  // C out of its row to before the heading
  assert.deepEqual(splitBlocks(moveFigure(body, { b: 5, f: 1 }, { slot: 0 })).slice(0, 2), ["![C](/m/c.webp)", "# T"]);
  assert.equal(splitBlocks(moveFigure(body, { b: 5, f: 1 }, { slot: 0 }))[6], "![B](/m/b.webp)");
  // A onto the B/C row
  const paired = splitBlocks(moveFigure(body, { b: 2, f: 0 }, { into: 5 }));
  assert.equal(paired.length, 5);
  assert.equal(paired[4], "![B](/m/b.webp)\n![C](/m/c.webp)\n![A](/m/a.webp)");
  // a drop right beside itself changes nothing
  assert.equal(moveFigure(body, { b: 2, f: 0 }, { slot: 3 }), body);
  // set a caption and a place, then take it out
  const edited = editFigure(body, { b: 2, f: 0 }, { alt: "A", url: "/m/a.webp", layout: "wide", caption: "Cap" });
  assert.equal(splitBlocks(edited)[2], '![A](/m/a.webp#wide "Cap")');
  assert.equal(splitBlocks(editFigure(body, { b: 2, f: 0 }, null)).length, 5);
  assert.equal(nudgeBlock(body, 2, -1).split("\n\n").slice(1, 3).join("|"), "![A](/m/a.webp)|Para one.");
  // every text block survives every move
  for (const out of [edited, paired.join("\n\n"), moveFigure(body, { b: 5, f: 0 }, { slot: 1 })]) {
    for (const t of ["# T", "Para one.", "```\ncode\n\nmore\n```", "Para two."]) assert.ok(out.includes(t), t);
  }
});
