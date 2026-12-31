/* AppRegistry - Lightweight app registry for VulpOS and VulpOS Mobile.
   Provides app registration, iteration, and persistence
   without the full WindowManager/Dialog desktop scaffolding.

   Save and load are intentionally separate from adding:
	 addApp(app)  - adds to registry only, no localStorage
	 saveApp(app) - persists one app to localStorage only
	 loadApps()   - loads from localStorage into registry only
*/

var canSave = true;
var hasLocalStorage = false;

var isLocal = location.protocol === "file:" || location.hostname === "localhost";

try {
	hasLocalStorage = typeof localStorage !== "undefined";
} catch (ex) {
	hasLocalStorage = false;
	console.log(ex);
}

if (!hasLocalStorage) canSave = false;

/** @param {string} url */
function getSiteName(url) {
	var domain = Helpers.getDomain(url);
	if (!domain) return "";
	var parts = domain.split(".");
	/** @type {string} */
	var name = parts.length >= 2 ? parts[parts.length - 2] : parts[0];
	return name.charAt(0).toUpperCase() + name.slice(1);
}

/** @param {*} exception */
function handleStorageException(exception) {
	console.error(exception);
	console.warn("A problem occurred, app state saving has been disabled for this session.");
	canSave = false;
}

function AppManager() {
	/** @type {{[id:string]: Application}} */
	this._apps = {};
	/** @type {{[id:string]: Application}} */
	this._wallpapers = {};
	/** @type {Application | null} */
	this._wallpaper = null;
	this._fileTypes = {};
}

/* --- Registry (no persistence) --- */

function normalizeFileExtension(extension) {
	return String(extension || "").replace(/^\./, "").toLowerCase();
}

AppManager.prototype.registerFileType = function(extension, appId) {
	var key = normalizeFileExtension(extension);
	if (key && appId) this._fileTypes[key] = appId;
};

AppManager.prototype.getAppForFileType = function(extension) {
	var key = normalizeFileExtension(extension);
	return key ? (this._fileTypes[key] || null) : null;
};

Object.defineProperty(AppManager.prototype, "fileTypes", {
	get: function() { return this._fileTypes; }
});

/** @param {Application} app */
AppManager.prototype.addApp = function(app) {
	if (!app || typeof app !== "object") return;
	if (!app.id) app.id = app.title || "unknown";
	this._apps[app.id] = app;
	if (app.fileTypes instanceof Array) app.fileTypes.forEach(function(extension) {
		this.registerFileType(extension, app.id);
	}, this);
	if (app.wallpaper)  {
		this._wallpapers[app.id] = app;
		if (!this._wallpaper) this._wallpaper = app;
	}
};
/**
//  * @param {arguments: any[]}
 */
AppManager.prototype.addApps = function() {
	for (var i = 0; i < arguments.length; i++)
		if (arguments[i] instanceof Array) arguments[i].forEach(this.addApp, this);
};
/** @param {string} id */
AppManager.prototype.getApp = function(id) {
	if (!id) return null;
	return this._apps[id] || null;
};

/** @param {Application} app */
AppManager.prototype.fetchAppHtml = function(app) {
	var url = app && (app.distSrc || app.src);
	if (!url || typeof Helpers === "undefined" || typeof Helpers.fetchAppHtml !== "function") return Promise.resolve(null);
	return Helpers.fetchAppHtml(url);
};

/** @param {string} id */
AppManager.prototype.removeApp = function(id) {
	if (!id) return;
	delete this._apps[id];

	this._fileTypes = {};
	this.forEachApp(function(app) {
		if (!(app.fileTypes instanceof Array)) return;
		app.fileTypes.forEach(function(extension) { this.registerFileType(extension, app.id); }, this);
	}, this);
};
/** @param {{[id:string]: Application}} map @param {(app: Application, id: string)=>void} callback */
AppManager.prototype._forEach = function(map, callback) {
	if (typeof callback !== "function") return;
	for (var id in map)
		if (map.hasOwnProperty(id) && map[id]) callback(map[id], id);
};
/** @param {(app: Application, id: string)=>void} callback */
AppManager.prototype.forEachApp = function(callback) {
	this._forEach(this._apps, callback);
};

