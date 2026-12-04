/**
 * The cast library (M7.7): stickman characters saved once (name, style, colour,
 * Kokoro voice, personality notes) and reused across episodes and series. One
 * JSON file next to the saved episodes, media/series/cast.json.
 */
import { existsSync } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";

import { castMemberSchema, type CastMember } from "@/series/schema";

const FILE = () => path.join(process.cwd(), "media", "series", "cast.json");

const librarySchema = z.object({
  version: z.literal(1),
  members: z.array(castMemberSchema).max(200),
});

/** The saved characters, by name. */
export async function listSeriesCast(): Promise<CastMember[]> {
  if (!existsSync(FILE())) return [];
  const parsed = librarySchema.safeParse(
    JSON.parse(await fs.readFile(FILE(), "utf8")),
  );
  if (!parsed.success)
    throw new Error(`The cast library (${FILE()}) is not valid JSON for it.`);
  return parsed.data.members;
}

async function write(members: CastMember[]): Promise<void> {
  await fs.mkdir(path.dirname(FILE()), { recursive: true });
  const sorted = [...members].sort((a, b) => a.name.localeCompare(b.name));
  const tmp = `${FILE()}.tmp-${process.pid}-${Date.now()}`;
  await fs.writeFile(
    tmp,
    JSON.stringify({ version: 1, members: sorted }, null, 2) + "\n",
  );
  await fs.rename(tmp, FILE());
}

/** Save a character (a new one, or replace the one with its id). */
export async function saveSeriesCastMember(
  input: unknown,
): Promise<CastMember> {
  const member = castMemberSchema.parse(input);
  const members = await listSeriesCast();
  await write([...members.filter((m) => m.id !== member.id), member]);
  return member;
}

/** Remove a character from the library (episodes that use it keep their copy). */
export async function deleteSeriesCastMember(id: string): Promise<boolean> {
  const members = await listSeriesCast();
  const left = members.filter((m) => m.id !== id);
  if (left.length === members.length) return false;
  await write(left);
  return true;
}

/** Library characters by id, in the order asked; an unknown id is an error. */
export async function resolveSeriesCast(ids: string[]): Promise<CastMember[]> {
  const members = await listSeriesCast();
  return ids.map((id) => {
    const m = members.find((x) => x.id === id);
    if (!m) throw new SeriesCastMissing(id);
    return m;
  });
}

/** A cast id that is not in the library. */
export class SeriesCastMissing extends Error {
  constructor(readonly id: string) {
    super(`No character "${id}" in the cast library.`);
  }
}

/** A cast for a new episode: the characters given, then the library ones not already in it. */
export function mergeCast(
  given: CastMember[] | undefined,
  fromLibrary: CastMember[],
): CastMember[] | undefined {
  const out = [...(given ?? [])];
  for (const m of fromLibrary) if (!out.some((x) => x.id === m.id)) out.push(m);
  return out.length ? out : undefined;
}
