#!/usr/bin/env node

/**
 * LVOS build script.
 *
 * Produces minified single-file bundles for the modern pages (desktop + mobile)
 * by concatenating the ordered source files and running esbuild's minifier over
 * the result. The source files are globals-based (no ES modules) and have
 * strict load-order constraints, so we concatenate them in the exact source
 * order rather than letting esbuild bundle/resolve modules.
 *
 * Usage:
 *   node build.js            -> minified bundles; index.html is the unity build
 *                               (all JS/CSS inlined) plus .gz/.br sidecars
 *   node build.js --no-unity -> keep index.html as the normal multi-file page
 *   node build.js --no-minify-> write unminified (readable) bundles
 *   node build.js --no-merge-props -> keep individual Object.defineProperty calls
 *   node build.js --ie8      -> also emit accessor-free *.ie8.dist.js bundles
 *   node build.js --modern   -> write an ES6 build into Dist/modern
 *   node build.js --out=DIR  -> write the output into DIR instead of Dist
 *   node build.js --no-assets-> skip copying static assets (used by tests)
 *   node build.js --help     -> show this message
 *
 * The dist folder defaults to the sibling "LVOS-dist" repo if it exists,
 * otherwise a local "./dist" folder.
 */

import { readFileSync, existsSync, mkdirSync, writeFileSync, cpSync, readdirSync, rmSync, statSync } from "fs";
import { basename, dirname, join, resolve } from "path";
import { fileURLToPath } from "url";
import { gzipSync, brotliCompressSync, constants as zlibConstants } from "zlib";
import esbuild from "esbuild";
import ts from "typescript";
import { parse } from "acorn";
import { transformAccessorsForIe8, transpileForIe8 } from "./tools/ie8-accessors.js";
import { transformJs } from "./tools/es6-compile.js";
import { createHash } from "crypto";

const ROOT = dirname(fileURLToPath(import.meta.url));
const SCRIPTS = join(ROOT, "Scripts");
const MODERN_DIR = join(ROOT, "Dist", "modern");

let _uiBuilders;
/**
 * Load the WebUI markup builders. The build uses them to bake static UI into
 * HTML so the page has the controls before runtime scripts enhance them.
 *
 * UI.js is a browser-global script (and lives in a "type":"module" package),
 * so we evaluate it as plain script in a tiny sandbox instead of importing it.
 */
function getUIBuilders() {
	if (_uiBuilders !== undefined) return _uiBuilders;
	try {
		const uiPath = join(ROOT, "Scripts/WebUI/UI.js");
		const code = readFileSync(uiPath, "utf8");
		const factory = new Function(
			"window", "document", "module", "exports",
			code + "\n; return (typeof UI !== 'undefined' ? UI : (module.exports && Object.keys(module.exports).length ? module.exports : null));"
		);
		const mod = { exports: {} };
		const noop = function() {};
		const doc = { createElement: () => ({ setAttribute: noop, appendChild: noop, style: {}, classList: { toggle: noop } }) };
		_uiBuilders = factory({}, doc, mod, mod.exports) || null;
	} catch (error) {
		console.warn("[ui] Could not load WebUI builders: " + ((error && error.message) || error));
		_uiBuilders = null;
	}
	return _uiBuilders;
}

/**
 * Inject static UI markup that is safe to bake at build time.
 * Runtime code checks for existing elements before creating them, so this is
 * idempotent and keeps source/dev HTML working either way.
 * @param {string} html
 */
function bakeUiIntoHtml(html) {
	const ui = getUIBuilders();
	if (!ui || !ui.html) return html;

	if (typeof ui.html.settingsButton === "function" && !/id="settings-button"/.test(html)) {
		html = html.replace(
			/(<form\b[^>]*\bid="applist"[^>]*>)([\s\S]*?)(<\/form>)/i,
			function(match, open, body, close) {
				if (/id="settings-button"/.test(body)) return match;
				const indent = (body.match(/\n(\t+)/) || ["", "\t\t\t\t\t\t"])[1];
				return open + body.replace(/\s*$/, "") + "\n" + indent + ui.html.settingsButton() + "\n" + indent.slice(0, -1) + close;
			}
		);
	}

	if (typeof ui.html.dockControls === "function" && !/id="start-button"/.test(html)) {
		html = html.replace(
			/(<section\b[^>]*\bid="dockapplist"[^>]*>)([\s\S]*?)(<\/section>)/i,
			function(match, open, body, close) {
				if (/id="start-button"/.test(body) || /id="clock"/.test(body)) return match;
				const indent = (body.match(/\n(\t+)/) || ["", "\t\t\t\t\t\t"])[1];
				return open + body.replace(/\s*$/, "") + "\n" + indent + ui.html.dockControls() + "\n" + indent.slice(0, -1) + close;
			}
		);
	}

	return html;
}

/**
 * Static assets copied verbatim into the dist folder. Each entry's "from" is
 * resolved relative to ROOT and its "to" relative to the dist folder.
 * @type {{from: string, to?: string, exclude?: string[]}[]}
 */
const ASSETS = [
	{ from: "Styles" },
	{ from: "Applications", exclude: ["MPTool", "GeodeWeb"] },
	// Assets/src holds source art (Blender/photos). Manja.jpg is the one runtime
	// asset in there (Coverflow uses it), so publish just that file.
	{ from: "Assets", exclude: ["src"] },
	{ from: "Assets/src/Manja.jpg", to: "Assets/Manja.jpg" },
	{ from: "manifest.json" },
	{ from: "manifest-mobile.json" },
	{ from: "indexNS4.html" },
	{ from: "privacy.html" },
	{ from: "icon-192.png" },
	{ from: "icon-512.png" }
];

/**
 * Production HTML generated into the dist folder. Keys are the output filename;
 * "scripts" is the JS bundle loaded by that page, "source" is the src HTML that
 * this page is derived from (used only for reference, not parsing).
 */
const PAGES = {
	"index.html": {
		source: "index.html",
		script: "desktop.dist.js",
		// Optional libraries loaded separately (deferred) instead of being baked
		// into the main bundle. They publish their constructors on `os.graphics`
		// so apps and extensions can request them after the OS has booted.
		extras: [
			"Scripts/WebGraphics/graphics.dist.js",
			"Scripts/WebGraphics/html-in-canvas.dist.js"
		]
	},
	"mobile.html": { source: "mobile.html", script: "mobile.dist.js" }
};

/**
 * The folder the extensions live in. Extensions are never bundled: the window
 * manager loads them by name, so an extension can be added, changed or left out
 * without rebuilding the bundle. The scripts of this folder are copied into the
 * dist folder and loaded separately (deferred) by the pages that ask for them.
 */
const EXTENSIONS_FOLDER = "Scripts/Extensions";

