import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import test from "node:test";
import postcss from "postcss";
import sharp from "sharp";
import { bindGameCoverTear } from "../src/themes/kisara/lib/gameCoverTear.ts";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const sheet = read("src/themes/kisara/styles/game-cover-tear.css");
const defer = () => {
  let resolve!: () => void, reject!: (error: Error) => void;
  const finished = new Promise<void>((yes, no) => { resolve = yes; reject = no; });
  void finished.catch(() => {});
  return { finished, resolve, reject };
};
const animation = (animationName: string, playState = "running") => {
  const { finished, resolve, reject } = defer();
  return { animationName, finished, playState,
    finish() { this.playState = "finished"; resolve(); },
    cancel() { this.playState = "idle"; reject(new Error("canceled")); },
  };
};
const flush = async () => { await Promise.resolve(); await Promise.resolve(); };

function fixture({ hash = "", reduced = false, hidden = false, css = true, expired = false } = {}) {
  const globals = ["window", "document", "location"] as const;
  const old = globals.map(key => Object.getOwnPropertyDescriptor(globalThis, key));
  const motion = Object.assign(new EventTarget(), { matches: reduced });
  const win = Object.assign(new EventTarget(), { matchMedia: () => motion });
  const doc = Object.assign(new EventTarget(), { hidden });
  [win, doc, { hash }].forEach((value, index) => {
    Object.defineProperty(globalThis, globals[index], { configurable: true, value });
  });
  const imageReady = defer();
  let decodes = 0;
  const image = { naturalWidth: 952, decode() { decodes++; return imageReady.finished; } };
  const pending = animation("kisara-game-cover-pending", expired ? "finished" : "running");
  const hold = animation("kisara-game-cover-loading");
  const opening = animation("kisara-game-cover-visibility");
  const page = Object.assign(new EventTarget(), {
    isConnected: true,
    dataset: { gameCoverState: "pending", activeScene: "0" },
    querySelector: () => layer,
  });
  const layer = {
    querySelector: () => image,
    getAnimations: () => {
      if (!css) return [];
      if (page.dataset.gameCoverState === "pending") return [pending];
      if (page.dataset.gameCoverState === "loading") return [hold];
      return page.dataset.gameCoverState === "playing" ? [opening] : [];
    },
  };
  let notifications = 0;
  page.addEventListener("kisara:game-cover-finished", () => { notifications++; });
  const bind = () => bindGameCoverTear(page as unknown as HTMLElement);
  bind();
  const restore = () => {
    doc.dispatchEvent(new Event("astro:before-swap"));
    globals.forEach((key, index) => {
      if (old[index]) Object.defineProperty(globalThis, key, old[index]!);
      else Reflect.deleteProperty(globalThis, key);
    });
  };
  const applyStyles = () => { css = true; };
  return { bind, restore, page, image, imageReady, pending, hold, opening, motion, win, doc, applyStyles,
    get decodes() { return decodes; }, get notifications() { return notifications; } };
}

test("decoded cover starts a fresh timeline while the canceled waiting layer cannot close it", async () => {
  const f = fixture();
  try {
    assert.equal(f.page.dataset.gameCoverState, "loading");
    f.pending.cancel();
    await flush();
    assert.equal(f.page.dataset.gameCoverState, "loading");
    f.bind();
    assert.equal(f.decodes, 1);
    f.imageReady.resolve();
    await flush();
    assert.equal(f.page.dataset.gameCoverState, "playing");
    f.hold.cancel();
    await flush();
    assert.equal(f.page.dataset.gameCoverState, "playing");
    f.opening.finish();
    await flush();
    assert.equal(f.page.dataset.gameCoverState, "done");
    assert.equal(f.notifications, 1);
    f.bind();
    assert.equal(f.decodes, 1);
  } finally { f.restore(); }
});

