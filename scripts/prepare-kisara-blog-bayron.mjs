import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import sharp from "sharp";

const sourcePath = process.argv[2];
if (!sourcePath) throw new Error("Pass the original 1900x828 Bayron City plate");
const source = await readFile(resolve(sourcePath));
const plate = sharp(source);
const { width, height } = await plate.metadata();
if (width !== 1900 || height !== 828) throw new Error("Window positions require the original plate geometry");

const destination = new URL("../public/themes/kisara/assets/blog/", import.meta.url);
const { data, info } = await plate.clone().removeAlpha().raw().toBuffer({ resolveWithObject: true });
const outputWidth = 1600;
const outputHeight = 697;

// Sample the existing window pixels in small groups, in source-image coordinates.
const windows = [
  [[674, 450, 706, 475], [1068, 238, 1106, 261], [1132, 176, 1144, 222], [1208, 470, 1240, 499], [1491, 414, 1516, 445], [1572, 423, 1607, 455], [1729, 429, 1751, 450]],
  [[566, 455, 584, 479], [959, 400, 977, 425], [1077, 330, 1112, 364], [1127, 279, 1149, 310], [1170, 518, 1196, 547], [1541, 364, 1574, 400], [1818, 383, 1851, 415]]
];

async function save(name, bytes) {
  const target = new URL(name, destination);
  try {
    await writeFile(target, bytes, { flag: "wx" });
  } catch (error) {
    if (error.code !== "EEXIST" || !(await readFile(target)).equals(bytes)) throw error;
  }
  console.log(`${name}: ${bytes.length} bytes`);
}

await save("bayron-skyline.webp", await plate.clone().resize(outputWidth, outputHeight, { fit: "fill" })
  .webp({ quality: 83, effort: 5 }).toBuffer());

for (const [group, boxes] of windows.entries()) {
  const lights = Buffer.alloc(width * height * 4);
  for (const [left, top, right, bottom] of boxes) {
    for (let y = top; y < bottom; y++) {
      for (let x = left; x < right; x++) {
        const pixel = y * width + x;
        const i = pixel * info.channels;
        const [r, g, b] = data.subarray(i, i + 3);
        const luma = .2126 * r + .7152 * g + .0722 * b;
        if (luma < 74) continue;
        const j = pixel * 4;
        lights[j] = Math.min(255, r + 48);
        lights[j + 1] = Math.min(255, g + 55);
        lights[j + 2] = Math.min(255, b + 65);
        lights[j + 3] = Math.min(240, Math.round((luma - 74) * 2.7));
      }
    }
  }
  await save(`bayron-windows-${group + 1}.webp`, await sharp(lights, { raw: { width, height, channels: 4 } })
    .resize(outputWidth, outputHeight, { fit: "fill" }).webp({ lossless: true }).toBuffer());
}

console.log(`source SHA256 ${createHash("sha256").update(source).digest("hex")}`);
