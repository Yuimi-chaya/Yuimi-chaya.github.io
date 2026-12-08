// The in-frame shutter is reserved for scene returns and photo retries.
export function bindGameEntry(scene: HTMLElement, signal: AbortSignal) {
  const image = scene.querySelector<HTMLImageElement>(".kisara-event-photo > img");
  const photo = scene.querySelector<HTMLElement>(".kisara-event-photo");
  const cover = scene.querySelector<HTMLElement>("[data-game-entry]");
  const status = scene.querySelector<HTMLElement>("[data-game-entry-status]");
  const retry = scene.querySelector<HTMLButtonElement>("[data-game-entry-retry]");
  if (!image || !photo || !cover || !status || !retry || signal.aborted) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const timers = new Set<number>();
  let run = 0;
  let ended = false;
  let decoding = false;
  let shutter = false;
  let minimumElapsed = false;
  let mediaReady = false;
  let fontsReady = false;
  const clearTimers = () => { timers.forEach(id => window.clearTimeout(id)); timers.clear(); };
  const later = (callback: () => void, delay: number) => {
    const id = window.setTimeout(() => { timers.delete(id); if (!signal.aborted) callback(); }, delay);
    timers.add(id);
  };
  const finish = (state: "complete" | "fallback") => {
    if (signal.aborted || ended) return;
    ended = true;
    clearTimers();
    scene.dataset.entryState = state;
    photo.inert = false;
    photo.removeAttribute("aria-busy");
    cover.hidden = true;
    scene.dispatchEvent(new CustomEvent("kisara:game-entry-ready"));
  };
  const open = () => {
    if (signal.aborted || ended || !mediaReady || !fontsReady || !minimumElapsed || scene.dataset.entryState !== "loading") return;
    if (!shutter || reduced.matches) { finish("complete"); return; }
    clearTimers();
    status.textContent = "取景器已就绪";
    scene.dataset.entryState = "opening";
    later(() => finish("complete"), 280);
  };
  const fail = () => {
    if (signal.aborted || ended) return;
    run += 1;
    decoding = false;
    clearTimers();
    scene.dataset.entryState = "error";
    status.textContent = "底片暂未载入";
    cover.hidden = false;
    retry.hidden = false;
    photo.inert = false;
    photo.removeAttribute("aria-busy");
  };
  const decode = async () => {
    if (signal.aborted || ended || decoding || scene.dataset.entryState !== "loading") return;
    decoding = true;
    const current = run;
    try { await image.decode?.(); } catch { /* A loaded image can survive an interrupted decode. */ }
    if (signal.aborted || ended || current !== run) return;
    decoding = false;
    if (!image.complete || image.naturalWidth <= 0) { fail(); return; }
    mediaReady = true;
    open();
  };
  const begin = (useShutter: boolean) => {
    clearTimers();
    run += 1;
    const current = run;
    ended = false;
    decoding = false;
    shutter = useShutter;
    minimumElapsed = !shutter || reduced.matches;
    mediaReady = false;
    fontsReady = minimumElapsed;
    cover.hidden = !shutter;
    retry.hidden = true;
    scene.dataset.entryState = "loading";
    status.textContent = "正在调取底片";
    photo.inert = true;
    photo.setAttribute("aria-busy", "true");
    if (!minimumElapsed) later(() => { minimumElapsed = true; open(); }, 120);
    later(() => { if (image.complete && image.naturalWidth === 0) fail(); else finish("fallback"); }, 6000);
    const fontsSettled = () => {
      if (signal.aborted || ended || current !== run) return;
      fontsReady = true;
      open();
    };
    if (!fontsReady) Promise.resolve(document.fonts?.ready).then(fontsSettled, fontsSettled);
    if (image.complete) void decode();
  };
  image.addEventListener("load", () => void decode(), { signal });
  image.addEventListener("error", fail, { signal });
  scene.closest("[data-kisara-games]")?.addEventListener("kisara:game-scene", event => {
    const { activeScene, previousScene, animated } = (event as CustomEvent<{
      activeScene: number; previousScene: number; animated: boolean;
    }>).detail;
    if (scene.dataset.entryState === "error") return;
    if (activeScene === 0 && previousScene === 1 && animated) begin(true);
    else if (activeScene !== 0 && shutter && !ended) finish("fallback");
  }, { signal });
  reduced.addEventListener("change", () => {
    if (!reduced.matches) return;
    if (scene.dataset.entryState === "opening") finish("complete");
    else if (scene.dataset.entryState === "loading") {
      minimumElapsed = true;
      fontsReady = true;
      open();
    }
  }, { signal });
  retry.addEventListener("click", () => {
    // Move focus out of the cover before it becomes hidden.
    scene.closest<HTMLElement>("[data-game-scene]")?.focus({ preventScroll: true });
    image.src = image.currentSrc || image.src;
    begin(true);
  }, { signal });
  signal.addEventListener("abort", () => {
    run += 1;
    ended = true;
    clearTimers();
    cover.hidden = true;
    photo.inert = false;
    photo.removeAttribute("aria-busy");
  }, { once: true });
  begin(false);
}