/**
 * Ordered source lists per bundle. Order is load-critical; do not reorder
 * without checking the dependency graph (e.g. Reflector must precede
 * DesktopManager).
 */
/**
 * Optional library bundles. These are compiled from the same globals-based
 * sources as the main bundles, but loaded deferred after the OS object exists.
 * They are never part of the IE8 build: WebGraphics needs classes/canvas APIs
 * that the legacy bundle deliberately leaves out.
 */
const LIBRARIES = {
	"Scripts/WebGraphics/graphics.dist.js": [
		"WebGraphics/Graphics.js",     // GraphicsBase
		"WebGraphics/Graphics2D.js",
		"WebGraphics/Graphics3D.js",
		"WebGraphics/OSGraphics.js"    // publish on os.graphics
	],
	"Scripts/WebGraphics/html-in-canvas.dist.js": [
		"WebGraphics/HTMLInCanvas.js"  // CanvasMaker, published on os.graphics
	],
	// Loaded on demand by the screenshot extension, not by the page itself.
	"Scripts/WebGraphics/screen-shooter.dist.js": [
		"WebGraphics/ScreenShooter.js" // ScreenShooter class from the library
	]
};

// Top-level `let`/`const` names that cannot be safely hoisted to `let` because
// they are read (including via `typeof`) before their declaration executes.
// They are kept as `var` so the original hoisting semantics survive.
const UNSAFE_LET_NAMES = new Set(["settings", "dockAppList"]);

const BUNDLES = {
	"desktop.dist.js": [
		"CustomPrototypes.js", // shared prototypes + "use strict" prologue
		"Messenger.js",        // LVMessenger
		"FileSystem.js",
		"VulpOS.js",
		"Launchpad.js",
		"AppRegistry.js",      // appRegistry
		"WindowManager.js",
		"ElementPicker.js",
		"WebUI/UI.js",
		"WebComponents.js",
		"GlassFilters.js",
		"DesktopManager.js",
		"Settings.js",
		"ProvisionedApps.js",
		"Console.js"
	],
	"mobile.dist.js": [
		"CustomPrototypes.js",
		"FileSystem.js",
		"VulpOS.js",
		"Launchpad.js",
		"AppRegistry.js",
		"Messenger.js",
		"Settings.js",
		"ProvisionedApps.js",
		"Mobile.js"
	]
};

function resolveDist(modern = false, variant = "") {
	// Tests can build into a scratch folder so they never touch the real dist.
	const outArg = process.argv.find((arg) => arg.startsWith("--out="));
	if (outArg) return resolve(ROOT, outArg.slice("--out=".length));
	// The ES6 build lives beside the normal one, as a self-contained static page.
	if (modern) return variant ? join(MODERN_DIR, variant) : MODERN_DIR;
	// Prefer the sibling LVOS-dist repo if it exists.
	const sibling = join(ROOT, "Dist");
	if (existsSync(sibling)) return sibling;
	return join(ROOT, "dist");
}

/**
 * The type declarations are only needed to type check the sources. A browser
 * has no use for them, so they are never copied into the dist folder.
 *
 * @param {string} src
 */
function isNotTypeDeclaration(src) {
	return !src.endsWith(".d.ts");
}

/** Repo metadata, tooling, logs and other gitignored/local junk that must never be published. */
const DIST_IGNORED_NAMES = new Set([
	".vscode",
	".vs",
	".git",
	".gitignore",
	".gitmodules",
	".gitattributes",
	".DS_Store",
	"Thumbs.db",
	"desktop.ini",
	"node_modules",
	"test-results",
	"playwright-report",
	"trash",
	"app_storage.json",
	"README.md",
	"package.json",
	"package-lock.json",
	"jsconfig.json",
	".jshintrc",
	".env",
	".env.local",
	".env.development",
	".env.production"
]);

const DIST_IGNORED_EXTENSIONS = [".log", ".tmp", ".bak", ".orig", ".rej", ".map"];

/** @param {string} src */
function isDistFile(src) {
	const name = basename(src);
	if (!isNotTypeDeclaration(src)) return false;
	if (DIST_IGNORED_NAMES.has(name)) return false;
	for (var i = 0; i < DIST_IGNORED_EXTENSIONS.length; i++) {
		if (name.endsWith(DIST_IGNORED_EXTENSIONS[i])) return false;
	}
	return true;
}
/**
 * @param {string} dir
 */
async function minifyCssFilesInDir(dir) {
	if (!existsSync(dir)) return 0;
	let count = 0;
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const full = join(dir, entry.name);
		if (entry.isDirectory()) count += await minifyCssFilesInDir(full);
		else if (entry.isFile() && entry.name.endsWith(".css")) {
			writeFileSync(full, await minifyCss(readFileSync(full, "utf8")));
			count++;
		}
	}
	return count;
}

/** @param {string} dir */
function stripHtmlCommentsInDir(dir, skip = new Set(["dev"])) {
	if (!existsSync(dir)) return 0;
	let count = 0;
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		if (entry.isDirectory()) {
			if (skip.has(entry.name)) continue;
			count += stripHtmlCommentsInDir(join(dir, entry.name), skip);
		} else if (entry.isFile() && entry.name.endsWith(".html")) {
			const code = readFileSync(join(dir, entry.name), "utf8").replace(/<!--[\s\S]*?-->/g, "");
			writeFileSync(join(dir, entry.name), code);
			count++;
		}
	}
	return count;
}

function minifyJsOptions(fileName = "") {
	const legacy = basename(fileName).toLowerCase() === "legacypolyfills.js";
	return {
		minify: true,
		// LegacyPolyfills.js targets old IE (nomodule); optional catch binding
		// (`catch {}`) is invalid there, so keep ES5-compatible catch syntax.
		target: legacy ? "es5" : "esnext",
		legalComments: "none",
		...(legacy ? { supported: { "optional-catch-binding": false } } : {})
	};
}

/** @param {string} dir */
async function minifyJsFilesInDir(dir) {
	if (!existsSync(dir)) return 0;
	let count = 0;
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const full = join(dir, entry.name);
		if (entry.isDirectory()) count += await minifyJsFilesInDir(full);
		else if (entry.isFile() && /\.m?js$/i.test(entry.name) && !/\.dist\.js$/i.test(entry.name)) {
			const result = await esbuild.transform(readFileSync(full, "utf8"), minifyJsOptions(full));
			writeFileSync(full, result.code);
			count++;
		}
	}
	return count;
}

/** @param {{line?: number, msg?: string, type?: string, file?: string}[]} warnings */
function recordTransformWarnings(warnings, file, result) {
	for (const warning of result.warnings || []) warnings.push({ ...warning, file });
}

/**
 * Copy a source file or directory into dist. In the modern build every copied
 * JS file is run through Lebab first, so apps, extensions and libraries are ES6
 * too and not just the main bundle.
 */
