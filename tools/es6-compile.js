import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { transform } from "lebab";

/**
 * Default Lebab transforms for the modern build.
 *
 * We intentionally skip `let` and `commonjs`:
 * - `let` creates lexical (TDZ) bindings that break this globals-based
 *   codebase when scripts are concatenated or loaded as separate <script> tags.
 * - `class` is now enabled; constructor functions that rely on hoisting or on
 *   being redeclared across files have been adjusted (moved after use, deduped).
 * - `commonjs` is not used by the browser sources.
 * The remaining transforms still produce clear ES6 syntax (arrows, template
 * literals, for-of, spread/rest, object methods/shorthand, default params, ...).
 */
export const ES6_TRANSFORMS = [
	// "class" intentionally omitted: class declarations are not hoisted, and this
	// globals-based codebase relies on function hoisting across files. Transforming
	// constructors (e.g. Vector, WindowManager) to classes breaks load order.
	"arrow",
	"arrow-return",
	"for-of",
	"for-each",
	"arg-rest",
	"arg-spread",
	"obj-method",
	"obj-shorthand",
	"no-strict",
	"exponent",
	"multi-var",
	"template",
	"default-param",
	"includes"
];

function isRecastCommentError(error) {
	const message = (error && error.message) || String(error || "");
	return /reading ['"]loc['"]/.test(message) || /Unterminated comment/.test(message);
}

/** A trailing comment block that Lebab/recast cannot print is stashed verbatim. */
function splitTrailingComments(source) {
	const match = source.match(/(\s*(?:\/\*(?:[^*]|\*(?!\/))*\*\/|\/\/[^\n]*(?:\r?\n|$))+\s*)$/);
	if (!match || !match[1].trim() || match[1].length >= source.length) return null;
	return { body: source.slice(0, source.length - match[1].length), suffix: match[1] };
}

function isModuleSource(source) {
	const code = source.replace(/^#![^\n]*\r?\n/, "");
	// Lebab's parser runs in script mode; real ESM files are already ES6+ and
	// must be copied unchanged (transforming them would throw on import/export).
	return /(?:^|\r?\n)\s*(?:import|export)\s/.test(code);
}

function runTransform(source, transforms) {
	return transform(source, transforms);
}

/**
 * Transform one source file to ES6 with Lebab.
 * @param {string} source
 * @param {string} [fileName] Only used to make warnings readable.
 * @param {string[]} [transforms]
 * @returns {{code: string, warnings: {line?: number, msg?: string, type?: string, file?: string}[], skipped: boolean}}
 */
export function transformJs(source, fileName = "", transforms = ES6_TRANSFORMS) {
	if (isModuleSource(source)) {
		return { code: source, warnings: [], skipped: true };
	}

	let result = null;
	let suffix = "";
	let lastError = null;
	try {
		result = runTransform(source, transforms);
	} catch (error) {
		lastError = error;
		// Recast cannot print a few valid modern constructs (class fields) and
		// some trailing ASCII-art comments. Stash the comment and try again.
		if (isRecastCommentError(error)) {
			const split = splitTrailingComments(source);
			if (split) {
				suffix = split.suffix;
				try {
					result = runTransform(split.body, transforms);
					lastError = null;
				} catch (retryError) {
					lastError = retryError;
				}
			}
		}
	}

	if (!result) {
		// Already-modern sources are left intact rather than failing the build.
		const message = (lastError && lastError.message) || String(lastError || "unknown error");
		return {
			code: source,
			warnings: [{ msg: "Lebab skipped: " + message, type: "transform-skip" }],
			skipped: true
		};
	}

	const warnings = (result.warnings || []).map((warning) => ({ ...warning, file: fileName }));
	return { code: result.code + suffix, warnings, skipped: false };
}

async function main() {
	const args = process.argv.slice(2);

	function getArg(name, fallback = null) {
		const prefix = `--${name}=`;
		for (const arg of args) {
			if (arg === `--${name}`) return true;
			if (arg.startsWith(prefix)) return arg.slice(prefix.length);
		}
		return fallback;
	}

	const outDir = getArg("out", "build/es6");
	const transformsArg = getArg("transforms", ES6_TRANSFORMS.join(","));
	const transforms = transformsArg.split(",").map((s) => s.trim()).filter(Boolean);

	const inputs = args.filter((a) => !a.startsWith("--"));
	if (inputs.length === 0) inputs.push("Scripts/WindowManager.js");

	await fs.mkdir(outDir, { recursive: true });

	let hadError = false;
	for (const input of inputs) {
		const source = await fs.readFile(input, "utf8");
		try {
			const { code, warnings, skipped } = transformJs(source, input, transforms);
			const outPath = path.join(outDir, path.basename(input));
			await fs.writeFile(outPath, code, "utf8");
			console.log((skipped ? "SKIP " : "OK   ") + input + " -> " + outPath);
			if (warnings.length) {
				console.log(`  Warnings (${warnings.length}):`);
				for (const w of warnings) {
					const line = w.line ? `:${w.line}` : "";
					const msg = w.msg || w.message || w.type || JSON.stringify(w);
					console.log(`  - ${input}${line} ${msg}`);
				}
			}
		} catch (error) {
			hadError = true;
			console.error(`ERR  ${input}`);
			console.error(error && error.stack ? error.stack : String(error));
		}
	}

	if (hadError) process.exitCode = 1;
}

const isMain = Boolean(process.argv[1]) && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) main().catch((error) => { console.error(error); process.exitCode = 1; });
