import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import test from "node:test";
import vm from "node:vm";
import postcss from "postcss";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const heroSource = read("src/themes/kisara/lib/worksHero.ts");
const styles = read("src/themes/kisara/styles/projects.css");
const flush = async () => { for (let index = 0; index < 8; index++) await Promise.resolve(); };
const deferred = () => {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};

class Node extends EventTarget {
  dataset: Record<string, string> = {};
  attributes = new Map<string, string>();
  nodes = new Map<string, Node>();
  hidden = false;
  querySelector(selector: string) { return this.nodes.get(selector) ?? null; }
  hasAttribute(name: string) { return this.attributes.has(name); }
  setAttribute(name: string, value: string) { this.attributes.set(name, value); }
  removeAttribute(name: string) { this.attributes.delete(name); }
  toggleAttribute(name: string, value: boolean) { if (value) this.setAttribute(name, ""); else this.removeAttribute(name); }
}

function fixture(reduced = false, hash = "", hidden = false) {
  const document = Object.assign(new Node(), { hidden });
  const window = Object.assign(new Node(), { scrollY: 0, location: { hash } });
  const root = new Node();
  const hero = new Node();
  hero.dataset.videoState = "idle";
  const start = new Node();
  const skip = new Node();
  const archiveTop = () => root.hasAttribute("data-works-archive") ? 94 : 814;
  let arrivals = 0, jumps = 0, focuses = 0;
  const scrollTo = (top: number) => { window.scrollY = top; window.dispatchEvent(new Event("scroll")); };
  const workbench = Object.assign(new Node(), {
    getBoundingClientRect() { return { top: archiveTop() - window.scrollY }; },
    scrollIntoView() { jumps++; scrollTo(archiveTop() - 94); },
    focus() { focuses++; }
  });
  const exits: ReturnType<typeof deferred>[] = [];
  Object.assign(hero, {
    animate() {
      const exit = deferred();
      exits.push(exit);
      return { finished: exit.promise, cancel: () => exit.reject(new Error("cancelled")) };
    }
  });
  root.addEventListener("yuimi:works-film-finished", () => { arrivals++; });
  const motion = Object.assign(new Node(), { matches: reduced });
  const plays: ReturnType<typeof deferred>[] = [];
  const frames = new Map<number, (_: number, metadata: { mediaTime: number }) => void>();
  const timers = new Map<number, () => void>();
  let nextId = 0;
  const video = Object.assign(new Node(), {
    paused: true, ended: false, muted: false, error: null as null | { code: number },
    readyState: 0, currentTime: 0, seeking: false, preload: "none", loads: 0, pauses: 0,
    load() { this.loads++; this.error = null; },
    pause() { this.paused = true; this.pauses++; },
    play() { this.paused = false; const next = deferred(); plays.push(next); return next.promise; },
    requestVideoFrameCallback(fn: (_: number, metadata: { mediaTime: number }) => void) {
      const id = ++nextId; frames.set(id, fn); return id;
    },
    cancelVideoFrameCallback(id: number) { frames.delete(id); }
  });
  Object.defineProperty(video, "src", {
    get: () => video.attributes.get("src") ?? "",
    set: (value: string) => video.attributes.set("src", value)
  });
  let currentTime = 0;
  Object.defineProperty(video, "currentTime", {
    get: () => currentTime,
    set: (value: number) => { currentTime = value; if (value === 0) video.ended = false; }
  });
  video.dataset.src = "/themes/kisara/assets/works-opening.mp4";
  const decoding: ReturnType<typeof deferred>[] = [];
  const still = Object.assign(new Node(), {
    complete: false, naturalWidth: 1920, loading: "eager",
    decode() { const next = deferred(); decoding.push(next); return next.promise; }
  });
  root.nodes.set("[data-works-intro]", hero);
  root.nodes.set("[data-works-workbench]", workbench);
  hero.nodes.set("[data-works-intro-video]", video);
  hero.nodes.set("[data-works-start]", start);
  hero.nodes.set("[data-works-skip]", skip);
  hero.nodes.set(".kisara-index-film-still", still);
  const setTimer = (fn: () => void) => { const id = ++nextId; timers.set(id, fn); return id; };
  Object.assign(window, {
    matchMedia: () => motion,
    scrollTo: ({ top }: { top: number }) => scrollTo(top),
    requestAnimationFrame: setTimer,
    cancelAnimationFrame: (id: number) => timers.delete(id)
  });
  const source = [
    read("src/themes/kisara/lib/videoFrame.ts"),
    read("src/themes/kisara/lib/videoStill.ts"),
    heroSource.replace(/^import .*;\r?\n/gm, ""),
    "bindWorksHero"
  ].join("\n").replaceAll("export function", "function");
  const bind = vm.runInNewContext(stripTypeScriptTypes(source), {
    window, document, AbortController, Event,
    setTimeout: setTimer, clearTimeout: (id: number) => timers.delete(id)
  });
  const cleanup = bind(root);
  const emit = (target: Node, type: string, properties = {}) => {
    const event = Object.assign(new Event(type, { cancelable: true }), properties);
    target.dispatchEvent(event);
    return event.defaultPrevented;
  };
  const wheel = (deltaY = 40, extra = {}) => emit(window, "wheel", { deltaX: 0, deltaY, ...extra });
  const touch = (type: string, clientY: number, two = false) => {
    const point = { identifier: 1, clientX: 5, clientY };
    return emit(hero, type, { touches: two ? [point, { ...point, identifier: 2 }] : [point] });
  };
  const frame = () => {
    video.readyState = 2;
    video.currentTime = .1;
    video.dispatchEvent(new Event("playing"));
    const callbacks = [...frames.values()];
    frames.clear();
    callbacks.forEach(fn => fn(0, { mediaTime: .1 }));
  };
  const ended = () => { video.ended = true; video.dispatchEvent(new Event("ended")); };
  return { root, hero, video, still, start, skip, motion, window, document, plays, frames,
    timers, decoding, cleanup, wheel, touch, emit, frame, ended, exits,
    get arrivals() { return arrivals; }, get jumps() { return jumps; }, get focuses() { return focuses; }
  };
}

