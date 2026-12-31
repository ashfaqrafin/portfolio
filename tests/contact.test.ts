import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import * as THREE from "three";
import { Bend, blend, gait, HIP, LEG_BOX, legBends, legOrder, Puppet, reach, setLeg, STAND, stride, type Step } from "../app/components/contact/cast.ts";

const near = (a: Step, b: Step, by: number) => a.every((v, i) => Math.abs(v - b[i]) <= by);

test("contact: the postman's run goes round without a jump", () => {
  assert.ok(near(stride(0), stride(1), 1e-9) && near(stride(0.37), stride(-0.63), 1e-9), "a turn doesn't end where it began");
  // a leg turns fast, but never by more than a few degrees from one frame to the next, over the join as well
  const N = 600;
  for (let i = 0; i <= N; i++) assert.ok(near(stride(i / N), stride((i + 1) / N), 3), `the leg jumps at ${i / N}`);
});

test("contact: his shoe stays where it's put while it's on the ground", () => {
  const { far } = gait();
  assert.ok(far > 0, "he runs backwards");
  // the shoe goes back under him just as fast as the road does
  const slip = [0.08, 0.12, 0.16, 0.2, 0.24, 0.28].map((p) => reach(stride(p))[0] + far * p);
  assert.ok(Math.max(...slip) - Math.min(...slip) < far * 0.05, `it slides by ${Math.round(Math.max(...slip) - Math.min(...slip))} of ${Math.round(far)}`);
});

test("contact: neither foot goes through the road", () => {
  const { ride } = gait();
  for (let p = 0; p < 1; p += 0.01) {
    const low = Math.max(reach(stride(p))[1], reach(stride(p + 0.5))[1]);
    assert.ok(low - ride(p) < 24, `${Math.round(low - ride(p))} under the road at ${p.toFixed(2)}`);
  }
});

test("contact: slowing down is a pose between running and standing", () => {
  const run = stride(0.2);
  for (const stand of STAND) {
    assert.deepEqual(blend(run, stand, 0), run);
    assert.deepEqual(blend(run, stand, 1), stand);
  }
});

test("contact: he stands on both feet, one a little behind the other", () => {
  const [a, b] = STAND.map((s) => reach(s));
  assert.ok(Math.abs(a[1] - b[1]) < 24, `one foot is ${Math.round(Math.abs(a[1] - b[1]))} off the ground`);
  assert.ok(Math.abs(a[0] - b[0]) > 40, "both legs are in the same place");
});

test("contact: a bend moves what's past the joint, and nothing before it", () => {
  const b = legBends();
  const leg = new Puppet(new THREE.ShaderMaterial(), LEG_BOX, HIP, 1, legOrder(b));
  const was = { hip: leg.where(...HIP), shoe: leg.where(1000, 1130) };
  setLeg(b, stride(0.6));
  leg.pose();
  const is = { hip: leg.where(...HIP), shoe: leg.where(1000, 1130) };
  assert.ok(Math.hypot(is.hip[0] - was.hip[0], is.hip[1] - was.hip[1]) < 0.5, "the hip came off the body");
  assert.ok(Math.hypot(is.shoe[0] - was.shoe[0], is.shoe[1] - was.shoe[1]) > 60, "the shoe didn't move");
  assert.ok((leg.mesh.geometry.getAttribute("position").array as Float32Array).every(Number.isFinite));
});

test("contact: what's asked of a point is what the drawing does there", () => {
  // half the drawing turned about its middle: its corner goes where the mesh's own corner goes
  const turn = new Bend([50, 50], (x) => (x > 50 ? 1 : 0));
  const card = new Puppet(new THREE.ShaderMaterial(), [0, 0, 100, 100], [0, 100], 1, [turn], 50);
  turn.a = Math.PI / 6;
  card.pose();
  const P = card.mesh.geometry.getAttribute("position");
  const [x, y] = card.where(100, 0);
  assert.ok(Math.abs(P.getX(2) - x) < 1e-3 && Math.abs(P.getY(2) - y) < 1e-3, `${P.getX(2)}, ${P.getY(2)} isn't ${x}, ${y}`);
});

test("contact: every drawing the film and the still version need is there", () => {
  for (const f of ["tailor", "coder", "dakpion", "postbox", "cast/tailor", "cast/coder", "cast/postbox", "cast/postman", "cast/leg", "cast/leg-far", "cast/lantern"]) assert.ok(existsSync(new URL(`../public/contact/${f}.webp`, import.meta.url)), `${f}.webp is missing: npm run contact:art`);
});
