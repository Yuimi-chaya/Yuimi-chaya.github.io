const ease = "cubic-bezier(.23, 1, .32, 1)";

export function bindWorksBoard(root, cards, compact, motion) {
  const records = cards.flatMap(card => {
    const details = card.querySelector("[data-works-case]");
    const summary = details?.querySelector("summary");
    const panel = details?.querySelector("[data-works-case-panel]");
    const body = panel?.querySelector("[data-works-case-body]");
    return summary && panel && body ? [{ card, details, summary, panel, body, close: body.querySelector("[data-works-close]") }] : [];
  });
  if (!records.length) return { reset() {}, cleanup() {} };
  const lifecycle = new AbortController();
  const options = { signal: lifecycle.signal };
  const reflowNodes = [...records.map(record => record.card), ...root.querySelectorAll("[data-works-pagination], .kisara-index-feature")];
  const pointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  const moves = new Set();
  let current = records.find(record => record.details.open && !record.card.hidden) ?? null;
  let wanted = current;
  let panelMotion = null;
  let peek = null;

  const canAnimate = () => !document.hidden && !motion.matches;
  const setPeek = (record) => {
    if (record === peek) return;
    peek?.card.removeAttribute("data-works-peek");
    peek = record;
    peek?.card.setAttribute("data-works-peek", "");
  };
  const stopMoves = () => {
    moves.forEach(animation => animation.cancel());
    moves.clear();
  };
  const syncLead = () => {
    records.forEach(({ card }) => card.removeAttribute("data-works-row-lead"));
    if (compact.matches || !current) return;
    const visible = records.filter(({ card }) => !card.hidden);
    const index = visible.indexOf(current);
    // Give the unmatched left card a complete row when its right peer opens.
    if (index > 0 && index % 2 === 1) visible[index - 1].card.setAttribute("data-works-row-lead", "");
  };

  const changeLayout = (mutate, animate) => {
    const nodes = animate && canAnimate() ? reflowNodes.filter(node => !node.hidden && node.animate) : [];
    const start = nodes.map(node => node.getBoundingClientRect());
    stopMoves();
    mutate();
    const end = nodes.map(node => node.getBoundingClientRect());
    nodes.forEach((node, index) => {
      if (!node.offsetWidth || !end[index].width) return;
      const scale = end[index].width / node.offsetWidth;
      const x = (start[index].left - end[index].left) / scale;
      const y = (start[index].top - end[index].top) / scale;
      const edge = Math.max(0, (end[index].width - start[index].width) / scale);
      if (Math.abs(x) < 1 && Math.abs(y) < 1 && edge < 1) return;
      const first = { transform: `translate(${x}px, ${y}px)` };
      const last = { transform: "none" };
      if (edge > 1 && records.some(record => record.card === node)) {
        first.clipPath = `inset(-3px ${edge}px -3px -3px)`;
        last.clipPath = "inset(-3px)";
      }
      const animation = node.animate([first, last], { duration: 240, easing: ease });
      moves.add(animation);
      const release = () => moves.delete(animation);
      animation.finished.then(release, release);
    });
  };

  const stopPanel = () => {
    const old = panelMotion;
    panelMotion = null;
    old?.cancel();
  };
  const setRecord = (record, open) => {
    if (!open && record.panel.contains(document.activeElement)) record.summary.focus({ preventScroll: true });
    record.details.open = open;
    record.details.removeAttribute("data-works-closing");
    record.summary.setAttribute("aria-expanded", String(open));
    record.panel.inert = !open;
    record.panel.style.removeProperty("height");
  };
  const animateHeight = (record, from, to, complete) => {
    stopPanel();
    record.panel.style.height = `${to}px`;
    if (!canAnimate() || !record.panel.animate || Math.abs(from - to) < 1) { complete(); return; }
    const animation = record.panel.animate([
      { height: `${from}px` }, { height: `${to}px` },
    ], { duration: to < from ? 200 : 240, easing: ease });
    panelMotion = animation;
    const finish = () => {
      if (panelMotion !== animation || lifecycle.signal.aborted) return;
      panelMotion = null;
      complete();
    };
    animation.finished.then(finish, finish);
  };
  const openFrom = (record, height) => {
    record.details.removeAttribute("data-works-closing");
    record.summary.setAttribute("aria-expanded", "true");
    record.panel.inert = false;
    animateHeight(record, height, record.body.offsetHeight, () => record.panel.style.removeProperty("height"));
  };
  const commit = (animate) => {
    stopPanel();
    const target = wanted?.card.hidden ? null : wanted;
    changeLayout(() => {
      if (current && current !== target) setRecord(current, false);
      current = target;
      if (current) {
        setRecord(current, true);
        // Measure the change in grid placement separately from the panel's growing height.
        if (animate) current.panel.style.height = "0px";
      }
      syncLead();
    }, animate);
    if (current && animate) openFrom(current, 0);
  };
  const request = (record, animate) => {
    wanted = record;
    if (!animate || !canAnimate()) { commit(false); return; }
    if (!current) { commit(true); return; }
    const closing = current.details.hasAttribute("data-works-closing");
    if (closing && wanted !== current) return;
    const height = current.panel.offsetHeight;
    if (wanted === current) {
      if (closing) openFrom(current, height);
      return;
    }
    if (current.panel.contains(document.activeElement)) current.summary.focus({ preventScroll: true });
    current.summary.setAttribute("aria-expanded", "false");
    current.details.setAttribute("data-works-closing", "");
    current.panel.inert = true;
    animateHeight(current, height, 0, () => commit(true));
  };
  const reset = () => {
    setPeek(null);
    wanted = null;
    commit(false);
  };

  records.forEach(record => {
    const { card, details, summary, close } = record;
    setRecord(record, record === current);
    if (close) {
      close.hidden = false;
      close.addEventListener("click", event => {
        summary.focus({ preventScroll: true });
        summary.scrollIntoView({ block: "nearest", behavior: "instant" });
        request(null, event.detail !== 0);
      }, options);
    }
    summary.addEventListener("click", event => {
      if (event.defaultPrevented) return;
      event.preventDefault();
      request(wanted === record ? null : record, event.detail !== 0);
    }, options);
    details.addEventListener("toggle", () => {
      if (card.hidden && details.open) setRecord(record, false);
      const open = records.find(item => item.details.open && !item.card.hidden) ?? null;
      if (open !== current) {
        wanted = open;
        commit(false);
      }
    }, options);
    card.addEventListener("pointerenter", event => {
      if (pointer.matches && event.pointerType === "mouse") setPeek(record);
    }, options);
    card.addEventListener("pointerleave", () => { if (peek === record) setPeek(null); }, options);
  });
  syncLead();
  pointer.addEventListener("change", () => setPeek(null), options);
  const settleMotion = () => {
    if (!canAnimate()) commit(false);
  };
  document.addEventListener("visibilitychange", settleMotion, options);
  motion.addEventListener("change", settleMotion, options);
  window.addEventListener("resize", () => {
    if (moves.size || panelMotion) commit(false);
  }, { ...options, passive: true });

  return {
    reset,
    cleanup() {
      lifecycle.abort();
      commit(false);
      setPeek(null);
      records.forEach(({ card, summary, panel, close }) => {
        card.removeAttribute("data-works-row-lead");
        summary.removeAttribute("aria-expanded");
        panel.inert = false;
        if (close) close.hidden = true;
      });
    },
  };
}
