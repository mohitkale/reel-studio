import { z } from "zod";
export const packageId = z
  .string()
  .regex(/^[a-z][a-z0-9-]{0,39}\/[a-z][a-z0-9-]{0,39}$/);
export const version = z
  .string()
  .regex(/^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/);
export const sha = z.string().regex(/^[a-f0-9]{64}$/);
export const text = z.string().trim().min(1).max(160);
export const packPin = z.strictObject({ id: packageId, version, sha256: sha });
export const communityPin = packPin.extend({
  entry: z.string().max(40),
  credit: z.string().max(340),
  license: z.string().max(40),
  requires: z.array(packPin).max(60),
});
