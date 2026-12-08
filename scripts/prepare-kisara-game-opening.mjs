import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const [coverPath, sheetPath, outputPath] = process.argv.slice(2);
if (!coverPath || !sheetPath) throw new Error("Usage: node scripts/prepare-kisara-game-opening.mjs COVER_JPG GENERATED_PNG [OUTPUT_WEBP]");
const output = outputPath ?? fileURLToPath(new URL("../public/themes/kisara/assets/game-opening-atlas.webp", import.meta.url));
if ([coverPath, sheetPath].some(path => resolve(path) === resolve(output))) throw new Error("The output must not overwrite either input");

const [cover, sheet] = await Promise.all([readFile(coverPath), readFile(sheetPath)]);
const sha256 = input => createHash("sha256").update(input).digest("hex");
if (sha256(cover) !== "e98826f1252140d70783470ca43146428299ad5ca95d63a922a6199f3db43db6"
  || sha256(sheet) !== "54b905f48b7253627f3fe1dba1ccdf790c49949027bf2f1dd5f93c18ee1258a3") {
  throw new Error("The registered crop rectangles require the reference cover and the selected transparent character sheet.");
}
const layout = JSON.parse(await readFile(new URL("../src/themes/kisara/data/game-opening-atlas.json", import.meta.url), "utf8"));
const { width, height, hasAlpha } = await sharp(sheet).metadata();
if (width !== 1672 || height !== 941 || !hasAlpha) throw new Error("The character sheet must be the 1672x941 transparent PNG.");

const layers = [];
for (const [name, { source: [left, top, w, h], atlas: [x, y, textureWidth, textureHeight], placement }] of Object.entries(layout.sprites)) {
  const box = { left, top, width: w, height: h };
  // Only the figure and the two foreground hands use the generated sheet.
  const sprite = sharp(placement ? sheet : cover).extract(box)
    .resize(textureWidth, textureHeight, { fit: "fill" });
  // Clean almost-opaque and almost-transparent noise without hardening the outlines.
  if (placement) sprite.linear([1, 1, 1, 255 / 240], [0, 0, 0, -5 * 255 / 240]);
  if (name.endsWith("-hand")) {
    // Tuck the clipped outer sleeve into its paper instead of showing a floating cut edge.
    const ends = name === "left-hand" ? 'x1="0%" x2="100%"' : 'x1="100%" x2="0%"';
    const sleeveMask = Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${textureWidth}" height="${textureHeight}">
        <defs><linearGradient id="sleeve" ${ends}><stop offset=".03" stop-opacity="0"/><stop offset=".21"/></linearGradient></defs>
        <rect width="100%" height="100%" fill="url(#sleeve)"/>
      </svg>`
    );
    sprite.composite([{ input: sleeveMask, blend: "dest-in" }]);
  }
  const input = await sprite.png().toBuffer();
  layers.push({ input, left: x, top: y });
}

const atlas = await sharp({ create: { width: layout.width, height: layout.height, channels: 4, background: "#00000000" } })
  .composite(layers).webp({ quality: 89, alphaQuality: 100, smartSubsample: true, effort: 6 }).toFile(output);
console.log(`Kisara Game opening atlas: ${atlas.width}x${atlas.height}, ${atlas.size} bytes`);
