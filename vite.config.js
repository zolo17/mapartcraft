import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The base path is duplicated in two other places and must stay in sync:
//   - basename in the <Router> in src/index.jsx  (no trailing slash)
//   - the RewriteRule in buildSources/apache/.htaccess
export default defineConfig({
  base: "/mapartcraft/",

  plugins: [
    react({
      // Only .jsx files contain JSX. Restricting the Babel/react-refresh pass
      // to them keeps it away from workers/{nbt,mapCanvas}.js, whose function
      // bodies are stringified at runtime by worker-builder.js.
      include: "**/*.jsx",
      // jsxRuntime stays at its default ("automatic"). Do NOT set "classic":
      // faq.jsx and bufferedNumberInput.jsx use JSX without importing React.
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
    // Guard-rail, not just the default. keepNames wraps the three `class`
    // declarations inside nbt.js's worker body in a module-scope __name()
    // helper, which would break the blob worker.
    keepNames: false,
  },

  server: { port: 3000, open: true },
  preview: { port: 3000 },
});
