import { defineCollection, z } from "astro:content";
import { glob } from "astro/loaders";
import { blogLoader } from "./core/content/blogLoader";

const base = "./src/content/blog";

const blog = defineCollection({
  loader: blogLoader(glob({ pattern: "**/*.{md,mdx}", base }), base),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    seoTitle: z.string().optional(),
    seoDescription: z.string().optional(),
    seoKeywords: z.array(z.string()).default([]),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    cover: z.string().optional(),
    tags: z.array(z.string()).default([]),
    category: z.enum(["tech", "anime", "life"]).default("tech"),
    draft: z.boolean().default(false)
  })
});

export const collections = { blog };
