import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const [sourcePath, outputPath] = process.argv.slice(2);
if (!sourcePath) throw new Error("Usage: node scripts/prepare-kisara-game-opening.mjs COVER_JPG [OUTPUT_WEBP]");
const output = outputPath ?? fileURLToPath(new URL("../public/themes/kisara/assets/game-opening-atlas.webp", import.meta.url));
if (resolve(sourcePath) === resolve(output)) throw new Error("The output must not overwrite the source cover");

const cover = await readFile(sourcePath);
if (createHash("sha256").update(cover).digest("hex") !== "e98826f1252140d70783470ca43146428299ad5ca95d63a922a6199f3db43db6") {
  throw new Error("These hand-cut masks are registered to the supplied Engage Kiss volume 1 cover.");
}
const layout = JSON.parse(await readFile(new URL("../src/themes/kisara/data/game-opening-atlas.json", import.meta.url), "utf8"));
const { data: pixels, info } = await sharp(cover).removeAlpha().toColourspace("srgb").raw().toBuffer({ resolveWithObject: true });
const { width, height, channels } = info;
if (width !== 1000 || height !== 1422 || channels !== 3) throw new Error("Unexpected source geometry");

// Remove the lettering over the crown without tracing or redrawing the original face.
const ink = new Uint8Array(width * height);
const repair = new Set();
const captions = [[623, 38, 673, 57], [624, 58, 773, 89], [624, 101, 670, 119], [623, 121, 721, 150]];
const insideHair = (x, y) => x < Math.min(773, 746 + (y - 37) * .48);
for (const [left, top, right, bottom] of captions) {
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      if (!insideHair(x, y)) continue;
      const pos = y * width + x;
      const i = pos * channels;
      const luminance = .2126 * pixels[i] + .7152 * pixels[i + 1] + .0722 * pixels[i + 2];
      if (luminance < 172) {
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            if (dx * dx + dy * dy > 5 || !insideHair(x + dx, y + dy)) continue;
            const target = pos + dy * width + dx;
            ink[target] = 1;
            repair.add(target);
          }
        }
      }
    }
  }
}
for (const pos of repair) {
  const x = pos % width;
  const y = Math.floor(pos / width);
  const samples = [];
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1]]) {
    for (let step = 1; step < 33; step++) {
      const px = x + dx * step;
      const py = y + dy * step;
      const next = py * width + px;
      if (!insideHair(px + 2, py) || ink[next]) continue;
      const i = next * channels;
      if (pixels[i] + pixels[i + 1] + pixels[i + 2] < 600) continue;
      samples.push([i, 1 / (Math.hypot(dx, dy) * (step + 2))]);
      break;
    }
  }
  const weights = samples.reduce((sum, [, weight]) => sum + weight, 0);
  if (weights > 0) {
    for (let c = 0; c < channels; c++) {
      pixels[pos * channels + c] = Math.round(samples.reduce((sum, [i, weight]) => sum + pixels[i + c] * weight, 0) / weights);
    }
  }
}

const silhouettes = {
  figure: "M355-2H708C745 13 768 49 773 95c10 69-3 132-13 202l-10 91c-33 2-64 16-88 34l-15 8-37-3-60-9-18-5c-9 4-18 12-24 24-6 9-10 15-17 12-6-2-11-9-14-15 7-12 9-23 4-40-5-10-12-17-19-22-5-3-13 1-21 3l-23 6-47 10-65 5-22 7-6-13 4-55 4-51c6-77 9-129 24-175 13-37 27-69 45-114Z M333 502c26 15 59 25 89 24 33-2 49-12 51-19l6 3c24 15 29 25 40 44l31 8-15 12H381c-24-17-35-43-48-72Z",
  "left-hand": "M235 350l17-15 25-10 21 14 19 21 7 19 2 19 46-1 41-7 38-13c5-3 9 2 13 7l11 13c5 6 6 14 1 22l-9 15 3 13c2 8 2 15-2 23l-6 10 11 17c3 7 2 12-6 17-16 10-45 14-75 12-43-2-76-14-105-37l-14 11-33-16Z",
  "right-hand": "M498 457l21-32c5-8 11-10 22-6l20 9 45 2 41 6 48 15 19-3 41 4c18 18 31 44 41 68l16 37c-7 12-14 17-25 23l-26 3-41-3-29 1-18-11-17-26-6-18c-26 17-55 29-85 33l-28-1c-13-2-19-7-21-17l-11-40-5-17c-12-4-23-13-23-27Z",
};
const leftWrist = `<linearGradient id="wrist" x1="0" x2="1" y1="0" y2="0"><stop stop-color="white" stop-opacity="0"/><stop offset=".16" stop-color="white"/></linearGradient>`;
const rightWrist = `<linearGradient id="wrist" x1="0" x2="1" y1="0" y2="0"><stop offset=".85" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient>`;
const sourceImage = () => sharp(pixels, { raw: info });
const svg = (box, content) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${box.width}" height="${box.height}" viewBox="${box.left} ${box.top} ${box.width} ${box.height}">${content}</svg>`);