test("The first downward wheel decodes and plays once, and only a completed exit releases the cards", async () => {
  const f = fixture();
  assert.equal(f.video.loads, 0);
  assert.equal(f.hero.dataset.videoState, "idle");
  assert.equal(f.video.muted, true);
  for (const event of ["canplay", "playing"]) f.emit(f.video, event);
  assert.equal(f.wheel(-40), false);
  assert.equal(f.wheel(40, { ctrlKey: true }), false);
  assert.equal(f.wheel(10, { deltaX: 20 }), false);
  assert.equal(f.video.loads, 0);
  assert.equal(f.wheel(), true);
  assert.equal(f.wheel(), true);
  assert.equal(f.video.loads, 1);
  assert.equal(f.plays.length, 1);
  assert.equal(f.hero.hasAttribute("data-frame-ready"), false);
  f.frame();
  f.plays[0].resolve();
  await flush();
  assert.equal(f.hero.dataset.videoState, "playing");
  assert.equal(f.hero.hasAttribute("data-frame-ready"), true);
  f.ended();
  assert.equal(f.hero.dataset.videoState, "complete");
  assert.equal(f.jumps, 1);
  assert.equal(f.root.hasAttribute("data-works-archive"), true);
  assert.equal(f.window.scrollY, 0, "The directory is below the header, without an offscreen film spacer");
  assert.equal(f.arrivals, 0);
  assert.equal(f.hero.hasAttribute("data-film-exit"), true);
  assert.equal(f.still.hasAttribute("data-video-still-ready"), false);
  f.decoding[0].resolve();
  await flush();
  assert.equal(f.still.hasAttribute("data-video-still-ready"), true);
  f.exits[0].resolve();
  await flush();
  assert.equal(f.hero.hasAttribute("data-film-exit"), false);
  assert.equal(f.root.hasAttribute("data-works-archive"), true, "The animated curtain must not return to document flow");
  assert.equal(f.root.hasAttribute("data-works-arriving"), false);
  assert.equal(f.arrivals, 1);
  assert.equal(f.wheel(), false);
  f.window.scrollY = 0;
  assert.equal(f.wheel(), false);
  assert.equal(f.plays.length, 1);
  f.cleanup();
});

test("Touch starts on an upward swipe, without intercepting a pinch", () => {
  const f = fixture();
  f.touch("touchstart", 120, true);
  assert.equal(f.touch("touchmove", 60, true), false);
  f.touch("touchstart", 120);
  assert.equal(f.touch("touchmove", 114), false);
  assert.equal(f.plays.length, 0);
  assert.equal(f.touch("touchmove", 89), true);
  assert.equal(f.plays.length, 1);
  f.cleanup();
});

