const arcadeAnchors = ["#kisara-arcade-console", "#kisara-arcade-title"];
const bound = new WeakSet<HTMLElement>();

export function bindGameCoverTear(page: HTMLElement) {
  if (page.dataset.gameCoverState !== "pending" || bound.has(page)) return;
  const lifecycle = new AbortController();
  const { signal } = lifecycle;
  const layer = page.querySelector<HTMLElement>("[data-game-cover-tear]");
  const image = layer?.querySelector<HTMLImageElement>("[data-game-cover-image]");
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finish = (notify = true) => {
    if (signal.aborted) return;
    page.dataset.gameCoverState = "done";
    lifecycle.abort();
    if (notify && page.isConnected) page.dispatchEvent(new Event("kisara:game-cover-finished"));
  };
  const animation = (name: string) => layer?.getAnimations?.().find(entry => (entry as CSSAnimation).animationName === name);
  if (!image || motion.matches || document.hidden || arcadeAnchors.includes(location.hash)) {
    finish();
    return;
  }
  const pending = animation("kisara-game-cover-pending");
  if (!pending) return; // A subsequent Astro page-load can retry after the entering stylesheet applies.
  if (pending.playState === "finished") { finish(); return; }
  bound.add(page);
  page.dataset.gameCoverState = "loading";
  const holding = animation("kisara-game-cover-loading");
  if (!holding) { finish(); return; }

  const skip = () => finish();
  page.addEventListener("pointerdown", skip, { capture: true, passive: true, signal });
  page.addEventListener("focusin", skip, { signal });
  page.addEventListener("kisara:game-scene", () => { if (page.dataset.activeScene === "1") finish(); }, { signal });
  motion.addEventListener("change", () => { if (motion.matches) finish(); }, { signal });
  document.addEventListener("visibilitychange", () => { if (document.hidden) finish(); }, { signal });
  document.addEventListener("astro:before-swap", () => finish(false), { once: true, signal });
  window.addEventListener("pagehide", () => finish(false), { once: true, signal });
  const dropLoading = () => { if (page.dataset.gameCoverState === "loading") finish(); };
  void holding.finished.then(dropLoading, dropLoading);

  void image.decode().then(() => {
    if (signal.aborted) return;
    if (!page.isConnected || holding.playState === "finished" || !image.naturalWidth) { finish(); return; }
    page.dataset.gameCoverState = "playing";
    // A different animation name starts a fresh timeline after loading.
    const playing = animation("kisara-game-cover-visibility");
    if (!playing) { finish(); return; }
    void playing.finished.then(skip, skip);
  }, skip);
}
