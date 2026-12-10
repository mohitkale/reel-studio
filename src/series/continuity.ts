import { z } from "zod";
import {
  STICK_HOLDABLE,
  SKIT_HOLDABLE,
  type ComposeSpec,
} from "./compose/schema";

const ink = z.string().regex(/^#[0-9a-f]{6}$/i);
const actor = z.string().regex(/^[a-z][a-z0-9-]{0,23}$/);
const prop = z.enum([...STICK_HOLDABLE, ...SKIT_HOLDABLE]);
export const appearanceSchema = z.strictObject({
  hair: z
    .enum(["crop", "curl", "none"])
    .optional()
    .describe("Original hairstyle."),
  clothing: z.enum(["shirt", "coat"]).optional().describe("Torso garment."),
  glasses: z.boolean().optional().describe("Wear glasses."),
  fabric: ink.optional().describe("Six-digit garment color."),
  hairColor: ink.optional().describe("Six-digit hair color."),
  proportions: z
    .enum(["compact", "tall"])
    .optional()
    .describe("Head and torso proportions."),
});
const possession = z.strictObject({
  item: prop.describe("Held prop kind."),
  owner: actor.describe("Cast member carrying the prop."),
});
const relation = z.strictObject({
  a: actor.describe("First character."),
  b: actor.describe("Second character."),
  role: z
    .string()
    .trim()
    .min(1)
    .max(45)
    .describe("Relationship, such as classmates."),
});
export const continuitySchema = z.strictObject({
  props: z.array(possession).max(6).describe("One portable prop per actor."),
  relationships: z
    .array(relation)
    .max(15)
    .describe("Relationships between recurring actors."),
});
export const continuityEditSchema = z.strictObject({
  reset: z
    .boolean()
    .optional()
    .describe("Restore initial cast state before this scene."),
  reverse: z
    .boolean()
    .optional()
    .describe("Reverse the placement of the performers."),
  pass: z
    .strictObject({
      item: prop.describe("Previously held prop."),
      from: actor.describe("Current owner."),
      to: actor.describe("Recipient."),
      line: z
        .number()
        .int()
        .min(0)
        .max(12)
        .describe("Zero-based spoken line for the handoff."),
    })
    .optional()
    .describe("Transfer a prop on a spoken cue."),
});
type State = z.infer<typeof continuitySchema>;
type Edit = z.infer<typeof continuityEditSchema>;
export const continuitySnapshotSchema = z.object({
  before: continuitySchema,
  after: continuitySchema,
});
export function initialContinuity(state: State, cast: string[]) {
  const known = (id: string, path: string) => {
    if (!cast.includes(id)) throw new Error(path + ": Unknown actor " + id);
  };
  const held = new Set<string>(),
    owners = new Set<string>();
  state.props.forEach(({ item, owner }, i) => {
    known(owner, "/pack/continuity/props/" + i + "/owner");
    if (held.has(item) || owners.has(owner))
      throw new Error(
        "/pack/continuity/props/" + i + ": Duplicate prop or occupied hand.",
      );
    held.add(item);
    owners.add(owner);
  });
  state.relationships.forEach(({ a, b }, i) => {
    const p = "/pack/continuity/relationships/" + i;
    known(a, p + "/a");
    known(b, p + "/b");
    if (a === b) throw new Error(p + ": Choose two different actors.");
  });
  return structuredClone(state);
}
export function stageContinuity(
  start: State,
  previous: State,
  edit: Edit,
  compose: ComposeSpec,
  lines: number,
  path: string,
) {
  const before = structuredClone(edit.reset ? start : previous),
    after = structuredClone(before);
  const cast = compose.elements.find((e) => e.type === "skit");
  if (!cast) throw new Error(path + ": A continuity scene requires a skit.");
  for (const c of cast.cast) {
    const held = before.props.find((p) => p.owner === c.id);
    if (held) c.hold = held.item;
    if (edit.reverse && typeof c.at === "number") c.at = 1920 - c.at;
  }
  const pass = edit.pass;
  if (pass) {
    const p = path + "/pass";
    if (pass.line >= lines) throw new Error(p + "/line: No such spoken line.");
    for (const role of ["from", "to"] as const)
      if (!cast.cast.some((c) => c.id === pass[role]))
        throw new Error(p + "/" + role + ": Actor is missing from this shot.");
    const item = after.props.find((s) => s.item === pass.item);
    if (!item || item.owner !== pass.from)
      throw new Error(p + "/from: This character does not hold " + pass.item);
    if (pass.from === pass.to || after.props.some((s) => s.owner === pass.to))
      throw new Error(p + "/to: Choose another character with a free hand.");
    cast.actions = [
      ...(cast.actions ?? []),
      {
        type: "hand-over",
        at: { line: pass.line },
        who: pass.from,
        with: pass.to,
        item: pass.item,
        dur: 0.75,
      },
    ];
    item.owner = pass.to;
  }
  return { before, after };
}
