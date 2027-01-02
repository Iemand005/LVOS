// LVOS side of the screenshot tool. The actual ScreenShooter class lives in the
// WebGraphics library; this extension registers Shift+S and requests the class's
// script as a deferred library once the OS/graphics API is available.

(function () {
	"use strict";

	// ScreenShooter depends on HTMLInCanvas (CanvasMaker), which is only loaded
	// when the html-in-canvas API is available. Skip registration otherwise.
	if (typeof HTMLElement.prototype.moveBefore !== "function") return;

	var os = window.os;
	var wm = window.windowManager;
	if (!os || !wm || typeof os.graphics === "undefined") return;

	var picker = null;
	var shooter = null;
	var loading = false;

	function loadScript(src, done) {
		var script = document.createElement("script");
		script.src = src;
		script.defer = true;
		script.onload = function () { done(true); };
		script.onerror = function () { if (script.parentNode) script.parentNode.removeChild(script); done(false); };
		(document.head || document.documentElement).appendChild(script);
	}

	function requestScreenShooter() {
		if (typeof os.graphics.ScreenShooter === "function") return;
		if (loading) return;
		loading = true;

		os.graphics.whenCanvasReady(function () {
			// Prefer the compiled library bundle; fall back to the library source
			// (dev server / pages that serve Scripts/ directly).
			loadScript("./Scripts/WebGraphics/screen-shooter.dist.js", function (ok) {
				if (ok) { loading = false; return; }
				loadScript("./Scripts/WebGraphics/ScreenShooter.js", function () { loading = false; });
			});
		});
	}

	function getShooter() {
		if (shooter) return shooter;
		var ScreenShooter = os.graphics.ScreenShooter;
		if (typeof ScreenShooter !== "function") {
			requestScreenShooter();
			return null;
		}
		return shooter = new ScreenShooter;
	}

	function installPicker() {
		if (picker || typeof ElementPicker !== "function") return;
		picker = new ElementPicker({
			onSelect: function (el) {
				var tool = getShooter();
				if (tool) tool.screenshotElement(el);
			},
			onMove: function (el) {
				if (el.nodeName === "ARTICLE") {
					var dialog = wm.getWindowOwningElement(el);
					if (dialog && dialog.target) this.highlight(dialog.target);
				}
				else this.highlight(el);
				return true;
			}
		});
		picker.register();
	}

	function uninstallPicker() {
		if (!picker) return;
		picker.stop();
		picker = null;
	}

	if (!wm.getExtension("screen-shooter")) {
		if (window.windowManager) wm.registerExtension({
			id: "screen-shooter",
			name: "Screen Shooter",
			description: "Press Shift+S, then click an element to download a screenshot of it.",
			enabled: true,
			onEnable: function () {
				installPicker();
				requestScreenShooter();
			},
			onDisable: uninstallPicker
		});
	}

	// The extension itself is deferred; request the class immediately instead of
	// waiting for the first Shift+S press.
	requestScreenShooter();
})();
