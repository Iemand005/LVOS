#!/usr/bin/env node

/**
 * Collects size/compression/build-time stats for VulpOS source and build outputs.
 *
 * Usage:
 *   node tools/build-stats.js                 # measure existing artifacts + ES6 compile path
 *   node tools/build-stats.js --rebuild       # also run clean builds in temp dirs and time them
 *   node tools/build-stats.js --json          # machine-readable output
 *   node tools/build-stats.js --rebuild --json
 *
 * Notes:
 * - "raw" = bytes on disk.
 * - "gzip"/"brotli" are recomputed from the file contents (max compression) so
 *   comparisons are apples-to-apples even when sidecar files are missing/stale.
 * - Build timings use temp output dirs and --no-assets --no-unity by default to
 *   measure bundling/transform cost; pass --with-assets to include asset copy.
 */
import { readFileSync, existsSync, readdirSync, statSync, mkdtempSync, rmSync } from "fs";
import { join, relative, resolve } from "path";
import { tmpdir } from "os";
import { gzipSync, brotliCompressSync, constants as zlibConstants } from "zlib";
import { performance } from "perf_hooks";
import { execFileSync } from "child_process";
import { fileURLToPath, pathToFileURL } from "url";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const args = process.argv.slice(2);
const asJson = args.includes("--json");
const doRebuild = args.includes("--rebuild");
const withAssets = args.includes("--with-assets");

function bytes(n) {
	if (n == null || Number.isNaN(n)) return "-";
	if (n < 1024) return n + " B";
	if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " KB";
	return (n / (1024 * 1024)).toFixed(2) + " MB";
}
function pct(n, d) { return d ? ((n / d) * 100).toFixed(1) + "%" : "-"; }
function signed(n) { return (n > 0 ? "+" : "") + n; }
function ms(n) { return n < 1000 ? n.toFixed(0) + " ms" : (n / 1000).toFixed(2) + " s"; }

function readBuf(path) {
	try { return readFileSync(path); } catch { return null; }
}
function sizeOf(path) {
	try { return statSync(path).size; } catch { return null; }
}
function gzipBuf(buf) { return gzipSync(buf, { level: zlibConstants.Z_BEST_COMPRESSION }); }
function brotliBuf(buf) {
	return brotliCompressSync(buf, {
		params: {
			[zlibConstants.BROTLI_PARAM_QUALITY]: 11
		}
	});
}

function walkFiles(dir, filter) {
	const out = [];
	if (!existsSync(dir)) return out;
	for (const e of readdirSync(dir, { withFileTypes: true })) {
		const full = join(dir, e.name);
		if (e.isDirectory()) out.push(...walkFiles(full, filter));
		else if (!filter || filter(full, e.name)) out.push(full);
	}
	return out;
}
function dirStats(dir, filter) {
	const files = walkFiles(dir, filter);
	let total = 0;
	for (const f of files) total += statSync(f).size;
	return { files: files.length, bytes: total };
}

function fileReport(label, path) {
	const buf = readBuf(path);
	if (!buf) return { label, path: relative(ROOT, path), missing: true };
	const gz = gzipBuf(buf);
	const br = brotliBuf(buf);
	return {
		label,
		path: relative(ROOT, path),
		bytes: buf.length,
		gzip: gz.length,
		brotli: br.length,
		gzipRatio: +(gz.length / buf.length).toFixed(4),
		brotliRatio: +(br.length / buf.length).toFixed(4)
	};
}

function compare(a, b) {
	if (!a || !b || a.missing || b.missing) return null;
	return {
		a: a.label, b: b.label,
		bytes: b.bytes - a.bytes,
		bytesPct: pct(b.bytes - a.bytes, a.bytes),
		gzip: b.gzip - a.gzip,
		gzipPct: pct(b.gzip - a.gzip, a.gzip),
		brotli: b.brotli - a.brotli,
		brotliPct: pct(b.brotli - a.brotli, a.brotli)
	};
}

