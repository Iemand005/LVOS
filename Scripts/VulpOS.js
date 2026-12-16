
//#region Foundational Helpers

var isBlink = "chrome" in window;
var isIE = typeof window !== "undefined" && typeof document !== "undefined" && !!window.MSInputMethodContext && document.documentMode === 11;
/** @type {"webkitTransitionEnd" | "transitionend"} */
var transitionEndEvent = ("transition" in document.documentElement.style) ? "transitionend" : ("webkitTransition" in document.documentElement.style) ? "webkitTransitionEnd" : "transitionend";
var capabilities = {
	supportsTransitions: true,
	supportsTransform: true,
	supportsPointer: typeof window !== "undefined" && "PointerEvent" in window  && !("MSPointerEvent" in window)
};
(function () {
	var style = document.createElement("div").style;
	capabilities.supportsTransitions = ("transition" in style ||"WebkitTransition" in style ||"MozTransition" in style ||"OTransition" in style ||"msTransition" in style);
	capabilities.supportsTransform = ( "transform" in style || "webkitTransform" in style || "msTransform" in style || "mozTransform" in style || "OTransform" in style);
})();
/** @class */
function Helpers() {}

/**
 * @param {string} url
 * @param {()=>void} callback
 */
Helpers.loadScript = function (url, callback) {
	var script = document.createElement("script");
	script.src = url;

	script.onload = callback;

	document.head.appendChild(script);
}

/** @param {Event} event */
Helpers.cancelDomEvent = function(event) {
	try {
		if (typeof event.preventDefault === "function") event.preventDefault();
		if (typeof event.stopPropagation === "function") event.stopPropagation();
		event.returnValue = false;
		event.cancelBubble = true;
		return false;
	} catch(ex) { console.warn("Failed co tancel dom evemnt.txt", ex); }
	return false;
};

/** @param {string} url */
Helpers.getFaviconUrl = function(url) { return "https://" + Helpers.getDomain(url) + "/favicon.ico"; };
/** @param {string} url */
Helpers.getDomain = function(url) {
	var regged = url.replace(/^[a-z]+:\/\/+/i, "").split("/")[0];
	return regged && regged.split("?")[0];
};
/** @param {string} url */
Helpers.getSiteName = function(url) {
	var domain = Helpers.getDomain(url), parts = domain && domain.split(".");
	var name = parts && (parts.length >= 2 ? parts[parts.length - 2] : parts[0]);
	return name ? name.charAt(0).toUpperCase() + name.slice(1) : null;
};
/**
 * @param {any} [object]
 * @returns {object is HTMLElement}
 */
Helpers.isElement = function(object) { return object && ("nodeType" in object) || false; };
/** @param {Window} window */
Helpers.getWindowChromeHeight = function(window) {
	return window.outerHeight - Helpers.getViewportHeight();
};
Helpers.translateElement = function(element, x, y) { Helpers.transformElement(element, { x: x, y: y }); };
Helpers.transformElement = function(element, t) {
	var transform = "";
	if (t.x && t.y) transform += "translate(" + Helpers.toPixels(t.x) + "," + Helpers.toPixels(t.y) + ")";
	else if (t.x && t.y && t.z) transform += "translate(" + Helpers.toPixels(t.x) + "," + Helpers.toPixels(t.y) + "," + Helpers.toPixels(t.z) + ")";
	else if (t.x) transform += "translateX(" + Helpers.toPixels(t.x) + ")";
	else if (t.y) transform += "translateY(" + Helpers.toPixels(t.y) + ")";
	else if (t.z) transform += "translateZ(" + Helpers.toPixels(t.z) + ")";
	if (t.skewX) transform += " skewX(" + Helpers.toDegrees(t.skewX) + ")";
	if (t.scaleX === 1) t.scaleX = undefined;
	if (t.scaleY === 1) t.scaleY = undefined;
	if (t.scaleX && t.scaleY) transform += "scale(" + t.scaleX + "," + t.scaleY + ")";
	else if (t.scaleX) transform += "scaleX(" + t.scaleX + ")";
	else if (t.scaleY) transform += "scaleY(" + t.scaleY + ")";
	if (t.rotate) transform += "rotate(" + Helpers.toDegrees(t.rotate) + ")";
	if (t.rotateX) transform += "rotateX(" + Helpers.toDegrees(t.rotateX) + ")";
	if (t.rotateY) transform += "rotateY(" + Helpers.toDegrees(t.rotateY) + ")";
	if (t.rotateZ) transform += "rotateZ(" + Helpers.toDegrees(t.rotateZ) + ")";
	if ("msTransform" in element.style) element.style.msTransform = transform;
	else element.style.transform = transform;
};
/**
 * @param {HTMLElement} element
 * @param {number} top
 * @param {number} [left]
 * @param {number} [right]
 * @param {number} [bottom]
 */
Helpers.insetElement = function(element, top, left, right, bottom) {
	if ("inset" in element.style)
		if (typeof left === "undefined") element.style.inset = Helpers.toPixels(top);
	else element.style.inset = Helpers.toPixels(top) + " " + Helpers.toPixels(right || 0) + " " + Helpers.toPixels(bottom || 0) + " " + Helpers.toPixels(left);
	else {
		if (typeof left === "undefined") left = top, right = top, bottom = top;
		element.style.top = Helpers.toPixels(top);
		element.style.left = Helpers.toPixels(left);
		if (typeof right !== "undefined") element.style.right = Helpers.toPixels(right);
		if (typeof bottom !== "undefined") element.style.bottom = Helpers.toPixels(bottom);
	}
};

