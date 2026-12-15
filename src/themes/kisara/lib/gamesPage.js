const games = {
  jump: () => import("./catRun.js"),
  romance: () => import("./afterHours.js"),
  beat: () => import("./nightShift.js")
};

function entrance(player, id, signal) {
  const curtain = document.createElement("div");
  curtain.className = "game-entrance";
  curtain.setAttribute("aria-hidden", "true");
  const count = { romance: 2, jump: 14, beat: 4 }[id];
  const animations = [];
  function animate(node, frames, duration, delay = 0) {
    const animation = node.animate(frames, { duration, delay, fill: "both", easing: "cubic-bezier(.55,.05,.25,1)" });
    animations.push(animation);
    return animation;
  }
  const strips = Array.from({ length: count }, (_, index) => {
    const strip = document.createElement("i");
    curtain.append(strip);
    return strip;
  });
  const seal = document.createElement("b");
  if (id === "beat") {
    strips.forEach((strip, index) => { strip.textContent = "DFJK"[index]; });
  } else {
    seal.textContent = id === "romance" ? "✉" : "✦";
    curtain.append(seal);
  }
  const clear = () => {
    animations.forEach(animation => animation.cancel());
    curtain.remove();
    delete player.dataset.entering;
    player.querySelector(".festival-mount").inert = false;
  };
  signal.addEventListener("abort", clear, { once: true });
  player.dataset.entering = "closing";
  player.querySelector(".festival-mount").inert = true;
  player.append(curtain);
  function sweep(opening) {
    strips.forEach((strip, index) => {
      const distance = (index % 2 ? 1 : -1) * 105;
      const offset = id === "beat" ? (opening ? -105 : 105) : distance;
      const outside = id === "jump" ? "translateX(" + distance + "%)" : "translateY(" + offset + "%)";
      const frames = [{transform:outside},{transform:"none"}];
      const delay = id === "jump" ? Math.abs(index - 6.5) * 27 : index * (id === "beat" ? 66 : 0);
      animate(strip, opening ? frames.reverse() : frames, id === "jump" ? 310 : 425, delay);
    });
    if (id !== "beat") {
      const frames = [{opacity:0, transform:"scale(.25) rotate(-20deg)"},{opacity:1, transform:"scale(1)"}];
      animate(seal, opening ? frames.reverse() : frames, 250, opening ? 0 : 215);
    }
    return Promise.allSettled(animations.map(animation => animation.finished));
  }
  const closed = sweep(false);
  return { closed, async reveal() {
    if (signal.aborted) return;
    player.dataset.entering = "opening";
    await sweep(true);
    signal.removeEventListener("abort", clear);
    if (!signal.aborted) clear();
  }};
}