function printTable(title, rows, cols) {
	console.log("\n=== " + title + " ===");
	const formatted = rows.map((r) => {
		const o = { ...r };
		if (r.missing) {
			o.bytes = "(missing)"; o.gzip = "-"; o.brotli = "-"; o.gzipRatio = "-"; o.brotliRatio = "-";
		} else {
			if (typeof r.bytes === "number") o.bytes = bytes(r.bytes) + ` (${r.bytes})`;
			if (typeof r.gzip === "number") o.gzip = bytes(r.gzip) + ` (${r.gzip})`;
			if (typeof r.brotli === "number") o.brotli = bytes(r.brotli) + ` (${r.brotli})`;
			if (typeof r.gzipRatio === "number") o.gzipRatio = (r.gzipRatio * 100).toFixed(1) + "%";
			if (typeof r.brotliRatio === "number") o.brotliRatio = (r.brotliRatio * 100).toFixed(1) + "%";
		}
		return o;
	});
	const widths = {};
	for (const c of cols) widths[c] = Math.max(c.length, ...formatted.map((r) => String(r[c] ?? "").length));
	console.log(cols.map((c) => String(c).padEnd(widths[c])).join("  "));
	console.log(cols.map((c) => "-".repeat(widths[c])).join("  "));
	for (const r of formatted) console.log(cols.map((c) => String(r[c] ?? "").padEnd(widths[c])).join("  "));
}

function printKV(title, obj) {
	console.log("\n=== " + title + " ===");
	for (const [k, v] of Object.entries(obj)) console.log(`${k}: ${v}`);
}

async function measureEs6Compile() {
	const mod = await import(pathToFileURL(join(ROOT, "tools/es6-compile.js")).href);
	const { transformJs, ES6_TRANSFORMS } = mod;
	const jsFilter = (full, name) => /\.m?js$/i.test(name) && !full.includes(`${join("Scripts", "PIE")}`);
	const allJs = walkFiles(join(ROOT, "Scripts"), jsFilter);

	let agg = { files: 0, ok: 0, skipped: 0, warnings: 0, ms: 0, src: 0, out: 0, gzSrc: 0, gzOut: 0, brSrc: 0, brOut: 0 };
	const perFile = [];
	for (const f of allJs) {
		const src = readFileSync(f, "utf8");
		const srcBuf = Buffer.from(src);
		const t0 = performance.now();
		let r;
		try {
			r = transformJs(src, relative(ROOT, f), ES6_TRANSFORMS);
		} catch (e) {
			perFile.push({ file: relative(ROOT, f), error: String(e.message || e) });
			continue;
		}
		const dt = performance.now() - t0;
		const outBuf = Buffer.from(r.code);
		const gzSrc = gzipBuf(srcBuf), gzOut = gzipBuf(outBuf);
		const brSrc = brotliBuf(srcBuf), brOut = brotliBuf(outBuf);
		agg.files++; agg.ms += dt; agg.src += srcBuf.length; agg.out += outBuf.length;
		agg.gzSrc += gzSrc.length; agg.gzOut += gzOut.length; agg.brSrc += brSrc.length; agg.brOut += brOut.length;
		agg.warnings += (r.warnings || []).length;
		if (r.skipped) agg.skipped++; else agg.ok++;
		perFile.push({
			file: relative(ROOT, f),
			skipped: !!r.skipped,
			warnings: (r.warnings || []).length,
			ms: +dt.toFixed(2),
			src: srcBuf.length,
			out: outBuf.length,
			delta: outBuf.length - srcBuf.length,
			gzip: gzOut.length - gzSrc.length,
			brotli: brOut.length - brSrc.length
		});
	}
	perFile.sort((a, b) => (b.ms || 0) - (a.ms || 0));
	return {
		transforms: ES6_TRANSFORMS,
		aggregate: {
			...agg,
			ms: +agg.ms.toFixed(2),
			delta: agg.out - agg.src,
			gzipDelta: agg.gzOut - agg.gzSrc,
			brotliDelta: agg.brOut - agg.brSrc
		},
		slowest: perFile.filter(x => !x.error).slice(0, 10),
		skipped: perFile.filter(x => x.skipped).map(x => x.file),
		errors: perFile.filter(x => x.error)
	};
}

