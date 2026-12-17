import { waitForVideoFrame } from "./videoFrame.ts";
import { bindVideoStill } from "./videoStill.ts";

export function bindWorksHero(root: HTMLElement) {
  const hero = root.querySelector<HTMLElement>("[data-works-intro]");
  const workbench = root.querySelector<HTMLElement>("[data-works-workbench]");
  const video = hero?.querySelector<HTMLVideoElement>("[data-works-intro-video]");
  if (!hero || !workbench || !video) return () => {};

  const lifecycle = new AbortController();
  const { signal } = lifecycle;
  const input = new AbortController();
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const surface = hero.querySelector<HTMLButtonElement>("[data-works-start]");
  const skip = hero.querySelector<HTMLAnchorElement>("[data-works-skip]");
  bindVideoStill(video, hero.querySelector<HTMLImageElement>(".kisara-index-film-still"), signal);
  let phase: "armed" | "film" | "exiting" | "archive" = "armed";
  let suspended = document.hidden;
  let focusOnArrival = false;
  let generation = 0;
  let watchdog: ReturnType<typeof setTimeout> | undefined;
  let curtain: Animation | undefined;
  let touch: { id: number; x: number; y: number } | undefined;
  let frameController: AbortController | null = null;
  const atHead = () => window.scrollY <= 8;
  const hasDestination = () => Boolean(window.location.hash && window.location.hash !== "#kisara-works-title");
  const state = (value: string) => { hero.dataset.videoState = value; };
  const flights: Animation[] = [];
  const scatter = () => {
    const stage = hero.querySelector<HTMLElement>(".build-comedy");
    if (!stage) return;
    const box = stage.getBoundingClientRect();
    const zoom = box.width / stage.offsetWidth;
    const actors = hero.querySelectorAll<HTMLElement>(".build-comedy :is(.ci,.shell,.cast,.rider), .kisara-index-asides-idle span");
    const poses = Array.from(actors, node => ({
      node, rect: node.getBoundingClientRect(), visible: Number(getComputedStyle(node).opacity) > 0
    }));
    poses.forEach(({node, rect, visible}, i) => {
      if (!visible) {
        flights.push(node.animate({ visibility: ["hidden", "hidden"] }, { duration: 1, fill: "both" }));
        return;
      }
      const dx = rect.left + rect.width / 2 - box.left - box.width * .51;
      const dy = rect.top + rect.height / 2 - box.top - box.height * .44;
      const angle = Math.atan2(dy, dx) + (i % 3 - 1) * .21;
      const distance = (Math.min(box.width / Math.abs(Math.cos(angle)), box.height / Math.abs(Math.sin(angle))) * .67
        + Math.max(rect.width, rect.height)) / zoom;
      const heavy = node.classList.contains("shell");
      const spin = (dx < 0 ? -1 : 1) * (heavy ? 106 : 165 + i % 4 * 36);
      // Independent transforms keep the live CSS poses, opacity and dialogue clocks intact.
      flights.push(node.animate({
        translate: ["0px 0px", `${Math.cos(angle)*distance}px ${Math.sin(angle)*distance}px`],
        rotate: ["0deg", `${spin}deg`],
        visibility: ["visible", "hidden"]
      }, {
        composite: "add", fill: "forwards", delay: 38 + i % 4 * 13,
        duration: heavy ? 510 : 390 + i % 3 * 26, easing: "cubic-bezier(.31,.03,.7,1)"
      }));
    });
  };

  const pause = () => {
    generation++;
    clearTimeout(watchdog);
    frameController?.abort();
    frameController = null;
    video.pause();
  };

  const settle = (enter = false) => {
    phase = "archive";
    flights.splice(0).forEach(animation => animation.cancel());
    input.abort();
    hero.removeAttribute("data-film-gated");
    hero.removeAttribute("data-film-exit");
    if (surface) surface.hidden = true;
    curtain?.cancel();
    curtain = undefined;
    if (enter) root.dispatchEvent(new Event("yuimi:works-film-finished"));
    root.removeAttribute("data-works-arriving");
  };

  const showArchive = (align: boolean) => {
    if (root.hasAttribute("data-works-archive")) return;
    const before = align ? 0 : workbench.getBoundingClientRect().top;
    root.setAttribute("data-works-archive", "");
    if (align) {
      workbench.scrollIntoView({ block: "start", behavior: "instant" });
    } else {
      // Keep a deep link or an already visible card at the same viewport offset.
      const after = workbench.getBoundingClientRect().top;
      const top = Math.max(0, window.scrollY + after - before);
      if (Math.abs(window.scrollY - top) > 1) window.scrollTo({ top, behavior: "instant" });
    }
  };

  const handoff = (finished: boolean, jump: boolean) => {
    if (phase === "archive") return;
    if (phase === "exiting") { settle(); return; }
    pause();
    if (!finished) hero.removeAttribute("data-frame-ready");
    state(finished ? "complete" : "static");
    if (jump && finished && !focusOnArrival && !motion.matches && !suspended && typeof hero.animate === "function") {
      phase = "exiting";
      root.setAttribute("data-works-arriving", "");
      hero.setAttribute("data-film-exit", "");
      showArchive(true);
      curtain = hero.animate([
        { transform: "translateY(0)" }, { transform: "translateY(-102%)" },
      ], { duration: 420, easing: "cubic-bezier(.23, 1, .32, 1)", fill: "both" });
      const exit = curtain;
      const finish = () => { if (!signal.aborted && curtain === exit) settle(true); };
      exit.finished.then(finish, finish);
    } else {
      showArchive(jump);
      const focus = jump && !suspended && focusOnArrival;
      settle(jump && !suspended && !focus);
      if (focus) workbench.focus({ preventScroll: true });
    }
  };

  const armWatchdog = (delay: number) => {
    clearTimeout(watchdog);
    watchdog = setTimeout(() => {
      if (phase === "film" && !suspended) handoff(false, true);
    }, delay);
  };

  const play = async () => {
    if (signal.aborted || phase !== "film" || suspended) return;
    if (video.ended) { handoff(true, true); return; }
    const attempt = ++generation;
    if (!video.hasAttribute("src")) {
      video.src = video.dataset.src!;
      video.preload = "auto";
      video.load();
    }
    armWatchdog(5000);
    if (!hero.hasAttribute("data-frame-ready")) {
      state("loading");
      frameController = new AbortController();
      void waitForVideoFrame(video, frameController.signal, 4500).then(ready => {
        if (signal.aborted || attempt !== generation || phase !== "film") return;
        if (!ready) { handoff(false, true); return; }
        hero.setAttribute("data-frame-ready", "");
        state("playing");
        scatter();
        armWatchdog(2500);
      });
    }
    try {
      await video.play();
    } catch {
      if (!signal.aborted && attempt === generation && phase === "film") handoff(false, true);
    }
  };

  const begin = (focus = false) => {
    if (phase !== "armed" || motion.matches || suspended || !atHead() || hasDestination()) return;
    phase = "film";
    focusOnArrival = focus;
    if (surface) surface.hidden = true;
    void play();
  };
  const onWheel = (event: WheelEvent) => {
    if (!event.cancelable || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey
      || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    if (phase === "armed" && atHead() && event.deltaY > 0) begin();
    if (phase === "film" || phase === "exiting") event.preventDefault();
  };
  const onTouchStart = (event: TouchEvent) => {
    const point = event.touches.length === 1 ? event.touches[0] : undefined;
    touch = point ? { id: point.identifier, x: point.clientX, y: point.clientY } : undefined;
  };
  const onTouchMove = (event: TouchEvent) => {
    if (!event.cancelable || event.defaultPrevented || event.touches.length !== 1 || !touch) return;
    const point = event.touches[0];
    if (touch.id !== point.identifier) return;
    const upward = touch.y - point.clientY;
    if (phase === "armed" && upward >= 12 && upward > Math.abs(touch.x - point.clientX)) begin();
    if ((phase === "film" || phase === "exiting") && Math.abs(upward) > Math.abs(touch.x - point.clientX)) event.preventDefault();
  };
  const onSuspend = (value: boolean) => {
    if (suspended === value) return;
    suspended = value;
    flights.forEach(animation => value ? animation.pause() : animation.play());
    hero.toggleAttribute("data-film-suspended", value);
    if (phase === "exiting" && suspended) settle();
    if (phase === "film") {
      if (suspended) pause();
      else if (!atHead() || hasDestination()) handoff(false, false);
      else if (video.error) handoff(false, true);
      else if (video.paused) void play();
    }
  };

  const onMotion = () => {
    if (motion.matches && phase === "film") handoff(false, true);
    else if (motion.matches && phase === "exiting") settle();
    else if (phase === "armed") {
      if (surface) surface.hidden = motion.matches;
      if (motion.matches) hero.removeAttribute("data-film-gated");
      else hero.setAttribute("data-film-gated", "");
    }
  };
  const checkPosition = () => {
    if ((phase === "armed" || phase === "film") && !root.hasAttribute("data-works-archive")
      && (!atHead() || hasDestination())) handoff(false, false);
  };

  video.muted = true;
  state("idle");
  hero.removeAttribute("data-frame-ready");
  hero.toggleAttribute("data-film-suspended", suspended);
  if (video.currentTime > 0) {
    try { video.currentTime = 0; } catch {}
  }
  if (root.hasAttribute("data-works-archive")) settle();
  else if (!video.dataset.src || !atHead() || hasDestination()) handoff(false, false);
  else onMotion();
  const gate = { signal: input.signal };
  window.addEventListener("wheel", onWheel, { ...gate, passive: false });
  hero.addEventListener("touchstart", onTouchStart, { ...gate, passive: true });
  hero.addEventListener("touchmove", onTouchMove, { ...gate, passive: false });
  for (const name of ["touchend", "touchcancel"]) {
    hero.addEventListener(name, () => { touch = undefined; }, gate);
  }
  window.addEventListener("scroll", checkPosition, { ...gate, passive: true });
  window.addEventListener("hashchange", checkPosition, gate);
  workbench.addEventListener("focusin", () => handoff(false, false), gate);
  skip?.addEventListener("click", () => handoff(false, false), gate);
  surface?.addEventListener("click", event => begin(event.detail === 0), gate);
  motion.addEventListener("change", onMotion, { signal });
  document.addEventListener("visibilitychange", () => onSuspend(document.hidden), { signal });
  window.addEventListener("pagehide", () => onSuspend(true), { signal });
  window.addEventListener("pageshow", () => { checkPosition(); onSuspend(document.hidden); }, { signal });
  video.addEventListener("ended", () => {
    if (phase === "film" && video.ended && !suspended) handoff(true, true);
  }, { signal });
  video.addEventListener("timeupdate", () => {
    if (phase === "film" && !suspended && hero.hasAttribute("data-frame-ready")) armWatchdog(2500);
  }, { signal });
  video.addEventListener("error", () => {
    if (phase === "film" && !suspended) handoff(false, true);
  }, { signal });

  return () => {
    if (signal.aborted) return;
    lifecycle.abort();
    pause();
    settle();
    hero.removeAttribute("data-film-suspended");
  };
}
