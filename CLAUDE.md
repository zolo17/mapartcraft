# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

MapartCraft converts an uploaded image into Minecraft mapart — either a schematic (`.nbt`) to build in-world, or `map.dat` files to drop into a world save. It is a purely client-side static site; there is no backend. All image quantisation, dithering, and NBT serialisation happen in the browser.

## Commands

```bash
npm install
npm run start      # or `npm run dev` — Vite dev server
npm run build      # -> build/
npm run preview    # serve the production build
npm run lint       # ESLint 9 flat config
./build.sh         # Linux deploy: npm run build + copy .htaccess + fix permissions
```

The dev server serves the app at **http://localhost:3000/mapartcraft/**, not at `/`. The `/mapartcraft/` path is required — see the base path contract below.

**There are no tests.** No test files, no test runner, no `npm test` script. CI (`.github/workflows/main.yml`) only builds and deploys to GitHub Pages; it runs neither lint nor tests, and uses Bun rather than npm.

### Python tools

`tools/*.py` are standalone maintenance scripts (stdlib only, no requirements file) for editing the JSON data files — adding blocks, colour sets, Minecraft versions, locale languages, and locale strings. They resolve paths like `../src/components/mapart/json/coloursJSON.json`, so **they must be run with `tools/` as the working directory.**

## Architecture

### Build setup constraints

