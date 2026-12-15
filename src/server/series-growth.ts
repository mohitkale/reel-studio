import { z } from "zod";
import { remix, remixRequest } from "@/library/series-remix";
import { authorize, authorizeRead } from "./auth";
import { parseClientInput } from "./api-helpers";
export async function growthAction(req: Request, raw: unknown) {
  authorizeRead(req);
  const { growth: x } = parseClientInput(
    z.strictObject({
      growth: z.union([
        remixRequest,
        z.strictObject({ action: z.literal("schema") }),
      ]),
    }),
    raw,
  );
  if (x.action === "schema")
    return z.toJSONSchema(
      z.union([remixRequest, z.strictObject({ action: z.literal("schema") })]),
    );
  if (x.requestKey) authorize(req);
  return remix(x);
}