export function bindGamesPage(page) {
  window.__yuimiKisaraInnerCleanup?.();
  const lifecycle = new AbortController();
  const { signal } = lifecycle;
  const choices = Array.from(page.querySelectorAll("[data-event-id]"));
  const features = Array.from(page.querySelectorAll("[data-feature]"));
  const player = page.querySelector(".festival-player");
  const mount = player.querySelector(".festival-mount");
  const back = player.querySelector(".festival-back");
  const desk = page.querySelector(".archive-desk");
  const garden = page.querySelector(".garden");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const tilt = (x, y) => {
    if (!garden.parentElement.hidden) {
      garden.style.setProperty("--look-x", x / 4.5);
      garden.style.setProperty("--look-y", y / 3.5);
      return;
    }
    desk.style.setProperty("--tilt-x", x + "deg");
    desk.style.setProperty("--tilt-y", y + "deg");
  };
  page.addEventListener("pointermove", event => {
    if (event.pointerType !== "mouse" || reduced.matches || player.open || (desk.parentElement.hidden && garden.parentElement.hidden)) return;
    tilt((event.clientX / innerWidth - .5) * 9, (.5 - event.clientY / innerHeight) * 7);
  }, { signal });
  page.addEventListener("pointerleave", () => tilt(0, 0), { signal });
  const key = "yuimi:game-festival:v1";
  let progress = {};
  try {
    const stored = JSON.parse(localStorage.getItem(key));
    if (stored && typeof stored === "object" && !Array.isArray(stored)) {
      if (Array.isArray(stored.romance)) progress.romance = [...new Set(stored.romance.filter(name => typeof name === "string"))].slice(0,7);
      for (const [id, limit] of Object.entries({jump:3, photo:1, beat:100})) {
        const value=stored[id];
        if (Number.isInteger(value) && value >= 0 && value <= limit) progress[id]=value;
      }
    }
  } catch { /* Private browsing can disable storage. */ }
  let session;
  function update() {
    features.forEach(feature => {
      const id = feature.dataset.feature;
      const bar = feature.querySelector("progress");
      const value = id === "romance" ? progress.romance?.length ?? 0 : progress[id] ?? 0;
      bar.value = value;
      const stamps=feature.querySelectorAll(".festival-stamps i");
      stamps.forEach((stamp,index)=>stamp.classList.toggle("earned",bar.value * stamps.length >= (index+1)*bar.max));
      feature.querySelector("output").textContent = id === "beat" ? bar.value + "%" : bar.value + " / " + bar.max;
    });
  }
  function record(id, result) {
    if (id === "romance") progress.romance = [...new Set([...(progress.romance ?? []), result])];
    else progress[id] = Math.max(Number(progress[id]) || 0, result);
    try { localStorage.setItem(key, JSON.stringify(progress)); } catch { /* Session scores still work. */ }
    update();
  }
  function select(id) {
    page.style.setProperty("--slot",String(choices.findIndex(choice=>choice.dataset.eventId===id)));
    for (const choice of choices) choice.setAttribute("aria-pressed", String(choice.dataset.eventId === id));
    for (const feature of features) feature.hidden = feature.dataset.feature !== id;
  }
  function leave() {
    session?.abort();
    session = undefined;
    mount.replaceChildren();
    player.close();
    if (location.hash.startsWith("#kisara-game-investigation")) history.replaceState(history.state, "", location.pathname + location.search);
  }
  async function play(id) {
    session?.abort();
    session = new AbortController();
    const current = session.signal;
    player.dataset.playing = id;
    mount.textContent = "正在读取…";
    player.showModal();
    back.focus();
    if (id === "photo") {
      mount.replaceChildren(page.querySelector("[data-photo-template]").content.cloneNode(true));
      if (!reduced.matches) {
        const shot = desk.querySelector(".print").getBoundingClientRect();
        const center = (shot.left + shot.width / 2) + "px " + (shot.top + shot.height / 2) + "px";
        const push = desk.animate([{ transform: "none", transformOrigin: center }, { transform: "scale(2.6) rotate(3deg)", transformOrigin: center }], {duration:500,easing:"ease-in"});
        current.addEventListener("abort", () => push.cancel(), {once:true});
        player.animate([{opacity:0},{opacity:0,offset:.56},{opacity:1}],500);
      }
      mount.querySelector("[data-game-scene-next]").addEventListener("click", leave, { signal: current });
      mount.addEventListener("kisara:photo-clear", () => record(id, 1), { signal: current });
      return;
    }
    const transition = reduced.matches ? null : entrance(player, id, current);
    try {
      const game = await games[id]();
      await transition?.closed;
      if (!current.aborted) game.start(mount, current, result => record(id, result), progress[id]);
    } catch (error) {
      if (current.aborted) return;
      console.error(error);
      mount.textContent = "加载失败，请返回活动重试。";
    } finally {
      if (transition) {
        await transition.closed;
        await transition.reveal();
        if (!current.aborted) mount.querySelector(".novel-text, .run-result button:not(:disabled), .beat-track .action")?.focus();
      }
    }
  }
  choices.forEach((choice, index) => {
    choice.addEventListener("click", () => select(choice.dataset.eventId), { signal });
    choice.addEventListener("keydown", event => {
      const step = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[event.key];
      if (!step) return;
      event.preventDefault();
      const next = choices[(index + step + choices.length) % choices.length];
      next.focus();
      next.click();
    }, { signal });
  });
  page.querySelectorAll("[data-start]").forEach(button => button.addEventListener("click", () => play(button.dataset.start), { signal }));
  back.addEventListener("click", leave, { signal });
  player.addEventListener("cancel", event => { event.preventDefault(); leave(); }, { signal });
  const cleanup = () => {
    lifecycle.abort();
    session?.abort();
    player.close();
    mount.replaceChildren();
    if (window.__yuimiKisaraInnerCleanup === cleanup) window.__yuimiKisaraInnerCleanup = null;
  };
  window.__yuimiKisaraInnerCleanup = cleanup;
  document.addEventListener("astro:before-swap", cleanup, { once: true, signal });
  function fromHash() {
    if (location.hash.startsWith("#kisara-game-investigation")) {
      select("photo");
      play("photo");
    } else {
      if (player.open) leave();
      select(choices.find(button => "#" + button.dataset.eventId === location.hash)?.dataset.eventId ?? "romance");
    }
  }
  window.addEventListener("hashchange", fromHash, { signal });
  update();
  fromHash();
}