/** @param {(app: Application, id: string)=>void} callback */
AppManager.prototype.forEachWallpaper = function(callback) {
	this._forEach(this._wallpapers, callback);
};

Object.defineProperty(AppManager.prototype, "apps", {
	get: function() { return this._apps; }
});

/* --- Persistence (localStorage) --- */

Object.defineProperty(AppManager.prototype, "installedApps", {
	get: function() {
		if (!hasLocalStorage) return [];
		try {
			var string = localStorage.getItem("installedApps");
			if (string === null) return [];
			var apps = JSON.parse(string);
			return apps instanceof Array ? apps : [];
		} catch (exception) {
			if (exception instanceof Error) console.error(exception.message);
			return [];
		}
	}
});
/** @param {Application} app */
AppManager.prototype.saveApp = function(app) {
	if (!canSave || !hasLocalStorage) return;
	if (!app || typeof app !== "object" || !app.id) return;
	try {
		var apps = this.installedApps;
		if (apps.some(function (existing) { return existing.id === app.id; })) return;
		apps.push(app);
		localStorage.setItem("installedApps", JSON.stringify(apps));
	} catch (exception) {
		handleStorageException(exception);
	}
};

AppManager.prototype.loadApps = function() {
	if (!canSave || !hasLocalStorage) return;
	var self = this;
	try {
		this.installedApps.forEach(function (app) {
			if (app && app.src) self.addApp(app);
		});
	} catch (exception) {
		handleStorageException(exception);
	}
};

/**
 * @param {string} url
 * @param {string} title
 * @param {string} id
 * @param {string} [iconUrl]
 * @param {boolean} [iconPixelated]
 */
AppManager.prototype.createApp = function(url, title, id, iconUrl, iconPixelated) {
	/** @type {Application} */
	var app = {
		src: url,
		id: id || "custom." + Helpers.getDomain(url),
		title: title || getSiteName(url)
	};
	if (iconUrl) app.iconUrl = iconUrl;
	if (iconPixelated) app.iconPixelated = !!iconPixelated;
	return app;
};

/** @param {string} id */
AppManager.prototype.setWallpaper = function(id) {
	// Use the frame that lives in the main (first) wallpaper container; other
	// views keep their own frames with the same id.
	var wallpaper = document.getElementById("wallpaper");
	var wallpaperFrame = wallpaper && wallpaper.querySelector ? wallpaper.querySelector("iframe") : null;
	if (!(wallpaperFrame instanceof HTMLIFrameElement)) wallpaperFrame = document.getElementById("wallpaper-frame");
	if (!(wallpaperFrame instanceof HTMLIFrameElement)) return;

	var app = this.getApp(id);
	if (!app) return;

	wallpaperFrame.onerror = function() {
		if (app && app.distSrc) wallpaperFrame.src = app.distSrc;
	};

	wallpaperFrame.classList.remove("wallpaper-loaded");
	wallpaperFrame.src = isLocal ? app.src : app.distSrc || app.src;
};
/**
 * @param {string} id
 * @param {HTMLIFrameElement} frame
 * @param {(url: string | null)=>void} [onLoad]
 */
AppManager.prototype.openAppInIFrame = function(id, frame, onLoad) {
	var timeout = -1;
	/** @type {string | null} */
	var src = null;

	frame.onload = function() {
		clearTimeout(timeout);
		if (onLoad) onLoad(src);
	};

	var application = this.getApp(id);
	if (!application) return;

	var baseUrls = [application.src, application.distSrc];

	if (!isLocal) baseUrls.reverse();

	var fallbackUrls = baseUrls.concat(application.altUrls);

	var index = 0;

	function tryNext() {
		var url = fallbackUrls[index++];
		if (index >= fallbackUrls.length || !frame || !url) return;

		frame.src = url;
		src = url;

		clearTimeout(timeout);
		timeout = setTimeout(tryNext, 3000);
	}

	frame.addEventListener("error", tryNext);

	tryNext();
}

AppManager.prototype.reloadWallpaper = function() {
	if (this._wallpaper) this.setWallpaper(this._wallpaper.id)
};

var appManager = new AppManager;
window.appManager = appManager;