test("a slow or broken atlas releases the cover without a late replay", async () => {
  const f = fixture();
  try {
    f.hold.finish();
    await flush();
    assert.equal(f.page.dataset.gameCoverState, "done");
    f.imageReady.resolve();
    await flush();
    assert.equal(f.page.dataset.gameCoverState, "done");
    assert.equal(f.notifications, 1);
  } finally { f.restore(); }
  const g = fixture();
  try {
    g.imageReady.reject(new Error("unavailable"));
    await flush();
    assert.equal(g.page.dataset.gameCoverState, "done");
    assert.equal(g.notifications, 1);
  } finally { g.restore(); }
});

test("both arcade anchors, reduced motion, background loads and expired SSR cover skip the decoration", () => {
  for (const options of [{ hash: "#kisara-arcade-title" }, { hash: "#kisara-arcade-console" },
    { reduced: true }, { hidden: true }, { expired: true }]) {
    const f = fixture(options);
    try {
      assert.equal(f.decodes, 0);
      assert.equal(f.page.dataset.gameCoverState, "done");
    } finally { f.restore(); }
  }
});

test("an early route event can retry once its stylesheet takes effect", async () => {
  const f = fixture({ css: false });
  try {
    assert.equal(f.decodes, 0);
    assert.equal(f.page.dataset.gameCoverState, "pending");
    f.applyStyles();
    f.bind();
    assert.equal(f.decodes, 1);
    f.imageReady.resolve();
    await flush();
    assert.equal(f.page.dataset.gameCoverState, "playing");
  } finally { f.restore(); }
});

test("focus, click-through, scene change, reduced motion and navigation interrupt the cover", async () => {
  for (const interrupt of [
    (f: ReturnType<typeof fixture>) => f.page.dispatchEvent(new Event("focusin")),
    (f: ReturnType<typeof fixture>) => {
      const event = new Event("pointerdown", { cancelable: true });
      f.page.dispatchEvent(event);
      assert.equal(event.defaultPrevented, false);
    },
    (f: ReturnType<typeof fixture>) => { f.page.dataset.activeScene = "1"; f.page.dispatchEvent(new Event("kisara:game-scene")); },
    (f: ReturnType<typeof fixture>) => { f.motion.matches = true; f.motion.dispatchEvent(new Event("change")); },
    (f: ReturnType<typeof fixture>) => { f.doc.hidden = true; f.doc.dispatchEvent(new Event("visibilitychange")); },
    (f: ReturnType<typeof fixture>) => f.doc.dispatchEvent(new Event("astro:before-swap")),
    (f: ReturnType<typeof fixture>) => f.win.dispatchEvent(new Event("pagehide")),
  ]) {
    const f = fixture();
    try {
      f.imageReady.resolve();
      await flush();
      interrupt(f);
      assert.equal(f.page.dataset.gameCoverState, "done");
      f.opening.cancel();
      await flush();
      assert.equal(f.page.dataset.gameCoverState, "done");
      assert.ok(f.notifications <= 1);
    } finally { f.restore(); }
  }
});

