import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // The current large client surfaces still use effects to synchronize
      // server-loaded state. Keep these visible during the staged split, but
      // do not let the new React Compiler advisory block every deployment.
      "react-hooks/set-state-in-effect": "warn",
      // Legacy admin adapters are intentionally loose at their external
      // boundary. New normalized data modules remain strictly typed.
      "@typescript-eslint/no-explicit-any": "warn",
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
