/* Application handler for the Window Manager
  // Copyright Lasse Lauwerys 2023-2024
  / Last modified: 8/1/2024 - added back velocity demo, code cleanup and bug fix.
*/

"use strict";

var dockAppList = document.getElementById("dockapplist");

/** @param {string} id @returns {Application|null} */
function findAppById(id) {
	for (var i = 0; i < applications.length; i++) if (applications[i] && applications[i].id === id) return applications[i];

	return null;
}

/** @param {Dialog} dialog @param {boolean} [pinned] */
function dockDialog(dialog, pinned) {
	if (!dockAppList) dockAppList = document.getElementById("dockapplist");
	if (!dockAppList || !dialog) return;
	if (dialog._taskbarButton && dialog._taskbarButton.parentNode === dockAppList) {
		if (pinned) dialog._pinnedTaskbar = true;
		return;
	}
	var btn = dialog.createOpenButton();
	dialog._taskbarButton = btn;
	if (pinned) dialog._pinnedTaskbar = true;
	dockAppList.appendChild(btn);
}

/** @param {Dialog} dialog */
function undockDialog(dialog) {
	if (!dockAppList) dockAppList = document.getElementById("dockapplist");
	if (!dialog || dialog._pinnedTaskbar) return;
	if (dialog._taskbarButton && dialog._taskbarButton.parentNode) {
		dialog._taskbarButton.parentNode.removeChild(dialog._taskbarButton);
	}
	dialog._taskbarButton = null;
}

// Keep the taskbar in sync with open windows: dock on launch/open, undock on close.
if (typeof Dialog !== "undefined") {
	var _originalDialogLaunch = Dialog.prototype.launch;
	Dialog.prototype.launch = function() {
		var result = _originalDialogLaunch.apply(this, arguments);
		dockDialog(this);
		return result;
	};
	var _originalDialogToggleOpen = Dialog.prototype.toggleOpen;
	Dialog.prototype.toggleOpen = function(forceOpen, kill) {
		var result = _originalDialogToggleOpen.apply(this, arguments);
		if (forceOpen) dockDialog(this);
		else undockDialog(this);
		return result;
	};
}

/**
 * Compact factory for the provisioned app tables below.
 * @param {string} title
 * @param {string} id
 * @param {string} src
 * @param {Partial<Application>} [extra]
 * @returns {Application}
 */
function provisionedApp(title, id, src, extra) {
	return Object.assign({ title: title, id: id, src: src }, extra);
}