test("A pointer click opens the picture once and keeps the upward curtain", async () => {
  const f = fixture();
  assert.equal(f.start.hidden, false);
  assert.equal(f.video.loads, 0);
  f.emit(f.start, "click", { detail: 1 });
  assert.equal(f.start.hidden, true);
  assert.equal(f.hero.dataset.videoState, "loading");
  f.emit(f.start, "click", { detail: 2 });
  f.wheel();
  assert.equal(f.plays.length, 1);
  f.frame();
  await flush();
  f.ended();
  assert.equal(f.exits.length, 1);
  assert.equal(f.focuses, 0);
  f.exits[0].resolve();
  await flush();
  assert.equal(f.arrivals, 1);
  assert.equal(f.root.hasAttribute("data-works-archive"), true);
  f.cleanup();
});

test("Background entry pauses the waiting scene without queuing playback", () => {
  const f = fixture(false, "", true);
  assert.equal(f.hero.hasAttribute("data-film-suspended"), true);
  f.emit(f.start, "click", { detail: 1 });
  assert.equal(f.plays.length, 0);
  f.document.hidden = false;
  f.emit(f.document, "visibilitychange");
  assert.equal(f.hero.hasAttribute("data-film-suspended"), false);
  assert.equal(f.hero.dataset.videoState, "idle");
  assert.equal(f.plays.length, 0);
  f.cleanup();
});

test("Only requested playback resumes after a background tab; a stale rejection has no effect", async () => {
  const f = fixture();
  f.wheel();
  f.document.hidden = true;
  f.document.dispatchEvent(new Event("visibilitychange"));
  assert.equal(f.video.paused, true);
  assert.equal(f.hero.hasAttribute("data-film-suspended"), true);
  f.document.hidden = false;
  f.document.dispatchEvent(new Event("visibilitychange"));
  assert.equal(f.hero.hasAttribute("data-film-suspended"), false);
  assert.equal(f.plays.length, 2);
  f.plays[0].reject(new Error("The first attempt was suspended"));
  f.frame();
  await flush();
  assert.equal(f.hero.dataset.videoState, "playing");
  assert.equal(f.jumps, 0);
  f.cleanup();
  assert.equal(f.video.paused, true);
  assert.equal(f.frames.size, 0);
  assert.equal(f.timers.size, 0);
  f.plays[1].reject(new Error("Navigated away"));
  f.start.dispatchEvent(new Event("click"));
  f.motion.dispatchEvent(new Event("change"));
  await flush();
  assert.equal(f.plays.length, 2);
  assert.doesNotThrow(() => f.cleanup());
});

test("Reduced motion leaves the first poster static and allows ordinary scrolling", () => {
  const f = fixture(true);
  assert.equal(f.wheel(), false);
  assert.equal(f.video.loads, 0);
  assert.equal(f.hero.dataset.videoState, "idle");
  assert.equal(f.start.hidden, true);
  f.emit(f.start, "click", { detail: 1 });
  assert.equal(f.plays.length, 0);
  f.motion.matches = false;
  f.motion.dispatchEvent(new Event("change"));
  assert.equal(f.plays.length, 0);
  assert.equal(f.start.hidden, false);
  f.wheel();
  f.motion.matches = true;
  f.motion.dispatchEvent(new Event("change"));
  assert.equal(f.video.paused, true);
  assert.equal(f.hero.dataset.videoState, "static");
  assert.equal(f.jumps, 1);
  assert.equal(f.exits.length, 0);
  f.cleanup();
});

test("A blocked player or a missing frame releases the archive without a second gesture", async () => {
  for (const reject of [true, false]) {
    const f = fixture();
    f.wheel();
    if (reject) f.plays[0].reject(new Error("Playback blocked"));
    else [...f.timers.values()].forEach(fn => fn());
    await flush();
    assert.equal(f.hero.dataset.videoState, "static");
    assert.equal(f.jumps, 1);
    assert.equal(f.exits.length, 0);
    f.emit(f.video, "canplay");
    assert.equal(f.plays.length, 1);
    assert.equal(f.wheel(), false);
    f.cleanup();
  }
});

test("Deep links, skip, and an already scrolled document do not load or trap the opening", () => {
  const linked = fixture(false, "#kisara-archive");
  const skipped = fixture();
  const scrolled = fixture();
  assert.equal(skipped.emit(skipped.skip, "click"), false);
  assert.equal(skipped.start.hidden, true);
  scrolled.window.scrollY = 30;
  scrolled.emit(scrolled.window, "scroll");
  for (const f of [linked, skipped, scrolled]) {
    assert.equal(f.root.hasAttribute("data-works-archive"), true);
    assert.equal(f.wheel(), false);
    assert.equal(f.video.loads, 0);
    assert.equal(f.jumps, 0);
    f.cleanup();
  }
});

