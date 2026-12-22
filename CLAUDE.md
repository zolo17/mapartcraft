# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Tusk Mapartcraft is a fork of MapartCraft, stripped down to a **preview-only tool for carpet mapart**. You upload an image and it shows the image quantised to the 16 dyed-carpet map colours. The only download is a Paint.NET palette file (`.txt`) of the active colours. It is a purely client-side static site with no backend; all quantisation and dithering happen in the browser.

The upstream features have been removed: NBT schematic and `map.dat` export, presets and share links, custom blocks, the support-block settings, the materials list, the 2D/3D "view online" viewers, the header and the FAQ. Don't assume upstream MapartCraft code or docs still apply.

## Commands

```bash
npm install
npm run start      # or `npm run dev` — Vite dev server
npm run build      # -> build/
npm run preview    # serve the production build
npm run lint       # ESLint 9 flat config
./build.sh         # Linux deploy: npm run build + copy .htaccess + fix permissions
```

The dev server serves the app at **<http://localhost:3000/mapartcraft/>**, not at `/`. The `/mapartcraft/` path is required — see the base path contract below.

**There are no tests.** No test files, no test runner, no `npm test` script. CI (`.github/workflows/main.yml`) only builds and deploys to GitHub Pages; it runs neither lint nor tests, and uses Bun rather than npm.

### Python tools

`tools/*.py` are standalone maintenance scripts (stdlib only, no requirements file) for editing the JSON data files — adding blocks, colour sets, Minecraft versions, locale languages, and locale strings. They resolve paths like `../src/components/mapart/json/coloursJSON.json`, so **they must be run with `tools/` as the working directory.** `tools/createTestPaletteNBT.js` is an upstream leftover from the removed NBT export.

## Architecture

### Build setup constraints