function measureBuilds() {
	const builds = [
		{ name: "normal (minified)", args: ["build.js"] },
		{ name: "normal (dev/no-minify)", args: ["build.js", "--no-minify"] },
		{ name: "modern dist (minified, ES6)", args: ["build.js", "--modern"] },
		{ name: "modern dev (readable ES6)", args: ["build.js", "--modern", "--no-minify"] },
		{ name: "ie8 (minified)", args: ["build.js", "--ie8"] }
	];
	const results = [];
	for (const b of builds) {
		const out = mkdtempSync(join(tmpdir(), "lvos-stat-"));
		const cmdArgs = [join(ROOT, "build.js"), ...b.args.slice(1), "--no-unity", "--out=" + out];
		if (!withAssets) cmdArgs.push("--no-assets");
		const t0 = performance.now();
		let ok = true, error = null, stdout = "";
		try {
			stdout = execFileSync(process.execPath, cmdArgs, {
				cwd: ROOT, encoding: "utf8", timeout: 10 * 60 * 1000, stdio: ["ignore", "pipe", "pipe"]
			});
		} catch (e) {
			ok = false;
			error = String((e && e.stderr) || (e && e.message) || e).slice(0, 500);
		}
		const msTotal = performance.now() - t0;
		const desktop = fileReport("desktop", join(out, "desktop.dist.js"));
		const mobile = fileReport("mobile", join(out, "mobile.dist.js"));
		const sw = fileReport("sw", join(out, "sw.js"));
		// --ie8 emits *.ie8.dist.js alongside the normal bundles.
		const ie8Build = b.args.includes("--ie8");
		const ie8Desktop = ie8Build ? fileReport("ie8 desktop", join(out, "desktop.ie8.dist.js")) : null;
		const ie8Mobile = ie8Build ? fileReport("ie8 mobile", join(out, "mobile.ie8.dist.js")) : null;
		const scriptsDir = dirStats(join(out, "Scripts"), (f, n) => /\.m?js$/i.test(n));
		const totalJs = [desktop, mobile, sw].filter(r => !r.missing).reduce((s, r) => s + r.bytes, 0);
		const totalGzip = [desktop, mobile, sw].filter(r => !r.missing).reduce((s, r) => s + r.gzip, 0);
		const totalBrotli = [desktop, mobile, sw].filter(r => !r.missing).reduce((s, r) => s + r.brotli, 0);
		results.push({
			name: b.name, ok, ms: +msTotal.toFixed(1), error,
			desktop, mobile, sw, ie8Desktop, ie8Mobile,
			scriptsDir: scriptsDir.files ? scriptsDir : null,
			totals: { jsBytes: totalJs, jsGzip: totalGzip, jsBrotli: totalBrotli }
		});
		try { rmSync(out, { recursive: true, force: true }); } catch {}
	}
	return results;
}

function sourceSummary() {
	const scriptsJs = dirStats(join(ROOT, "Scripts"), (f, n) => /\.m?js$/i.test(n));
	const scriptsAll = dirStats(join(ROOT, "Scripts"));
	const extensions = dirStats(join(ROOT, "Scripts/Extensions"), (f, n) => /\.js$/i.test(n));
	const webgraphics = dirStats(join(ROOT, "Scripts/WebGraphics"), (f, n) => /\.js$/i.test(n));
	const styles = dirStats(join(ROOT, "Styles"), (f, n) => /\.css$/i.test(n));
	const apps = dirStats(join(ROOT, "Applications"));
	const dist = dirStats(join(ROOT, "Dist"));
	const distModern = dirStats(join(ROOT, "Dist/modern"));
	const distModernDev = dirStats(join(ROOT, "Dist/modern/dev"));
	return { scriptsJs, scriptsAll, extensions, webgraphics, styles, apps, dist, distModern, distModernDev };
}