test("Closing the stage preserves the reader's offset in an already reached archive", () => {
  const f = fixture();
  f.window.scrollY = 960;
  f.emit(f.window, "scroll");
  assert.equal(f.root.hasAttribute("data-works-archive"), true);
  assert.equal(f.window.scrollY, 240);
  assert.equal(f.jumps, 0);
  f.cleanup();
});

test("Keyboard play hands focus to the archive; BFCache does not restart a finished film", () => {
  const f = fixture();
  f.emit(f.start, "click", { detail: 0 });
  f.ended();
  f.emit(f.window, "pagehide");
  f.emit(f.window, "pageshow", { persisted: true });
  assert.equal(f.plays.length, 1);
  assert.equal(f.jumps, 1);
  assert.equal(f.focuses, 1);
  assert.equal(f.exits.length, 0);
  f.cleanup();
});

test("Film layout uses one viewport and all three media layers share their crop", () => {
  const css = postcss.parse(styles);
  const media = css.nodes.find((node: any) => node.selector === ".kisara-index-film video,\n.kisara-index-film-poster,\n.kisara-index-film-still") as any;
  assert.ok(media, "Video and still share exactly the same geometry");
  assert.match(media.toString(), /object-fit: cover/);
  assert.match(styles, /--index-screen: calc\(100svh \/ var\(--kisara-scale, 1\)\)/);
  assert.match(styles, /\.kisara-index-stage \{ min-height: var\(--index-screen\)/);
  assert.match(styles, /\[data-works-archive\] \.kisara-index-stage \{ min-height: 0/);
  assert.match(styles, /\[data-works-archive\] \.kisara-index-hero:not\(\[data-film-exit\]\) \{ display: none/);
  assert.match(styles, /data-video-state="complete"[\s\S]*data-video-still-ready/);
  assert.doesNotMatch(styles, /data-video-state="static"[^\n]*\.kisara-index-film-still/);
  for (const name of ["works-opening.mp4", "works-opening-first.webp", "works-opening-last.webp"]) {
    assert.ok(statSync(new URL(`../public/themes/kisara/assets/${name}`, import.meta.url)).size > 0);
  }
  const page = read("src/themes/kisara/pages/ProjectsPage.astro");
  const frame = page.match(/<div class="kisara-index-film-frame">([\s\S]*?)<\/div>/)?.[1] ?? "";
  assert.match(frame, /kisara-index-film-poster[\s\S]*data-works-intro-video[\s\S]*kisara-index-film-still/);
  assert.match(page, /href="#kisara-workbench" data-works-skip/);
  assert.match(page, /data-src="\/themes\/kisara\/assets\/works-opening\.mp4"/);
  assert.doesNotMatch(page, /\bautoplay\b|\bloop\b|worksHero[^"']*\?url/);
  assert.match(page, /entry !== generation/);
  assert.match(page, /releaseIndex\(\);[\s\S]*releaseHero\(\);/);
});

test("The first frame loops only while armed, with an accessible full-frame target and a separate directory link", () => {
  const page = read("src/themes/kisara/pages/ProjectsPage.astro");
  const idleAsides = page.match(/class="kisara-index-asides kisara-index-asides-idle" aria-hidden="true">([\s\S]*?)<\/div>/)?.[1];
  const playAsides = page.match(/class="kisara-index-asides kisara-index-asides-play" aria-hidden="true">([\s\S]*?)<\/div>/)?.[1];
  assert.equal(idleAsides?.match(/<span\b/g)?.length, 6);
  assert.equal(playAsides?.match(/<span\b/g)?.length, 4);
  assert.match(page, /<button class="kisara-index-film-surface" type="button" data-works-start aria-label="播放片头" hidden><\/button>/);
  assert.doesNotMatch(page, /data-works-play|tabler:player-play/);
  assert.match(styles, /\.kisara-index-film-surface \{[^}]*inset: 0 calc\(50% - 50vw/);
  assert.match(styles, /\.kisara-index-film-surface:focus-visible/);
  assert.match(styles, /\[data-film-gated\]\[data-video-state="idle"\] \.kisara-index-film-poster \{\s*animation: kisara-works-hold [^;]*infinite/);
  assert.match(styles, /\[data-film-gated\]\[data-video-state="idle"\] \.kisara-index-asides-idle span \{\s*animation: kisara-works-idle-aside [^;]*infinite/);
  assert.match(styles, /\[data-video-state="playing"\] \.kisara-index-asides-play span \{\s*animation: kisara-works-aside [^;]*both;/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*\.kisara-index-asides-play span \{ animation: none/);
});