- Vite, migrated off Create React App. React 17 class components throughout (`ReactDOM.render`, not `createRoot`), react-router v5.
- **JSX must live in `.jsx` files.** Vite's esbuild will not parse JSX inside `.js`. `vite.config.js` deliberately scopes `@vitejs/plugin-react` to `**/*.jsx` to keep Babel and react-refresh away from the worker file.
- **The automatic JSX runtime is required, not optional.** `bufferedNumberInput.jsx` uses JSX without importing React. Setting `jsxRuntime: "classic"` would break it at runtime.
- `build.outDir` is pinned to `build/` (Vite's default is `dist`). `build.sh`, the Pages workflow's `mv build mapartcraft`, and `.gitignore` all hardcode that name.
- `package-lock.json` is gitignored, so CI resolves `^` ranges fresh on every deploy.

### The base path contract

By default the app is built for a subdirectory, `/mapartcraft/`, which is what GitHub Pages and the Apache deploy serve. The self-hosted production site at `mapart.tusk.works` serves it from the domain root instead, because `deploy/deploy.sh` builds with `npm run build -- --base=/`.

| Location | Value | Trailing slash |
| --- | --- | --- |
| `base` in `vite.config.js` | `/mapartcraft/` | yes |
| `basename` on the `<Router>` in `src/index.jsx` | derived from `import.meta.env.BASE_URL` | no (stripped) |
| `RewriteRule` in `buildSources/apache/.htaccess` | `/mapartcraft/index.html` | — |

Only the `.htaccess` rule is hardcoded and must be kept in step with `base` by hand. Never hardcode the base path anywhere else: use `import.meta.env.BASE_URL` in code and `%BASE_URL%` in `index.html`. `index.html` lives at the repo root (Vite requirement), and `%BASE_URL%` expands *with* a trailing slash, unlike CRA's old `%PUBLIC_URL%`.

### Self-hosted deploy

`deploy/` holds the root-domain production setup: a `Caddyfile` (a loopback-only static origin on port 8090, with SPA fallback, `/mapartcraft/*` redirecting to the root, and immutable caching for `/assets/*`), a LaunchAgent template, and `deploy.sh`. Run `MAPART_DEPLOY_HOST=user@host ./deploy/deploy.sh` to build and rsync the site, and add `--setup` to also reinstall the Caddyfile and LaunchAgent. A Cloudflare Tunnel terminates TLS in front of it. The tunnel's ingress is managed in a separate repo, so adding a hostname here alone does nothing. This repo is public, so keep machine usernames and hostnames out of these files.

### The Web Worker — read this before touching `src/components/mapart/workers/`

`mapCanvas.js` is the only worker, and it is **not** a normal module worker. `worker-builder.js` takes the imported function, calls `.toString()` on it, slices out the text between the first `{` and last `}`, and runs that string from a Blob URL:

```js
let code = worker.toString();
code = code.substring(code.indexOf("{") + 1, code.lastIndexOf("}"));
return new Worker(URL.createObjectURL(new Blob([code], { type: "application/javascript" })));
```

Consequences that are easy to violate by accident:

- **The `mapCanvas.js` body must stay entirely self-contained.** It may not import anything or reference any module-scope binding. All state is `var`s declared at the top of the body; all I/O goes through the global `onmessage` / `postMessage`. Lookup tables such as `MapModes` and `coloursJSON` are passed in through the message body, not imported.
- **Nothing in the build may inject a module-scope helper.** If a transform emits `__name`, `__publicField`, or a spread/iterator helper that the body references, the worker breaks — and only in production, because dev is unminified. With `keepNames` on, esbuild would wrap every named function or `class` declared in the body in a module-scope `__name()` call, and `mapCanvas.js` declares many functions.
- Therefore `vite.config.js` sets `esbuild.keepNames: false` and deliberately **does not set `build.target`** (Vite's default needs no syntax lowering). Do not lower the target and do not add `@vitejs/plugin-legacy`.
- The body runs as a classic sloppy-mode script, so the bare `onmessage = ...` assignment is legal. Converting to a `{ type: "module" }` worker would require `self.onmessage` instead.

After changing anything in the build config or the worker, verify against a **production** build (`npm run build && npm run preview`) by uploading an image and checking the preview renders — a dev-server check will pass even when production is broken.

### Data flow

`mapartController.jsx` is the single stateful hub. It owns every `optionValue_*` / `preProcessingValue_*` setting, `selectedBlocks`, `disabledTones`, and the uploaded image, and passes them plus `getLocaleString` down as props to three largely presentational children:

- **`BlockSelection`** — the carpet grid, "Select all" / "Select none", per-tone toggles (Tusk32 only), and the Paint.NET palette button.
- **`MapPreview`** — crops the image onto a source canvas, runs the worker, and draws the result.
- **`MapSettings`** — MC version, map size, crop, grid overlay, staircasing, colour method, dithering, and preprocessing.

`MapPreview` posts `PIXELS` to `mapCanvas.js` with the raw image data and settings. The worker quantises to the selected palette (colour method, dithering, staircasing tones), emits `PROGRESS_REPORT` per column, and replies `PIXELS_MATERIALS_CURRENTSELECTEDBLOCKS`. Only `body.pixels` is used now; `body.maps` (per-map materials and support-block counts) is still computed but nothing reads it.

### The carpet palette and staircasing modes

- `carpets.js` exports `getCarpetBlockIds(coloursJSON)`, which returns `{ colourSetId: blockId }` for the 16 dyed carpets (colour sets 13–28, the wool colours). It matches on `displayName` ending in `" Carpet"` and skips anything containing `"Moss"`, because Moss Carpet and Pale Moss Carpet sit in the Green and Light Gray colour sets. Renaming a carpet's `displayName` in `coloursJSON.json` will silently drop it from the palette.
- `selectedBlocks` always has an entry for **every** colour set. Non-carpet sets are permanently `"-1"` (unselected), and the worker only uses sets whose value is not `"-1"`.
- `mapModes.json` now has only `SCHEMATIC_NBT`, with two staircase modes:
  - **`TUSK16`** (`uniqueId` 4, the old Full Light) uses `toneKeys: ["light"]`. This is the default.
  - **`TUSK32`** (`uniqueId` 15, the old Full Dark+Light) uses `toneKeys: ["dark", "light"]`.

  The `uniqueId`s were kept from upstream. `BlockSelection`, `MapPreview` and `MapSettings` all `switch` on them, so a new mode needs a case in each.
- `disabledTones` (`{ colourSetId: Set<tone> }`) lets the user turn off individual shades in Tusk32. The worker skips disabled tones when building the palette.
- `optionValue_whereSupportBlocks` is pinned to `NONE` and has no UI. The support-block counting code in `mapCanvas.js` still runs; `docs/supportBlocks.md` describes it, but it has no visible effect.

### The colours data model

`src/components/mapart/json/coloursJSON.json` is unchanged from upstream and still describes every map colour, not just carpets. `docs/example_coloursJSON.jsonc` is an annotated walkthrough.

- A **colourSet** (keyed `"0"`–`"61"`) is a group of blocks that render as the same map colour. It carries `tonesRGB` for four tones: `dark` / `normal` / `light` and `unobtainable`. Only `dark` and `light` are reachable in this app. Set `"61"` is Air, with placeholder RGB `(-100, -100, -100)`.
- Within a colourSet, each **block** has `displayName`, `validVersions` (a Minecraft version mapped to `{ NBTName, NBTArgs }` or to `"&<version>"` meaning "same as that version"), `supportBlockMandatory`, `flammable`, and `presetIndex`. `validVersions` keys decide which carpets appear for the selected MC version.
- `blockId` controls display order and matches the block's horizontal position in `textures.png`. `presetIndex` is no longer used for presets; `blockImage.jsx` only checks it for the `"CUSTOM"` sentinel. Leave both alone so the file stays mergeable with upstream.

`src/images/textures.png` is a 32×32px sprite grid: row = colourSetId, column = blockId, with a 65th row of extra UI textures (see `docs/textures.png.md`). `blockImage.jsx` renders blocks by background-position offsets into this sheet.

`supportedVersions.json` maps version keys to `{ MCVersion, NBTVersion }`; only `MCVersion` matters now that there is no NBT output.

`docs/example_preset.jsonc` documents the removed preset format.

### Localisation

`src/locale/locale.js` statically imports a `strings.json` and `flag.svg` per language into a single `Locale` object. Strings are looked up by slash-separated path (`"MAP-SETTINGS/DITHERING/NONE"`) via `getLocaleString`, defined in `root.jsx` and threaded through the whole tree as a prop.

Only a value of exactly `null` falls back to English. **A key that is missing from a language returns `undefined`** and renders as blank text, so add keys with `tools/addLocaleString.py`, which writes `null` into every other language. `en` must always contain every key or the fallback recurses forever.

When you change the meaning of an existing English string, rerun the tool with `--force --en "<new text>"` for that key. It rewrites `en` and resets every other language to `null`, so outdated translations fall back to the new English. This was done for `MAP-SETTINGS/3D/TITLE-TT`. The carpet-specific keys (`BLOCK-SELECTION/CARPETS-TITLE`, `SELECT-ALL`, `SELECT-NONE`, `MAP-SETTINGS/3D/TUSK16`, `TUSK32`) are not translated yet; they are `null` everywhere except `en`. Many upstream keys for removed features are still in the locale files.

The language is a route parameter, `/:countryCode?`, so `/de` is the German page. There is no other route.

### Persistence

`cookieManager.js` stores only the selected MC version, in the `mapartcraft_mcversion` cookie. Its `init()` still migrates the old unprefixed `presets` and `customBlocks` cookie names, but nothing reads them. The carpet selection, tone toggles and other settings are not persisted.