// The cutout needs a little continuity where the source fists covered the jaw and collar.
const backing = `
  <defs>
    <linearGradient id="jaw" x1="0" y1="0" x2=".38" y2="1"><stop stop-color="#fff7e6"/><stop offset=".78" stop-color="#fff4e0"/><stop offset="1" stop-color="#f7dfc8"/></linearGradient>
    <linearGradient id="neck" x1="0" y1="0" x2=".27" y2="1"><stop stop-color="#e7b29d"/><stop offset=".55" stop-color="#f3d1bc"/><stop offset="1" stop-color="#fff8e7"/></linearGradient>
    <linearGradient id="cloth" x1="0" y1="0" x2=".64" y2="1"><stop stop-color="#66526d"/><stop offset=".61" stop-color="#ad93a7"/><stop offset="1" stop-color="#d2bcc2"/></linearGradient>
    <linearGradient id="cut" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="522" y2="574"><stop stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient>
    <mask id="cutout-tail"><rect x="299" y="312" width="452" height="211" fill="white"/><rect x="299" y="522" width="452" height="52" fill="url(#cut)"/></mask>
  </defs>
  <g mask="url(#cutout-tail)" stroke-linejoin="round">
    <path d="M360 408c32 0 68 26 107 41 37 16 71 10 104-4 41-18 77-35 110-32 25 2 45 26 51 48l8 113H308c10-58 23-142 52-166Z" fill="url(#cloth)"/>
    <path d="M445 418c37 24 58 34 95 18l55-20c-4 41 13 60 39 74-31 44-80 78-122 96-57-27-96-58-124-88 40-17 60-42 57-80Z" fill="url(#neck)"/>
    <path d="M454 449c23 15 39 22 62 22 30-6 57-20 74-33-11 26-40 51-74 57-26 0-47-13-62-46Z" fill="#ba7980" opacity=".29"/>
    <path d="M348 468c30 50 97 103 154 125l23-8c-69-27-121-75-147-131Zm297 8c-25 43-71 84-125 112l31 6c51-27 94-71 114-110Z" fill="#fcf2e0" stroke="#664c5e" stroke-width="2.5"/>
    <path d="M378 315c-4 30 1 64 20 92 23 34 60 52 105 53 46-2 105-32 130-63 17-20 18-55 18-71l-30-17-52 15-49 8-58-7-40-12Z" fill="url(#jaw)" stroke="#a56a62" stroke-width="1.75"/>
    <path d="M408 406c9 12 31 22 44 25m103 10c19-7 38-17 49-30" fill="none" stroke="#dc9b8d" stroke-width="1.2" opacity=".64"/>
  </g>`;

const layers = [];
for (const [name, { source: [left, top, w, h], atlas: [x, y] }] of Object.entries(layout.sprites)) {
  const box = { left, top, width: w, height: h };
  let image = sourceImage().extract(box);
  if (silhouettes[name]) {
    const wrist = name === "left-hand" ? leftWrist : name === "right-hand" ? rightWrist : "";
    image = image.ensureAlpha().composite([{ input: svg(box, `<defs>${wrist}</defs><path d="${silhouettes[name]}" fill="${wrist ? "url(#wrist)" : "white"}"/>`), blend: "dest-in" }]);
  }
  let input = await image.png().toBuffer();
  if (name === "figure") input = await sharp(svg(box, backing)).composite([{ input }]).png().toBuffer();
  layers.push({ input, left: x, top: y });
}

const atlas = await sharp({ create: { width: layout.width, height: layout.height, channels: 4, background: "#00000000" } })
  .composite(layers).webp({ quality: 94, alphaQuality: 100, smartSubsample: true, effort: 6 }).toFile(output);
console.log(`Kisara Game opening atlas: ${atlas.width}x${atlas.height}, ${atlas.size} bytes`);
