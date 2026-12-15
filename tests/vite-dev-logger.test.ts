import assert from "node:assert/strict";
import test from "node:test";
import { viteDevLogger } from "../scripts/vite-dev-logger.mjs";

test("Vite watcher rejections reach Astro as strings with the original stack", () => {
  const messages: string[] = [];
  const logger = {
    error(message: string) {
      if (!message.includes("Pre-transform error:")) messages.push(message);
    }
  };
  viteDevLogger.configureServer({ config: { logger } });
  const failure = new Error("watchChange failed");
  const report = logger.error as (reason: unknown) => void;
  report(failure);
  report({ code: "ENOENT" });
  report("Pre-transform error: ignored by Astro");
  assert.equal(messages.length, 2);
  assert.ok(messages[0].includes(failure.stack!));
  assert.match(messages[1], /ENOENT/);
});
