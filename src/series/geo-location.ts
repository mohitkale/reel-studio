import { z } from "zod";
import gazetteer from "./atlas-places.json";

export const regionCode = z.enum(gazetteer.regions as [string, ...string[]]);
export const longitude = z
  .number()
  .min(-180, "Use longitude from -180 to 180.")
  .max(180, "Use longitude from -180 to 180.");
export const latitude = z
  .number()
  .min(-90, "Use latitude from -90 to 90.")
  .max(90, "Use latitude from -90 to 90.");
export const coordinates = z
  .tuple([longitude, latitude])
  .describe("Longitude then latitude, in degrees.");
