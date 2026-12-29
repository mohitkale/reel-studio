import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // The standalone engine adapter is not a Next.js module.
  {
    files: ["vendor/phonemizer/index.js"],
    rules: { "@next/next/no-assign-module-variable": "off" },
  },
  // Compose element parts share one closure: a helper defined in one part is used in later ones.
  {
    files: ["src/series/compose/elements/*.js"],
    rules: { "@typescript-eslint/no-unused-vars": "off" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    ".next-e2e/**",
    "test-results/**",
    "playwright-report/**",
    // Exact third-party runtime bytes are verified against the asset manifest.
    "public/reel-runtime/gsap.min.js",
    "vendor/phonemizer/engine.js",
    // The vendored series kit stays byte-identical to the series it renders.
    "src/series/glimpse/kit/js/**",
    "src/series/glimpse/kit/tools/**",
    // Skip generated copies of the website and local validation output.
    "dist/**",
    ".data/**",
    "coverage/**",
    ".artifacts/**",
    // Local, gitignored scratch workspace (episode builds, shots, generator scripts).
    "review/**",
    "media/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
