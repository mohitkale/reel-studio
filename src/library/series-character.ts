import { createHash } from "node:crypto";
import sharp from "sharp";
import { SaxesParser } from "saxes";
import {
  characterSourceSchema,
  characterBundleSchema,
  type CharacterBundle,
} from "@/series/character";
import { ProviderError } from "@/providers/voice/types";

function reject(message: string): never {
  throw new ProviderError(message, 400);
}
const hash = (data: Buffer | string) =>
  createHash("sha256").update(data).digest("hex");
const common = ["fill", "stroke", "stroke-width"];
const attributes: Record<string, string[]> = {
  svg: ["xmlns", "viewBox", "width", "height"],
  g: ["id"],
  rect: ["x", "y", "width", "height", "rx", "ry"],
  circle: ["cx", "cy", "r"],
  ellipse: ["cx", "cy", "rx", "ry"],
  line: ["x1", "y1", "x2", "y2"],
  polygon: ["points"],
  path: ["d"],
};
function svgLayers(raw: string) {
  // Rebuild from a finite grammar. The XML parser never supplies bytes to the rasterizer directly.
  const parser = new SaxesParser({ xmlns: false });
  const drawings: { id: string; markup: string }[] = [];
  const stack: string[] = [];
  let view = "",
    active: (typeof drawings)[number] | undefined,
    shapes = 0,
    vertices = 0;
  const part = (id: string) => {
    if (drawings.length >= 12 || drawings.some((d) => d.id === id))
      reject("Duplicate layer ID or too many layers.");
    const d = { id, markup: "" };
    drawings.push(d);
    return d;
  };
  const numeric = (v: string) =>
    /^-?(?:\d{1,4}(?:\.\d{1,4})?|\.\d{1,4})$/.test(v) &&
    Math.abs(Number(v)) <= 2048;
  const numbers = (v: string) =>
    v
      .trim()
      .split(/[\s,]+/)
      .filter(Boolean);
  parser.on("doctype", () => reject("Document types are unsupported."));
  parser.on("processinginstruction", () =>
    reject("Processing instructions are unsupported."),
  );
  parser.on("cdata", () => reject("Character data is unsupported."));
  parser.on("text", (v) => {
    if (v.trim()) reject("Only artwork geometry is supported.");
  });
  parser.on("error", () => reject("Invalid SVG document."));
  parser.on("opentag", (tag) => {
    const name = tag.name,
      depth = stack.length;
    if (
      !Object.hasOwn(attributes, name) ||
      depth > 8 ||
      (depth === 0) !== (name === "svg")
    )
      reject("Unsupported SVG element or nesting.");
    if (depth && !["svg", "g"].includes(stack[depth - 1]!))
      reject("Geometry cannot contain children.");
    const attrs: Record<string, string> = {};
    for (const [k, v] of Object.entries(tag.attributes)) {
      if (
        !attributes[name]!.includes(k) &&
        (!common.includes(k) || name === "svg")
      )
        reject("Unsupported SVG attribute.");
      if (k === "xmlns") {
        if (v !== "http://www.w3.org/2000/svg")
          reject("Unsupported SVG namespace.");
      } else if (k === "viewBox") {
        const n = numbers(v);
        if (
          n.length !== 4 ||
          !n.every(numeric) ||
          Number(n[2]) <= 0 ||
          Number(n[3]) <= 0
        )
          reject("Invalid SVG viewBox.");
        view = n.join(" ");
      } else if (k === "id") {
        if (!/^[a-z][a-z0-9-]{0,31}$/.test(v))
          reject("Invalid SVG layer name.");
      } else if (k === "fill" || k === "stroke") {
        if (!/^(?:none|#[a-fA-F0-9]{3}|#[a-fA-F0-9]{6})$/.test(v))
          reject("Use a solid hex fill or stroke.");
      } else if (k === "d" || k === "points") {
        if (
          v.length > 4096 ||
          !(k === "d" ? /^[MmLlHhVvCcQqZz\d.,+\s-]+$/ : /^[\d.,+\s-]+$/).test(v)
        )
          reject("Unsupported path geometry.");
        const n = v.match(/[+-]?(?:\d+\.?\d*|\.\d+)/g) ?? [];
        vertices += n.length;
        if (!n.length || !n.every(numeric) || vertices > 2048)
          reject("Geometry exceeds coordinate limits.");
      } else if (!numeric(v))
        reject("Geometry must use bounded numeric coordinates.");
      attrs[k] = v;
    }
    if (name === "svg") {
      if (!view) reject("Supply a bounded SVG viewBox.");
    } else {
      if (depth === 1) {
        if (name === "g" && attrs.id) active = part(attrs.id);
        else {
          active = drawings.at(-1);
          if (!active || active.id !== "art") active = part("art");
        }
      }
      if (!active) reject("Missing drawing layer.");
      if (name !== "g" && ++shapes > 128)
        reject("Too many geometric elements.");
      const safe = Object.entries(attrs)
        .filter(([key]) => key !== "id")
        .map(([key, value]) => ` ${key}="${value}"`)
        .join("");
      active.markup += "<" + name + safe + ">";
    }
    stack.push(name);
  });
  parser.on("closetag", (tag) => {
    if (tag.name !== "svg" && active) active.markup += "</" + tag.name + ">";
    stack.pop();
  });
  parser.write(raw).close();
  if (!drawings.length || !shapes) reject("Supply visible geometry.");
  return drawings.map((d) => ({
    id: d.id,
    bytes: Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="${view}">${d.markup}</svg>`,
    ),
  }));
}
async function normalized(bytes: Buffer) {
  try {
    return await sharp(bytes, {
      limitInputPixels: 1024 * 1024,
      failOn: "error",
    })
      .resize(128, 128, {
        fit: "contain",
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .ensureAlpha()
      .png({ compressionLevel: 9 })
      .toBuffer();
  } catch {
    reject("Artwork must decode as a single bounded local image.");
  }
}
function result(bundle: CharacterBundle) {
  const actions = ["hold", "move"];
  const ids = bundle.layers.map((l) => l.id);
  if (ids.includes("arm")) actions.push("wave", "point");
  if (ids.includes("leg")) actions.push("walk");
  if (ids.includes("eyes")) actions.push("blink");
  if (ids.includes("mouth")) actions.push("speak");
  return {
    bundle,
    actions,
    warnings: ["arm", "leg", "eyes", "mouth"]
      .filter((p) => !ids.includes(p))
      .map((p) => "Missing " + p + " layer."),
  };
}
function identity(payload: Omit<CharacterBundle, "id">) {
  return (
    "char-" +
    hash(
      JSON.stringify([
        payload.version,
        payload.name,
        payload.rights.license,
        payload.rights.attribution,
        payload.layers.map((l) => [l.id, l.hash]),
      ]),
    ).slice(0, 24)
  );
}
export async function inspectCharacter(raw: unknown) {
  const b = characterBundleSchema.safeParse(raw);
  if (!b.success) reject("Invalid portable character manifest.");
  const bundle = b.data;
  if (
    identity(bundle) !== bundle.id ||
    new Set(bundle.layers.map((l) => l.id)).size !== bundle.layers.length
  )
    reject("Character identity or layer IDs are invalid.");
  const inputs = [];
  for (const l of bundle.layers) {
    const input = Buffer.from(l.png, "base64");
    if (
      !input.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")) ||
      hash(input) !== l.hash
    )
      reject("Invalid layer image or checksum: " + l.id);
    const meta = await sharp(input, { limitInputPixels: 16384 })
      .metadata()
      .catch(() => reject("Invalid character layer."));
    if (meta.width !== 128 || meta.height !== 128 || (meta.pages ?? 1) !== 1)
      reject("Invalid character layer dimensions.");
    inputs.push({ input });
  }
  const preview = await sharp({
    create: {
      width: 128,
      height: 128,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(inputs)
    .png()
    .toBuffer();
  return {
    ...result(bundle),
    preview: "data:image/png;base64," + preview.toString("base64"),
  };
}
export async function importCharacter(raw: unknown) {
  const parsed = characterSourceSchema.safeParse(raw);
  if (!parsed.success)
    reject(
      "Supply an original SVG, local PNG, or built-in appearance with artist credit and license.",
    );
  const { name, rights, source } = parsed.data;
  let drawings;
  if (source.format === "svg") drawings = svgLayers(source.content);
  else if (source.format === "png") {
    const bytes = Buffer.from(source.content, "base64");
    if (!bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")))
      reject("Invalid PNG signature.");
    drawings = [{ id: "art", bytes }];
  } else {
    const fill = source.appearance.fabric ?? "#457D82";
    const glasses = source.appearance.glasses
      ? '<g id="eyes"><circle cx="50" cy="38" r="6" fill="none" stroke="#243542"/><circle cx="74" cy="38" r="6" fill="none" stroke="#243542"/></g>'
      : "";
    drawings = svgLayers(
      `<svg viewBox="0 0 128 128"><g id="body"><rect x="37" y="58" width="50" height="57" rx="12" fill="${fill}"/><circle cx="62" cy="39" r="26" fill="#F4BF8A"/></g>${glasses}</svg>`,
    );
  }
  const layers = [];
  for (const d of drawings) {
    const bytes = await normalized(d.bytes);
    layers.push({ id: d.id, hash: hash(bytes), png: bytes.toString("base64") });
  }
  const payload = { version: 1 as const, name, rights, layers };
  return inspectCharacter({ ...payload, id: identity(payload) });
}
