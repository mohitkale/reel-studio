import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { captureSite } from "../src/production/site-capture";
import { siteStoryboard, type SiteSnapshot } from "../src/series/site-promo";

async function save(folder: string, snapshot: SiteSnapshot) {
  const portrait = siteStoryboard(snapshot, "9:16");
  const landscape = siteStoryboard(snapshot, "16:9");
  await mkdir(path.dirname(folder), { recursive: true });
  await mkdir(folder, { mode: 0o700 });
  const json = (name: string, data: unknown) =>
    writeFile(path.join(folder, name), JSON.stringify(data, null, 2) + "\n", { flag: "wx", mode: 0o600 });
  await json("site.json", snapshot);
  await mkdir(path.join(folder, "media"));
  for (const [name, image] of Object.entries(snapshot.images)) {
    if (image) await writeFile(path.join(folder, "media", name + ".jpg"),
      Buffer.from(image.split(",")[1]!, "base64"), { flag: "wx", mode: 0o600 });
  }
  for (const [cut, board] of [["portrait", portrait], ["landscape", landscape]] as const) {
    await mkdir(path.join(folder, cut));
    await json(cut + "/storyboard.json", board);
  }
  console.log("Review the untrusted page quotes in site.json and pictures in media/.");
  console.log("Drafts only. Use preview on portrait/storyboard.json and landscape/storyboard.json after review.");
}

async function main() {
  const [input, folder, permission, typedLocalUrl] = process.argv.slice(2);
  if (!input || !folder || permission !== "yes")
    throw new Error("Confirm that you own the page or have permission to promote it.");
  const snapshot = await captureSite(input, typedLocalUrl);
  await save(path.resolve(folder), snapshot);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Website capture failed.");
  process.exitCode = 1;
});
