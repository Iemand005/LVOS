"use strict";

/**
 * The glass blur filters used to be hardcoded in index.html. They are now
 * built here in JavaScript and injected into the DOM only when they are
 * needed (and at most once).
 */

var GLASS_FILTERS_SVG_MARKUP =
	'<svg width="0" height="0">' +
		'<filter id="firefox-glass-simple">' +
			'<feTurbulence id="noise" type="fractalNoise" result="noise" numOctaves="2" seed="69" baseFrequency="0.01 0.01"></feTurbulence>' +
			'<feDisplacementMap in="SourceGraphic" in2="noise" xChannelSelector="R" yChannelSelector="G" scale="100"></feDisplacementMap>' +
		'</filter>' +
	'</svg>' +
	'<svg class="filter" xmlns="http://www.w3.org/2000/svg" style="touch-action: none;">' +
		'<defs style="touch-action: none;">' +
			'<filter id="glass" color-interpolation-filters="sRGB" style="touch-action: none;">' +
				'<feTurbulence id="noise" type="fractalNoise" result="map" numOctaves="2" seed="69" baseFrequency="0.01 0.01"></feTurbulence>' +
				'<feDisplacementMap in="SourceGraphic" in2="map" id="redchannel" xChannelSelector="R" yChannelSelector="B" result="dispRed" scale="30" style="touch-action: none;"></feDisplacementMap>' +
				'<feColorMatrix in="dispRed" type="matrix" values="1 0 0 0 0\n                      0 0 0 0 0\n                      0 0 0 0 0\n                      0 0 0 1 0" result="red" style="touch-action: none;"></feColorMatrix>' +
				'<feDisplacementMap in="SourceGraphic" in2="map" id="greenchannel" xChannelSelector="R" yChannelSelector="B" result="dispGreen" scale="60" style="touch-action: none;"></feDisplacementMap>' +
				'<feColorMatrix in="dispGreen" type="matrix" values="0 0 0 0 0\n                      0 1 0 0 0\n                      0 0 0 0 0\n                      0 0 0 1 0" result="green" style="touch-action: none;"></feColorMatrix>' +
				'<feDisplacementMap in="SourceGraphic" in2="map" id="bluechannel" xChannelSelector="R" yChannelSelector="B" result="dispBlue" scale="80" style="touch-action: none;"></feDisplacementMap>' +
				'<feColorMatrix in="dispBlue" type="matrix" values="0 0 0 0 0\n                      0 0 0 0 0\n                      0 0 1 0 0\n                      0 0 0 1 0" result="blue" style="touch-action: none;"></feColorMatrix>' +
				'<feBlend in="red" in2="green" mode="screen" result="rg" style="touch-action: none;"></feBlend>' +
				'<feBlend in="rg" in2="blue" mode="screen" result="output" style="touch-action: none;"></feBlend>' +
				'<feGaussianBlur in="output" stdDeviation="0" style="touch-action: none;"></feGaussianBlur>' +
			'</filter>' +
		'</defs>' +
	'</svg>';

/**
 * @returns {boolean} Whether the glass filters are already present in the DOM.
 */
function glassFiltersPresent() {
	try {
		return !!document.getElementById("glass") && !!document.getElementById("firefox-glass-simple");
	} catch (ex) {
		return false;
	}
}

/**
 * Build the glass filter SVG tags and inject them into the DOM. Idempotent.
 * @returns {boolean} Whether filters are present afterwards.
 */
function buildGlassFilters() {
	try {
		if (glassFiltersPresent()) return true;
		if (!document || !document.body) return false;
		var template = document.createElement("template");
		template.innerHTML = GLASS_FILTERS_SVG_MARKUP;
		var content = template.content || template;
		var child;
		while (content.firstChild) {
			child = content.firstChild;
			document.body.appendChild(child);
		}
		return glassFiltersPresent();
	} catch (ex) {
		if (ex instanceof Error) console.warn("Failed to build glass filters:", ex.message);
		return false;
	}
}

/** Alias kept for callers that prefer "inject". */
function injectGlassFilters() {
	buildGlassFilters();
	return glassFiltersPresent();
}

/** Alias kept for callers that prefer "ensure". */
function ensureGlassFilters() {
	if (!glassFiltersPresent()) buildGlassFilters();
	return glassFiltersPresent();
}

/** Alias kept for callers that prefer "create". */
function createGlassFilters() {
	return buildGlassFilters();
}

/** Alias kept for callers that prefer a generic SVG name. */
function injectSvgFilters() {
	return injectGlassFilters();
}

// Expose the helpers globally so other scripts (and the page) can trigger them.
try {
	window.buildGlassFilters = buildGlassFilters;
	window.injectGlassFilters = injectGlassFilters;
	window.ensureGlassFilters = ensureGlassFilters;
	window.createGlassFilters = createGlassFilters;
	window.injectSvgFilters = injectSvgFilters;
	window.GlassFilters = {
		build: buildGlassFilters,
		inject: injectGlassFilters,
		ensure: ensureGlassFilters,
		create: createGlassFilters,
		present: glassFiltersPresent
	};
} catch (ex) { /* window may be unavailable */ }

// Inject the filters as soon as the DOM is ready so the glass theme keeps
// working even though the SVGs are no longer hardcoded in index.html.
function injectGlassFiltersWhenReady() {
	try {
		if (document.readyState === "loading") {
			document.addEventListener("DOMContentLoaded", function () {
				buildGlassFilters();
			}, false);
		} else {
			buildGlassFilters();
		}
	} catch (ex) { /* ignore */ }
}

injectGlassFiltersWhenReady();
