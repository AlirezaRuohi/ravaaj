import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Phase 5 removed synchronous state writes from effects. Treat any
      // regression as a production error instead of letting render cascades
      // creep back into the large dashboard surfaces.
      "react-hooks/set-state-in-effect": "error",
      // Normalized admin adapters now use concrete Prisma payloads. The one
      // legacy JSON compatibility alias carries an explicit local waiver.
      "@typescript-eslint/no-explicit-any": "error",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
