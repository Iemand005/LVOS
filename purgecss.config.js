// PurgeCSS config for the built Dist/ folder.
// Run: npx purgecss --config purgecss.config.js
// Review the output before copying it over Dist/.
module.exports = {
	content: ["Dist/**/*.html", "Dist/**/*.js"],
	css: ["Dist/**/*.css"],
	output: "purgecss.out",
	safelist: {
		// Keep classes that JavaScript adds at runtime but that PurgeCSS cannot
		// see in the static HTML/JS text. Add patterns here as needed.
		standard: [],
		deep: [],
		greedy: []
	},
	// Keep keyframes and font faces; they are not always referenced by selector.
	keyframes: true,
	fontFace: true,
	variables: true
};