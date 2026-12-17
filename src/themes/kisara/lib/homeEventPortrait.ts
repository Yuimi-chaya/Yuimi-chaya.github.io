// Coordinates are measured on the 1920 x 1080 final frame, not the viewport.
export function homePortraitLayout(width: number, height: number) {
  const scale = Math.max(width / 1920, height / 1080) * (width > 980 ? 1.36 : 1.12);
  const mediaWidth = 1920 * scale, mediaHeight = 1080 * scale;
  const desktop = width > 980;
  const size = Math.min(180, Math.max(112, width * .105), desktop ? height * .2 : Infinity);
  const knifeHeight = Math.min(154, Math.max(88, height * .16));
  const tipX = 750 * scale, tipY = 373 * scale;
  const bubbleWidth = Math.min(width <= 760 ? 316 : desktop ? 480 : 380, width - 40,
    desktop ? Math.max(240, height * .54) : Infinity);
  const bubbleHalf = bubbleWidth / 2;
  // Reframe the whole shot together so the portrait stays pinned to the knife.
  const desiredTip = width <= 760 ? width * .7 : tipX + (width - mediaWidth) / 2 - (desktop ? Math.min(48, width * .03) : 0);
  const safeTip = Math.max(bubbleHalf + 20 + size * .46,
    Math.min(width - bubbleHalf - 20 + size * .46, desiredTip));
  const x = Math.max(width - mediaWidth, Math.min(0, safeTip - tipX));
  // Crop more of the left foreground and floor, without putting the knives behind the header.
  const centeredY = (height - mediaHeight) / 2;
  const y = desktop ? Math.min(0, Math.max(height - mediaHeight,
    centeredY + Math.min(32, height * .035), 72 + size * .5 + knifeHeight - tipY)) : centeredY;
  return {
    mediaWidth, mediaHeight, x, y, size, bubbleWidth, knifeHeight,
    portraitX: tipX + x - size * .46,
    portraitY: tipY + y - size * .12,
  };
}