export function copyEntry(src, dest, filter, modern, warnings) {
	if (filter && !filter(src)) return;
	if (!modern) {
		cpSync(src, dest, { recursive: true, filter });
		return;
	}
	if (statSync(src).isDirectory()) {
		mkdirSync(dest, { recursive: true });
		for (const entry of readdirSync(src, { withFileTypes: true })) {
			copyEntry(join(src, entry.name), join(dest, entry.name), filter, modern, warnings);
		}
		return;
	}
	mkdirSync(dirname(dest), { recursive: true });
	if (/\.m?js$/i.test(src) && isDistFile(src)) {
		const result = transformJs(readFileSync(src, "utf8"), src);
		recordTransformWarnings(warnings, src, result);
		writeFileSync(dest, result.code, "utf8");
	} else {
		cpSync(src, dest);
	}
}

export async function copyAssets(dist, minify = true, modern = false, warnings = []) {
	for (const asset of ASSETS) {
		if (!asset.to) asset.to = asset.from;
		if (!asset.exclude) asset.exclude = [];
		const src = join(ROOT, asset.from);
		const dest = join(dist, asset.to);
		if (!existsSync(src)) {
			console.warn("Asset not found, skipping: " + asset.from);
			continue;
		}
		const filter = (path) => isDistFile(path) && !asset.exclude.includes(basename(path));
		copyEntry(src, dest, filter, modern, warnings);
		console.log("[copy] " + asset.from + " -> " + dest);
	}

	// Ensure WebGraphics, WebAudioVisualizer, WebAura, WebMedia, ScrollTabs, the
	// legacy polyfills and the extensions are present in dist.
	const extraDirs = [
		{ from: "Scripts/WebGraphics", to: "Scripts/WebGraphics" },
		{ from: "Scripts/WebAudioVisualizer", to: "Scripts/WebAudioVisualizer" },
		{ from: "Scripts/WebAura", to: "Scripts/WebAura" },
		{ from: "Scripts/WebMedia", to: "Scripts/WebMedia" },
		{ from: "Scripts/WebUI", to: "Scripts/WebUI" },
		{ from: "Scripts/LegacyPolyfills.js", to: "Scripts/LegacyPolyfills.js" },
		{ from: "Scripts/LVOSLoader.js", to: "Scripts/LVOSLoader.js" },
		{ from: "VulpAPI/VulpAPI.js", to: "VulpAPI/VulpAPI.js" },
		{ from: "Scripts/Messenger.js", to: "Scripts/Messenger.js" },
		{ from: "Scripts/Animation.js", to: "Scripts/Animation.js" },
		{ from: "ScrollTabs", to: "ScrollTabs" },
		{ from: EXTENSIONS_FOLDER, to: EXTENSIONS_FOLDER }
	];
	for (const d of extraDirs) {
		const src = join(ROOT, d.from);
		const dest = join(dist, d.to);
		if (existsSync(src)) {
			copyEntry(src, dest, isDistFile, modern, warnings);
			console.log("[copy] " + d.from + " -> " + dest);
		}
	}

	if (minify) {
		const cssRoots = [join(dist, "Styles"), join(dist, "Applications"), join(dist, "Scripts"), join(dist, "ScrollTabs")];
		let total = 0;
		for (const root of cssRoots) total += await minifyCssFilesInDir(root);
		console.log("[dist] minified " + total + " CSS files");
		const jsRoots = [join(dist, "Scripts"), join(dist, "ScrollTabs"), join(dist, "Applications")];
		let jsTotal = 0;
		for (const root of jsRoots) jsTotal += await minifyJsFilesInDir(root);
		console.log("[dist] minified " + jsTotal + " JS files");
		const htmlRoots = [dist];
		let htmlTotal = 0;
		for (const root of htmlRoots) htmlTotal += stripHtmlCommentsInDir(root);
		console.log("[dist] stripped comments from " + htmlTotal + " HTML files");
	}
}

