import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";

const readSource = (relativePath: string) => readFileSync(
  fileURLToPath(new URL(`../${relativePath}`, import.meta.url)),
  "utf8"
);

const profileSource = readSource("src/core/PerformanceProfile.astro");
const kisaraThemeSource = readSource("src/themes/kisara/styles/theme.css");
const fuyukawaThemeSource = readSource("src/themes/fuyukawa-kagari/styles/theme.css");
const blankThemeSource = readSource("src/themes/blank/styles/theme.css");
const homeSource = readSource("src/themes/kisara/styles/home.css");
const gamesSource = readSource("src/themes/kisara/styles/games.css");
const packageSource = readSource("package.json");
const budgetSource = readSource("scripts/check-performance-budgets.mjs");

test("shared performance profile publishes document visibility", () => {
  assert.match(profileSource, /root\.dataset\.yuimiVisibility = document\.visibilityState/);
  assert.match(profileSource, /document\.addEventListener\("visibilitychange", applyVisibility/);
});

test("all themes pause CSS animation work while the document is hidden", () => {
  for (const source of [kisaraThemeSource, fuyukawaThemeSource, blankThemeSource]) {
    assert.match(source, /html\[data-yuimi-visibility="hidden"\][^]*animation-play-state: paused !important/);
  }
});

test("lite mode removes only persistent decorative motion", () => {
  assert.doesNotMatch(kisaraThemeSource, /kisara-footer-wave/);
  assert.match(homeSource, /data-yuimi-performance="lite"\] \.kisara-ambient-particles[^]*display: none/);
  assert.match(homeSource, /data-yuimi-performance="lite"\] \.kisara-event-reward-burst::before[^]*animation: none !important/);
  assert.doesNotMatch(gamesSource, /kisara-arcade-hex-spin|kisara-arcade-arrival|kisara-game-scan-in/);
  assert.match(gamesSource, /prefers-reduced-motion: reduce[^]*\.kisara-arcade-loader i \{ animation: none/);
  assert.match(fuyukawaThemeSource, /data-yuimi-performance="lite"\] \.sakura-rain span[^]*\.console-meter span[^]*animation: none !important/);
});

test("production build enforces route, CSS, bundle, and deferred-media budgets", () => {
  const scripts = JSON.parse(packageSource).scripts;
  assert.equal(scripts.build, "npm run generate:assets && npm run prepare:covers && astro build && npm run prune:media && npm run check:modules && npm run check:performance");
  assert.equal(scripts["check:modules"], "node --experimental-vm-modules scripts/check-built-modules.mjs");
  assert.equal(scripts["check:performance"], "node scripts/check-performance-budgets.mjs");
  assert.match(budgetSource, /Kisara Home HTML/);
  assert.match(budgetSource, /Kisara Home CSS/);
  assert.match(budgetSource, /Kisara shared layout runtime/);
  assert.match(budgetSource, /Fuyukawa Works page and details runtime/);
  assert.match(budgetSource, /Kisara stage loader/);
  assert.match(budgetSource, /Kisara deferred stage runtime/);
  assert.match(budgetSource, /Kisara complete story images/);
  assert.match(budgetSource, /Kisara first two story images/);
  assert.match(budgetSource, /data-src=/);
  assert.match(budgetSource, /regressed to an eager source request/);
  assert.match(budgetSource, /Kisara Home 002 video lost its deferred loading contract/);
});
