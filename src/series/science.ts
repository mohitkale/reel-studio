import { z } from "zod";
const units = { mm: 0.001, cm: 0.01, m: 1, km: 1000 };
const text = (n: number) => z.string().trim().min(1).max(n);
const common = {
  source: text(100).describe("Frozen reference or original model note."),
  assumption: text(120).describe("Assumption displayed with the model."),
};
export const scienceSchema = z
  .discriminatedUnion("kind", [
    z.strictObject({
      ...common,
      kind: z.literal("sizes").describe("Compare physical lengths."),
      view: z
        .enum(["linear", "zoom"])
        .describe("Use a common ruler or successive magnification."),
      objects: z
        .array(
          z.strictObject({
            name: text(30).describe("Legend name."),
            value: z.number().min(1e-8).max(1e10).describe("Measured length."),
            unit: z.enum(["mm", "cm", "m", "km"]).describe("Length unit."),
          }),
        )
        .min(2)
        .max(4)
        .describe(
          "Reference values. In a zoom enter lengths from largest to smallest.",
        ),
    }),
    z.strictObject({
      ...common,
      kind: z
        .literal("particles")
        .describe("Reflecting, noninteracting point particles in a unit box."),
      count: z
        .number()
        .int()
        .min(2)
        .max(20)
        .describe("Number of point particles."),
      seed: z
        .number()
        .int()
        .min(1)
        .max(65535)
        .describe("Local initial position and velocity seed."),
      times: z
        .array(z.number().min(0).max(120))
        .min(2)
        .max(5)
        .describe("Increasing illustrative model times in seconds."),
    }),
  ])
  .superRefine((v, ctx) => {
    if (v.kind === "sizes") {
      if (new Set(v.objects.map((s) => s.name)).size !== v.objects.length)
        ctx.addIssue({
          code: "custom",
          path: ["objects"],
          message: "Use unique names.",
        });
      if (
        v.view === "zoom" &&
        v.objects.some(
          (s, i) =>
            i > 0 &&
            s.value * units[s.unit] >=
              v.objects[i - 1]!.value * units[v.objects[i - 1]!.unit],
        )
      )
        ctx.addIssue({
          code: "custom",
          path: ["objects"],
          message: "Zoom from larger to smaller lengths.",
        });
    } else if (v.times.some((t, i) => i > 0 && t <= v.times[i - 1]!))
      ctx.addIssue({
        code: "custom",
        path: ["times"],
        message: "Model times must increase.",
      });
  });
export type Science = z.infer<typeof scienceSchema>;
export const sig = (n: number) => Number(n.toPrecision(4)).toString();
export function scienceModel(v: Science) {
  if (v.kind === "sizes") {
    const metres = v.objects.map((s) => s.value * units[s.unit]);
    const max = Math.max(...metres);
    return {
      steps: v.objects.map((s, i) => {
        const scale = v.view === "zoom" ? metres[i]! : max;
        return {
          caption: s.name + " · " + s.value + " " + s.unit,
          detail:
            v.view === "zoom"
              ? "Magnification " + sig(max / scale) + "×"
              : sig(metres[i]! / max) + "× the largest length",
          marks: metres.map((m, index) => ({
            ratio: m / scale,
            label: v.objects[index]!.name + " · " + sig(m) + " m",
          })),
        };
      }),
      particles: [],
    };
  }
  let state = v.seed;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  return {
    steps: v.times.map((t) => ({
      caption: "Model time " + t + " s",
      detail: v.count + " points · elastic wall reflection",
      marks: [],
    })),
    particles: Array.from({ length: v.count }, () => ({
      x: random(),
      y: random(),
      vx: (random() - 0.5) * 0.8,
      vy: (random() - 0.5) * 0.8,
    })),
  };
}
