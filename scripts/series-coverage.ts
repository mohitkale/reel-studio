// Read counts from validated registries. Alternate colors and generated frames do not add entries.
import { artManifestSchema } from "../src/series/art";
import manifest from "../public/series-art/index.json";
import {
  RECIPE_NAMES,
  STICK_PROPS,
  SKIT_PROPS,
  STICK_HOLDABLE,
  SKIT_HOLDABLE,
  STICK_STYLE_NAMES,
  STICK_POSES,
  SKIT_ACTIONS,
  SKIT_REACTIONS,
  STICK_EXPRESSIONS,
  TRANSITIONS,
  composeSchema,
} from "../src/series/compose/schema";
import { rigAction } from "../src/series/rig";
import { shotPlanSchema } from "../src/series/direction";
import { experimentSchema } from "../src/series/experiment";
import { THEME_IDS } from "../src/video/themes";
import gazetteer from "../src/series/atlas-places.json";
const assets = artManifestSchema.parse(manifest).assets;
const unique = (a: readonly string[]) => new Set(a).size;
const rows = [
  [
    "Licensed graphic IDs",
    unique(assets.map((a) => a.id)),
    1000,
    "All indexed graphic roles, including " +
      unique(assets.map((a) => a.sha256)) +
      " unique file hashes.",
  ],
  [
    "Props",
    unique([
      ...STICK_PROPS,
      ...SKIT_PROPS,
      ...STICK_HOLDABLE,
      ...SKIT_HOLDABLE,
    ]),
    250,
    "Named stage and handheld props. Some also occur in the graphics index.",
  ],
  [
    "Environments",
    composeSchema.shape.set.unwrap().shape.type.options.length,
    50,
    "Named scene sets.",
  ],
  [
    "Character styles",
    STICK_STYLE_NAMES.length,
    30,
    "Bundled base styles. Cast recolors and imported rigs are separate.",
  ],
  [
    "Actions",
    unique([
      ...STICK_POSES,
      ...SKIT_ACTIONS,
      ...SKIT_REACTIONS,
      ...rigAction.options,
    ]),
    100,
    "Distinct pose, action and reaction names across the two rigs.",
  ],
  ["Expressions", STICK_EXPRESSIONS.length, 40, "Named facial expressions."],
  ["Recipes", unique(RECIPE_NAMES), 100, "Validated recipe IDs."],
  [
    "Camera framings",
    shotPlanSchema.shape.shot.options.length,
    30,
    "Shot families, excluding seed variants.",
  ],
  ["Transitions", unique(TRANSITIONS), 40, "Named composition transitions."],
  ["Themes", unique(THEME_IDS), 25, "Video theme registry."],
  [
    "Simulation types",
    experimentSchema.options.length,
    15,
    "Bounded experiment models.",
  ],
  [
    "Map regions",
    gazetteer.regions.length,
    "global and regional",
    "Offline region IDs and " +
      Object.keys(gazetteer.places).length +
      " place IDs.",
  ],
  [
    "Textures",
    assets.filter((a) => a.role === "treatment").length,
    100,
    "Indexed treatments. Procedural variants are excluded.",
  ],
];
console.log(
  "| Registry | Shipped | Directional goal | Counting method |\n| --- | ---: | ---: | --- |",
);
for (const row of rows) console.log("| " + row.join(" | ") + " |");
