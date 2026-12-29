/**
 * Materialize a reviewable campaign folder. This never renders, fetches or posts.
 * node --import tsx scripts/marketing-plan.ts master.json new-folder [--platform shorts] [--day 2]
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { z } from "zod";
import { compileSeries } from "../src/series/compile";
import { marketingPlan } from "../src/series/marketing";
import { safeBytes } from "../src/library/series-media-slots";
import { checkPromoFiles } from "../src/library/series-promo-media";
import { channels } from "../src/storyboard/marketing";

function main() {
  const { positionals, values } = parseArgs({
    allowPositionals:true,
    options:{ platform:{type:"string"}, day:{type:"string"}, "include-media":{type:"boolean"} },
  });
  if (positionals.length !== 2) throw new Error("Supply the marketing storyboard and a new output folder.");
  const file = path.resolve(positionals[0]!);
  const root = path.dirname(file);
  const out = path.resolve(positionals[1]!);
  const platform = z.enum(channels).optional().parse(values.platform);
  const selected = z.coerce.number().int().min(1).max(30).optional().parse(values.day);
  const input: unknown = JSON.parse(readFileSync(file,"utf8"));
  const first = marketingPlan(input,selected,platform);
  const rows = selected ? [first.cut] : first.days;
  const files = new Map<string,string>();
  const pins = new Map<string,string>();
  const calendar = rows.map(row => {
    const result = row.day === first.cut.day ? first : marketingPlan(input,row.day,platform);
    const { episode, warnings } = compileSeries(result.storyboard);
    for (const clip of episode.promo?.clips ?? []) {
      if (!clip.fallback) pins.set(clip.file,clip.sha256);
    }
    if (pins.size && !values["include-media"])
      throw new Error("This plan uses local footage. Use --include-media to copy approved assets once.");
    if (row.day === first.cut.day) checkPromoFiles(episode,root);
    const name = "day-" + String(row.day).padStart(2,"0") + ".json";
    files.set(name,JSON.stringify(result.storyboard,null,2) + "\n");
    return { ...row, file:name, posts:result.posts, review:result.inspiration, warnings };
  });
  files.set("calendar.json",JSON.stringify({ calendar, insights:first.insights },null,2) + "\n");
  mkdirSync(path.dirname(out), { recursive:true });
  mkdirSync(out);
  if (pins.size) mkdirSync(path.join(out,"media"));
  for (const [name,hash] of pins) {
    const bytes = safeBytes(root,name,"/pack/promo/clips");
    if (!bytes || createHash("sha256").update(bytes).digest("hex") !== hash)
      throw new Error("Approved footage changed. Inspect and approve the new source first.");
    writeFileSync(path.join(out,name),bytes,{flag:"wx"});
  }
  for (const [name,content] of files) writeFileSync(path.join(out,name),content,{flag:"wx"});
  console.log(`Wrote ${calendar.length} editable cuts and calendar.json in ${out}. No videos rendered or posts scheduled.`);
}

try { main(); } catch (error) {
  console.error(error instanceof Error ? error.message : "Unable to prepare this campaign.");
  process.exitCode = 1;
}
