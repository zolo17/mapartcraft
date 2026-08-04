# MapartCraft

A Minecraft mapart schematic and map.dat generator, designed to be feasible for both server admins and survival players on servers like 2b2t, running in your browser.

# Requirements

MapartCraft is a static website written in ReactJS and built with [Vite](https://vite.dev/); running and building requires Node 20.19+ (or 22.12+) and NPM. Extra scripts in `tools` are written in Python3. `tools/addColoursJSONBlock.py` optionally uses [ImageMagick](https://imagemagick.org/) to manage `src/images/textures.png`.

# Building

1. Acquire packages with `npm install`.
2. Build using `npm run build`. The output is written to `build/`.
3. Run a dev server with `npm run start` (or `npm run dev`), then open <http://localhost:3000/mapartcraft/> — note the `/mapartcraft/` path, which matches the configured base path.
4. Preview a production build locally with `npm run preview`.
5. Lint with `npm run lint`.
6. Alternatively use the shell script `build.sh` for deployment on Linux. This will also copy a `.htaccess` file to the build folder for use with Apache.

The default build settings assume the app is being hosted at https://YOUR-SITE-HERE.com/mapartcraft. To change the folder from which the site is hosted, modify all three of the following so they stay in sync:

- `base` in `vite.config.js` (with a trailing slash, e.g. `"/mapartcraft/"`)
- `basename` in the Router in `src/index.jsx` (no trailing slash, e.g. `"/mapartcraft"`)
- The `RewriteRule` in `buildSources/apache/.htaccess` if using Apache

# Usage

Visit [MapartCraft](https://mike2b2t.github.io/mapartcraft). This is a fork of the original tool with newer version support.

You can find the original MapartCraft tool on [rebane2001.com](https://rebane2001.com/mapartcraft) or use a mirror on [web.archive.org](https://web.archive.org/web/*/https://rebane2001.com/mapartcraft).

# Credits/Thanks

- Minecraft for the block textures
- [KenPixel Mini Square](https://opengameart.org/content/kenney-fonts) font by [Kenney](https://www.kenney.nl/)
- [pako](https://www.npmjs.com/package/pako)'s zipping library
- [jszip](https://www.npmjs.com/package/jszip)'s zipping library
- [OpenMoji](https://github.com/hfg-gmuend/openmoji) for flags
- Translation credits can be seen on the translated pages
- [SelfAdjointOperator](https://github.com/SelfAdjointOperator) for some extra features
- Code contributors can be seen on the [contributions page](https://github.com/mike2b2t/mapartcraft/graphs/contributors)