/** @param {string} src */
function getExtensionScripts(src) {
	/** @type {string[]} */
	const scripts = [];
	// Match extension srcs whether they are plain script tags or wrapped in an
	// inline `document.write(...)` guard (e.g. the WebGL guard for ScreenShooter).
	const pattern = new RegExp(
		'src="([^"]*' + EXTENSIONS_FOLDER + '/[^"]*)"',
		"gi"
	);
	for (const match of src.matchAll(pattern)) scripts.push(match[1].replace(/^\.\//, ""));
	return scripts;
}

/** @param {string} src */
function getStylesheets(src) {
	/** @type {string[]} */
	const sheets = [];
	for (const match of src.matchAll(/<link\b[^>]*>/gi)) {
		const tag = match[0];
		if (!/\brel\s*=\s*["']stylesheet["']/i.test(tag)) continue;
		const href = tag.match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1];
		if (!href || /^[a-z][a-z\d+.-]*:/i.test(href) || href.startsWith("/")) continue;
		sheets.push(href.replace(/^\.\//, ""));
	}
	return sheets;
}

function writePage(dist, page, config, minify = true) {
	const srcPath = join(ROOT, config.source);
	if (!existsSync(srcPath)) {
		console.warn(config.source + " not found; skipping " + page + ".");
		return;
	}

	// Replace every <script> tag (external or inline) with the production bundle.
	// The legacy ES5 polyfills are re-added with `nomodule`, so only browsers
	// without module support download them; modern Chrome ignores the tag entirely.
	const src = bakeUiIntoHtml(readFileSync(srcPath, "utf8"));

	// Extensions are never bundled: the dist folder must not contain an
	// extension implementation baked into a bundle. The scripts the page asks
	// for are copied into the dist folder as they are and loaded separately
	// (deferred) instead, so the extension is a file that can be added, changed
	// or left out without rebuilding the bundle.
	const extensionScripts = getExtensionScripts(src);

	const extras = (config.extras || [])
		.concat(extensionScripts)
		.map((extra) => '<script src="./' + extra + '" defer></script>\n')
		.join("");
	const out = src
		.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
		.replace(
			/<\/head>/i,
			'<script nomodule src="./Scripts/LegacyPolyfills.js"></script>\n' +
			'<script nomodule src="./Scripts/Animation.js"></script>\n' +
			'<script src="./' + config.script + '" defer></script>\n' +
			extras + '</head>'
		);
	writeFileSync(join(dist, page), minify ? minifyHtml(out) : out);
	console.log("[page] " + page + " -> scripts replaced with " + config.script);
}

function writePages(dist, ie8, minify = true) {
	for (const [page, config] of Object.entries(PAGES)) writePage(dist, page, config, minify);

	if (ie8) {
		writePage(dist, "indexIE8.html", {
			source: "indexIE8.html",
			script: "desktop.ie8.dist.js",
			extras: []
		}, minify);
	}
}

function writeServiceWorker(dist, modern = false, minify = false) {
	const hash = createHash("sha256");
	const files = readdirSync(dist, { withFileTypes: true })
		.filter(d => d.isFile() && d.name !== "sw.js")
		.map(d => d.name).sort();
	for (const f of files) hash.update(f).update(readFileSync(join(dist, f)));
	const id = hash.digest("hex").slice(0, 10);
	let sw = readFileSync(join(ROOT, "Scripts/sw.js"), "utf8");
	if (modern) sw = transformJs(sw, "Scripts/sw.js").code;
	sw = sw.replace("__BUILD_ID__", id);
	if (minify) {
		const result = esbuild.transformSync(sw, { minify: true, target: "esnext", legalComments: "none" });
		sw = result.code;
	}
	writeFileSync(join(dist, "sw.js"), sw);
}

const UNITY_NOMODULE_SCRIPTS = ["Scripts/LegacyPolyfills.js", "Scripts/Animation.js"];
// The unity page has no external files to request, so the screenshot class that
// the extension would otherwise inject must be inlined with the other extras.
const UNITY_EXTRA_LIBRARIES = ["Scripts/WebGraphics/screen-shooter.dist.js"];

/** @param {string} code */
function escapeInlineScript(code) {
	return code.replace(/<\/script/gi, "<\\/script");
}

/** @param {string} code */
async function minifyJs(code, fileName = "") {
	const result = await esbuild.transform(code, minifyJsOptions(fileName));
	return escapeInlineScript(result.code);
}

/** @param {string} code */
async function minifyCss(code) {
	const result = await esbuild.transform(code, {
		loader: "css",
		minify: true,
		legalComments: "none"
	});
	return result.code.trim().replace(/<\/style/gi, "<\\/style");
}

/**
 * Conservative HTML minifier: strip comments, collapse whitespace in text and
 * between tags, but keep single spaces between inline elements so words never
 * run together. Scripts and stylesheets are injected afterwards, so their
 * contents can never be altered here.
 * @param {string} html
 */
function minifyHtml(html) {
	return html
		.replace(/<!--[\s\S]*?-->/g, "")
		.replace(/>\s+</g, (match) => (match.includes("\n") ? "><" : "> <"))
		.replace(/[ \t\r\n]+/g, " ")
		.replace(/<\s+/g, "<")
		.replace(/\s+>/g, ">")
		.trim();
}

/** Old self-decompressing pages are no longer emitted; clean up stale copies. */
const LEGACY_PACKED_FILES = [
	"index.packed.html",
	"index.packed.br",
	"unity.packed.html",
	"unity.packed.br"
];

function removeLegacyPackedFiles(dist) {
	for (const name of LEGACY_PACKED_FILES) {
		const path = join(dist, name);
		if (existsSync(path)) rmSync(path);
	}
}

/**
 * Unity build: take the finished page and inline every script and stylesheet it
 * uses, so the OS boots from one HTML file with no JS/CSS requests. Unlike the
 * normal bundles, the unity page deliberately contains the extension scripts
 * too - there is no separate file left for them to live in.
 * @param {string} dist
 */
async function writeUnityPage(dist, modern = false, minify = true) {
	const config = PAGES["index.html"];
	const srcPath = join(ROOT, config.source);
	if (!existsSync(srcPath)) {
		console.warn(config.source + " not found; skipping unity page.");
		return;
	}
	const src = bakeUiIntoHtml(readFileSync(srcPath, "utf8"));

	const cssParts = [];
	for (const sheet of getStylesheets(src)) {
		const full = join(ROOT, sheet);
		if (!existsSync(full)) {
			console.warn("Stylesheet not found, skipping: " + sheet);
			continue;
		}
		cssParts.push(readFileSync(full, "utf8"));
	}
	const cssRaw = cssParts.join("\n");
	const css = minify ? await minifyCss(cssRaw) : cssRaw;

	/** @type {{code: string, nomodule: boolean}[]} */
	const scripts = [];
	const bundlePath = join(dist, config.script);
	if (!existsSync(bundlePath)) {
		throw new Error("Unity build needs " + config.script + "; bundle is missing.");
	}
	scripts.push({ code: escapeInlineScript(readFileSync(bundlePath, "utf8")), nomodule: false });

	const extraScripts = (config.extras || [])
		.concat(UNITY_EXTRA_LIBRARIES)
		.concat(getExtensionScripts(src))
		.concat(UNITY_NOMODULE_SCRIPTS);
	for (const extra of extraScripts) {
		// Source extras live in the repo; compiled library bundles live in dist.
		const sourcePath = join(ROOT, extra);
		const full = existsSync(sourcePath) ? sourcePath : join(dist, extra);
		if (!existsSync(full)) {
			console.warn("Script not found, skipping: " + extra);
			continue;
		}
		let code = readFileSync(full, "utf8");
		if (modern && full === sourcePath) {
			// Source scripts (polyfills / animation) are not covered by copyAssets.
			code = transformJs(code, extra).code;
		}
		scripts.push({
			code: minify ? await minifyJs(code, extra) : escapeInlineScript(code),
			nomodule: UNITY_NOMODULE_SCRIPTS.includes(extra)
		});
	}

	let stripped = src
		.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
		.replace(/<link\b[^>]*>/gi, (tag) => (/rel\s*=\s*["']stylesheet["']/i.test(tag) ? "" : tag));
// Embed default wallpaper HTML before minification so it gets minified too
stripped = embedDefaultWallpaper(stripped);
let html = minify ? minifyHtml(stripped) : stripped;
	const inlineScripts = scripts
		.map((script) => "<script" + (script.nomodule ? " nomodule" : "") + ">" + script.code + "</script>")
		.join("");
	html = html.replace(/<\/head>/i, "<style>" + css + "</style></head>");
	html = html.replace(/<\/body>/i, inlineScripts + "</body>");

	const htmlBytes = Buffer.from(html, "utf8");
	const gzip = gzipSync(htmlBytes, { level: zlibConstants.Z_BEST_COMPRESSION });
	const brotli = brotliCompressSync(htmlBytes, {
		params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 11 }
	});
	writeFileSync(join(dist, "index.html"), htmlBytes);
	writeFileSync(join(dist, "index.html.gz"), gzip);
	writeFileSync(join(dist, "index.html.br"), brotli);
	const kb = (bytes) => (bytes / 1024).toFixed(1) + " KB";
	console.log(
		"[unity] index.html    -> " + kb(htmlBytes.length) + " (" +
		cssParts.length + " stylesheets, " + scripts.length + " scripts)\n" +
		"        index.html.gz -> " + kb(gzip.length) + "\n" +
		"        index.html.br -> " + kb(brotli.length)
	);
}

/**
 * Merge adjacent `Object.defineProperty(target, key, attrs)` expression
 * statements that share the same target into a single
 * `Object.defineProperties(target, { [key]: attrs, ... })` call.
 *
 * The source files keep their individual calls (readable + TypeScript sees the
 * real property descriptors); this only rewrites the temporary bundle input.
 * Only consecutive statements and side-effect-free targets (identifiers or
 * property accesses such as `Dialog.prototype`) are merged, so evaluation order
 * relative to surrounding code is unchanged. Duplicate keys stop a run so the
 * last-write-wins semantics of separate calls are preserved.
 *
 * @param {string} source
 * @param {string} fileName
 * @returns {{ code: string, calls: number, groups: number }}
 */
function mergeDefineProperties(source, fileName) {
	const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
	/** @type {{ start: number, end: number, text: string }[]} */
	const edits = [];
	let calls = 0;

	/** @param {ts.Node} node */
	const isSimpleTarget = (node) => ts.isIdentifier(node) || ts.isPropertyAccessExpression(node);

	/**
	 * Property keys can be written bare (`isOpen:`) or quoted (`"is-open":`) when
	 * they are literals; only dynamic keys need the computed `[...]` form.
	 * `__proto__` stays computed because a plain `__proto__:` key would change the
	 * object's prototype instead of creating a property.
	 *
	 * @param {ts.Expression} key
	 */
	const formatKey = (key) => {
		if (ts.isStringLiteral(key) && key.text !== "__proto__") {
			return ts.isIdentifierText(key.text, ts.ScriptTarget.Latest) ? key.text : key.getText(file);
		}
		if (ts.isNumericLiteral(key)) return key.getText(file);
		return "[" + key.getText(file) + "]";
	};

	/**
	 * @param {ts.Statement} statement
	 * @returns {{ target: string, key: string, label: string, attributes: string } | null}
	 */
	const asDefineCall = (statement) => {
		if (!ts.isExpressionStatement(statement)) return null;
		const call = statement.expression;
		if (!ts.isCallExpression(call) || call.arguments.length !== 3) return null;
		const callee = call.expression;
		if (!ts.isPropertyAccessExpression(callee)) return null;
		if (!ts.isIdentifier(callee.expression) || callee.expression.text !== "Object") return null;
		if (callee.name.text !== "defineProperty") return null;
		const [target, key, attributes] = call.arguments;
		if (!isSimpleTarget(target) || ts.isSpreadElement(key) || ts.isSpreadElement(attributes)) return null;
		return {
			target: target.getText(file),
			key: key.getText(file),
			label: formatKey(key),
			attributes: attributes.getText(file)
		};
	};

	/**
	 * @param {ts.NodeArray<ts.Statement>} statements
	 */
	const processStatements = (statements) => {
		for (let i = 0; i < statements.length; i++) {
			const first = asDefineCall(statements[i]);
			if (!first) continue;

			const keys = new Set([first.key]);
			const group = [first];
			let j = i + 1;
			for (; j < statements.length; j++) {
				const next = asDefineCall(statements[j]);
				if (!next || next.target !== first.target || keys.has(next.key)) break;
				keys.add(next.key);
				group.push(next);
			}

			if (group.length > 1) {
				const start = statements[i].getStart(file);
				const lineStart = source.lastIndexOf("\n", start - 1) + 1;
				const indent = source.slice(lineStart, start).match(/^[ \t]*/)[0];
				let text = "Object.defineProperties(" + first.target + ", {\n";
				for (const item of group) {
					text += indent + "\t" + item.label + ": " + item.attributes + ",\n";
				}
				text += indent + "});";
				edits.push({ start, end: statements[j - 1].getEnd(), text });
				calls += group.length;
			}
			i = j - 1;
		}
	};

	/** @param {ts.Node} node */
	const walk = (node) => {
		if (ts.isSourceFile(node) || ts.isBlock(node) || ts.isModuleBlock(node) ||
			ts.isCaseClause(node) || ts.isDefaultClause(node)) {
			processStatements(node.statements);
		}
		ts.forEachChild(node, walk);
	};
	walk(file);

	edits.sort((a, b) => b.start - a.start);
	let code = source;
	for (const edit of edits) {
		code = code.slice(0, edit.start) + edit.text + code.slice(edit.end);
	}
	return { code, calls, groups: edits.length };
}

/**
 * Top-level `let`/`const`/`class` names in a source file. Lebab creates these
 * from `var`/prototype declarations, but a concatenated bundle can only have
 * one global lexical binding per name (unlike repeatable `var` declarations).
 */
function topLevelLexicalDeclarations(source, file) {
	const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
	/** @type {{name: string, start: number, keyword: string, isClass?: boolean}[]} */
	const entries = [];
	for (const statement of sf.statements) {
		if (ts.isVariableStatement(statement)) {
			const flags = statement.declarationList.flags;
			if (!(flags & (ts.NodeFlags.Let | ts.NodeFlags.Const))) continue;
			const keyword = flags & ts.NodeFlags.Const ? "const" : "let";
			for (const declaration of statement.declarationList.declarations) {
				if (ts.isIdentifier(declaration.name)) {
					entries.push({ name: declaration.name.text, start: statement.getStart(sf), keyword });
				}
			}
		} else if (ts.isClassDeclaration(statement) && statement.name) {
			entries.push({ name: statement.name.text, start: statement.getStart(sf), keyword: "class", isClass: true });
		}
	}
	return entries;
}

/** @param {string} source @param {ReturnType<typeof topLevelLexicalDeclarations>} entries @param {Set<string>} duplicateNames */
function demoteLexicalDeclarations(source, entries, duplicateNames) {
	const edits = [];
	for (const entry of entries) {
		if (entry.isClass || !duplicateNames.has(entry.name)) continue;
		const end = entry.start + entry.keyword.length;
		if (source.slice(entry.start, end) === entry.keyword) edits.push({ start: entry.start, end, text: "var" });
	}
	edits.sort((a, b) => b.start - a.start);
	for (const edit of edits) source = source.slice(0, edit.start) + edit.text + source.slice(edit.end);
	return source;
}

/**
 * Demote duplicate top-level `let`/`const` declarations to `var` across all JS
 * files in a directory tree. Lebab's `let` transform turns `var` into `let`,
 * but classic scripts share one global scope, so two files declaring the same
 * `let` name collide at runtime. `var` (re)declarations are allowed.
 */
function demoteCrossFileLexicals(rootDir) {
	if (!existsSync(rootDir)) return;
	/** @type {string[]} */
	const files = [];
	function walk(dir) {
		for (const entry of readdirSync(dir, { withFileTypes: true })) {
			const full = join(dir, entry.name);
			if (entry.isDirectory()) walk(full);
			else if (/\.m?js$/i.test(entry.name)) files.push(full);
		}
	}
	walk(rootDir);
	/** @type {Map<string, string[]>} */
	const owners = new Map();
	/** @type {Map<string, {file: string, entries: ReturnType<typeof topLevelLexicalDeclarations>}[]>} */
	const perFile = new Map();
	for (const file of files) {
		const src = readFileSync(file, "utf8");
		const entries = topLevelLexicalDeclarations(src, file);
		perFile.set(file, entries);
		for (const entry of entries) {
			if (!owners.has(entry.name)) owners.set(entry.name, []);
			owners.get(entry.name).push(file);
		}
	}
	const duplicates = new Set();
	for (const [name, list] of owners) {
		if (list.length > 1) duplicates.add(name);
	}
	const typeofNames = new Set();
	for (const file of files) {
		const src = readFileSync(file, "utf8");
		for (const match of src.matchAll(/\btypeof\s+([A-Za-z_][\w$]*)/g)) typeofNames.add(match[1]);
	}
	const demoteNames = new Set([...duplicates, ...typeofNames, ...UNSAFE_LET_NAMES]);
	if (demoteNames.size === 0) return;
	for (const file of files) {
		const src = readFileSync(file, "utf8");
		const entries = perFile.get(file) || [];
		const next = demoteLexicalDeclarations(src, entries, demoteNames);
		if (next !== src) writeFileSync(file, next, "utf8");
	}
}

function readGroup(files, mergeProps, ie8, modern = false, warnings = []) {
	// IE8 has no custom elements or ES2015 built-ins, so the custom-element
	// definitions (and their HTMLSpanElement/HTMLTimeElement base classes) are
	// left out of the legacy bundle.
	const ie8Skip = new Set(["WebComponents.js"]);
	/** @type {{file: string, src: string}[]} */
	const transformed = [];
	for (const file of files) {
		if (ie8 && ie8Skip.has(file)) continue;

		// Bundle entries are relative to Scripts/ by default, but may also point at a
		// repo-root file (e.g. "ScrollTabs/ScrollTabs.js").
		const underScripts = join(SCRIPTS, file);
		const full = existsSync(underScripts) ? underScripts : join(ROOT, file);
		if (!existsSync(full)) {
			console.error("Missing source file: " + file);
			process.exitCode = 1;
			continue;
		}
		let src = readFileSync(full, "utf8");
		if (modern) {
			const result = transformJs(src, full);
			recordTransformWarnings(warnings, full, result);
			src = result.code;
		}
		transformed.push({ file, src });
	}

	if (modern) {
		/** @type {Map<string, string[]>} */
		const owners = new Map();
		/** @type {Map<string, boolean>} */
		const hasClass = new Map();
		for (const item of transformed) {
			for (const entry of topLevelLexicalDeclarations(item.src, item.file)) {
				if (!owners.has(entry.name)) owners.set(entry.name, []);
				const list = owners.get(entry.name);
				if (!list.includes(item.file)) list.push(item.file);
				if (entry.isClass) hasClass.set(entry.name, true);
			}
		}
		const duplicates = new Set();
		for (const [name, files] of owners) {
			if (files.length < 2) continue;
			duplicates.add(name);
			if (hasClass.get(name)) warnings.push({ msg: "Duplicate top-level class " + name, type: "lexical-collision" });
		}
		// Names referenced via `typeof` or known to be read before init must stay
		// `var` (hoisted) instead of becoming `let`.
		const typeofNames = new Set();
		for (const item of transformed) {
			for (const match of item.src.matchAll(/\btypeof\s+([A-Za-z_][\w$]*)/g)) typeofNames.add(match[1]);
		}
		const demoteNames = new Set([...duplicates, ...typeofNames, ...UNSAFE_LET_NAMES]);
		if (demoteNames.size) {
			for (const item of transformed) item.src = demoteLexicalDeclarations(item.src, topLevelLexicalDeclarations(item.src, item.file), demoteNames);
		}
	}

	const parts = [];
	let calls = 0;
	let groups = 0;
	for (const item of transformed) {
		let src = item.src;
		if (mergeProps) {
			const merged = mergeDefineProperties(src, item.file);
			src = merged.code;
			calls += merged.calls;
			groups += merged.groups;
		}
		parts.push("// ===== " + item.file + " =====\n" + src);
	}
	let code = parts.join("\n\n");
	let accessors = 0;
	if (ie8) {
		code = code.replace(/(\w+)\.addEventListener\(\s*"error"\s*,\s*(\w+)\s*,\s*false\s*\)/g, '$1.attachEvent("onerror", $2)');
		code = code.replace(
			/if \(target\.getElementsByClassName\) elements = target\.getElementsByClassName\(name\);/g,
			'if (target.getElementsByClassName) {\n\t\t\telements = target.getElementsByClassName(name);\n\t\t} else if (document.getElementsByClassName) {\n\t\t\tvar candidates = document.getElementsByClassName(name);\n\t\t\tvar filtered = [];\n\t\t\tfor (var i = 0; i < candidates.length; i++) {\n\t\t\t\tvar node = candidates[i];\n\t\t\t\tif (target.contains ? target.contains(node) : (target.compareDocumentPosition && (target.compareDocumentPosition(node) & 16)))\n\t\t\t\t\tfiltered.push(node);\n\t\t\t}\n\t\t\telements = filtered;\n\t\t}'
		);

		const transformed = transformAccessorsForIe8(code, "bundle.js");
		code = transpileForIe8(transformed.code, "bundle.js");
		accessors = transformed.accessors;
	}
	return { code, calls, groups, accessors, warnings };
}

function assertEs3(code, outfile) {
	try {
		parse(code, { ecmaVersion: 3, sourceType: "script" });
	} catch (error) {
		const offset = error.pos || 0;
		const excerpt = code.slice(Math.max(0, offset - 50), offset + 50);
		throw new Error("IE8 bundle " + outfile + " is not valid ES3: " + error.message + "\n" + excerpt);
	}
}


/**
 * ES3 reserved words that IE8 rejects when used as identifier property names
 * (e.g. `x.catch(...)`, `x.delete`, `x.class = 1`). Esbuild's `es5` target
 * does not quote them, so we do a targeted regex pass after minification.
 */
const ES3_RESERVED_PROPS = [
	"abstract", "boolean", "byte", "char", "class", "const", "debugger",
	"double", "enum", "export", "extends", "final", "float", "goto",
	"implements", "import", "int", "interface", "long", "native", "package",
	"private", "protected", "public", "short", "static", "super",
	"synchronized", "throws", "transient", "volatile",
	// ES1 keywords also forbidden as property names in IE8:
	"catch", "delete", "finally", "in", "instanceof", "new",
	"return", "switch", "throw", "try", "typeof", "void", "with"
];

/**
 * Rewrite `expr.keyword` property accesses to bracket notation so IE8 does
 * not choke on reserved words in property position.
 *
 * @param {string} code
 * @returns {string}
 */
function quoteReservedProperties(code) {
	const pattern = new RegExp(
		"\\.(" + ES3_RESERVED_PROPS.join("|") + ")(?=[^A-Za-z0-9_$]|$)",
		"g"
	);
	return code.replace(pattern, function(_, kw) { return "[\"" + kw + "\"]"; });
}

/**
 * Apply patches required specifically for IE8:
 * 1. Disable theme setting/loading so <body> class mutations and theme lookups don't crash
 * 2. Disable console interception on load
 */
function applyIe8SpecificPatches(code) {
	// Disable theme application functions in IE8 (return early)
	code = code.replace(/function setThemeOption\([^)]*\)\s*\{/, "$&return;");
	code = code.replace(/function loadThemeSetting\([^)]*\)\s*\{/, "$&return;");

	// Disable bindConsole
	code = code.replace(/var bindConsole\s*=\s*true;/, "var bindConsole = false;");
	// Disable interceptor.bindage()
	code = code.replace(/interceptor\.bindage\(\);?/, "void 0");

	return code;
}
/**
 * Run one build into `dist`.
 * @param {{modern: boolean, minify: boolean, ie8: boolean, unity: boolean, withAssets: boolean, dist: string, label: string}} cfg
 */
function firstElement(html) {
	html = html.trim();
	const openMatch = html.match(/^<([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>/);
	if (!openMatch) return null;
	const tag = openMatch[1].toLowerCase();
	const tokenRegex = new RegExp("</?" + tag + "\\b[^>]*>", "gi");
	let depth = 0;
	let match;
	let end = -1;
	tokenRegex.lastIndex = 0;
	while ((match = tokenRegex.exec(html)) !== null) {
		if (match.index < openMatch.index) continue;
		if (match[0].startsWith("</")) depth--;
		else depth++;
		if (depth === 0) { end = tokenRegex.lastIndex; break; }
	}
	if (end === -1) return null;
	return html.slice(0, end);
}

function embedDefaultWallpaper(html) {
	return html.replace(/<iframe\b[^>]*id=["']wallpaper-frame["'][^>]*>[\s\S]*?<\/iframe>/i, (match) => {
		const srcMatch = match.match(/src=["']([^"']+)["']/i);
		if (!srcMatch) return match;
		const src = srcMatch[1];
		if (/^https?:/i.test(src)) return match;
		const filePath = join(ROOT, src);
		if (!existsSync(filePath)) return match;
		const fcHtml = readFileSync(filePath, "utf8");
		const bodyMatch = fcHtml.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
		if (!bodyMatch) return match;
		const first = firstElement(bodyMatch[1]);
		if (!first) return match;
		return first;
	});
}

function copySourceHtml(dist) {
	for (const name of ["index.html", "mobile.html", "indexIE8.html"]) {
		const src = join(ROOT, name);
		if (existsSync(src)) {
			if (name === "index.html") {
				const html = embedDefaultWallpaper(readFileSync(src, "utf8"));
				writeFileSync(join(dist, name), html, "utf8");
				console.log("[copy] " + name + " -> " + join(dist, name));
			} else {
				cpSync(src, join(dist, name));
				console.log("[copy] " + name + " -> " + join(dist, name));
			}
		}
	}
}

async function buildVariant(cfg) {
	const { modern, minify, ie8, unity, withAssets, dist, label, sourceHtml = false } = cfg;
	console.log("Dist folder: " + dist + (label ? " [" + label + "]" : ""));
	if (modern) console.log("[modern] Lebab ES6 transforms enabled (" + (minify ? "minified" : "readable") + ").");

	/** @type {{line?: number, msg?: string, type?: string, file?: string}[]} */
	const lebabWarnings = [];

	if (!existsSync(dist)) mkdirSync(dist, { recursive: true });
	removeLegacyPackedFiles(dist);

	// Readable modern variant: keep source HTML/scripts layout (no bundling) so
	// transpilation bugs can be traced back to the original file.
	if (sourceHtml) {
		if (withAssets) await copyAssets(dist, false, modern, lebabWarnings);
		// Also copy the full Scripts/ tree transpiled (apps/extensions/load order
		// depend on individual script files referenced by source HTML).
		copyEntry(join(ROOT, "Scripts"), join(dist, "Scripts"), isDistFile, modern, lebabWarnings);
		if (modern) demoteCrossFileLexicals(join(dist, "Scripts"));
		// Build the deferred library bundles too, so the source-HTML page can load
		// them (graphics.dist.js, html-in-canvas.dist.js, screen-shooter.dist.js).
		for (const [outfile, files] of Object.entries(LIBRARIES)) {
			const group = readGroup(files, true, false, modern, lebabWarnings);
			const result = await esbuild.transform(group.code, {
				minify: false,
				target: "esnext",
				legalComments: "inline"
			});
			const outPath = join(dist, outfile);
			mkdirSync(dirname(outPath), { recursive: true });
			writeFileSync(outPath, result.code);
		}
		copySourceHtml(dist);
		writeServiceWorker(dist, modern, minify);
		if (modern && lebabWarnings.length) {
			console.log("[modern] " + lebabWarnings.length + " Lebab warnings (skipped/unsupported rewrites kept as-is).");
		}
		return;
	}

	for (const [outfile, files] of Object.entries(BUNDLES)) {
		const group = readGroup(files, true, false, modern, lebabWarnings);
					const result = await esbuild.transform(group.code, {
				minify,
				target: "esnext",
				legalComments: minify ? "none" : "inline"
			});

		const outPath = join(dist, outfile);
		const bundleCode = result.code.replace(/(['"])\.\/Scripts\/sw\.js\1/g, "$1./sw.js$1");
		writeFileSync(outPath, bundleCode);
		const bytes = Buffer.byteLength(bundleCode);
		console.log(
			(minify ? "[dist] " : "[dev ] ") +
			outfile.padEnd(20) +
			" -> " +
			(bytes / 1024).toFixed(1) + " KB (" + files.length + " files)"
		);
	}

	for (const [outfile, files] of Object.entries(LIBRARIES)) {
		const group = readGroup(files, true, false, modern, lebabWarnings);
					const result = await esbuild.transform(group.code, {
				minify,
				target: "esnext",
				legalComments: minify ? "none" : "inline"
			});
		const outPath = join(dist, outfile);
		mkdirSync(dirname(outPath), { recursive: true });
		writeFileSync(outPath, result.code);
		const bytes = Buffer.byteLength(result.code);
		console.log(
			(minify ? "[dist] " : "[dev ] ") +
			outfile.padEnd(42) +
			" -> " +
			(bytes / 1024).toFixed(1) + " KB (" + files.length + " files)"
		);
	}

	if (withAssets) await copyAssets(dist, minify, modern, lebabWarnings);
	if (modern) demoteCrossFileLexicals(join(dist, "Scripts"));
	writePages(dist, false, minify);
	writeServiceWorker(dist, modern, minify);
	if (unity) await writeUnityPage(dist, modern, minify);

	if (modern && lebabWarnings.length) {
		console.log("[modern] " + lebabWarnings.length + " Lebab warnings (skipped/unsupported rewrites kept as-is).");
		for (const warning of lebabWarnings.slice(0, 10)) {
			const where = warning.file ? basename(warning.file) + ":" + (warning.line || "?") : "?:?";
			console.log("  - " + where + " " + (warning.msg || warning.type || "warning"));
		}
		if (lebabWarnings.length > 10) console.log("  ... " + (lebabWarnings.length - 10) + " more");
	}
}

/** @typedef {{ ie8?: boolean, modern?: boolean }} BuildOptions */
/** @param {BuildOptions} [options] */
export default async function build(options) {
	const noMinify = process.argv.includes("--no-minify");
	const mergeProps = !process.argv.includes("--no-merge-props");
	const modern = options?.modern || process.argv.includes("--modern");
	let ie8 = options?.ie8 || process.argv.includes("--ie8");
	if (modern && ie8) {
		console.warn("[modern] --ie8 is ignored: ES6 output cannot target IE8.");
		ie8 = false;
	}
	const unity = !process.argv.includes("--no-unity");
	const withAssets = !process.argv.includes("--no-assets");

	if (modern) {
		const outArg = process.argv.find((arg) => arg.startsWith("--out="));
		if (outArg) {
			// Explicit output: one variant. --no-minify = readable source layout for debugging;
			// default = minified optimized bundle like normal dist (with ES6 step).
			const dist = resolveDist(true);
			await buildVariant({ modern: true, minify: !noMinify, ie8: false, unity: noMinify ? false : unity, withAssets, dist, label: noMinify ? "modern/dev" : "modern/dist", sourceHtml: !!noMinify });
			console.log("\nDone.");
			return;
		}
		// Two variants:
		// - Dist/modern/      : minified + same optimizations as the normal dist (ES6 step inserted).
		// - Dist/modern/dev/  : readable ES6, HTML kept as-is, for debugging transpilation.
		const distOut = resolveDist(true);
		const devOut = resolveDist(true, "dev");
		await buildVariant({ modern: true, minify: false, ie8: false, unity: false, withAssets, dist: devOut, label: "modern/dev", sourceHtml: true });
		await buildVariant({ modern: true, minify: true, ie8: false, unity, withAssets, dist: distOut, label: "modern/dist" });
		console.log("\nDone.");
		return;
	}

	const dist = resolveDist(false);
	console.log("Dist folder: " + dist);

	/** @type {{line?: number, msg?: string, type?: string, file?: string}[]} */
	const lebabWarnings = [];

	if (!existsSync(dist)) mkdirSync(dist, { recursive: true });
	removeLegacyPackedFiles(dist);

	for (const [outfile, files] of Object.entries(BUNDLES)) {
		const group = readGroup(files, mergeProps, false, false, lebabWarnings);
		const result = await esbuild.transform(group.code, {
			minify: !noMinify,
			target: "esnext",
			legalComments: !noMinify ? "none" : "inline"
		});

		const outPath = join(dist, outfile);
		const bundleCode = result.code.replace(/(['"])\.\/Scripts\/sw\.js\1/g, "$1./sw.js$1");
		writeFileSync(outPath, bundleCode);
		const bytes = Buffer.byteLength(bundleCode);
		const merged = mergeProps && group.groups
			? " [" + group.calls + " defineProperty -> " + group.groups + " defineProperties]"
			: "";
		console.log(
			(noMinify ? "[dev ] " : "[dist] ") +
			outfile.padEnd(20) +
			" -> " +
			(bytes / 1024).toFixed(1) + " KB (" + files.length + " files)" +
			merged
		);

		if (!ie8) continue;

		const ie8Group = readGroup(files, mergeProps, true, false, lebabWarnings);
		const ie8Result = await esbuild.transform(ie8Group.code, {
			minify: !noMinify,
			target: "es5",
			legalComments: !noMinify ? "none" : "inline"
		});
		const ie8Outfile = outfile.replace(/\.dist\.js$/, ".ie8.dist.js");
		const ie8Code = applyIe8SpecificPatches(quoteReservedProperties(ie8Result.code));
		assertEs3(ie8Code, ie8Outfile);
		writeFileSync(join(dist, ie8Outfile), ie8Code);
		console.log(
			"[ie8 ] " +
			ie8Outfile.padEnd(20) +
			" -> " +
			(Buffer.byteLength(ie8Code) / 1024).toFixed(1) + " KB (" +
			ie8Group.accessors + " accessor names)"
		);
	}

	for (const [outfile, files] of Object.entries(LIBRARIES)) {
		const group = readGroup(files, mergeProps, false, false, lebabWarnings);
		const result = await esbuild.transform(group.code, {
			minify: !noMinify,
			target: "esnext",
			legalComments: !noMinify ? "none" : "inline"
		});
		const outPath = join(dist, outfile);
		mkdirSync(dirname(outPath), { recursive: true });
		writeFileSync(outPath, result.code);
		const bytes = Buffer.byteLength(result.code);
		console.log(
			(noMinify ? "[dev ] " : "[dist] ") +
			outfile.padEnd(42) +
			" -> " +
			(bytes / 1024).toFixed(1) + " KB (" + files.length + " files)"
		);
	}

	if (withAssets) await copyAssets(dist, !noMinify, false, lebabWarnings);
	writePages(dist, ie8, !noMinify);
	writeServiceWorker(dist, false, !noMinify);
	if (unity) await writeUnityPage(dist, false);

	console.log("\nDone.");
}


export {
	BUNDLES,
	LIBRARIES,
	UNITY_EXTRA_LIBRARIES,
	PAGES,
	ROOT,
	UNITY_NOMODULE_SCRIPTS,
	getExtensionScripts,
	getStylesheets,
	minifyHtml,
	readGroup,
	resolveDist
};

const isMain = Boolean(process.argv[1]) && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain && (process.argv.includes("--help") || process.argv.includes("-h"))) {
	console.log("VulpOS build script.\n\nOptions:\n  --modern          write an ES6 (Lebab) build into Dist/modern\n  --no-unity        keep index.html as the normal multi-file page\n  --no-minify       emit readable (unminified) bundles\n  --no-merge-props  keep individual Object.defineProperty calls\n  --ie8             also emit accessor-free *.ie8.dist.js bundles\n  --out=DIR         write output into DIR instead of Dist\n  --no-assets       skip copying static assets (used by tests)\n  --help            show this help");
} else if (isMain) {
	build().catch(function (err) {
		console.error(err);
		process.exit(1);
	});
}