test("the cover makes one quick rip, moving each hand with the paper and retiring the whole layer together", () => {
  const css = postcss.parse(sheet);
  const keys = (part: string) => (css.nodes.find(rule =>
    rule.type === "atrule" && rule.params === `kisara-game-cover-${part}`) as postcss.AtRule).nodes as postcss.Rule[];
  assert.match(sheet, /--game-cover-duration:\s*720ms;/);
  assert.match(sheet, /animation: kisara-game-cover-visibility var\(--game-cover-duration\) linear both;/);
  assert.match(sheet, /animation-duration: var\(--game-cover-duration\);/);
  const reveal = keys("reveal");
  const revealStart = Number(reveal[0].selector.split(",").at(-1)?.trim().replace("%", ""));
  assert.match(sheet, /:is\(\.kisara-game-cover-mat, \.kisara-game-cover-figure\) \{ animation-name: kisara-game-cover-reveal;/);
  assert.deepEqual(reveal.map(rule => rule.nodes.map(decl => decl.toString())), [["opacity: 1"], ["opacity: 0"]]);
  for (const [side, outward] of [["left", -1], ["right", 1]] as const) {
    const shared = css.nodes.find(rule => rule.type === "rule" &&
      rule.selector === `[data-game-cover-state="playing"] :is(.kisara-game-cover-leaf, .kisara-game-cover-fist).is-${side}`);
    assert.match(shared?.toString() ?? "", new RegExp(`animation-name: kisara-game-cover-rip-${side};`));
    const poses = keys(`rip-${side}`);
    assert.deepEqual(poses.map(rule => rule.selector), ["0%", "14%", "100%"]);
    assert.match(poses[0].toString(), /transform: none/);
    const x = poses.slice(1).map(rule => outward * Number(rule.toString().match(/translate\((-?[\d.]+)%/)?.[1]));
    assert.ok(x[0] > 0 && x[1] > x[0], "the hands move out from the first pose without a recoil");
    assert.ok(revealStart > Number.parseInt(poses[1].selector, 10), "the figure stays visible until the tear has started");
  }
  assert.match(reveal[1].selector, /^(\d+)%, 100%$/);
  assert.ok(Number.parseInt(reveal[1].selector, 10) < 88, "the figure leaves during the rip, before the final layer exit");
  assert.match(keys("visibility").at(-1)!.toString(), /100% \{ visibility: hidden; opacity: 0;/);
  const page = read("src/themes/kisara/pages/GamesPage.astro");
  const scene = read("src/themes/kisara/components/KisaraGameClueScene.astro");
  assert.match(page, /data-game-cover-state="pending">\s*<KisaraGameCoverTear/);
  assert.match(page, /astro:after-swap.*prepareGames/);
  assert.match(page, /astro:page-load.*prepareGames[\s\S]*prepareGames\(\);/);
  assert.match(scene, /data-game-entry hidden/);
  assert.match(scene, /kisara:game-cover-finished.*startCameraFocus/);
  assert.match(sheet, /prefers-reduced-motion: reduce[\s\S]*?\.kisara-game-cover-tear \{ display: none !important;/);
});

test("one bounded transparent atlas preserves the completed figure, hand openings and original print fragments", async () => {
  const path = new URL("../public/themes/kisara/assets/game-opening-atlas.webp", import.meta.url);
  const layout = JSON.parse(read("src/themes/kisara/data/game-opening-atlas.json"));
  const bytes = readFileSync(path);
  const { data, info } = await sharp(bytes).raw().toBuffer({ resolveWithObject: true });
  assert.equal(info.width, layout.width);
  assert.equal(info.height, layout.height);
  assert.equal(info.channels, 4);
  assert.ok(statSync(path).size < 200_000);
  const alpha = (x: number, y: number) => data[(y * info.width + x) * 4 + 3];
  assert.equal(alpha(info.width - 1, info.height - 1), 0, "transparent margins stay clear");
  for (const [name, item] of Object.entries(layout.sprites) as [string, { atlas: number[] }][]) {
    const [x, y, w, h] = item.atlas;
    assert.ok(x >= 0 && y >= 0 && x + w <= info.width && y + h <= info.height, name);
    assert.ok(alpha(x + Math.round(w * .64), y + Math.round(h * .49)) >= 128, name);
  }
  const sourceAlpha = (name: string, x: number, y: number) => {
    const { source: [sx, sy, sw, sh], atlas: [ax, ay, aw, ah] } = layout.sprites[name];
    return alpha(ax + Math.round((x - sx) * aw / sw), ay + Math.round((y - sy) * ah / sh));
  };
  for (const [x, y] of [[500, 472], [500, 540], [504, 702], [505, 880]]) {
    assert.ok(sourceAlpha("figure", x, y) >= 240, "jaw, neck, bow and jacket stay solid without the hand layers");
  }
  assert.equal(sourceAlpha("left-hand", 1373, 284), 0, "left pinch has a clear opening for the torn edge");
  assert.equal(sourceAlpha("right-hand", 1137, 647), 0, "right pinch has a clear opening for the torn edge");
  const component = read("src/themes/kisara/components/KisaraGameCoverTear.astro");
  assert.match(component, /data-game-cover-tear aria-hidden="true" hidden/);
  assert.match(component, /game-opening-atlas\.webp/);
  assert.doesNotMatch(component, /\$_57\.jpg|data:image\/|<text\b/);
});
