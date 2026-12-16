import { stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

type CoverEntry = {
  id: string;
  data: {
    cover?: string | null;
  };
};

export type KisaraCoverPresentation = {
  fit: "portrait" | "crop";
  width: number;
  height: number;
  position: string;
};

const coverFocus: Record<string, string> = {
  "/blog-covers/cover-08.webp": "50% 30%"
};

const dimensions = new Map<string, { version: string; result: Promise<sharp.Metadata> }>();

async function readDimensions(source: string) {
  const file = await stat(source);
  const version = `${file.mtimeMs}/${file.size}/${file.ino}`;
  const cached = dimensions.get(source);
  if (cached?.version === version) return cached.result;
  const result = sharp(source).metadata();
  dimensions.set(source, { version, result });
  try {
    return await result;
  } catch (error) {
    if (dimensions.get(source)?.result === result) dimensions.delete(source);
    throw error;
  }
}

export const getKisaraCoverPresentation = async (posts: readonly CoverEntry[]) =>
  new Map<string, KisaraCoverPresentation>(await Promise.all(posts.map(async (post) => {
    const cover = post.data.cover;
    const fallback: KisaraCoverPresentation = {
      fit: "portrait",
      width: 700,
      height: 990,
      position: coverFocus[cover ?? ""] ?? "50% 32%"
    };
    if (!cover?.startsWith("/")) return [post.id, fallback] as const;

    const sourcePath = path.join(process.cwd(), "public", cover.replace(/^\/+/, ""));

    try {
      const metadata = await readDimensions(sourcePath);
      const width = metadata.width ?? fallback.width;
      const height = metadata.height ?? fallback.height;
      const sourceAspectRatio = width / Math.max(1, height);
      const fit = sourceAspectRatio >= 0.85 ? "crop" : "portrait";
      return [post.id, {
        fit,
        width,
        height,
        position: coverFocus[cover] ?? "50% 32%"
      }] as const;
    } catch {
      return [post.id, fallback] as const;
    }
  })));
