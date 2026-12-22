import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The default base is for GitHub Pages and the Apache deploy, whose RewriteRule
// in buildSources/apache/.htaccess hardcodes it and must stay in sync. The
// <Router> basename in src/index.jsx is derived from it. The self-hosted
// root-domain deploy (deploy/deploy.sh) overrides it with `--base=/`.
export default defineConfig({
  base: "/mapartcraft/",

  plugins: [
    react({
      // Only .jsx files contain JSX. Restricting the Babel/react-refresh pass
      // to them keeps it away from workers/mapCanvas.js, whose function body
      // is stringified at runtime by worker-builder.js.
      include: "**/*.jsx",
      // jsxRuntime stays at its default ("automatic"). Do NOT set "classic":
      // bufferedNumberInput.jsx uses JSX without importing React.
    }),
  ],

  build: {
    // build.sh, the Pages workflow, and .gitignore all hardcode "build".
    outDir: "build",
    // Deliberately NOT setting build.target. Vite's default requires no syntax
    // lowering. Lowering it would make esbuild inject module-scope helpers that
    // the stringified worker bodies would reference, giving a production-only
    // ReferenceError. Same reason: do not add @vitejs/plugin-legacy.
  },

  esbuild: {
    // Guard-rail, not just the default. keepNames would wrap any `class` or
    // named function declared inside the worker body in a module-scope
    // __name() helper, which would break the blob worker.
    keepNames: false,
  },

  server: { port: 3000, open: true },
  preview: { port: 3000 },
});