/** @type {Application[]} */
var applications = [
	provisionedApp("Settings App", "settings", "./Applications/Settings/settings.html"),
	provisionedApp("Extensions", "extensions", "./Applications/Extensions/extensions.html"),
	provisionedApp("Paint", "paint", "./Applications/Paint/paint.html"),
	provisionedApp("Files", "files", "./Applications/Files/explorer.html"),
	provisionedApp("Photos", "photos", "./Applications/Photos/photos.html", { fileTypes: ["jpg", "jpeg", "png", "webp", "gif"] }),
	provisionedApp("Frosted Colors", "colors", "Applications/FrostedColours/index.html", { distSrc: "https://iemand005.github.io/FrostedColours", wallpaper: true }),
	provisionedApp("Galaxy", "galaxy", "Applications/GalaxyWallpaper/index.html", { distSrc: "Applications/GalaxyWallpaper/docs/index.html", altUrls: ["https://iemand005.github.io/GalaxyWallpaper"], wallpaper: true }),
	provisionedApp("Fluids", "fluids", "Applications/FluidJS/index.html", { wallpaper: true }),
	provisionedApp("Calculator", "calculator", "./Applications/Calculator/calculator.html", { minWidth: 180, minHeight: 40 }),
	provisionedApp("Color Tool", "colortool", "./Applications/ColorTool/colors.html", { minWidth: 180, minHeight: 240 }),
	provisionedApp("Example", "0", "./example.html"),
	provisionedApp("Camera", "camera", "./Applications/Camera/index.html", { permissions: ["camera", "microphone"] }),
	provisionedApp("Video", "video", "./Applications/Video/index.html", { hidden: true }),
	provisionedApp("Cover Flow", "coverflow", "./Applications/Coverflow/Coverflow.html"),
	provisionedApp("Music", "music", "./Applications/Music/index.html"),
	provisionedApp("Citates", "citates", "./Applications/Citaten/index.html", { hidden: true }),
	provisionedApp("Clock", "clock", "./Applications/Clock/index.html", { hidden: true }),
	provisionedApp("Verlet", "verlet", "./Applications/Verlet/index.html", { hidden: true }),
	provisionedApp("Recorder", "recorder", "./Applications/Recorder/index.html", { hidden: true }),
	provisionedApp("Error", "error", "./Applications/Error/error.html", { hidden: true }),
	provisionedApp("Cube", "cube", "./Applications/Cube/cube.html", { hidden: true }),
	provisionedApp("Geode", "geode", "https://geode.tepartive.net", { hidden: true }),
	provisionedApp("Level", "level", "./Applications/Level/level.html", { hidden: true }),
	provisionedApp("Browser", "browser", "./Applications/Browser/index.html"),
	provisionedApp("MPTool", "mptool", "./Applications/MPTool/index.html", { hidden: true, iconUrl: "Applications/MPTool/icon.png" }),
	provisionedApp("Autostereograms", "stereograms", "./Applications/StereogramMaker/index.html", { hidden: true }),
	provisionedApp("Metronome", "cyanide.metronome", "./Applications/Cyanide/metronome/index.html", { hidden: true }),
	provisionedApp("Rainboy", "cyanide.rainboy", "./Applications/Cyanide/rainboy/index.html", { hidden: true }),
	provisionedApp("OPC", "opc", "https://bypass-online.netlify.app/", { iconUrl: "https://iemand005.github.io/OPC/files/apps/me.flexan.terminal/terminal.png", accentColor: "rgb(37, 104, 245)" }),
	provisionedApp("daedalOS", "daedal", "https://dustinbrett.com/", {iconUrl: "https://dustinbrett.com/favicon.ico"}),
	provisionedApp("Fenix Engine Demo", "fenix.web", "https://iemand005.github.io/FenixWeb/"),
	provisionedApp("ShaderSaver", "fenix.web", "https://shadersaver.pages.dev"),
	provisionedApp("FoxCraft", "fenix.foxcraft", "https://iemand005.github.io/FenixWeb/FoxCraft/index.html"),
	provisionedApp("Cake", "fenix.cake", "https://iemand005.github.io/FenixWeb/Cake/index.html", { audioVisualizer: true }),
	provisionedApp("My Web Archive", "foxyz.archive", "https://iemand005.github.io/Archive-2023/index.html"),
	provisionedApp("Tappy", "foxyz.tappy", "./Applications/Tappy/tappy.html", { hidden: true }),
	provisionedApp("AIOne", "foxyz.aione", "./Applications/AIOneWeb/index.html", { hidden: true }),
	provisionedApp("WebGPUFluidSim", "foxyz.webgpufluidsim", "./Applications/WebGPUFluidSim/index.html", { moveEvents: true }),
	provisionedApp("Fur:Trash", "foxyz.fur:trash", "https://open.spotify.com/embed/artist/1jp7cmyHDn5nuP3MMSwm1m?utm_source=generator&si=86b6cf864e0048c3", { iconUrl: "https://image-cdn-fa.spotifycdn.com/image/ab6761610000f1788c05c5ac8638f68f84053a57" }),
	provisionedApp("Cavetown", "foxyz.cavetown", "https://open.spotify.com/embed/artist/2hR4h1Cao2ueuI7Cx9c7V8?utm_source=generator&theme=0&si=714602d32e764d47", { iconUrl: "https://image-cdn-fa.spotifycdn.com/image/ab6761610000f17845ec07bbcf1fed2a4747e780" }),
	provisionedApp("Awolnation", "foxyz.awolnation", "https://open.spotify.com/embed/artist/4njdEjTnLfcGImKZu1iSrz", { iconUrl: "https://image-cdn-fa.spotifycdn.com/image/ab6761610000f1786f867ab32f1860e9fc0a7aef" }),
	provisionedApp("Yonkagor", "foxyz.yonka", "https://open.spotify.com/embed/artist/2M1EOE4J6tnaLCfMhE3eFq?utm_source=generator&si=49848b088d564beb", { iconUrl: "https://image-cdn-fa.spotifycdn.com/image/ab6761610000f1784b65d45e0dd9278e7520f880" }),
	provisionedApp("Papa Roach", "foxyz.papa-roach", "https://open.spotify.com/embed/artist/4RddZ3iHvSpGV4dvATac9X", { iconUrl: "https://image-cdn-fa.spotifycdn.com/image/ab6761610000f178d3757f63ec317d0309a8115a" }),
	provisionedApp("Joywave", "foxyz.joywave", "https://open.spotify.com/embed/artist/1UfzhwcOR4yfX7yHTPfC9m?utm_source=generator&si=a10bcb73ba6d4e4a", { iconUrl: "https://image-cdn-fa.spotifycdn.com/image/ab6761610000f1781e490640504ca496c21ac010" }),
	provisionedApp("Monaco", "monaco", "./Applications/Monaco/monaco.html", { iconUrl: "https://code.visualstudio.com/favicon.ico", fileTypes: ["json", "js", "html", "css", "txt"] }),
	provisionedApp("Furzona Lite", "furzona", "https://iemand005.github.io/FurzonaWeb", { iconUrl: "https://iemand005.github.io/FurzonaWeb/assets/Logo.png" }),
	provisionedApp("The Useless Web", "theuselessweb", "https://theuselessweb.com/"),
	provisionedApp("Windows 95", "win95", "https://98.js.org/"),
	provisionedApp("Pinball Space Cadet", "pinball", "https://98.js.org/programs/pinball/space-cadet.html", { iconUrl: "https://98.js.org/images/icons/pinball-32x32.png", iconPixelated: true }),
	provisionedApp("Internet Exporer", "ie", "https://98.js.org/programs/explorer/index.html?address=https%3A%2F%2Fwww.google.com", { iconUrl: "https://98.js.org/images/icons/html-32x32.png", iconPixelated: true }),
	provisionedApp("Solitaire", "solitaire", "https://98.js.org/programs/js-solitaire/index.html", { iconUrl: "https://98.js.org/images/icons/solitaire-32x32.png", iconPixelated: true }),
	provisionedApp("Pipes", "pipes", "https://98.js.org/programs/pipes/index.html#%7B%22hideUI%22%3Atrue%7D", { iconUrl: "https://98.js.org/images/icons/solitaire-32x32.png", iconPixelated: true, screensaver: true }),
	provisionedApp("Cavetown - Big Strong Man", "cavetown.bigstrongmen", "https://www.youtube.com/embed/uKn0BtAAEyw?si=s3Pz0PzIpQDCxizU"),
	provisionedApp("Gamepad Input Recorder", "inputrecorder", "https://iemand005.github.io/GamepadRecorder/"),
	provisionedApp("LVOS Mobile", "mobile", "./mobile.html", { distSrc: "https://iemand005.github.io/LVOS/mobile.html" }),
	provisionedApp("LVOS", "lvos", "index.html", { distSrc: "https://iemand005.github.io/LVOS/", altUrls: ["https://iemand005.github.io/LVOS-dist/", "https://vulpos.pages.dev/", "https://localhost:5000/index.html", "https://localhost:5001/index.html", "https://lvos.neocities.org"] }),
	provisionedApp("Speak", "speak", "Applications/Speak/speak.html"),
	provisionedApp("Tepartive.NET", "tepartive", "https://tepartive.net/"),
	provisionedApp("ColourTool", "color-tool", "Applications/ColorTool/colors.html"),
	provisionedApp("AIOne", "aione-web", "https://aione-web.pages.dev/"),
	provisionedApp("Google", "google", "https://www.google.com/webhp?igu=1", { iconUrl: "https://www.google.com/favicon.ico" }),
	provisionedApp("Wikipedia", "wikipedia", "https://wikipedia.org/", { iconUrl: "https://wikipedia.org/static/images/icons/wikipedia.png" }),

	provisionedApp("Conway", "conway", "./Games/Conway/index.html", { classes: ["rounded-corners"] }),
	provisionedApp("Velocities", "velocities", "./Applications/Velocities/index.html", { moveEvents: true }),
	provisionedApp("Minesweeper", "minesweeper", "./Games/Minesweeper/index.html", { resizable: false, scroll: false }),
	provisionedApp("Chess", "chess", "./Games/Chess/index.html", { hidden: true }),
	provisionedApp("Tetris", "tetris", "./Games/Tetris/tetris.html", { hidden: true }),
	provisionedApp("Sudoku", "sudoku", "./Games/Sudoku/sudoku.html", { hidden: true }),
	provisionedApp("Clicker", "clicker", "./Games/ChoccyClicker/clicker.html", { hidden: true }),
	provisionedApp("FAT", "mountain", "https://iemand005.github.io/MountainWeb/"),
	provisionedApp("Planet Life", "planetlife", "https://www.planetlife.space/static/game/index.html"),
	provisionedApp("Horizon Background", "horizon-bg", "https://iemand005.github.io/HorizonBackground/", { wallpaper: true })
];

