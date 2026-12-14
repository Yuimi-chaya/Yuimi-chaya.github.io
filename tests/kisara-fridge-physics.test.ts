import assert from "node:assert/strict";
import test from "node:test";
import { advanceFridge, releaseThrow, trackThrow, type MotionPoint } from "../src/themes/kisara/lib/fridgePhysics.ts";

function item(x = 200, y = 100) {
  return {
    active: true, dragging: false, width: 80, height: 100, mass: 1,
    x, y, vx: 0, vy: 0, angle: 0, angularVelocity: 0,
    material: { halfWidth: .5, halfHeight: .5, bounce: .25, friction: 8, density: 1, rest: 0 }
  };
}

test("a short flick survives a duplicate pointer sample but a held release drops vertically", () => {
  const points: MotionPoint[] = [];
  for (let t = 0; t <= 100; t += 10) trackThrow(points, t, t / 2, t);
  const flick = Object.assign(item(), trackThrow(points, 100, 50, 102));
  releaseThrow(flick, 5, false);
  assert.ok(flick.vx > 900 && flick.vx < 1000);
  assert.equal(flick.vy, flick.vx / 2);
  releaseThrow(flick, 150, false);
  assert.equal(flick.vx, 0);
  assert.ok(advanceFridge([flick], 600, 500));
  assert.ok(flick.y > 100);
  const fast = trackThrow(points, 800, 800, 110);
  assert.ok(Math.hypot(fast.vx, fast.vy) <= 1850.001);
});

test("a heavier item transfers momentum to a light one and both settle within the shelf", () => {
  const a = item(200, 450), b = item(281, 450);
  a.vx = 900;
  a.mass = 3;
  const pair = [a, b];
  advanceFridge(pair, 600, 500);
  assert.ok(b.vx > a.vx && a.vx > 0);
  for (let n = 0; n < 500; n++) advanceFridge(pair, 600, 500);
  assert.equal(advanceFridge(pair, 600, 500), false);
  assert.ok(b.x <= 560 && b.x - a.x > 79);
});

test("stacked items sleep and fall again when their support moves away", () => {
  const stack = [item(200, 150), item(200, 250), item(200, 350), item(200, 450)];
  for (let i = 0; i < 300; i++) advanceFridge(stack, 600, 500);
  assert.equal(advanceFridge(stack, 600, 500), false);
  stack[3].x = 420;
  assert.equal(advanceFridge(stack, 600, 500), true);
  assert.ok(stack[2].y > 350);
});
