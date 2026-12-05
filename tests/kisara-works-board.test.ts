import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = readFileSync(new URL("../src/themes/kisara/lib/worksBoard.js", import.meta.url), "utf8");
const flush = async () => { await Promise.resolve(); await Promise.resolve(); };

function fixture() {
  const animations: any[] = [];
  class Node extends EventTarget {
    hidden = false;
    inert = false;
    open = false;
    attributes = new Map<string, string>();
    nodes = new Map<string, Node>();
    overflowHeight: number | undefined;
    offsetWidth = 400;
    intrinsicHeight = 0;
    offsetTop = 0;
    style = { height: "", removeProperty: (name: string) => { if (name === "height") this.style.height = ""; } };
    get offsetHeight() { return this.overflowHeight ?? (this.style.height !== "" ? parseInt(this.style.height) : this.intrinsicHeight); }
    setAttribute(key: string, value: string) { this.attributes.set(key, value); }
    hasAttribute(key: string) { return this.attributes.has(key); }
    removeAttribute(key: string) { this.attributes.delete(key); }
    querySelector(key: string) { return this.nodes.get(key) ?? null; }
    querySelectorAll() { return []; }
    contains(node: Node | null): boolean { return this === node || [...this.nodes.values()].some(child => child.contains(node)); }
    focus() { document.activeElement = this as Node; }
    scrollIntoView() {}
    getBoundingClientRect() { return { left: 0, top: this.offsetTop, width: this.offsetWidth }; }
    animate(frames: Record<string, string>[], timing: { duration: number }) {
      let resolve!: () => void;
      let reject!: (reason: Error) => void;
      const finished = new Promise<void>((yes, no) => { resolve = yes; reject = no; });
      const animation = {
        node: this, frames, timing, finished, cancelled: false,
        finish() { resolve(); },
        cancel() { this.cancelled = true; reject(new Error("cancelled")); }
      };
      animations.push(animation);
      return animation;
    }
  }
  const document = Object.assign(new Node(), { hidden: false, activeElement: null as Node | null });
  const root = new Node();
  const compact = Object.assign(new Node(), { matches: false });
  const motion = Object.assign(new Node(), { matches: false });
  const pointer = Object.assign(new Node(), { matches: true });
  const window = Object.assign(new Node(), { matchMedia: () => pointer });
  const records = Array.from({ length: 4 }, () => {
    const card = new Node(), details = new Node(), summary = new Node(), panel = new Node(), body = new Node(), close = new Node();
    body.intrinsicHeight = 180;
    panel.intrinsicHeight = body.intrinsicHeight;
    card.nodes.set("[data-works-case]", details);
    details.nodes.set("summary", summary);
    details.nodes.set("[data-works-case-panel]", panel);
    panel.nodes.set("[data-works-case-body]", body);
    body.nodes.set("[data-works-close]", close);
    return { card, details, summary, panel, body, close };
  });
  records[2].card.getBoundingClientRect = () => ({
    left: 0, width: 400, top: records[1].details.open ? 320 : 160
  });
  records[1].card.getBoundingClientRect = () => ({
    left: records[1].details.open ? 0 : 410,
    width: records[1].details.open ? 810 : 400, top: records[1].details.open ? 160 : 0
  });
  const bind = vm.runInNewContext(`${source.replace("export function", "function")}; bindWorksBoard`, { AbortController, document, window });
  const controller = bind(root, records.map(record => record.card), compact, motion);
  const emit = (node: Node, name: string, properties = {}) =>
    node.dispatchEvent(Object.assign(new Event(name, { cancelable: true }), properties));
  const click = (node: Node, detail = 1) => emit(node, "click", { detail });
  const panelMotion = (record: typeof records[number]) => animations.findLast(item => item.node === record.panel);
  return { records, controller, emit, click, document, animations, panelMotion };
}

test("Mouse previews a single card without opening, and full detail reconciles the grid without scaling text", () => {
  const f = fixture();
  const [left, active, below] = f.records;
  f.emit(active.card, "pointerenter", { pointerType: "touch" });
  assert.equal(active.card.hasAttribute("data-works-peek"), false);
  f.emit(active.card, "pointerenter", { pointerType: "mouse" });
  assert.equal(active.card.hasAttribute("data-works-peek"), true);
  assert.equal(active.details.open, false);
  assert.equal(active.panel.inert, true);
  f.click(active.summary);
  assert.equal(left.card.hasAttribute("data-works-row-lead"), true);
  assert.deepEqual(f.records.map(record => record.details.open), [false, true, false, false]);
  assert.equal(active.panel.inert, false);
  const translation = f.animations.find(animation => animation.node === below.card).frames[0].transform;
  assert.match(translation, /translate\(0px, -160px\)/);
  assert.equal(f.panelMotion(active).frames[0].height, "0px");
  assert.equal(f.panelMotion(active).frames[1].height, "180px");
  f.controller.cleanup();
});

test("Closing reverses from measured height, and switching focuses the old summary before opening the new card", async () => {
  const f = fixture();
  const [first, second] = f.records;
  f.click(second.summary);
  f.panelMotion(second).finish();
  await flush();
  assert.equal(second.panel.style.height, "");
  second.close.focus();
  f.click(second.close);
  assert.equal(second.details.open, true, "Keep the intentionally closing panel until its height reaches zero");
  assert.equal(second.panel.inert, true);
  assert.equal(f.document.activeElement, second.summary);
  const oldClose = f.panelMotion(second);
  second.panel.overflowHeight = 81;
  f.click(second.summary);
  assert.equal(oldClose.cancelled, true);
  assert.equal(f.panelMotion(second).frames[0].height, "81px");
  f.click(first.summary);
  assert.equal(first.details.open, false);
  f.panelMotion(second).finish();
  await flush();
  assert.equal(second.details.open, false);
  assert.equal(first.details.open, true);
  assert.equal(second.panel.inert, true);
  f.controller.reset();
  await flush();
  assert.ok(f.records.every(record => !record.details.open));
  f.controller.cleanup();
});

test("Keyboard opens instantly; changing the page settles in-flight motion and leaves no visible detail", async () => {
  const f = fixture();
  const [first, second] = f.records;
  f.click(first.summary, 0);
  assert.equal(first.details.open, true);
  assert.equal(f.animations.length, 0);
  f.click(second.summary);
  f.controller.reset();
  await flush();
  assert.ok(f.records.every(record => !record.details.open && record.panel.inert));
  assert.ok(f.animations.every(animation => animation.cancelled));
  f.controller.cleanup();
  assert.ok(f.records.every(record => !record.panel.inert && record.close.hidden));
});

test("A native detail reveal updates the visible panel without reviving a hidden one", () => {
  const f = fixture();
  const [first, second] = f.records;
  second.card.hidden = true;
  second.details.open = true;
  f.emit(second.details, "toggle");
  assert.equal(second.details.open, false);
  first.details.open = true;
  f.emit(first.details, "toggle");
  assert.equal(first.summary.attributes.get("aria-expanded"), "true");
  assert.equal(first.panel.inert, false);
  first.details.open = false;
  f.emit(first.details, "toggle");
  assert.equal(first.panel.inert, true);
  f.controller.cleanup();
});
