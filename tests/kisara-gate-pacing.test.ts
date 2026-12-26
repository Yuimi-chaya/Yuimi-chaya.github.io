import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { advanceGateAutoplay, gateAutoplayDuration, gateAutoplayShotDurations } from "../src/themes/kisara/lib/gateAutoplay.ts";
import { nextOilFrame } from "../src/themes/kisara/lib/titleOil.ts";
import { memoryTimeline } from "../src/themes/kisara/lib/gateStory.ts";

const home = readFileSync(new URL("../src/themes/kisara/pages/HomePage.astro", import.meta.url), "utf8");
const between = (name: string, next: string) => home.slice(home.indexOf("const " + name + " ="), home.indexOf("const " + next + " ="));

test("AUTO follows the authored shot boundaries from 15 to 120Hz without a spring tail", () => {
  assert.equal(gateAutoplayDuration, 5800);
  for (const fps of [15, 30, 60, 120]) {
    let progress = 0;
    let elapsed = 0;
    let shot = 0;
    let boundaryTime = gateAutoplayShotDurations[0];
    while (progress < 1 && elapsed < 10000) {
      const next = advanceGateAutoplay(progress, 1000 / fps);
      assert.ok(next >= progress && next <= 1);
      progress = next;
      elapsed += 1000 / fps;
      if (progress >= memoryTimeline[shot].leaveStart - 1e-12) {
        assert.ok(Math.abs(elapsed - boundaryTime) <= 1000 / fps + .001);
        shot++;
        if (shot === memoryTimeline.length) break;
        boundaryTime += gateAutoplayShotDurations[shot];
      }
    }
    assert.equal(shot, 9);
    assert.ok(Math.abs(elapsed - gateAutoplayDuration) <= 1000 / fps + .001);
  }
  for (const start of [.13, .328, .7, .94]) {
    assert.equal(advanceGateAutoplay(start, 0), start);
    assert.ok(Math.abs(advanceGateAutoplay(advanceGateAutoplay(start, 20), 20) - advanceGateAutoplay(start, 40)) < 1e-12);
    assert.equal(advanceGateAutoplay(start, 10000), advanceGateAutoplay(start, 100));
  }
});

test("oil carries fractional frame time and skips missed frames after suspension", () => {
  for (const hz of [60, 90, 120, 144, 240]) {
    let due = 0;
    let frames = 0;
    for (let i = 0; i < hz * 5; i++) {
      const t = 1000 + i * 1000 / hz;
      if (t + .5 < due) continue;
      due = nextOilFrame(t, due, 1000 / 60);
      frames++;
    }
    assert.equal(frames, 300);
    assert.equal(nextOilFrame(30000, due, 1000 / 60), 30000 + 1000 / 60);
  }
});

test("reversing the red tide reuses the same oil until the next texture tick", () => {
  const state = {
    titleAbyssFluidContext: {
      createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      putImageData() {}
    },
    titleDataCanvasWidth: 620, titleDataCanvasHeight: 180,
    titleAbyssFluidCanvas: {}, titleAbyssFluidImageData: null,
    titleOil: null, reducedMotion: false, mobilePerformance: false, litePerformance: false,
    smoothstep: (v: number) => v * v * (3 - 2 * v),
    titleAbyssFluidLastPaintTimestamp: 0, titleAbyssFluidLastPalette: -1,
    titleAbyssFluidPaddingX: 0, titleAbyssFluidPaddingY: 0
  };
  const { paint, oil } = vm.runInNewContext(between("createOilPalette", "resizeTitleDataCanvas")
    + "; rebuildTitleAbyssFluidBuffer(); ({paint: paintTitleAbyssFluid, oil: titleOil})", state);
  paint(1000, 0);
  const ink = oil.pixels.slice();
  paint(1005, .5);
  const half = oil.pixels.slice();
  paint(1010, 1);
  const red = oil.pixels.slice();
  const center = Math.floor(oil.height / 2) * oil.width;
  assert.equal(half[center + 80], red[center + 80]);
  assert.equal(half[center + 560], ink[center + 560]);
  assert.notDeepEqual(ink, red);
  paint(1015, .5);
  assert.deepEqual(oil.pixels, half);
  paint(1020, 0);
  assert.deepEqual(oil.pixels, ink);
  assert.equal(state.titleAbyssFluidLastPaintTimestamp, 1000);
  paint(1033, 0);
  assert.equal(state.titleAbyssFluidLastPaintTimestamp, 1033);
  assert.notDeepEqual(oil.pixels, ink);
  state.reducedMotion = true;
  paint(1100, 0, true);
  const still = oil.pixels.slice();
  paint(3100, 1);
  assert.notDeepEqual(oil.pixels, still);
  paint(5100, 0);
  assert.deepEqual(oil.pixels, still);
});

test("moving chains do not skip a small frame, while an unchanged frame stays throttled", () => {
  const source = between("drawTitleChains", "drawEnergy");
  const state: Record<string, any> = {
    chainBackCanvas: { style: {} }, chainFrontCanvas: { style: {} },
    chainBackContext: { setTransform() { throw new Error("paint"); } }, chainFrontContext: {},
    chainCanvasWidth: 1200, chainCanvasHeight: 300, chainTitleBox: { width: 900 },
    chargeIntroProgress: 0, burstProgress: 0,
    clamp: (x: number, a: number, b: number) => Math.max(a, Math.min(b, x)),
    phaseProgress: () => 1, chainMaterial: null, chainMaterialVisibility: 0,
    chainLastPaintTimestamp: 1000, chainLastPaintFill: .5, chainLastPaintIntro: 0,
  };
  state.phaseProgress = (x: number, a: number, b: number) => Math.max(0, Math.min(1, (x - a) / (b - a)));
  const draw = vm.runInNewContext(source + "; drawTitleChains;", state);
  draw(1016, .5);
  assert.throws(() => draw(1016, .501), /paint/);
  assert.throws(() => draw(1016, .499), /paint/);
});
