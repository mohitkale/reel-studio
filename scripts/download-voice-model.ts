/**
 * `npm run voice:download`: fetch the local Kokoro voice model (about 90 MB)
 * with a progress line, resuming a partial download. Run on its own or through
 * `npm run setup -- --voice`.
 */
import {
  copyVoiceModelFrom,
  downloadVoiceModel,
  getVoiceModelStatus,
} from "../src/library/voice-model";

async function main(): Promise<void> {
  const before = await getVoiceModelStatus();
  if (before.cached) {
    console.log(`✓ Voice model already on this machine: ${before.location}`);
    return;
  }
  // A machine that cannot reach the model host can point at a copy it already
  // has, in the environment or in .env.local.
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // No .env.local: the environment alone decides.
  }
  const source = process.env.KOKORO_MODEL_SOURCE_DIR?.trim();
  if (source) {
    await copyVoiceModelFrom(source);
    console.log(
      `✓ Voice model copied from ${source} to ${before.location}. Narration now runs fully offline.`,
    );
    return;
  }
  console.log(
    `Downloading the voice model (about 90 MB) to ${before.location}`,
  );
  let last = "";
  await downloadVoiceModel({
    onProgress: (p) => {
      const line = `  ${Math.round((p.bytesDone / Math.max(1, p.bytesTotal)) * 100)}%  ${p.file} (${p.fileIndex + 1}/${p.fileCount})`;
      if (line !== last) process.stdout.write(`\r${line}      `);
      last = line;
    },
  });
  console.log("\n✓ Voice model ready. Narration now runs fully offline.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
