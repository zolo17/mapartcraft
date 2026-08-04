import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";

export default [
  { ignores: ["build/**", "node_modules/**", "tools/**", "docs/**"] },

  js.configs.recommended,

  {
    files: ["src/**/*.{js,jsx}", "vite.config.js", "eslint.config.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: { ...globals.browser },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      // Core no-unused-vars has no JSX awareness (that lives in
      // eslint-plugin-react's jsx-uses-vars, which we don't install), so every
      // component import would read as unused. All JSX-referenced bindings
      // here are PascalCase.
      "no-unused-vars": ["warn", { varsIgnorePattern: "^[A-Z_]", args: "none" }],
    },
  },

  {
    // React rules only where React lives - keeps react-refresh from flagging
    // WorkerBuilder / NBTWorker, which are PascalCase but not components.
    files: ["src/**/*.jsx"],
    plugins: { "react-hooks": reactHooks, "react-refresh": reactRefresh },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
    },
  },

  {
    // Blob workers run in a DedicatedWorkerGlobalScope, not a window.
    files: ["src/components/mapart/workers/{nbt,mapCanvas}.js"],
    languageOptions: { globals: { ...globals.worker } },
    rules: {
      // The sRGB -> XYZ -> CIELAB constants in mapCanvas.js are written at
      // full rational precision (216/24389, 24389/27, and the D50/D65 white
      // point normalizers). A double rounds them to exactly the intended
      // value, so the excess digits are deliberate documentation of the
      // exact ratio rather than a mistake.
      "no-loss-of-precision": "off",
    },
  },
];
