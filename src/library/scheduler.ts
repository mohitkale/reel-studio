import type { PlannedPost } from "@/lib/post-plan";
import type { SeriesPlatform } from "@/series/platforms";

/** A receipt is evidence of a local write, never evidence of publication. */
export type HandoffAdapter = { save: (key: string) => Promise<string> };
export async function handoff(adapter: HandoffAdapter, key: string) {
  const folder = await adapter.save(key);
  return { folder, receipt: key };
}

function csvCell(value: string) {
  // Quote delimiters and avoid spreadsheet formula evaluation in authored fields.
  const safe = /^[\s]*[=+@-]/.test(value) ? "'" + value : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}
export function schedulerFiles(
  post: PlannedPost,
  platform: SeriesPlatform,
  copy: string,
) {
  const entry = {
    post: post.id,
    revision: String(post.revision),
    cut: post.cut!,
    sha256: post.fingerprint!,
    platform,
    channel: post.channel,
    local: post.local,
    timezone: post.zone,
    utc: post.at,
    video: "video.mp4",
    assets: "manifest.json",
    copy,
  };
  const csv =
    [
      Object.keys(entry).join(","),
      Object.values(entry).map(csvCell).join(","),
    ].join("\r\n") + "\r\n";
  return new Map([
    ["schedule.csv", Buffer.from(csv)],
    [
      "post.v1.json",
      Buffer.from(
        JSON.stringify({ version: 1, action: "manual", ...entry }, null, 2) +
          "\n",
      ),
    ],
  ]);
}
