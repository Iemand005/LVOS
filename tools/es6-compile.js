import fs from "node:fs/promises";
import path from "node:path";
import { transform } from "lebab";

const args = process.argv.slice(2);

function getArg(name, fallback = null) {
	const prefix = `--${name}=`;
	for (const arg of args) {
		if (arg === `--${name}`) return true;
		if (arg.startsWith(prefix)) return arg.slice(prefix.length);
	}
	return fallback;
}

const outDir = getArg("out", "Dist/modern");
const transformsArg = getArg(
	"transforms",
	[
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
		"let",
		"class",
		"commonjs",
		"template",
		"default-param",
		"destruct-param",
		"includes"
	].join(",")
);
const transforms = transformsArg.split(",").map((s) => s.trim()).filter(Boolean);

const inputs = args.filter((a) => !a.startsWith("--"));
if (inputs.length === 0) {
	inputs.push("Scripts/WindowManager.js");
}

await fs.mkdir(outDir, { recursive: true });

let hadError = false;

for (const input of inputs) {
	const source = await fs.readFile(input, "utf8");

	// Lebab uses recast, which chokes on this ASCII-art comment at the end of
	// WindowManager.js (`/*\` ... `\*/`). Stash it while transforming; it is
	// appended back unchanged afterwards.
	let suffix = "";
	let body = source;
	const artStart = source.lastIndexOf("/*\\");
	if (artStart !== -1) {
		const artEnd = source.indexOf("*/", artStart + 3);
		if (artEnd !== -1 && !source.slice(artEnd + 2).trim()) {
			suffix = source.slice(artStart);
			body = source.slice(0, artStart);
		}
	}

	try {
		const { code, warnings } = transform(body, transforms);
		const outPath = path.join(outDir, path.basename(input));
		await fs.writeFile(outPath, code + suffix, "utf8");
		console.log(`OK  ${input} -> ${outPath}`);
		if (warnings && warnings.length) {
			console.log(`  Warnings (${warnings.length}):`);
			for (const w of warnings) {
				const line = w.line ? `:${w.line}` : "";
				const msg = w.msg || w.message || w.type || JSON.stringify(w);
				console.log(`  - ${input}${line} ${msg}`);
			}
		}
	} catch (err) {
		hadError = true;
		console.error(`ERR ${input}`);
		console.error(err && err.stack ? err.stack : String(err));
	}
}

if (hadError) process.exitCode = 1;
