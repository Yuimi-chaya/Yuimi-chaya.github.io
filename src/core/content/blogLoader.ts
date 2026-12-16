import { readdir } from "node:fs/promises";
import { relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import type { Loader, LoaderContext } from "astro/loaders";

const markdown = /\.mdx?$/;
const portable = (path: string) => path.split(sep).join("/");

// A watcher event is a hint. Only a successful scan may retire a published entry.
export async function syncBlog(loader: Loader, context: LoaderContext, directory: string, current = () => true) {
  const { store, config } = context;
  const root = fileURLToPath(config.root);
  const files = await readdir(directory, { recursive: true, withFileTypes: true });
  const expected = new Set(files
    .filter(file => file.isFile() && markdown.test(file.name))
    .map(file => portable(relative(root, resolve(file.parentPath, file.name))))
    .filter(path => !path.split("/").some(part => part.startsWith("."))));
  if (!expected.size) throw new Error(`No blog sources found in ${directory}. Check the content directory before syncing.`);
  const pending = new Map(store.entries());
  const changed = new Set<string>();
  await loader.load({
    ...context,
    watcher: undefined,
    store: {
      ...store,
      set(entry) {
        pending.set(entry.id, entry);
        changed.add(entry.id);
        return true;
      },
      delete(id) { pending.delete(id); }
    }
  });
  if (!current()) return;
  for (const entry of pending.values()) {
    if (!entry.filePath || !expected.delete(portable(entry.filePath))) {
      throw new Error(`Unexpected blog entry: ${entry.id}`);
    }
  }
  if (expected.size) throw new Error(`Incomplete blog scan: ${[...expected].join(", ")}`);
  for (const id of changed) store.set(pending.get(id)!);
  for (const id of store.keys()) if (!pending.has(id)) store.delete(id);
}

export function blogLoader(loader: Loader, base: string): Loader {
  return {
    name: "yuimi-blog",
    async load(context) {
      const directory = fileURLToPath(new URL(base, context.config.root));
      const { watcher, logger } = context;
      if (!watcher) return syncBlog(loader, context, directory);
      const active = () => watcher.listeners("all").includes(onEvent);

      let revision = 0;
      let timer: ReturnType<typeof setTimeout>;
      let queue = Promise.resolve();
      function schedule(retry: boolean) {
        clearTimeout(timer);
        const version = ++revision;
        const current = () => version === revision && active();
        timer = setTimeout(() => {
          queue = queue.then(async () => {
            if (current()) await syncBlog(loader, context, directory, current);
          }).catch(error => {
            logger.error(error instanceof Error ? error.message : String(error));
            if (retry && current()) schedule(false);
          });
        }, retry ? 200 : 1000);
      }
      function onEvent(event: string, path: string) {
        const name = relative(directory, path);
        if (name.startsWith("..") || !["add", "change", "unlink", "addDir", "unlinkDir"].includes(event)) return;
        if (event.endsWith("Dir") || markdown.test(name)) schedule(true);
      }
      watcher.on("all", onEvent);
      watcher.add(directory);
      queue = syncBlog(loader, context, directory);
      await queue;
    }
  };
}