function getWindows() {
	return windowManager.windows;
}

if (typeof windowManager !== "undefined" && "Window" in window)
	Object.defineProperty(Window.prototype, "windows", { get: getWindows });

/** @param {Dialog?} dialog */
function dockApp(dialog) {
	dockDialog(dialog, true);
}

function initApps() {
	// alert("Injecting ur mom")
	if (!dockAppList) dockAppList = document.getElementById("dockapplist");
	if (typeof windowManager !== "undefined") {
		windowManager.injectApplications(applications);
		windowManager.loadInstalledApps();
		windowManager.loadState();

		if (dockAppList) {
			['browser', 'console', 'music'].forEach(function (id) {
				var app = findAppById(id);
				if (!app && typeof appManager !== 'undefined' && appManager.getApp) app = appManager.getApp(id);
				if (!app && id === 'console') {
					var consoleElement = document.getElementById('console');
					if (consoleElement && windowManager.createAppFromElement) app = windowManager.createAppFromElement(consoleElement);
				}
				if (!app) return;
				if (!windowManager.windows[id]) windowManager.launchApp(app);
				var dialog = windowManager.windows[id];
				if (dialog) { dialog._pinnedTaskbar = true; dockDialog(dialog, true); }
			});
		}
	}
	finishAppInstall();
}

/**
 * Finalize the app installation and refresh everything that depends on the app registry. AppRegistry.js is loaded async, so the apps may not have made it
 * into the registry when the deferred scripts (Settings) first ran; calling
 * this once everything is in place repopulates dependents like the wallpaper
 * dropdown.
 */
function finishAppInstall() {
	if (typeof appManager !== "undefined") {
		appManager.addApps(applications);
		appManager.loadApps();
	}
	if (typeof restoreWallpaperSetting === "function") restoreWallpaperSetting();
}

finishAppInstall();