const report = {
	generatedAt: new Date().toISOString(),
	node: process.version,
	platform: process.platform,
	source: sourceSummary(),
	artifacts: [
		fileReport("normal desktop.dist.js", join(ROOT, "Dist/desktop.dist.js")),
		fileReport("modern desktop.dist.js", join(ROOT, "Dist/modern/desktop.dist.js")),
		fileReport("ie8 desktop.dist.js", join(ROOT, "Dist/desktop.ie8.dist.js")),
		fileReport("normal mobile.dist.js", join(ROOT, "Dist/mobile.dist.js")),
		fileReport("modern mobile.dist.js", join(ROOT, "Dist/modern/mobile.dist.js")),
		fileReport("ie8 mobile.dist.js", join(ROOT, "Dist/mobile.ie8.dist.js")),
		fileReport("normal index.html", join(ROOT, "Dist/index.html")),
		fileReport("modern index.html", join(ROOT, "Dist/modern/index.html")),
		fileReport("normal index.html.gz", join(ROOT, "Dist/index.html.gz")),
		fileReport("modern index.html.gz", join(ROOT, "Dist/modern/index.html.gz")),
		fileReport("normal index.html.br", join(ROOT, "Dist/index.html.br")),
		fileReport("modern index.html.br", join(ROOT, "Dist/modern/index.html.br")),
		fileReport("normal sw.js", join(ROOT, "Dist/sw.js")),
		fileReport("modern sw.js", join(ROOT, "Dist/modern/sw.js")),
		fileReport("normal unity.html", join(ROOT, "Dist/unity.html")),
		fileReport("normal unity.html.gz", join(ROOT, "Dist/unity.html.gz")),
		fileReport("normal unity.html.br", join(ROOT, "Dist/unity.html.br")),
		fileReport("source WindowManager.js", join(ROOT, "Scripts/WindowManager.js")),
		fileReport("es6-compile WindowManager.js", join(ROOT, "build/es6/WindowManager.js")),
		fileReport("modern/dev WindowManager.js", join(ROOT, "Dist/modern/dev/Scripts/WindowManager.js"))
	],
	es6CompilePath: await measureEs6Compile(),
	builds: doRebuild ? measureBuilds() : null
};

const a = Object.fromEntries(report.artifacts.map(x => [x.label, x]));
report.comparisons = {
	desktop_normal_vs_modern: compare(a["normal desktop.dist.js"], a["modern desktop.dist.js"]),
	mobile_normal_vs_modern: compare(a["normal mobile.dist.js"], a["modern mobile.dist.js"]),
	index_normal_vs_modern: compare(a["normal index.html"], a["modern index.html"]),
	sw_normal_vs_modern: compare(a["normal sw.js"], a["modern sw.js"]),
	desktop_normal_vs_ie8: compare(a["normal desktop.dist.js"], a["ie8 desktop.dist.js"]),
	wm_source_vs_es6compile: compare(a["source WindowManager.js"], a["es6-compile WindowManager.js"]),
	wm_source_vs_modernDev: compare(a["source WindowManager.js"], a["modern/dev WindowManager.js"])
};

if (asJson) {
	console.log(JSON.stringify(report, null, 2));
	process.exit(0);
}

console.log("VulpOS build/source size stats");
console.log("Generated: " + report.generatedAt);
console.log("Node: " + report.node + "  Platform: " + report.platform);
console.log("Root: " + ROOT);

printKV("Source / output folders", {
	"Scripts/*.js": `${report.source.scriptsJs.files} files, ${bytes(report.source.scriptsJs.bytes)} (${report.source.scriptsJs.bytes})`,
	"Scripts/* (all)": `${report.source.scriptsAll.files} files, ${bytes(report.source.scriptsAll.bytes)} (${report.source.scriptsAll.bytes})`,
	"Scripts/Extensions/*.js": `${report.source.extensions.files} files, ${bytes(report.source.extensions.bytes)} (${report.source.extensions.bytes})`,
	"Scripts/WebGraphics/*.js": `${report.source.webgraphics.files} files, ${bytes(report.source.webgraphics.bytes)} (${report.source.webgraphics.bytes})`,
	"Styles/*.css": `${report.source.styles.files} files, ${bytes(report.source.styles.bytes)} (${report.source.styles.bytes})`,
	"Applications/* (all)": `${report.source.apps.files} files, ${bytes(report.source.apps.bytes)} (${report.source.apps.bytes})`,
	"Dist/* (all)": `${report.source.dist.files} files, ${bytes(report.source.dist.bytes)} (${report.source.dist.bytes})`,
	"Dist/modern/* (all)": `${report.source.distModern.files} files, ${bytes(report.source.distModern.bytes)} (${report.source.distModern.bytes})`,
	"Dist/modern/dev/* (all)": `${report.source.distModernDev.files} files, ${bytes(report.source.distModernDev.bytes)} (${report.source.distModernDev.bytes})`
});

