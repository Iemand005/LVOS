# AGENTS.md

Guidance for agents working in this repository (LVOS / VulpOS).

## Testing

- **Any test that is written MUST be a Playwright test.** Do not add ad-hoc
  `*.mjs`/`node` scratch scripts as the way to verify behaviour — put it in a
  spec under `Tests/` and run it with `npx playwright test`.
- Specs live in `Tests/` (the config's `testDir` is `./tests`; on Windows this
  resolves to the same folder). Naming: `Tests/<feature>.spec.ts`.
- `playwright.config.ts` runs with `channel: "chrome"` and `headless: false`.
  Override per file when needed with `test.use({ headless: true, channel: "chrome" })`.
- The app specs (`Tests/VulpOSTester.ts`, `main.spec.ts`, ...) expect a static
  server on `http://localhost:3621/`. Tests that do not need it (e.g. booting the
  built bundle) can load `Dist/index.html` via a `file://` URL instead.
- Run a single spec with:
  `npx playwright test Tests/<name>.spec.ts --reporter=list`
- Prefer deterministic assertions (wait for a `windowManager`/`desktopManager`
  state, then measure) over `waitForTimeout`.

## Build

- `npm run build` — minified bundles into `Dist/` (a git submodule).
- `npm run build:dev` — unminified bundles (same output, readable).
- `npm run build:unity` — also writes `Dist/unity.html` as a single
  self-contained page: every script (including extensions) and stylesheet the
  page uses is minified and inlined. `Dist/index.html` stays the normal build.
  It also emits `unity.html.gz` / `unity.html.br` (serve with `Content-Encoding`).
  `--out=DIR` redirects all build output to another folder and `--no-assets`
  skips the static asset copy (both used by tests).
- `npm run dev` and `npm run preview` both negotiate those sidecars: visiting
  `http://localhost:3621/unity.html` (dev also accepts `/Dist/unity.html`)
  returns `unity.html.br` when `Accept-Encoding` includes `br`, otherwise
  `unity.html.gz` for `gzip`, otherwise plain `unity.html`. Missing sidecars
  fall back to plain HTML.
- `npm run build:stats` — prints source/artifact sizes with recomputed gzip/brotli,
  ES6-compile cost and key comparisons. `npm run build:stats:rebuild` also times
  clean builds in temp dirs; `npm run build:stats:json` emits machine-readable
  output (all flags can be combined, plus `--with-assets` via `node tools/build-stats.js --rebuild --with-assets`).
- `npm run analyze` — profiles the unity page's minified bytes by source file,
  top-level symbol and inline script/stylesheet (with gzip sizes). Use
  `node analyze.js --top=N` for more symbols (`--top=0` for all) and
  `npm run analyze:json` for machine-readable output.
- `build.js` concatenates an ordered source list per page into a single
  `desktop.dist.js` / `mobile.dist.js`. Order is load-critical; see the
  `BUNDLES` map and its comments. Anything referenced by `index.html`'s
  `<script>` tags (ScrollTabs, ScreenShooter, ...) must be listed there so the
  desktop page loads only the one bundle.
- **Extensions are never baked into a bundle.** `Scripts/Extensions/*.js` is
  copied into `Dist/Scripts/Extensions/` and the built page loads the scripts
  it asks for as separate deferred scripts (the build reads those `<script>`
  tags out of the source page). A bundle must never contain an extension
  implementation; the bundle only holds the extension *framework*.
- The `Scripts/WebGraphics`, `Scripts/WebAudioVisualizer`, `Scripts/WebAura`,
  `Scripts/WebMedia` and `ScrollTabs` folders are still copied into `Dist/`
  because the application iframes load them directly.
- `.d.ts` files are removed from `Dist/` after the build: the type declarations
  are only needed to type check the sources, not in a browser.
- The build merges adjacent `Object.defineProperty(obj, key, attrs)` calls that
  share a target into one `Object.defineProperties` call using the TypeScript
  compiler API. Source files keep the individual calls; pass
  `--no-merge-props` to disable the rewrite.

## JSDoc conventions

- JSDoc comments contain types only: no prose descriptions and no `@returns`
  tags. Keep type-only tags (`@class`, `@typedef`, `@template`, `@this`,
  `@type`, `@satisfies`, `@const`) when needed; drop prose-only comments.
- Strip any description text after the type or name (for example
  `@param {number} x Pointer position.` becomes `@param {number} x`).
- A single parameter (or a single type tag) goes on one line:
  `/** @param {Type} name */`.
- Multiple parameters go on separate lines in a multiline block, one `@param`
  per line.
- Every `@param` must include a type in braces. Remove bare `@param name`
  entries or add a type.

## Notes

- WebGraphics is built into deferred libraries: `Dist/Scripts/WebGraphics/graphics.dist.js` (`GraphicsBase`/`Graphics`, `Graphics2D`, `Graphics3D`), `html-in-canvas.dist.js` (`CanvasMaker`) and `screen-shooter.dist.js` (`ScreenShooter`). They publish their constructors on `os.graphics`; apps can wait with `os.graphics.whenReady(cb)` / `whenCanvasReady(cb)` / `whenScreenshotReady(cb)` or `os.requestGraphics(cb)`.
- The screenshot tool is a deferred LVOS extension (`Scripts/Extensions/ScreenShooter.js`): it registers `Shift+S` and injects the WebGraphics `ScreenShooter` library on request; the class itself stays in `Scripts/WebGraphics/ScreenShooter.js` and is never baked into a bundle.
- Multi-instance apps: set `multiple: true` on an app in `ProvisionedApps.js`.
  Icon clicks and drops then spawn extra windows (`WindowManager.spawnApp`) with
  unique ids (`app#2`, `app#3`, ...); plain apps keep reusing their one window.
- `Scripts/WebComponents.js` is the ES6 exception: `Scripts/jsconfig.json`
  (target ES2015, inherits the root config) is the nearest config for that file,
  so the TS language server checks it with ES2015 while the rest of `Scripts/`
  stays on the root ES5 `jsconfig.json`. Keep the file in the root project too —
  `Types/overrides.d.ts` derives its custom-element types from its globals.
  `npx tsc -p Scripts/jsconfig.json --noEmit` checks only the exception.
- Windows / PowerShell: `head`, `tail`, `grep`, `sed`, `wc` are not available as
  commands. Use `rg`, `Get-Content`, `Select-Object`, and the dedicated file tools.