export function bindHomeEventPortrait(root: HTMLElement) {
  const rig = root.querySelector<HTMLElement>("[data-portrait-rig]");
  const bubble = root.querySelector<HTMLButtonElement>("[data-portrait-bubble]");
  if (!rig || !bubble) return { reveal() {}, setActive(_active: boolean) {}, reset() {}, destroy() {} };
  const knives = [...root.querySelectorAll<HTMLElement>("[data-portrait-knife]")];
  const frames = [...root.querySelectorAll<HTMLElement>("[data-portrait-reaction]")];
  const controller = new AbortController();
  const { signal } = controller;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let active = false, revealed = false, hovering = false, focused = false;
  const photo = root.querySelector<HTMLButtonElement>(".kisara-home-portrait-photo");
  const message = root.querySelector<HTMLElement>(".portrait-poke");
  let lastPoke = -Infinity, dismiss = 0;
  const poke = () => {
    if (!active || !revealed || !message || !photo) return;
    const now = performance.now();
    const ready = now - lastPoke >= 10000;
    message.textContent = ready ? "戳到了~" : "操作太快啦，休息一下吧";
    window.clearTimeout(dismiss);
    dismiss = window.setTimeout(() => { message.textContent = ""; }, 1700);
    if (!ready) return;
    lastPoke = now;
    if (!motion.matches) photo.querySelector("img")?.animate([
      "none", "translate(-5px,2px) rotate(-4deg) scale(.98)", "translate(6px,-1px) rotate(4deg) scale(1.02)",
      "translate(-4px,-2px) rotate(-3deg)", "translate(4px,2px) rotate(3deg)",
      "translateX(-2px) rotate(-1deg)", "none"
    ].map((transform,i) => ({transform,offset:[0,.12,.24,.36,.52,.7,1][i]})),
      { duration:560, easing:"cubic-bezier(.36,.07,.19,.97)" });
  };
  photo?.addEventListener("dblclick", poke, { signal });
  photo?.addEventListener("click", event => { if (!event.detail) poke(); }, { signal });

  let cancelDrag: (() => void) | undefined;
  const flights = new Map<HTMLElement, Animation>();
  knives.forEach((knife, index) => {
    knife.addEventListener("touchstart", event => event.stopPropagation(), {signal, passive:true});
    knife.addEventListener("pointerdown", start => {
      if (!active || !revealed || cancelDrag || start.button !== 0 || !knife.hasAttribute("data-landed")) return;
      start.preventDefault();
      const id = start.pointerId;
      const zoom = root.getBoundingClientRect().width / root.clientWidth;
      const angle = [-38,-6,32][index] * Math.PI / 180;
      const parent = new DOMMatrix(getComputedStyle(rig).transform).inverse();
      const drag = new AbortController();
      const options = {signal: drag.signal};
      let free = false, x = 0, y = 0;
      flights.get(knife)?.cancel();
      knife.setPointerCapture(id);
      const move = (event: PointerEvent) => {
        if (event.pointerId !== id) return;
        const delta = parent.transformPoint({
          x:(event.clientX-start.clientX)/zoom, y:(event.clientY-start.clientY)/zoom
        });
        const pull = Math.max(0, delta.x*Math.sin(angle) - delta.y*Math.cos(angle));
        if (!free && pull > knife.offsetHeight * .19) {
          free = true;
          knife.setAttribute("data-free","");
          if (!motion.matches) photo?.animate({scale:["1",".94","1.03","1"]},220);
        }
        x = free ? delta.x : Math.sin(angle)*pull*.65;
        y = free ? delta.y : -Math.cos(angle)*pull*.65;
        knife.style.translate = `${x}px ${y}px`;
      };
      const release = (drop: boolean) => {
        drag.abort();
        cancelDrag = undefined;
        if (knife.hasPointerCapture(id)) knife.releasePointerCapture(id);
        const from = knife.style.translate || "0px 0px";
        knife.style.translate = "";
        const finish = () => {
          knife.removeAttribute("data-free");
          knife.style.pointerEvents = "";
          flights.delete(knife);
        };
        if (motion.matches || !active) return finish();
        const side = x < 0 ? -1 : 1;
        const reach = knife.offsetHeight * .58;
        const aimX = Math.sin(angle)*reach, aimY = -Math.cos(angle)*reach;
        const turn = (degrees: number) => `${side * degrees}deg`;
        const at = (dx: number, dy: number) => `${dx}px ${dy}px`;
        // All offsets are relative to the socket, including throws beyond the stage.
        const animation = knife.animate(drop ? [
          {translate:from, rotate:turn(0), easing:"ease-out"},
          {translate:at(x+side*32,y-22), rotate:turn(32), offset:.09, easing:"ease-in"},
          {translate:at(x+side*98,y+230), rotate:turn(176), offset:.35, easing:"ease-out"},
          {translate:at(x+side*136,y+263), rotate:turn(211), offset:.42, easing:"ease-in"},
          {translate:at(x*.54+side*125,y*.54+24), rotate:turn(300), offset:.59, easing:"ease-out"},
          // Switch depth while the blade is clear of the portrait, before it strikes.
          {translate:at(aimX,aimY), rotate:turn(360), offset:.74, zIndex:4},
          {translate:at(aimX,aimY), rotate:turn(360), offset:.74, zIndex:1, easing:"ease-in"},
          {translate:at(-aimX*.08,-aimY*.08), rotate:turn(360), offset:.83},
          {translate:at(0,0), rotate:turn(366), offset:.87},
          {translate:at(0,0), rotate:turn(357), offset:.92},
          {translate:at(0,0), rotate:turn(361), offset:.96},
          {translate:at(0,0), rotate:turn(360), zIndex:1}
        ] : [{translate:from},{translate:"0px 0px"}], {
          duration:drop ? 1060 + Math.min(300,Math.hypot(x,y)*.35) : 200,
          easing:drop ? "linear" : "cubic-bezier(.2,1.6,.4,1)"
        });
        if (drop) knife.style.pointerEvents = "none";
        flights.set(knife,animation);
        animation.onfinish = finish;
      };
      cancelDrag = () => release(false);
      knife.addEventListener("pointermove", move, options);
      knife.addEventListener("pointerup", event => {
        if (event.pointerId === id) { move(event); release(free); }
      }, options);
      knife.addEventListener("lostpointercapture", cancelDrag, options);
    }, {signal});
  });
  const clearInteractions = () => {
    window.clearTimeout(dismiss);
    if (message) message.textContent = "";
    cancelDrag?.();
    flights.forEach(animation => { animation.onfinish = null; animation.cancel(); });
    flights.clear();
    for (const knife of knives) {
      knife.removeAttribute("data-free");
      knife.style.pointerEvents = "";
    }
  };
  let step = 0, frame = 0, timer = 0, due = 0, remaining = 220;
  const layout = () => {
    // CSS variables must use local sizes, not rects already reduced by the theme zoom.
    const box = homePortraitLayout(root.clientWidth, root.clientHeight);
    const values = {
      "board-width": box.mediaWidth, "board-height": box.mediaHeight,
      "board-x": box.x, "board-y": box.y, "portrait-size": box.size,
      "portrait-x": box.portraitX, "portrait-y": box.portraitY,
      "bubble-width": box.bubbleWidth,
      "portrait-knife-height": box.knifeHeight,
    };
    for (const [key, value] of Object.entries(values)) root.style.setProperty(`--${key}`, `${value}px`);
  };
  const stop = () => {
    if (!timer) return;
    remaining = Math.max(0, due - performance.now());
    window.clearTimeout(timer);
    timer = 0;
  };
  const nextFrame = () => {
    frame = (frame + 1) % frames.length;
    frames.forEach((item, index) => { item.hidden = index !== frame; });
  };
  const schedule = () => {
    if (timer || !active || !revealed || motion.matches || signal.aborted) return;
    if (step >= 7 && (hovering || focused)) return;
    due = performance.now() + remaining;
    timer = window.setTimeout(() => {
      timer = 0;
      if (step < 6) {
        const index = Math.floor(step / 2);
        if (step % 2 === 0) knives[index]?.setAttribute("data-landed", "");
        else rig.dataset.impact = String(index + 1);
        remaining = step % 2 === 0 ? 120 : 260;
        step++;
      } else if (step === 6) {
        root.setAttribute("data-bubble-ready", "");
        remaining = 3200;
        step++;
      } else {
        nextFrame();
        remaining = 3200;
      }
      schedule();
    }, remaining);
  };
  const settle = () => {
    stop();
    knives.forEach(knife => knife.setAttribute("data-landed", ""));
    rig.dataset.impact = "3";
    root.setAttribute("data-bubble-ready", "");
    step = 7;
    remaining = 3200;
  };
  const reveal = () => {
    if (revealed || signal.aborted) return;
    revealed = true;
    root.setAttribute("data-portrait-ready", "");
    root.setAttribute("data-bubble-ready", "");
    frames.forEach(item => {
      const image = item.querySelector<HTMLImageElement>("img");
      if (image) image.loading = "eager";
    });
    if (motion.matches) settle();
    else schedule();
  };
  bubble.addEventListener("click", () => {
    if (!revealed) return;
    if (step < 7) { nextFrame(); return; }
    stop();
    nextFrame();
    remaining = 3200;
    schedule();
  }, { signal });
  bubble.addEventListener("pointerenter", () => { hovering = true; if (step >= 7) stop(); }, { signal });
  bubble.addEventListener("pointerleave", () => { hovering = false; schedule(); }, { signal });
  bubble.addEventListener("focus", () => { focused = true; if (step >= 7) stop(); }, { signal });
  bubble.addEventListener("blur", () => { focused = false; schedule(); }, { signal });
  motion.addEventListener("change", () => {
    if (motion.matches && revealed) settle();
    else schedule();
  }, { signal });
  const observer = typeof ResizeObserver === "function" ? new ResizeObserver(layout) : null;
  observer?.observe(root);
  window.addEventListener("resize", layout, { passive: true, signal });
  layout();
  return {
    reveal,
    setActive(value: boolean) { active = value; if (active) schedule(); else { cancelDrag?.(); stop(); } },
    reset() {
      clearInteractions();
      stop();
      revealed = false;
      step = frame = 0;
      remaining = 220;
      root.removeAttribute("data-portrait-ready");
      root.removeAttribute("data-bubble-ready");
      rig.dataset.impact = "0";
      knives.forEach(knife => knife.removeAttribute("data-landed"));
      frames.forEach((item, index) => { item.hidden = index !== 0; });
    },
    destroy() { clearInteractions(); stop(); controller.abort(); observer?.disconnect(); },
  };
}