printTable("Artifacts (recomputed gzip/brotli)", report.artifacts,
	["label", "bytes", "gzip", "brotli", "gzipRatio", "brotliRatio", "path"]);

console.log("\n=== Key comparisons (B - A) ===");
for (const [name, c] of Object.entries(report.comparisons)) {
	if (!c) { console.log(name + ": n/a"); continue; }
	console.log(`${name}: raw ${signed(c.bytes)} (${c.bytesPct}), gzip ${signed(c.gzip)} (${c.gzipPct}), brotli ${signed(c.brotli)} (${c.brotliPct})`);
}

const e = report.es6CompilePath;
printKV("ES6 compile path (tools/es6-compile.js / Lebab)", {
	"Transforms": e.transforms.join(", "),
	"Files": `${e.aggregate.files} (ok ${e.aggregate.ok}, skipped ${e.aggregate.skipped}, warnings ${e.aggregate.warnings}, errors ${e.errors.length})`,
	"Time": ms(e.aggregate.ms),
	"Raw": `${bytes(e.aggregate.src)} -> ${bytes(e.aggregate.out)} (${signed(e.aggregate.delta)}, ${pct(e.aggregate.delta, e.aggregate.src)})`,
	"Gzip": `${bytes(e.aggregate.gzSrc)} -> ${bytes(e.aggregate.gzOut)} (${signed(e.aggregate.gzipDelta)}, ${pct(e.aggregate.gzipDelta, e.aggregate.gzSrc)})`,
	"Brotli": `${bytes(e.aggregate.brSrc)} -> ${bytes(e.aggregate.brOut)} (${signed(e.aggregate.brotliDelta)}, ${pct(e.aggregate.brotliDelta, e.aggregate.brSrc)})`
});
console.log("Slowest files:");
for (const f of e.slowest) {
	console.log(`  - ${f.file}: ${ms(f.ms)}, raw ${signed(f.delta)} (${pct(f.delta, f.src)}), gzip ${signed(f.gzip)}, brotli ${signed(f.brotli)}${f.skipped ? " [skipped]" : ""}${f.warnings ? ` [warnings ${f.warnings}]` : ""}`);
}
if (e.skipped.length) console.log("Skipped (already ESM/unsupported): " + e.skipped.join(", "));
if (e.errors.length) console.log("Errors: " + e.errors.map(x => x.file + ": " + x.error).join(" | "));

if (report.builds) {
	console.log("\n=== Build timings (temp out dirs, " + (withAssets ? "with assets" : "--no-assets") + ", --no-unity) ===");
	for (const b of report.builds) {
		if (!b.ok) { console.log(`- ${b.name}: FAILED in ${ms(b.ms)}${b.error ? " :: " + b.error : ""}`); continue; }
		console.log(`- ${b.name}: ${ms(b.ms)} | JS total raw ${bytes(b.totals.jsBytes)} gzip ${bytes(b.totals.jsGzip)} brotli ${bytes(b.totals.jsBrotli)}`);
		for (const k of ["desktop", "mobile", "sw", "ie8Desktop", "ie8Mobile"]) {
			const r = b[k]; if (!r || r.missing) continue;
			console.log(`    ${r.label}: raw ${bytes(r.bytes)} gzip ${bytes(r.gzip)} (${pct(r.gzip, r.bytes)}) brotli ${bytes(r.brotli)} (${pct(r.brotli, r.bytes)})`);
		}
		if (b.scriptsDir) console.log(`    scripts dir: ${b.scriptsDir.files} JS files, raw ${bytes(b.scriptsDir.bytes)} (unbundled/readable layout)`);
	}
	const ok = report.builds.filter(b => b.ok);
	if (ok.length) {
		const fastest = [...ok].sort((x,y)=>x.ms-y.ms)[0];
		console.log(`Fastest: ${fastest.name} (${ms(fastest.ms)})`);
	}
} else {
	console.log("\n(Build timings omitted; run with --rebuild to measure build speed.)");
	console.log("Note: modern --no-minify with --out builds the readable source-layout variant (no bundled desktop.dist.js), so its JS total reflects only sw.js.");
}