/**
 * @param {HTMLElement} element
 * @param {string} className
 * @param {boolean} [enabled]
 */
Helpers.setClass = function(element, className, enabled) {
	var re = new RegExp("(^|\\s)" + className + "(\\s|$)");
	if (typeof enabled === "undefined") enabled = element.className.indexOf(className) === -1;
	if (enabled && !re.test(element.className)) element.className = (element.className + " " + className).replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "");
	if (!enabled) element.className = element.className.replace(re, " ").replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "");
	return element.className.indexOf(className) !== -1;
};
/**
 * @param {HTMLElement| null} element
 * @param {number} [index]
 */
Helpers.getRect = function(element, index) {
	if (!element) return;
	return index ? element.getClientRects()[index] : element.getBoundingClientRect();
};

Helpers.getOverlay = function() { return document.getElementById("overlay"); };

/** @param {WindowOpenProperties} properties */
Helpers.stringifyWindowOpenProperties = function(properties){
	return JSON.stringify(properties).replace(/true/g, "yes").replace(/false/g, "no").replace(/:/g, "=").replace(/[}{"]/g, "");
};

Helpers.getViewBoxPosition = function() {
	return { x: window.screenLeft, y: window.screenTop };
};

Helpers.getViewportHeight = function() {
	var rect = WindowManager._windowRect;
	if (rect && rect.height) return rect.height;
	return window.innerHeight || (document.documentElement && document.documentElement.clientHeight) || (document.body && document.body.clientHeight) || 0;
};

Helpers.getViewportWidth = function() {
	var rect = WindowManager._windowRect;
	if (rect && rect.width) return rect.width;
	return window.innerWidth || (document.documentElement && document.documentElement.clientWidth) || (document.body && document.body.clientWidth) || 0;
};

Helpers.toPixels = function(/** @type {number} */value) { return Math.round(value || 0) + "px"; };
Helpers.toDegrees = function(/** @type {number} */value) { return Math.round(value) + "deg"; };

/** @param {number} pixels */
Helpers.pixelsToCentimeters = function(pixels){
	return (pixels * 2.54 / 96) * (window.devicePixelRatio || 1);
};

/** @param {string} text */
Helpers.fromPixels = function(text){
	if (text !== null) try {
		return typeof text === "number" ? text : parseInt(text.replace("px", ""));
	} catch (ex) { console.warn("Failed to parse pixels:", ex); }
	return 0;
};

/**
 * @param {HTMLElement} element
 * @param {(this: any) => void} [onToggled] Applies the change. Runs synchronously.
 * @param {any} [thisArg]
 */
Helpers.flipElement = function(element, onToggled, thisArg) {
	var first = element.getBoundingClientRect();

	var previousTransition = element.style.transition;
	element.style.transition = "none";

	if (onToggled) onToggled.call(thisArg || element);

	var last = element.getBoundingClientRect();
	var dx = first.left - last.left;
	var dy = first.top - last.top;
	var scaleX = last.width ? first.width / last.width : 1;
	var scaleY = last.height ? first.height / last.height : 1;

	element.style.transformOrigin = "top left";
	element.style.translate = Helpers.toPixels(dx) + " " + Helpers.toPixels(dy);
	element.style.scale = scaleX + " " + scaleY;

	void element.offsetWidth;

	element.style.transition = previousTransition;
	element.classList.add("animating", "flipping");

	element._flipFrame = window.requestAnimationFrame(function() {
		element._flipFrame = 0;
		element.style.translate = "0px 0px";
		element.style.scale = "1";
	});
};

/**
 * Undoes everything {@link flipElement} wrote, so the element is back to its own state.
 * @param {HTMLElement} element
 */
Helpers.clearFlip = function(element) {
	if (element._flipFrame) window.cancelAnimationFrame(element._flipFrame), element._flipFrame = 0;
	element.style.translate = "";
	element.style.scale = "";
	element.style.transformOrigin = "";
	element.classList.remove("flipping");
};

/**
 * @template {Record<string, any> | HTMLElement} [T=HTMLElement]
 * @param {HTMLElement} element
 * @param {(this: T) => void} [onToggled]
 * @param {TransitionEndCallback} [onTransitionEnd]
 * @param {(this: T) => void} [onEnd]
 * @param {T} [thisArg]
 * @param {number} [timeout]
 * @param {boolean} [flip] Play the toggled change as a FLIP (see {@link flipElement}).
 */
Helpers.animateElement = function(element, onToggled, onTransitionEnd, onEnd, thisArg, timeout, flip) {
	/** @type {T} */
	var boundContext = thisArg || element;

	/** @type {AnimationState | null} */
	var state = null;

	var callEnd = function(cancelled) {
		if (!state || !state.active) return;
		state.active = false;
		if (state.timer) clearTimeout(state.timer);
		if (state.frame) window.cancelAnimationFrame(state.frame);
		if (state.handler) element.removeEventListener(transitionEndEvent, state.handler, false);
		if (element._animationState === state) element._animationState = null;

		element.classList.remove("animating");
		if (flip) Helpers.clearFlip(element);
		if (!cancelled && onEnd) onEnd.call(boundContext);
	};

	var previous = element._animationState;
	if (previous && previous.cancel) previous.cancel();

	state = element._animationState = { timer: 0, frame: 0, handler: null, active: true, flip: !!flip, cancel: function() { callEnd(true); } };

	if (!flags.useAnimations) {
		if (onToggled) onToggled.call(boundContext);
		return callEnd();
	}

	state.timer = timeout && setTimeout(callEnd, timeout) || 0;

	if (capabilities.supportsTransitions) {
		if (flip)
			Helpers.flipElement(element, onToggled, boundContext);
		else element.classList.add("animating");

		/** @type {(ev: TransitionEvent)=>void} */
		var animationHandler = function(event) {
			if (onTransitionEnd) {
				if (typeof onTransitionEnd === "string") {
					if (event.propertyName !== onTransitionEnd) return;
				} else if (!onTransitionEnd(event.propertyName)) return; // TODO these ifs can probably be made one
			}

			element.removeEventListener(transitionEndEvent, animationHandler, false);
			clearTimeout(state.timer);
			callEnd();
		};

		state.handler = animationHandler;
		element.addEventListener(transitionEndEvent, animationHandler, false);
	}

	if (!flip || !capabilities.supportsTransitions) {
		state.frame = window.requestAnimationFrame(function() {
			state.frame = 0;
			if (onToggled) onToggled.call(boundContext);
		});
	}
};

/**
 * @param {string} className
 * @param {boolean} [force]
 * @param {TransitionEndCallback} [onTransitionEnd]
 * @param {(this:Dialog,enabled:boolean)=>void} [onEnd]
 * @param {(this:Dialog,enabled:boolean)=>void} [onToggled]
 * @param {number} [timeout] Safety net: a property whose transition keeps being restarted never fires transitionend, so without this the animation can hang with `animating` still on the element.
 */
Helpers.prototype.toggleClassAnimated = function (className, force, onTransitionEnd, onEnd, onToggled, timeout) {
	var self = this;
	var enabled = false;
	this.animate(function() {
		enabled = Helpers.setClass(self.target, className, force);
		if (onToggled) onToggled.call(self, enabled);
	}, onTransitionEnd, function() { if (onEnd) onEnd.call(self, enabled); }, timeout);
};

/**
 * @param {string} text
 * @returns {string}
 */
Helpers.formatCamelCase = function (text) {
    if (!text) return "";
    var result = text.replace(/([A-Z])/g, " $1");
    return result.charAt(0).toUpperCase() + result.slice(1);
};

/**
 * @class
 * @param {HTMLElement} target
 */
function Transformable(target) {
	this.target = target;
	/** @type {Transform} */
	this._transform = {};
	this._perspective = 100;
}

Object.defineProperty(Transformable.prototype, "perspective", {
	get: function() { return this._perspective; },
	set: function(value) {
		var parent = this.target.parentElement;
		if (parent) parent.style.perspective = Helpers.toPixels(this._perspective = value);
	}
});

Transformable.prototype.applyTransform = function() {
	Helpers.transformElement(this.target, this._transform);
};

/** @param {boolean} [animate] */
Transformable.prototype.update = function(animate) { if (animate) Helpers.animateElement(this.target, this.applyTransform, "transform", undefined, this, 1000); else this.applyTransform(); };
/** @param {number} x @param {number} y @param {boolean} [animate] */
Transformable.prototype.move = function(x, y, animate) { this._transform.x = x; this._transform.y = y; this.update(animate); };
/** @param {number} [x] @param {number} [y] @param {boolean} [update] @param {boolean} [animate] */
Transformable.prototype.scale = function(x, y, update, animate) { this._transform.scaleX = x || 1; this._transform.scaleY = y || 1; if (update) this.update(animate); };
/** @param {number} x @param {number} [y] @param {number} [z] @param {boolean} [animate] */
Transformable.prototype.rotate = function(x, y, z, animate) {
	if (y === undefined && z === undefined) this._transform.rotate = x;
	else this._transform.rotateX = x, this._transform.rotateY = y, this._transform.rotateZ = z;
	this.update(animate);
};

/**
 * @param {HTMLElement} container
 * @param {boolean} clearChildren
 */
function UIBuilder(container, clearChildren) {
	this.container = container;
	if (clearChildren) container.childNodes.forEach(container.removeChild);
}

/** @param {string} text */
UIBuilder.prototype.addHeader = function (text) {
	this.container.appendChild(Helpers.createHeader(text));
	return this;
};

/** @typedef {{ icon: string }} LVUIFileItem */
/** @typedef {{ value: string, label: string }} LVUISelectOption */
/** @typedef {({ label: string} & ({state: boolean, onInput: (enabled: boolean) => void} | {onClick: () => void} | LVUIFileItem | {options: LVUISelectOption[], value: string, onInput: (value: string) => void} | {fileInput: true, accept?: string, onFiles: (files: FileList | null) => void} | {value: string, type?: string, onInput: (value: string | number) => void, live?: boolean, placeholder?: string})) | undefined} UIItem */
/** @typedef {Array<UIItem>} IOItemList */

/** @param {IOItemList} items */
UIBuilder.prototype.addList = function (items) {
	this.container.appendChild(Helpers.createList(items));
	return this;
};

/**
 * @param {{label: string, element: HTMLElement}[]} items
 * @param {HTMLElement} container
 */
UIBuilder.prototype.addNavList = function (items, container) {
	return this.addList(items.map(function (item) {
		return {label: item.label, onClick: function () {
			container.replaceChildren(item.element);
		}};
	}));
};


/** @param {{ name: string, icon: string, appId?: string, onFileClick?: Function, onFileDoubleClick?: Function }[]} files */
	UIBuilder.prototype.addFileView = function (files, onFileClick, onFileDoubleClick) {
	var builder = this.addList(files.map(function (file) {
		return {
			label: file.name,
			icon: file.icon,
			file: file,
			onFileClick: file.onFileClick || onFileClick,
			onFileDoubleClick: file.onFileDoubleClick || onFileDoubleClick
		};
	}));
	var folder = closestFolderContent(this.container);
	if (folder) Helpers.installFolderSelector(folder);
	Helpers.prepareFileDropTarget(folder);
	return builder;
};

/** @param {Notification} n */
UIBuilder.prototype.addNotificationView = function (n) {
	var h = document.createElement("h1");
	var p = document.createElement("p");
	this.container.appendChild(h);
	this.container.appendChild(p);
	return this;
};

//#endregion

//#region VulpOS

/** @param {Flags} flags */
function VulpOS(flags) {
	this.wm = new WindowManager;
	this.fs = new OmniFS();
	this.am = window.appManager;
	this.flags = flags;
	this.Helpers = Helpers;
	/** @class */
	this.UIBuilder = UIBuilder;
	this._initFileSystem();
}

VulpOS.prototype._initFileSystem = function () {
	var self = this;
	var fs = this.fs;
	if (!fs) return;
	fs.mount("/", createMemoryDriver(), function () {
		fs.mkdirp("/apps", function () {
			fs.mount("/apps", createAppFS(function () {
				return (self.am && self.am.apps) || (window.appManager && window.appManager.apps) || {};
			}), function () {
				fs.mkdirp("/home/Desktop", function () {
					fs.bind("/apps", "/home/Desktop/Applications", function () {
						if (typeof window !== "undefined" && window.desktopManager && typeof window.desktopManager.populateDesktopShortcuts === "function")
							window.desktopManager.populateDesktopShortcuts();
					});
				});
			});
		});
		fs.mkdirp("/home", function () {
			var driver = null;
			try { if (window.indexedDB) driver = createIndexedDBDriver("VulpOS_FS", "nodes"); } catch (ex) { driver = null; }
			if (!driver) {
				try { if (window.localStorage) driver = createLocalStorageDriver("vfs:"); } catch (ex2) { driver = null; }
			}
			if (!driver && window.webkitRequestFileSystem) driver = createWebKitFSDriver(fs, "vfs.json");
			if (!driver) driver = createMemoryDriver();
			fs.mount("/home", driver, function () {
				fs.mkdirp("/home/Desktop", function () {
					fs.bind("/apps", "/home/Desktop/Applications", function () {
						if (typeof window !== "undefined" && window.desktopManager && typeof window.desktopManager.populateDesktopShortcuts === "function")
							window.desktopManager.populateDesktopShortcuts();
					});
				});
			});
		});
	});
};

/** @param {HTMLElement | string | null} element */
VulpOS.prototype.to = function (element) {
	if (typeof element === "string") element = document.getElementById(element);
	if (!element) throw new Error("Unable to find elementby ID");
	return new UIBuilder(element);
};

/** @param {"section"} [type] */
VulpOS.prototype.newTag = function (type) {
	return new UIBuilder(document.createElement(type || "section"));
};

/** @param {string | File | URL | {appId?: string, name?: string, path?: string}} path */
VulpOS.prototype.open = function (path) {
	if (path && typeof path === "object" && typeof path.appId === "string") {
		return !!this.openAppById(path.appId);
	}
	if (typeof path === "string" && path.indexOf("app:") === 0) {
		return !!this.openAppById(path.substring(4));
	}
	if (typeof path === "string" && this.fs && path.charAt(0) === "/") {
		var ok = false;
		this.openFile(path, undefined, function (err) { ok = !err; });
		return ok;
	}

	var extension = Helpers.getFileExtension(path);
	var appId = appManager.getAppForFileType(extension);
	if (!appId) return false;

	var app = appManager.getApp(appId);
	if (!app) return false;

	var dialog = app.multiple ? this.wm.spawnApp(app) : (this.wm.windows[app.id] || this.wm.launchApp(app));
	if (!dialog) return false;

	if (!dialog._pendingFiles) dialog._pendingFiles = [];
	dialog._pendingFiles.push({
		file: path,
		path: typeof path === "string" ? path : (path && path.name ? path.name : String(path))
	});
	dialog.launch();
	VulpOS.deliverPendingFiles(dialog);
	return true;
};

/** @param {string} path @param {any} [args] @param {VfsCallback<any>} [cb] */
VulpOS.prototype.openFile = function (path, args, cb) {
	var self = this;
	var callback = typeof cb === "function" ? cb : function () {};
	var p = String(path || "");
	var wm = this.wm || window.windowManager;
	var am = this.am || window.appManager;
	if (!p) return callback(new VfsError("EINVAL", p));
	if (!this.fs) return callback(new VfsError("ENOSYS", p));

	this.fs.stat(p, function (err, info) {
		if (err) return callback(err);
		if (!info) return callback(new VfsError("ENOENT", p));

		function openAppObject(app) {
			var dialog;
			if (!app) return callback(new VfsError("ENOENT", p));
			dialog = app.multiple ? wm.spawnApp(app) : (wm.windows[app.id] || wm.launchApp(app));
			if (!dialog) return callback(new VfsError("ENOENT", p));
			if (typeof dialog.launch === "function") dialog.launch();
			callback(null, dialog);
		}

		if (info.type === "dir") {
			var filesApp = am && typeof am.getApp === "function" ? am.getApp("files") : null;
			var dialog;
			if (!filesApp) return callback(new VfsError("ENOHANDLER", p));
			dialog = filesApp.multiple ? wm.spawnApp(filesApp) : (wm.windows[filesApp.id] || wm.launchApp(filesApp));
			if (!dialog) return callback(new VfsError("ENOENT", p));
			if (!dialog._pendingFiles) dialog._pendingFiles = [];
			dialog._pendingFiles.push({ file: p, path: p, args: args });
			if (typeof dialog.launch === "function") dialog.launch();
			VulpOS.deliverPendingFiles(dialog);
			return callback(null, dialog);
		}

		if (info.kind === "app" || /\.app$/i.test(p)) {
			return self.fs.read(p, function (readErr, app) {
				if (readErr) return callback(readErr);
				openAppObject(app);
			});
		}

		var ext = "";
		if (typeof Helpers !== "undefined" && Helpers.getFileExtension) ext = Helpers.getFileExtension(p);
		var appId = am && typeof am.getAppForFileType === "function" ? am.getAppForFileType(ext) : null;
		var app = appId && am && typeof am.getApp === "function" ? am.getApp(appId) : null;
		var dialog;
		if (!app) return callback(new VfsError("ENOHANDLER", p));
		dialog = app.multiple ? wm.spawnApp(app) : (wm.windows[app.id] || wm.launchApp(app));
		if (!dialog) return callback(new VfsError("ENOENT", p));
		if (!dialog._pendingFiles) dialog._pendingFiles = [];
		dialog._pendingFiles.push({ file: p, path: p, args: args });
		if (typeof dialog.launch === "function") dialog.launch();
		VulpOS.deliverPendingFiles(dialog);
		callback(null, dialog);
	});
};

/** @param {string} appId */
VulpOS.prototype.openAppById = function (appId) {
	if (!appId || typeof appManager === "undefined") return null;
	var app = appManager.getApp(appId);
	if (!app) return null;
	var wm = this.wm || window.windowManager;
	if (!wm) return null;
	var dialog = app.multiple ? wm.spawnApp(app) : (wm.windows[app.id] || wm.launchApp(app));
	if (dialog && typeof dialog.launch === "function") dialog.launch();
	return dialog;
};

VulpOS.deliverPendingFiles = function (dialog) {
	if (!dialog.fileOpenHandler || !dialog._pendingFiles || !dialog._pendingFiles.length) return;

	var pending = dialog._pendingFiles.splice(0, dialog._pendingFiles.length);
	pending.forEach(function (item) {
		try { dialog.fileOpenHandler(item.file, item.path); }
		catch (ex) { console.warn("File open handler failed:", ex); }
	});
};

/** @typedef {{title: string, description: string}} Notification */

/** @param {Notification} notification */
VulpOS.prototype.pushNotification = function (notification) {
	var bubble = this.newTag().addNotificationView(notification).container;
	// TODO: make the bubble fly in and shit yeah!
};


var fileItemCounter = 0;

/**
 * @param {Node | null} element
 * @returns {HTMLElement | null}
 */
function closestFolderContent(element) {
	while (element && element.nodeType === 1) {
		var html = /** @type {HTMLElement} */ (element);
		if (html.classList && html.classList.contains("folder-content")) return html;
		element = element.parentNode;
	}
	return null;
}

/** @param {Element | null} element @param {ParentNode} [scope] */
Helpers.selectFileItem = function (element, scope) {
	var root = scope || closestFolderContent(element) || document;
	var selected = root.querySelectorAll(".file-item.selected");
	for (var i = 0; i < selected.length; i++) {
		var selectedItem = selected[i];
		if (selectedItem && selectedItem !== element) selectedItem.classList.remove("selected");
	}
	if (element) element.classList.add("selected");
};

/** @param {DOMRect} rect @param {boolean} additive @param {ParentNode} [scope] */
Helpers.selectFileItemsInRect = function (rect, additive, scope) {
	var items = (scope || document).querySelectorAll(".file-item");
	for (var i = 0; i < items.length; i++) {
		var item = items[i];
		if (!item) continue;
		var itemRect = item.getBoundingClientRect();
		var hit = !(itemRect.right < rect.left || itemRect.left > rect.right || itemRect.bottom < rect.top || itemRect.top > rect.bottom);
		if (hit) item.classList.add("selected");
		else if (!additive) item.classList.remove("selected");
	}
};

/**
 * Installs the rubber-band selector on a folder view. The listeners live on the
 * folder's own document so views hosted in frames work the same as the desktop.
 * @param {HTMLElement} folder
 */
Helpers.installFolderSelector = function (folder) {
	if (!folder || folder.getAttribute("data-file-selector") === "installed") return;
	folder.setAttribute("data-file-selector", "installed");

	var doc = folder.ownerDocument;
	var selector = /** @type {HTMLElement} */ (folder.querySelector(".selector") || doc.createElement("div"));
	var pointer = !!capabilities.supportsPointer;
	var downEvent = pointer ? "pointerdown" : "mousedown";
	var moveEvent = pointer ? "pointermove" : "mousemove";
	var upEvent = pointer ? "pointerup" : "mouseup";
	var startX = 0;
	var startY = 0;
	var additive = false;
	var dragging = false;

	/** @param {Event} ev */
	var localPoint = function (ev) {
		var mouse = /** @type {MouseEvent} */ (ev);
		var rect = folder.getBoundingClientRect();
		return { x: mouse.clientX - rect.left, y: mouse.clientY - rect.top };
	};

	/** @param {Event} ev */
	var onMove = function (ev) {
		if (!dragging) return;
		var mouse = /** @type {MouseEvent} */ (ev);
		var rect = folder.getBoundingClientRect();
		var fromX = startX - rect.left;
		var fromY = startY - rect.top;
		var toX = mouse.clientX - rect.left;
		var toY = mouse.clientY - rect.top;

		Helpers.translateElement(selector, Math.min(fromX, toX), Math.min(fromY, toY));
		selector.style.width = Helpers.toPixels(Math.abs(toX - fromX));
		selector.style.height = Helpers.toPixels(Math.abs(toY - fromY));
		Helpers.selectFileItemsInRect(selector.getBoundingClientRect(), additive, folder);
	};

	var onUp = function () {
		if (!dragging) return;
		dragging = false;
		doc.removeEventListener(moveEvent, onMove, false);
		doc.removeEventListener(upEvent, onUp, false);

		var dragged = parseFloat(selector.style.width) > 3 || parseFloat(selector.style.height) > 3;
		if (!dragged) Helpers.selectFileItem(null, folder);
		if (selector.parentNode) selector.parentNode.removeChild(selector);
	};

	selector.className = "selector";
	selector.style.left = "0";
	selector.style.top = "0";

	folder.addEventListener(downEvent, /** @param {Event} ev */ function (ev) {
		var mouse = /** @type {MouseEvent} */ (ev);
		if (mouse.button !== undefined && mouse.button !== 0) return;
		additive = !!(mouse.shiftKey || mouse.ctrlKey || mouse.metaKey);
		if (!additive) Helpers.selectFileItem(null, folder);
		startX = mouse.clientX;
		startY = mouse.clientY;

		var point = localPoint(mouse);
		Helpers.translateElement(selector, point.x, point.y);
		selector.style.width = "0px";
		selector.style.height = "0px";
		if (selector.parentNode !== folder) folder.appendChild(selector);

		dragging = true;
		doc.addEventListener(moveEvent, onMove, false);
		doc.addEventListener(upEvent, onUp, false);
	}, false);
};

function dockFileElement(element) {
	element.classList.remove("placed");
	element.style.position = "";
	element.style.left = "";
	element.style.top = "";
	element.style.margin = "";
}

function fileNameFromSource(source) {
	var clean = String(source || "").split(/[?#]/, 1)[0];
	var name = clean.substring(clean.lastIndexOf("/") + 1);
	try { name = decodeURIComponent(name); } catch (ex) { }
	return name || "file";
}

function createFileElement(payload) {
	return Helpers.createList([{ label: payload.name, icon: payload.icon }]).firstChild;
}

function findDropSource(payload, ev, folder) {
	var doc = (folder && folder.ownerDocument) || (ev && ev.target && ev.target.ownerDocument) || document;
	var source = payload.id && doc.getElementById(payload.id);
	if (!source && payload.id) source = document.getElementById(payload.id);
	return source || createFileElement(payload);
}

function placeFileElement(element, folder, clientX, clientY) {
	var rect = folder.getBoundingClientRect();
	dockFileElement(element);
	if (element.parentNode) element.parentNode.removeChild(element);
	folder.appendChild(element);
	element.style.position = "absolute";
	element.style.left = Helpers.toPixels(clientX - rect.left - (element.offsetWidth || 80) / 2);
	element.style.top = Helpers.toPixels(clientY - rect.top - (element.offsetHeight || 88) / 2);
	element.style.margin = "0";
	element.classList.add("placed");
	Helpers.selectFileItem(element);
}

function defaultFileDoubleClick(file) {
	console.log(file);
	if (file && typeof file === "object" && typeof file.appId === "string" && typeof os !== "undefined" && os && typeof os.openAppById === "function") {
		os.openAppById(file.appId);
		return;
	}
	if (typeof file === "string" && file.indexOf("app:") === 0 && typeof os !== "undefined" && os && typeof os.openAppById === "function") {
		os.openAppById(file.substring(4));
		return;
	}
	if (typeof os !== "undefined" && os && typeof os.open === "function") os.open(file);
}

Helpers.addDesktopFile = function (file, clientX, clientY, onFileClick, onFileDoubleClick, folder) {
	folder = folder || document.getElementById("desktop-folder");
	if (!folder || !file) return null;
	var list = Helpers.createList([{
		label: typeof file === "string" ? fileNameFromSource(file) : (file.name || "file"),
		icon: "Assets/icon-192.png",
		onFileClick: onFileClick,
		onFileDoubleClick: onFileDoubleClick || defaultFileDoubleClick
	}]);
	var element = list.firstChild;
	if (!element) return null;
	element.lvFile = file;
	placeFileElement(element, folder, clientX, clientY);
	return element;
};

Helpers.getDesktopFile = function (element) {
	return element ? element.lvFile : null;
};

Helpers.getFileExtension = function (value) {
	var name = "";

	if (typeof value === "string") name = value;
	else if (value && typeof value === "object") {
		if (typeof File !== "undefined" && value instanceof File) name = value.name;
		else if (typeof value.pathname === "string") name = value.pathname;
		else if (typeof value.href === "string") name = value.href;
		else if (typeof value.name === "string") name = value.name;
	}

	if (!name) return "";
	name = name.split(/[?#]/, 1)[0].replace(/\\/g, "/");
	name = name.substring(name.lastIndexOf("/") + 1);

	var dot = name.lastIndexOf(".");
	if (dot <= 0 || dot === name.length - 1) return "";
	return name.substring(dot + 1).toLowerCase();
};

Helpers.isImageUrl = function (value) {
	if (typeof value !== "string") return false;
	var trimmed = value.trim();
	if (!trimmed) return false;
	if (/^data:image\//i.test(trimmed)) return true;
	return ["jpg", "jpeg", "png", "webp", "gif"].indexOf(Helpers.getFileExtension(trimmed)) !== -1;
};

Helpers.getImageUrlFromDrop = function (ev) {
	var dt = ev && ev.dataTransfer;
	if (!dt || isRealFileDrag(ev) || hasFilePayload(ev)) return null;

	function read(type) {
		try { return dt.getData(type) || ""; } catch (ex) { return ""; }
	}

	function firstLine(value) {
		var line = String(value || "").split(/\r?\n/, 1)[0];
		return line ? line.trim() : "";
	}

	var direct = [
		read("text/x-moz-url"),
		read("URL"),
		read("text/uri-list"),
		read("text/plain"),
		read("Text")
	];

	for (var i = 0; i < direct.length; i++) {
		var candidate = firstLine(direct[i]);
		if (candidate && Helpers.isImageUrl(candidate)) return candidate;
	}

	var html = read("text/html");
	if (!html) return null;

	var match = html.match(/<img\b[^>]*\bsrc\s*=\s*(["'])(.*?)\1/i) ||
		html.match(/<img\b[^>]*\bsrc\s*=\s*([^\s>]+)/i);
	var source = match ? (match[2] || match[1] || "") : "";
	if (!source) return null;

	source = source.replace(/&amp;/gi, "&").trim();
	return Helpers.isImageUrl(source) ? source : null;
};

Helpers.closestFolderContent = closestFolderContent;

function hasFilePayload(ev) {
	var types = ev.dataTransfer && ev.dataTransfer.types;
	if (!types) return false;
	try { return Array.prototype.indexOf.call(types, "application/x-lvos-file") !== -1; }
	catch (ex) { return false; }
}

function isRealFileDrag(ev) {
	var types = ev.dataTransfer && ev.dataTransfer.types;
	if (!types) return false;
	for (var i = 0; i < types.length; i++)
		if (String(types[i]).toLowerCase() === "files") return true;
	return false;
}

Helpers.hasLvosFilePayload = hasFilePayload;
Helpers.isRealFileDrag = isRealFileDrag;

window.addEventListener("dragover", function (ev) {
	if (!hasFilePayload(ev)) return;
	ev.preventDefault();
	if (ev.dataTransfer) ev.dataTransfer.dropEffect = "move";
}, true);

window.addEventListener("drop", function (ev) {
	if (!hasFilePayload(ev)) return;
	var raw = ev.dataTransfer.getData("application/x-lvos-file");
	if (!raw) return;
	ev.preventDefault();
	ev.stopPropagation();

	var payload;
	try { payload = JSON.parse(raw); } catch (ex) { return; }

	var folder = closestFolderContent(ev.target) || document.getElementById("desktop-folder") || document.body;
	var source = findDropSource(payload, ev, folder);
	var node = ev.target;
	var inList = false;
	while (node && node !== folder) {
		if (node.nodeName === "UL") { inList = true; break; }
		node = node.parentNode;
	}
	if (!inList) placeFileElement(source, folder, ev.clientX, ev.clientY);
	else {
		dockFileElement(source);
		(folder.querySelector("ul") || folder).appendChild(source);
		Helpers.selectFileItem(source);
	}
}, true);

Helpers.prepareFileDropTarget = function (folder) {
	if (!folder || folder._fileDropTargetReady) return;
	folder._fileDropTargetReady = true;

	folder.addEventListener("dragover", function (ev) {
		ev.preventDefault();
		if (ev.dataTransfer) ev.dataTransfer.dropEffect = isRealFileDrag(ev) ? "copy" : "move";
	}, false);

	folder.addEventListener("drop", function (ev) {
		if (!ev.dataTransfer) return;

		if (isRealFileDrag(ev)) {
			ev.preventDefault();
			ev.stopPropagation();
			var files = ev.dataTransfer.files;
			for (var i = 0; i < files.length; i++)
				Helpers.addDesktopFile(files[i], ev.clientX + i * 24, ev.clientY + i * 24, undefined, undefined, folder);
			return;
		}

		var imageUrl = Helpers.getImageUrlFromDrop(ev);
		if (imageUrl) {
			ev.preventDefault();
			ev.stopPropagation();
			Helpers.addDesktopFile(imageUrl, ev.clientX, ev.clientY, undefined, undefined, folder);
			return;
		}

		var raw = ev.dataTransfer.getData("application/x-lvos-file");
		if (!raw) return;
		ev.preventDefault();
		ev.stopPropagation();

		var payload;
		try { payload = JSON.parse(raw); } catch (ex) { return; }
		var source = findDropSource(payload, ev, folder);

		var node = ev.target;
		var inList = false;
		while (node && node !== folder) {
			if (node.nodeName === "UL") { inList = true; break; }
			node = node.parentNode;
		}

		if (!inList) {
			placeFileElement(source, folder, ev.clientX, ev.clientY);
			return;
		}

		dockFileElement(source);
		(folder.querySelector("ul") || folder).appendChild(source);
		Helpers.selectFileItem(source);
	}, false);
};

Helpers.prepareFileItem = function (element, item) {
	var downEvent = capabilities.supportsPointer ? "pointerdown" : "mousedown";
	element.id = "lv-file-" + (++fileItemCounter);
	element.draggable = true;
	if (item && item.file !== undefined) element.lvFile = item.file;

	element.addEventListener(downEvent, function (ev) {
		if (ev.button !== undefined && ev.button !== 0) return;
		ev.stopPropagation();
		Helpers.selectFileItem(element);
	}, false);

	element.addEventListener("click", function () {
		if (item.onFileClick) item.onFileClick(element.lvFile || null, element);
	}, false);

	element.addEventListener("dblclick", function () {
		if (item.onFileDoubleClick) item.onFileDoubleClick(element.lvFile || null, element);
	}, false);

	element.addEventListener("dragstart", function (ev) {
		if (!ev.dataTransfer) return;
		var image = element.querySelector("img");
		if (image && typeof ev.dataTransfer.setDragImage === "function")
			ev.dataTransfer.setDragImage(image, image.offsetWidth / 2, image.offsetHeight / 2);
		ev.dataTransfer.effectAllowed = "move";
		ev.dataTransfer.setData("application/x-lvos-file", JSON.stringify({
			id: element.id,
			name: item.label,
			icon: item.icon
		}));
		ev.dataTransfer.setData("text/plain", item.label);
		Helpers.selectFileItem(element);
		element.classList.add("dragging");
	}, false);

	element.addEventListener("dragend", function () { element.classList.remove("dragging"); }, false);
};

/** @param {IOItemList} items */
Helpers.createList = function (items) {
	var list = document.createElement("ul");

	items.forEach(function (item) {
		if (!item) return;
		var li = document.createElement("li");

		if ("state" in item) { // Checkbox/toggle
			var label = document.createElement("label");
			label.appendChild(document.createTextNode(item.label));

			var toggle = document.createElement("input");
			toggle.type = "checkbox";
			toggle.checked = !!item.state;
			toggle.onchange = function () { item.onInput(toggle.checked); };

			label.appendChild(toggle);
			li.appendChild(label);
		} else if ("options" in item && "onInput" in item) { // Select
			var label = document.createElement("label");
			label.appendChild(document.createTextNode(item.label));

			var select = document.createElement("select");
			(item.options || []).forEach(function (option) {
				var optionElement = document.createElement("option");
				optionElement.value = option.value;
				optionElement.textContent = option.label;
				select.appendChild(optionElement);
			});
			select.value = item.value == null ? "" : String(item.value);
			select.onchange = function () { item.onInput(select.value); };

			label.appendChild(select);
			li.appendChild(label);
		} else if ("onClick" in item) { // Button?
			var button = document.createElement("button");
			button.onclick = function () { item.onClick(); };
			button.textContent = item.label;

			li.appendChild(button);
		} else if ("value" in item && "onInput" in item) { // Text/number/range input
			var label = document.createElement("label");
			label.appendChild(document.createTextNode(item.label));

			var input = document.createElement("input");
			input.type = item.type || "text";
			var isNumeric = item.type === "number" || item.type === "range";
			if (isNumeric) {
				if (typeof item.min === "number") input.min = String(item.min);
				if (typeof item.max === "number") input.max = String(item.max);
				if (typeof item.step === "number") input.step = String(item.step);
			}
			input.value = item.value == null ? "" : String(item.value);
			if (item.placeholder) input.placeholder = item.placeholder;

			var valueLabel = null;
			if (item.type === "range") {
				valueLabel = document.createElement("span");
				valueLabel.className = "ui-range-value";
				valueLabel.textContent = input.value;
			}

			var emit = function () {
				var v = isNumeric ? Number(input.value) : input.value;
				if (valueLabel) valueLabel.textContent = String(input.value);
				item.onInput(v);
			};
			input.onchange = emit;
			if (item.type === "range" || item.live) input.oninput = emit;

			label.appendChild(input);
			if (valueLabel) label.appendChild(valueLabel);
			li.appendChild(label);
		} else if ("fileInput" in item && "onFiles" in item) { // File picker
			var button = document.createElement("button");
			button.type = "button";
			button.textContent = item.label;

			var fileInput = document.createElement("input");
			fileInput.type = "file";
			if (item.accept) fileInput.accept = item.accept;
			fileInput.hidden = true;
			fileInput.onchange = function () {
				item.onFiles(fileInput.files);
				fileInput.value = "";
			};
			button.onclick = function () { fileInput.click(); };

			li.appendChild(button);
			li.appendChild(fileInput);
		} else if ("icon" in item) { // File!
			var image = document.createElement("img");
			image.src = item.icon;
			image.draggable = false;
			var label = document.createElement("label");
			label.textContent = item.label;

			li.className = "file-item";
			if (item.file && item.file.appId) li.setAttribute("data-app-id", item.file.appId);
			li.appendChild(image);
			li.appendChild(label);
			Helpers.prepareFileItem(li, {
				label: item.label,
				icon: item.icon,
				file: item.file,
				onFileClick: item.onFileClick,
				onFileDoubleClick: item.onFileDoubleClick
			});
		}
		list.appendChild(li);
	});

	return list;
};

/** @param {string} text */
Helpers.createHeader = function(text) {
	var h = document.createElement("h2");
	h.appendChild(document.createTextNode(text));
	return h;
};

//#endregion