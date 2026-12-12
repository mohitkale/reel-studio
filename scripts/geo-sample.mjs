// A local alignment target with no third-party pixels. Run from an episode folder.
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const width = 720,
  height = 480;
const pixels = Buffer.alloc(width * height * 3);
for (let y = 0; y < height; y++)
  for (let x = 0; x < width; x++) {
    const k = 3 * (y * width + x);
    const wave = Math.sin(x / 38 + y / 65) * Math.sin(y / 65);
    pixels[k] = x === 240 ? 255 : 24 + 14 * wave;
    pixels[k + 1] = 95 + 55 * wave;
    pixels[k + 2] = 135 + 35 * wave;
  }
const image = await sharp(pixels, { raw: { width, height, channels: 3 } })
  .png()
  .toBuffer();
const file = "media/pacific-grid.png";
mkdirSync("media", { recursive: true });
writeFileSync(file, image, { flag: "wx" });
console.log(
  JSON.stringify(
    {
      file,
      sha256: createHash("sha256").update(image).digest("hex"),
      extent: [165, -30, -150, 0],
      projection: "equirectangular",
      credit: "Reel Studio",
      rights: "Original test pattern",
      kind: "synthetic",
    },
    null,
    2,
  ),
);
