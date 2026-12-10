import { createHash, randomUUID } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync, renameSync } from "node:fs";
import path from "node:path";
import type { CloudVoice } from "@/series/voice-selection";
export const seriesTakeDir = () =>
  process.env.REEL_SERIES_TAKE_DIR || path.resolve(".data", "series-speech");
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
export function seriesVoiceProfile(
  provider: CloudVoice["provider"],
  remember = false,
) {
  const profile = digest(process.env.REEL_SERIES_VOICE_PROFILE || "default");
  const file = path.join(
    seriesTakeDir(),
    profile + "-" + provider + ".account",
  );
  const credential = {
    cartesia: process.env.CARTESIA_API_KEY,
    elevenlabs: process.env.ELEVENLABS_API_KEY,
  }[provider]?.trim();
  if (credential) {
    const account = digest(profile + "|" + provider + "|" + credential);
    if (remember) {
      mkdirSync(seriesTakeDir(), { recursive: true, mode: 0o700 });
      const tmp = file + "." + randomUUID();
      writeFileSync(tmp, account, { mode: 0o600 });
      renameSync(tmp, file);
    }
    return account;
  }
  try {
    return readFileSync(file, "utf8");
  } catch {
    return profile;
  }
}
