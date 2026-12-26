import { memoryTimeline } from "./gateStory.ts";

// Two opening shots, four quick inserts, then a brief hold before rupture.
export const gateAutoplayShotDurations = [320, 400, 240, 240, 260, 260, 380, 440, 360] as const;
export const gateAutoplayDuration = gateAutoplayShotDurations.reduce((total, duration) => total + duration, 0);

export function advanceGateAutoplay(progress: number, elapsed: number) {
  let next = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  // Keep pace at 15 Hz without skipping a whole shot after a stall.
  let remaining = Math.max(0, Math.min(100, Number.isFinite(elapsed) ? elapsed : 0));
  for (let index = 0; index < memoryTimeline.length && remaining > 0; index++) {
    const start = index === 0 ? 0 : memoryTimeline[index].start;
    const end = memoryTimeline[index].leaveStart;
    if (next >= end) continue;
    const rate = (end - start) / gateAutoplayShotDurations[index];
    const used = Math.min(remaining, (end - next) / rate);
    next = Math.min(end, next + used * rate);
    remaining -= used;
  }
  return next;
}
