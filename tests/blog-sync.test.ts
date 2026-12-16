import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { setTimeout as wait } from "node:timers/promises";
import { glob, type LoaderContext } from "astro/loaders";
import { blogLoader, syncBlog } from "../src/core/content/blogLoader.ts";

const base = "./src/content/blog";
const directory = resolve(base);
function fixture() {
  const entries = new Map();
  const watcher = Object.assign(new EventEmitter(), { add() {} });
  const context = {
    config: { root: pathToFileURL(resolve(".") + "/"), srcDir: pathToFileURL(resolve("src") + "/") },
    store: {
      entries: () => [...entries], keys: () => [...entries.keys()],
      get: (id: string) => entries.get(id), delete: (id: string) => entries.delete(id),
      set: (entry: {id: string}) => { entries.set(entry.id, entry); return true; }
    },
    watcher, logger: console,
    generateDigest: (value: string) => value,
    entryTypes: new Map([".md",".mdx"].map(ext => [ext, {
      getEntryInfo: () => ({ data: {}, body: "" })
    }])),
    parseData: async () => ({})
  } as unknown as LoaderContext;
  return { entries, watcher, context, loader: glob({ pattern: "**/*.{md,mdx}", base }) };
}

test("a burst of false unlink events cannot erase existing blog entries", async () => {
  const { entries, watcher, context, loader } = fixture();
  let scans = 0;
  await blogLoader({ name: "test", async load(ctx) { scans++; await loader.load(ctx); } }, base).load(context);
  const published = [...entries.keys()];
  assert.ok(published.length);
  for (const entry of entries.values()) watcher.emit("all", "unlink", resolve(entry.filePath));
  await wait(500);
  assert.equal(scans, 2);
  assert.deepEqual([...entries.keys()], published);
});

test("incomplete scans are rejected and confirmed removals are reconciled", async () => {
  const { entries, context, loader } = fixture();
  await syncBlog(loader, context, directory);
  const snapshot = [...entries];
  await assert.rejects(syncBlog({ name: "broken", async load({store}) {
    for (const id of store.keys()) store.delete(id);
  } }, context, directory), /Incomplete blog scan/);
  assert.deepEqual([...entries], snapshot);
  entries.set("obsolete", { filePath: "src/content/blog/obsolete.md" });
  await syncBlog(loader, context, directory, () => false);
  assert.ok(entries.has("obsolete"));
  await syncBlog(loader, context, directory);
  assert.deepEqual([...entries], snapshot);
});