- Vite, migrated off Create React App. React 17 class components throughout (`ReactDOM.render`, not `createRoot`), react-router v5.
- **JSX must live in `.jsx` files.** Vite's esbuild will not parse JSX inside `.js`. `vite.config.js` deliberately scopes `@vitejs/plugin-react` to `**/*.jsx` to keep Babel and react-refresh away from the worker files.
- **The automatic JSX runtime is required, not optional.** `faq.jsx` and `bufferedNumberInput.jsx` use JSX without importing React. Setting `jsxRuntime: "classic"` would break them at runtime.
- `build.outDir` is pinned to `build/` (Vite's default is `dist`). `build.sh`, the Pages workflow's `mv build mapartcraft`, and `.gitignore` all hardcode that name.
- `package-lock.json` is gitignored, so CI resolves `^` ranges fresh on every deploy.

### The base path contract

The app is served from a subdirectory. Three places must stay in sync, and they are **not** derived from each other:

| Location | Value | Trailing slash |
| --- | --- | --- |
| `base` in `vite.config.js` | `/mapartcraft/` | yes |
| `basename` on the `<Router>` in `src/index.jsx` | `/mapartcraft` | no |
| `RewriteRule` in `buildSources/apache/.htaccess` | `/mapartcraft/index.html` | — |

`index.html` lives at the repo root (Vite requirement) and uses `%BASE_URL%` — which expands *with* a trailing slash, unlike CRA's old `%PUBLIC_URL%`.

### Web Workers — read this before touching `src/components/mapart/workers/`

The two heavy workers are **not** normal module workers. `worker-builder.js` takes an imported function, calls `.toString()` on it, slices out the text between the first `{` and last `}`, and runs that string from a Blob URL:

```js
let code = worker.toString();
code = code.substring(code.indexOf("{") + 1, code.lastIndexOf("}"));
return new Worker(URL.createObjectURL(new Blob([code], { type: "application/javascript" })));
```

Consequences that are easy to violate by accident:

- **`nbt.js` and `mapCanvas.js` bodies must stay entirely self-contained.** They may not import anything or reference any module-scope binding. All state is `var`s declared at the top of the body; all I/O goes through the global `onmessage` / `postMessage`.
- **Nothing in the build may inject a module-scope helper.** If a transform emits `__name`, `__publicField`, or a spread/iterator helper that the body references, the worker breaks — and only in production, because dev is unminified. `nbt.js` declares three `class`es inside its body, which is exactly the construct that triggers this.
- Therefore `vite.config.js` sets `esbuild.keepNames: false` and deliberately **does not set `build.target`** (Vite's default needs no syntax lowering). Do not lower the target, do not add `@vitejs/plugin-legacy`, and do not remove the `browserslist`-shaped constraint by reintroducing one.
- The bodies run as classic sloppy-mode scripts, so the bare `onmessage = ...` assignments are legal. Converting to `{ type: "module" }` workers would require `self.onmessage` instead.

After changing anything in the build config or these files, verify against a **production** build (`npm run build && npm run preview`) by generating a preview and downloading an NBT — a dev-server check will pass even when production is broken.

### Data flow

`mapartController.jsx` is the single stateful hub (~1000 lines). It owns every `optionValue_*` setting, the selected blocks, the uploaded image, and the computed materials, and passes them plus `getLocaleString` down as props. The children (`BlockSelection`, `MapPreview`, `MapSettings`, `GreenButtons`, `Materials`, the two `ViewOnline*` views) are largely presentational and call handlers passed from the controller.

The pipeline runs in two worker stages:

1. **`mapCanvas.js`** — receives `PIXELS` with the raw image data plus all settings; quantises to the Minecraft block palette (dithering, colour method, staircasing tones), and replies `PIXELS_MATERIALS_CURRENTSELECTEDBLOCKS` with rewritten pixel data, per-map materials counts, and support-block counts. Emits `PROGRESS_REPORT` per column.
2. **`nbt.js`** — receives the stage-1 output plus a `CREATE_NBT_JOINED` / `CREATE_NBT_SPLIT` / `CREATE_MAPDAT_SPLIT` / `CREATE_MAPDAT_SPLIT_ZIP` / `CREATE_NBT_JOINED_FOR_VIEW_ONLINE` head, and serialises to NBT or `map.dat` bytes. Replies `NBT_ARRAY` or `MAPDAT_BYTES[_ZIP]`.

`nbtReader.js` is the inverse path, used to load an existing schematic back into the 3D/2D viewers.

### The colours data model

`src/components/mapart/json/coloursJSON.json` is the heart of the app. `docs/example_coloursJSON.jsonc` is an annotated walkthrough — read it before editing.

- A **colourSet** (keyed `"0"`–`"63"`) is a group of blocks that render as the same map colour. It carries `tonesRGB` for the four tones: `dark` / `normal` / `light` (staircasing) and `unobtainable` (map.dat only).
- Within a colourSet, each **block** has `validVersions`, `supportBlockMandatory`, `flammable` (currently unused), and `presetIndex`.
- `validVersions` maps a Minecraft version to `{ NBTName, NBTArgs }`, or to the string `"&1.13.2"` meaning "same as that version". Consumers resolve this with `blockNBTData.slice(1)` — see `nbt.js` and `materials.jsx`.
- **`blockId` and `presetIndex` are different keys and must not be conflated.** `blockId` only controls display order in the block selector and matches the block's horizontal position in `textures.png`, so it may be reordered freely. `presetIndex` is the stable identifier encoded into preset URLs and cookies, and must never change for an existing block or old presets break. Custom user-added blocks use the sentinel `presetIndex: "CUSTOM"` and are excluded from preset export.

`src/images/textures.png` is a 32×32px sprite grid: row = colourSetId, column = blockId, with a 65th row of extra UI textures (see `docs/textures.png.md`). `blockImage.jsx` renders blocks by background-position offsets into this sheet.

`supportedVersions.json` maps version keys to `{ MCVersion, NBTVersion }` (the NBT data version written into output files).

### Support blocks

The `Add blocks under` option is the most intricate domain logic in the codebase. `docs/supportBlocks.md` specifies it fully — the seven criteria for when a block needs support beneath it, the special cases for the noobline/first/last block in a column, and why the counting loop in `mapCanvas.js` runs "one cycle behind" the colour calculation. Consult it before changing anything support-block related.

### Localisation

`src/locale/locale.js` statically imports a `strings.json` and `flag.svg` per language into a single `Locale` object. Strings are looked up by slash-separated path (`"MAP-SETTINGS/DITHERING/NONE"`) via `getLocaleString`, defined in `root.jsx` and threaded through the whole tree as a prop.

A `null` value for a string falls back to English, so **`en` must always contain every key** or the fallback recurses forever. Use `tools/addLocaleString.py` to add a key across all languages at once.

The language is a route parameter — `/:countryCode?` and `/:countryCode?/faq` — so `/de` and `/de/faq` are the German pages.

### Persistence

`cookieManager.js` stores presets, the selected MC version, and custom blocks under `mapartcraft_*` cookie names, with a migration path from the older unprefixed names. Presets are also shareable as URL query strings built from `presetIndex` pairs.
