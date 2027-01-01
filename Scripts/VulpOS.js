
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

/**
 * @param {string} code
 * @param {string} path
 */
function VfsError(code, path) {
	this.code = code;
	this.path = path;
	this.message = code + (path ? ": " + path : "");
}

var fileItemCounter = 0;

//#region Helpers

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
};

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

/** @param {string} url */
Helpers.fetchHtmlString = function(url) {
	return fetch(url).then(function(res) { return res.text(); });
};

/** @param {string} url */
Helpers.fetchAppHtml = function(url) {
	return Helpers.fetchHtmlString(url).then(function(html) {
		var parser = new DOMParser();
		var doc = parser.parseFromString(html, "text/html");
		var container = document.createElement("div");
		var head = doc.head || doc;
		if (head && head.querySelectorAll) {
			var styleNodes = head.querySelectorAll("style, link[rel='stylesheet']");
			for (var i = 0; i < styleNodes.length; i++) container.appendChild(styleNodes[i].cloneNode(true));
		}
		var tmp = document.createElement("div");
		if (doc && doc.body) tmp.innerHTML = doc.body.innerHTML;
		else tmp.innerHTML = html;
		while (tmp.firstChild) container.appendChild(tmp.firstChild);
		if (doc && doc.querySelectorAll) {
			var scriptNodes = doc.querySelectorAll("script");
			for (var s = 0; s < scriptNodes.length; s++) {
				var oldScript = scriptNodes[s];
				var newScript = document.createElement("script");
				if (oldScript.src) newScript.src = oldScript.src;
				else newScript.textContent = oldScript.textContent;
				container.appendChild(newScript);
			}
		}
		return container;
	});
};
/** @param {any} [object] */
Helpers.isElement = function(object) { return object && ("nodeType" in object) || false; };
/** @param {Window} window */
Helpers.getWindowChromeHeight = function(window) {
	return window.outerHeight - Helpers.getViewportHeight();
};
/**
 * @param {HTMLElement} element
 * @param {number} x
 * @param {any} y) { Helpers.transformElement(element, { x: x, y: y }
 */
Helpers.translateElement = function(element, x, y) { Helpers.transformElement(element, { x: x, y: y }); };
/**
 * @param {HTMLElement} element
 * @param {any} t
 */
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
 * @param {HTMLElement} element
 * @param {number} [index]
 */
Helpers.getRect = function(element, index) {
	return index && element.getClientRects()[index] || element.getBoundingClientRect();
};

/** @param {any} ) { return document.getElementById("overlay" */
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
 * @param {(this: any) => void} [onToggled]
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

/** @param {HTMLElement} element */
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
 * @param {boolean} [flip]
 */
Helpers.animateElement = function(element, onToggled, onTransitionEnd, onEnd, thisArg, timeout, flip) {
	var boundContext = /** @type {T} */(thisArg || element);

	/** @type {AnimationState | null} */
	var state = null;

	/** @param {boolean} [cancelled] */
	var callEnd = function(cancelled) {
		if (!state || !state.active) return;
		state.active = false;
		if (state.timer) clearTimeout(state.timer);
		if (state.frame) window.cancelAnimationFrame(state.frame);
		if (state.handler) element.removeEventListener(transitionEndEvent, state.handler, false);
		if (element._animationState === state) element._animationState = null;

		element.classList.remove("animating", "animating-inset", "animating-transform");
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
			if (state) clearTimeout(state.timer);
			callEnd();
		};

		state.handler = animationHandler;
		element.addEventListener(transitionEndEvent, animationHandler, false);
	}

	if (!flip || !capabilities.supportsTransitions) {
		state.frame = window.requestAnimationFrame(function() {
			if (state) state.frame = 0;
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
 * @param {number} [timeout]
 */
Helpers.prototype.toggleClassAnimated = function (className, force, onTransitionEnd, onEnd, onToggled, timeout) {
	var self = this;
	var enabled = false;
	this.animate(function() {
		enabled = Helpers.setClass(self.target, className, force);
		if (onToggled) onToggled.call(self, enabled);
	}, onTransitionEnd, function() { if (onEnd) onEnd.call(self, enabled); }, timeout);
};

/** @param {string} text */
Helpers.formatCamelCase = function (text) {
    if (!text) return "";
    var result = text.replace(/([A-Z])/g, " $1");
    return result.charAt(0).toUpperCase() + result.slice(1);
};


Helpers.dragOrigin = "lvos-" + Date.now() + "-" + Math.floor(Math.random() * 1000000000);

/** @param {Node | null} element */
Helpers.closestFolderContent = function(element) {
	while (element && element.nodeType === 1) {
		var html = /** @type {HTMLElement} */ (element);
		if (html.classList && html.classList.contains("folder-content")) return html;
		element = element.parentNode;
	}
	return null;
};

/**
 * @param {Element | null} element
 * @param {ParentNode} [scope]
 */
Helpers.selectFileItem = function (element, scope) {
	var root = scope || Helpers.closestFolderContent(element) || document;
	var selected = root.querySelectorAll(".file-item.selected");
	for (var i = 0; i < selected.length; i++) {
		var selectedItem = selected[i];
		if (selectedItem && selectedItem !== element) selectedItem.classList.remove("selected");
	}
	if (element) element.classList.add("selected");
};

/**
 * @param {DOMRect} rect
 * @param {boolean} additive
 * @param {ParentNode} [scope]
 */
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

/** @param {HTMLElement} folder */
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


/**
 * @param {any} file
 * @param {number} clientX
 * @param {number} clientY
 * @param {FileActionCallback} onFileClick
 * @param {FileActionCallback} onFileDoubleClick
 * @param {HTMLElement} folder
 */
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

/** @param {HTMLElement} element */
Helpers.getDesktopFile = function (element) {
	return element ? element.lvFile : null;
};

/** @param {any} value */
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

/** @param {any} value */
Helpers.isImageUrl = function (value) {
	if (typeof value !== "string") return false;
	var trimmed = value.trim();
	if (!trimmed) return false;
	if (/^data:image\//i.test(trimmed)) return true;
	return ["jpg", "jpeg", "png", "webp", "gif"].indexOf(Helpers.getFileExtension(trimmed)) !== -1;
};

/** @param {Event} ev */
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

/** @param {Event} ev */
function hasFilePayload(ev) {
	var types = ev.dataTransfer && ev.dataTransfer.types;
	if (!types) return false;
	try { return Array.prototype.indexOf.call(types, "application/x-lvos-file") !== -1; }
	catch (ex) { return false; }
}

/** @param {Event} ev */
function isRealFileDrag(ev) {
	var types = ev.dataTransfer && ev.dataTransfer.types;
	if (!types) return false;
	for (var i = 0; i < types.length; i++)
		if (String(types[i]).toLowerCase() === "files") return true;
	return false;
}

Helpers.hasLvosFilePayload = hasFilePayload;
Helpers.isRealFileDrag = isRealFileDrag;

/**
 * @param {Event} ev
 * @param {string} label
 */
Helpers.logDroppedData = function (ev, label) {
	try {
		var dt = ev && ev.dataTransfer;
		console.log("[drop debug]", label || "unknown drop", {
			types: dt && dt.types ? Array.prototype.slice.call(dt.types) : null,
			files: dt && dt.files ? Array.prototype.map.call(dt.files, function (f) { return { name: f.name, type: f.type, size: f.size }; }) : null,
			items: dt && dt.items ? Array.prototype.map.call(dt.items, function (it) { return { kind: it.kind, type: it.type }; }) : null
		});
		if (dt && dt.types) {
			for (var i = 0; i < dt.types.length; i++) {
				var t = dt.types[i];
				try { console.log("[drop debug] getData(" + t + "):", dt.getData(t)); }
				catch (e) { console.log("[drop debug] getData(" + t + ") failed:", e); }
			}
		}
	} catch (e) { console.warn("[drop debug] failed:", e); }
};

//#endregion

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
/**
 * @param {number} x
 * @param {number} y
 * @param {boolean} [animate]
 */
Transformable.prototype.move = function(x, y, animate) { this._transform.x = x; this._transform.y = y; this.update(animate); };
/**
 * @param {number} [x]
 * @param {number} [y]
 * @param {boolean} [update]
 * @param {boolean} [animate]
 */
Transformable.prototype.scale = function(x, y, update, animate) { this._transform.scaleX = x || 1; this._transform.scaleY = y || 1; if (update) this.update(animate); };
/**
 * @param {number} x
 * @param {number} [y]
 * @param {number} [z]
 * @param {boolean} [animate]
 */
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
	this.UI = UI;
	if (clearChildren) { while (container.firstChild) container.removeChild(container.firstChild); }
}

/** @param {string} text */
UIBuilder.prototype.addHeader = function (text) {
	this.container.appendChild(Helpers.createHeader(text));
	return this;
};

/** @typedef {{ icon: string, onFileClick?: FileActionCallback, onFileDoubleClick?: FileActionCallback }} LVUIFileItem */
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


/**
 * @param {{ name: string, icon: string, appId?: string, onFileClick?: FileActionCallback, onFileDoubleClick?: FileActionCallback }[]} files
 * @param {FileActionCallback} [onFileClick]
 * @param {FileActionCallback} [onFileDoubleClick]
 * @param {any} [layout]
 */
UIBuilder.prototype.addFileView = function (files, onFileClick, onFileDoubleClick, layout) {
	var builder = this.addList(files.map(function (file) {
		return {
			label: file.label || file.displayName || file.name,
			layoutName: file.layoutName || file.fileName || file.name,
			icon: file.icon,
			iconPixelated: !!(file.iconPixelated || file.pixelated || file.pixelatedIcon || file.isPixelated || (file.meta && (file.meta.iconPixelated || file.meta.pixelated))),
			file: file,
			onFileClick: file.onFileClick || onFileClick,
			onFileDoubleClick: file.onFileDoubleClick || onFileDoubleClick
		};
	}));
	var folder = Helpers.closestFolderContent(this.container);
	if (folder) {
		Helpers.installFolderSelector(folder);
		Helpers.prepareFileDropTarget(folder);
		if (layout && layout.folder) Helpers.installFolderLayout(folder, layout.folder, layout.icons || {});
		else Helpers.clearFolderLayout(folder);
	}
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

/** @class */
function GraphicsAPIBridge() {
	/** @type {boolean} */
	this.ready = false;
	/** @type {boolean} */
	this.canvasReady = false;
	/** @type {boolean} */
	this.screenshotReady = false;
	/** @type {any | null} */
	this.Graphics = null;
	/** @type {any | null} */
	this.GraphicsBase = null;
	/** @type {any | null} */
	this.Graphics2D = null;
	/** @type {any | null} */
	this.Graphics3D = null;
	/** @type {any | null} */
	this.CanvasMaker = null;
	/** @type {any | null} */
	this.ScreenShooter = null;
	/** @type {((api: GraphicsAPI)=>void)[]} */
	this._readyCallbacks = [];
	/** @type {((api: GraphicsAPI)=>void)[]} */
	this._canvasCallbacks = [];
	/** @type {((api: GraphicsAPI)=>void)[]} */
	this._screenshotCallbacks = [];
}

/** @param {(api: GraphicsAPI)=>void} cb */
GraphicsAPIBridge.prototype.whenReady = function (cb) {
	if (typeof cb !== "function") return;
	if (this.ready) cb(this);
	else this._readyCallbacks.push(cb);
};

/** @param {(api: GraphicsAPI)=>void} cb */
GraphicsAPIBridge.prototype.whenCanvasReady = function (cb) {
	if (typeof cb !== "function") return;
	if (this.canvasReady) cb(this);
	else this._canvasCallbacks.push(cb);
};

GraphicsAPIBridge.prototype._resolve = function () {
	if (this.ready) return;
	this.ready = true;
	var callbacks = this._readyCallbacks;
	this._readyCallbacks = [];
	for (var i = 0; i < callbacks.length; i++) {
		var callback = callbacks[i];
		if (callback) callback(this);
	}
};

GraphicsAPIBridge.prototype._resolveCanvas = function () {
	if (this.canvasReady) return;
	this.canvasReady = true;
	var callbacks = this._canvasCallbacks;
	this._canvasCallbacks = [];
	for (var i = 0; i < callbacks.length; i++) {
		var callback = callbacks[i];
		if (callback) callback(this);
	}
};

/** @param {(api: GraphicsAPI)=>void} cb */
GraphicsAPIBridge.prototype.whenScreenshotReady = function (cb) {
	if (typeof cb !== "function") return;
	if (this.screenshotReady) cb(this);
	else this._screenshotCallbacks.push(cb);
};

GraphicsAPIBridge.prototype._resolveScreenshot = function () {
	if (this.screenshotReady) return;
	this.screenshotReady = true;
	var callbacks = this._screenshotCallbacks;
	this._screenshotCallbacks = [];
	for (var i = 0; i < callbacks.length; i++) {
		var callback = callbacks[i];
		if (callback) callback(this);
	}
};

/** @param {Flags} flags */
function VulpOS(flags) {
	this.wm = new WindowManager;
	this.fs = ("OmniFS" in window && window.OmniFS) ? new OmniFS(): null;
	this.am = window.appManager;
	this.flags = flags;
	this.Helpers = Helpers;
	/** @class */
	this.UIBuilder = UIBuilder;
	this.ContextMenu = (typeof window !== "undefined" && window.ContextMenu) ? window.ContextMenu : null;
	
	this.ui = /** @type {VulpOS["ui"]} */ ({});
	
	this.graphics = new GraphicsAPIBridge;
	this._audioVisualizerData = null;
	this._audioVisualizerListeners = [];
	Object.defineProperty(this, "audioVisualizerData", {
		get: function () { return this._audioVisualizerData; },
		set: function (value) { this._audioVisualizerData = value; this._notifyAudioVisualizerListeners(value); }
	});
	var self = this;
	this.audioVisualizer = {
		get data() { return self._audioVisualizerData; },
		register: function (cb) { return self.registerAudioVisualizer(cb); },
		unregister: function (cb) { self.unregisterAudioVisualizer(cb); },
		push: function (data) { self.pushAudioVisualizerData(data); }
	};
	this._layoutReady = false;
	this._layoutQueue = [];
	this._layoutWatchers = {};
	this._configMounted = false;
	this._installLayoutHooks();
	this._mountConfig();
	this._initFileSystem();
}

/** @param {Document} [doc] */
VulpOS.prototype.createContextMenu = function (doc) {
	doc = doc || document;
	var el = null;
	try { el = doc.getElementById("context-menu"); } catch (ex) { el = null; }
	if (!el) {
		el = doc.createElement("div");
		el.className = "context-menu";
		el.id = "context-menu";
		if (doc.body) doc.body.appendChild(el);
	}
	return {
		element: el,
		open: function (x, y) {
			el.style.left = (typeof x === "number" ? x : 0) + "px";
			el.style.top = (typeof y === "number" ? y : 0) + "px";
			el.classList.add("open");
		},
		close: function () { el.classList.remove("open"); },
		setItems: function (items) {
			if (typeof UIBuilder === "function") new UIBuilder(el, true).addList(items);
		}
	};
};

/** @param {(api: GraphicsAPI)=>void} [cb] */
VulpOS.prototype.requestGraphics = function (cb) {
	if (typeof cb === "function") this.graphics.whenReady(cb);
	return this.graphics;
};

/** @param {{frequencyBins?: Uint8Array, timeDomain?: Uint8Array, binCount?: number, timestamp?: number}} data */
VulpOS.prototype.pushAudioVisualizerData = function (data) {
	this.audioVisualizerData = data;
};


/** @param {(data: any) => void} callback */
VulpOS.prototype.registerAudioVisualizer = function (callback) {
	if (typeof callback !== "function") return function () {};
	this._audioVisualizerListeners.push(callback);
	if (this._audioVisualizerData) {
		try { callback(this._audioVisualizerData); } catch (ex) { console.warn("Audio visualizer listener failed:", ex); }
	}
	var self = this;
	return function () { self.unregisterAudioVisualizer(callback); };
};

/** @param {(data: any) => void} callback */
VulpOS.prototype.unregisterAudioVisualizer = function (callback) {
	this._audioVisualizerListeners = this._audioVisualizerListeners.filter(function (cb) { return cb !== callback; });
};


VulpOS.prototype.onAudioVisualizerData = VulpOS.prototype.registerAudioVisualizer;

/**
 * @param {string} type
 * @param {EventListenerOrEventListenerObject} listener
 * @param {boolean | AddEventListenerOptions} [options]
 */
VulpOS.prototype.addEventListener = function (type, listener, options) {
	window.addEventListener(type, listener, options);
};

/**
 * @param {string} type
 * @param {EventListenerOrEventListenerObject} listener
 * @param {boolean | EventListenerOptions} [options]
 */
VulpOS.prototype.removeEventListener = function (type, listener, options) {
	window.removeEventListener(type, listener, options);
};

// Convenience namespace for wallpaper-related event subscriptions.
VulpOS.prototype.wallpaper = {
	addEventListener: function (type, listener, options) { window.addEventListener(type, listener, options); },
	removeEventListener: function (type, listener, options) { window.removeEventListener(type, listener, options); }
};

/** @param {any} data */
VulpOS.prototype._notifyAudioVisualizerListeners = function (data) {
	var listeners = this._audioVisualizerListeners.slice();
	for (var i = 0; i < listeners.length; i++) {
		try { listeners[i](data); } catch (ex) { console.warn("Audio visualizer listener failed:", ex); }
	}
};

VulpOS.prototype._initFileSystem = function () {
	var self = this;
	var fs = this.fs;
	if (!fs) return;
	var rootDriver = null;
	try { if (window.indexedDB) rootDriver = createIndexedDBDriver("VulpOS_RootFS", "nodes", { persistent: true }); } catch (ex) { rootDriver = null; }
	if (!rootDriver) {
		try { if (window.localStorage) rootDriver = createLocalStorageDriver("rootvfs:"); } catch (ex2) { rootDriver = null; }
	}
	if (!rootDriver) rootDriver = createMemoryDriver();
	fs.mount("/", rootDriver, function () {
		fs.mkdirp("/apps", function () {
			fs.mount("/apps", createAppFS(function () {
				return (self.am && self.am.apps) || (window.appManager && window.appManager.apps) || {};
			}), function () {
				fs.mkdirp("/home/Desktop", function () {
					fs.bind("/apps", "/home/Desktop/Applications", function () {
						fs.bind("/apps/settings.app", "/home/Desktop/settings.app", function () {
							if (typeof window !== "undefined" && window.desktopManager && typeof window.desktopManager.populateDesktopShortcuts === "function")
								window.desktopManager.populateDesktopShortcuts();
						});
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
						fs.bind("/apps/settings.app", "/home/Desktop/settings.app", function () {
							if (typeof window !== "undefined" && window.desktopManager && typeof window.desktopManager.populateDesktopShortcuts === "function")
								window.desktopManager.populateDesktopShortcuts();
						});
					});
				});
			});
		});
	});
};

/** @param {VoidCallback} cb */
VulpOS.prototype._whenLayoutReady = function (cb) {
	if (this._layoutReady) return cb();
	this._layoutQueue.push(cb);
};

VulpOS.prototype._markLayoutReady = function () {
	var queue = this._layoutQueue;
	this._layoutQueue = [];
	this._layoutReady = true;
	for (var i = 0; i < queue.length; i++) queue[i]();
};

/** @param {HTMLElement} folder */
VulpOS.prototype._normalizeFolderPath = function (folder) {
	var path = String(folder || "/");
	if (this.fs && typeof this.fs.normalize === "function") path = this.fs.normalize(path);
	return path || "/";
};

/** @param {HTMLElement} folder */
VulpOS.prototype._layoutPath = function (folder) {
	return "/config/layouts/" + encodeURIComponent(this._normalizeFolderPath(folder)) + ".json";
};

/** @param {any} value */
VulpOS.prototype._normalizeIcons = function (value) {
	var icons = {};
	if (!value || typeof value !== "object") return icons;
	var key, entry;
	for (key in value) {
		if (!Object.prototype.hasOwnProperty.call(value, key)) continue;
		entry = value[key];
		if (!entry || typeof entry !== "object") continue;
		if (typeof entry.x !== "number" || typeof entry.y !== "number") continue;
		if (!isFinite(entry.x) || !isFinite(entry.y)) continue;
		icons[String(key)] = { x: entry.x, y: entry.y };
	}
	return icons;
};

/** @param {any} data */
VulpOS.prototype._parseLayoutData = function (data) {
	var doc = data;
	if (typeof doc === "string") {
		try { doc = JSON.parse(doc); } catch (ex) { return {}; }
	}
	if (!doc || typeof doc !== "object") return {};
	if (doc.version !== 1) return {};
	if (!doc.icons || typeof doc.icons !== "object") return {};
	return this._normalizeIcons(doc.icons);
};

/**
 * @param {HTMLElement} folder
 * @param {VfsCallback<any>} cb
 */
VulpOS.prototype._readLayoutNow = function (folder, cb) {
	var self = this;
	if (!this.fs) return cb(null, {});
	this.fs.read(this._layoutPath(folder), function (err, data) {
		if (err) return cb(null, {});
		cb(null, self._parseLayoutData(data));
	});
};

/**
 * @param {HTMLElement} folder
 * @param {any} icons
 * @param {VfsCallback<any>} cb
 */
VulpOS.prototype._writeLayoutNow = function (folder, icons, cb) {
	var self = this;
	var fs = this.fs;
	var callback = typeof cb === "function" ? cb : function () {};
	if (!fs) return callback(new VfsError("ENOSYS", "/config"));
	var sanitized = this._normalizeIcons(icons);
	var path = this._layoutPath(folder);
	fs.mkdirp("/config/layouts", function (dirErr) {
		if (dirErr) return callback(dirErr);
		fs.write(path, { version: 1, icons: sanitized }, { kind: "config" }, function (writeErr) {
			if (writeErr) return callback(writeErr);
			self._notifyLayout(folder, sanitized);
			callback(null);
		});
	});
};

/** @param {VfsCallback<void>} cb */
VulpOS.prototype._mountConfig = function (cb) {
	var self = this;
	var done = typeof cb === "function" ? cb : function () {};
	if (this._configMounted) {
		setTimeout(function () { done(null); }, 0);
		return;
	}
	this._configMounted = true;
	function mountReady(err) {
		if (err) {
			self._markLayoutReady();
			done(err);
			return;
		}
		self._migrateDesktopLayout(function () {
			self._markLayoutReady();
			done(null);
		});
	}
	if (!this.fs) {
		self._markLayoutReady();
		done(new VfsError("ENOSYS", "/config"));
		return;
	}
	var driver = null;
	try { driver = createIndexedDBDriver("vulpos-config", "nodes", { persistent: true }); } catch (ex) { driver = null; }
	if (!driver) driver = createMemoryDriver();
	this.fs.mount("/config", driver, function (err) {
		if (!err) return mountReady(null);
		try {
			self.fs.mount("/config", createMemoryDriver(), function (err2) { mountReady(err2 || null); });
		} catch (ex2) { mountReady(err || new VfsError("EIO", "/config")); }
	});
};

/** @param {VfsCallback<void>} cb */
VulpOS.prototype.mountConfig = function (cb) {
	this._mountConfig(cb);
};

/** @param {VoidCallback} cb */
VulpOS.prototype._migrateDesktopLayout = function (cb) {
	var self = this;
	var fs = this.fs;
	if (!fs) return cb();
	fs.read("/config/desktop.json", function (readErr, data) {
		if (readErr) return cb();
		var oldIcons = self._parseLayoutData(data);
		var attempt = 0;
		function convert() {
			fs.readdir("/home/Desktop", function (dirErr, names) {
				if (dirErr && attempt < 100) {
					attempt++;
					setTimeout(convert, 20);
					return;
				}
				if (dirErr) return cb();
				var listing = names || [];
				var converted = {};
				var key, match, i;
				for (key in oldIcons) {
					if (!Object.prototype.hasOwnProperty.call(oldIcons, key)) continue;
					match = null;
					for (i = 0; i < listing.length; i++) {
						if (listing[i] === key || listing[i] === key + ".app") { match = listing[i]; break; }
					}
					if (!match) continue;
					converted[match] = oldIcons[key];
				}
				self._readLayoutNow("/home/Desktop", function (layoutErr, currentIcons) {
					var merged = self._normalizeIcons(currentIcons);
					for (key in converted) {
						if (!Object.prototype.hasOwnProperty.call(converted, key)) continue;
						if (!merged[key]) merged[key] = converted[key];
					}
					self._writeLayoutNow("/home/Desktop", merged, function (writeErr) {
						if (writeErr) return cb();
						fs.remove("/config/desktop.json", function () { cb(); });
					});
				});
			});
		}
		convert();
	});
};

/**
 * @param {HTMLElement} folder
 * @param {any} icons
 */
VulpOS.prototype._notifyLayout = function (folder, icons) {
	var key = this._normalizeFolderPath(folder);
	var list = this._layoutWatchers[key];
	if (!list || !list.length) return;
	var copy = list.slice();
	for (var i = 0; i < copy.length; i++) {
		try { copy[i](this._normalizeIcons(icons)); } catch (ex) {}
	}
};

/**
 * @param {HTMLElement} folder
 * @param {LayoutWatcher} fn
 */
VulpOS.prototype.watchLayout = function (folder, fn) {
	var self = this;
	var key = this._normalizeFolderPath(folder);
	if (typeof fn !== "function") return function () {};
	if (!this._layoutWatchers[key]) this._layoutWatchers[key] = [];
	this._layoutWatchers[key].push(fn);
	return function () {
		var list = self._layoutWatchers[key];
		if (!list) return;
		var next = [];
		for (var i = 0; i < list.length; i++) if (list[i] !== fn) next.push(list[i]);
		if (next.length) self._layoutWatchers[key] = next;
		else delete self._layoutWatchers[key];
	};
};

/**
 * @param {HTMLElement} folder
 * @param {VfsCallback<any>} cb
 */
VulpOS.prototype.loadLayout = function (folder, cb) {
	var self = this;
	var callback = typeof cb === "function" ? cb : function () {};
	this._whenLayoutReady(function () {
		self._readLayoutNow(folder, function (err, icons) { callback(null, icons || {}); });
	});
};

/**
 * @param {HTMLElement} folder
 * @param {any} icons
 * @param {VfsCallback<any>} cb
 */
VulpOS.prototype.saveLayout = function (folder, icons, cb) {
	var self = this;
	var callback = typeof cb === "function" ? cb : function () {};
	this._whenLayoutReady(function () {
		self._writeLayoutNow(folder, icons, function (err) { callback(err || null); });
	});
};

/** @param {VfsCallback<any>} cb */
VulpOS.prototype.loadIconLayout = function (cb) {
	this.loadLayout("/home/Desktop", cb);
};

/**
 * @param {any} icons
 * @param {VfsCallback<any>} cb
 */
VulpOS.prototype.saveIconLayout = function (icons, cb) {
	this.saveLayout("/home/Desktop", icons, cb);
};

/** @param {string} path */
VulpOS.prototype._isConfigPath = function (path) {
	var p = this.fs && typeof this.fs.normalize === "function" ? this.fs.normalize(path) : String(path || "/");
	return p === "/config" || p.indexOf("/config/") === 0;
};

/** @param {string} path */
VulpOS.prototype._layoutParent = function (path) {
	var p = this._normalizeFolderPath(path);
	if (p === "/") return "/";
	return p.slice(0, p.lastIndexOf("/")) || "/";
};

/** @param {string} path */
VulpOS.prototype._layoutBase = function (path) {
	var p = this._normalizeFolderPath(path);
	return p === "/" ? "" : p.slice(p.lastIndexOf("/") + 1);
};

/** @param {LayoutFoldersCallback} cb */
VulpOS.prototype._listLayoutFolders = function (cb) {
	var self = this;
	var fs = this.fs;
	if (!fs) return cb([]);
	fs.readdir("/config/layouts", function (err, names) {
		var list = [];
		if (err || !names) return cb(list);
		for (var i = 0; i < names.length; i++) {
			var name = String(names[i]);
			if (name.length <= 5 || name.slice(-5).toLowerCase() !== ".json") continue;
			var decoded;
			try { decoded = decodeURIComponent(name.slice(0, -5)); } catch (ex) { continue; }
			if (!decoded) continue;
			list.push({ name: name, folder: self._normalizeFolderPath(decoded) });
		}
		cb(list);
	});
};

/**
 * @param {string} oldPath
 * @param {string} newPath
 * @param {HTMLElement} folder
 */
VulpOS.prototype._mapLayoutFolder = function (oldPath, newPath, folder) {
	var oldP = this._normalizeFolderPath(oldPath);
	var newP = this._normalizeFolderPath(newPath);
	if (folder === oldP) return newP;
	if (oldP === "/") return newP === "/" ? folder : newP + folder;
	if (folder.indexOf(oldP + "/") !== 0) return null;
	return newP === "/" ? folder.slice(oldP.length) : newP + folder.slice(oldP.length);
};

/**
 * @param {string} oldPath
 * @param {string} newPath
 * @param {VfsCallback<any>} cb
 */
VulpOS.prototype._syncFolderLayoutMove = function (oldPath, newPath, cb) {
	var self = this;
	var fs = this.fs;
	var oldP = this._normalizeFolderPath(oldPath);
	var newP = this._normalizeFolderPath(newPath);
	if (oldP === newP || !fs) return cb();
	this._whenLayoutReady(function () {
		self._listLayoutFolders(function (entries) {
			var pairs = [];
			var i, target;
			for (i = 0; i < entries.length; i++) {
				target = self._mapLayoutFolder(oldP, newP, entries[i].folder);
				if (target !== null) pairs.push({ from: entries[i].folder, to: target });
			}
			var index = 0;
			function next() {
				if (index >= pairs.length) return cb();
				var pair = pairs[index++];
				fs.read(self._layoutPath(pair.from), function (err, data) {
					if (err) return next();
					var icons = self._parseLayoutData(data);
					self._writeLayoutNow(pair.to, icons, function (writeErr) {
						if (writeErr) return next();
						fs.remove(self._layoutPath(pair.from), function () {
							self._notifyLayout(pair.from, {});
							next();
						});
					});
				});
			}
			next();
		});
	});
};

/**
 * @param {string} srcPath
 * @param {string} destPath
 * @param {VfsCallback<any>} cb
 */
VulpOS.prototype._syncFolderLayoutCopy = function (srcPath, destPath, cb) {
	var self = this;
	var fs = this.fs;
	var srcP = this._normalizeFolderPath(srcPath);
	var destP = this._normalizeFolderPath(destPath);
	if (srcP === destP || !fs) return cb();
	this._whenLayoutReady(function () {
		self._listLayoutFolders(function (entries) {
			var pairs = [];
			var i, target;
			for (i = 0; i < entries.length; i++) {
				target = self._mapLayoutFolder(srcP, destP, entries[i].folder);
				if (target !== null) pairs.push({ from: entries[i].folder, to: target });
			}
			var index = 0;
			function next() {
				if (index >= pairs.length) return cb();
				var pair = pairs[index++];
				fs.read(self._layoutPath(pair.from), function (err, data) {
					if (err) return next();
					self._writeLayoutNow(pair.to, self._parseLayoutData(data), function () { next(); });
				});
			}
			next();
		});
	});
};

/**
 * @param {string} path
 * @param {VfsCallback<any>} cb
 */
VulpOS.prototype._syncFolderLayoutDelete = function (path, cb) {
	var self = this;
	var fs = this.fs;
	var target = this._normalizeFolderPath(path);
	if (!fs) return cb();
	this._whenLayoutReady(function () {
		self._listLayoutFolders(function (entries) {
			var matches = [];
			var i, folder;
			for (i = 0; i < entries.length; i++) {
				folder = entries[i].folder;
				if (folder === target || folder.indexOf(target + "/") === 0) matches.push(folder);
			}
			var index = 0;
			function next() {
				if (index >= matches.length) return cb();
				var folder = matches[index++];
				fs.remove(self._layoutPath(folder), function () {
					self._notifyLayout(folder, {});
					next();
				});
			}
			next();
		});
	});
};

/**
 * @param {string} oldPath
 * @param {string} newPath
 * @param {VfsCallback<any>} cb
 */
VulpOS.prototype._syncEntryRename = function (oldPath, newPath, cb) {
	var self = this;
	var fs = this.fs;
	var oldP = this._normalizeFolderPath(oldPath);
	var newP = this._normalizeFolderPath(newPath);
	if (oldP === newP || !fs) return cb();
	var oldParent = this._layoutParent(oldP);
	var newParent = this._layoutParent(newP);
	var oldName = this._layoutBase(oldP);
	var newName = this._layoutBase(newP);
	if (!oldName || !newName) return cb();
	this._whenLayoutReady(function () {
		function readIfExists(folder, done) {
			fs.read(self._layoutPath(folder), function (err, data) {
				if (err) return done(false, {});
				done(true, self._parseLayoutData(data));
			});
		}
		readIfExists(oldParent, function (exists, oldIcons) {
			if (!exists || !oldIcons[oldName]) return cb();
			var position = oldIcons[oldName];
			if (oldParent === newParent) {
				delete oldIcons[oldName];
				oldIcons[newName] = position;
				self._writeLayoutNow(oldParent, oldIcons, function () { cb(); });
				return;
			}
			delete oldIcons[oldName];
			self._writeLayoutNow(oldParent, oldIcons, function () {
				readIfExists(newParent, function (destExists, destIcons) {
					destIcons[newName] = position;
					self._writeLayoutNow(newParent, destIcons, function () { cb(); });
				});
			});
		});
	});
};

VulpOS.prototype._installLayoutHooks = function () {
	var self = this;
	var fs = this.fs;
	if (!fs || fs._layoutHooksInstalled) return;
	fs._layoutHooksInstalled = true;
	var depth = 0;

	function noopCb(cb) { return typeof cb === "function" ? cb : function () {}; }

	function statInfo(path, cb) {
		if (typeof fs.stat !== "function") return cb(null);
		fs.stat(path, function (err, info) { cb(err ? null : info); });
	}

	var origRename = fs.rename;
	if (typeof origRename === "function") fs.rename = function (oldPath, newPath, cb) {
		var callback = noopCb(cb);
		if (depth > 0 || self._isConfigPath(oldPath) || self._isConfigPath(newPath)) {
			return origRename.call(fs, oldPath, newPath, callback);
		}
		var oldP = self._normalizeFolderPath(oldPath);
		var newP = self._normalizeFolderPath(newPath);
		statInfo(oldPath, function (info) {
			var isDir = !!(info && info.type === "dir");
			depth++;
			origRename.call(fs, oldPath, newPath, function (err, res) {
				depth--;
				if (err) return callback(err, res);
				function doneEntry() {
					self._syncEntryRename(oldP, newP, function () { callback(null, res); });
				}
				if (isDir) self._syncFolderLayoutMove(oldP, newP, doneEntry);
				else doneEntry();
			});
		});
	};

	var origCopy = fs.copy;
	if (typeof origCopy === "function") fs.copy = function (src, dest, cb) {
		var callback = noopCb(cb);
		if (depth > 0 || self._isConfigPath(src) || self._isConfigPath(dest)) {
			return origCopy.call(fs, src, dest, callback);
		}
		var srcP = self._normalizeFolderPath(src);
		var destP = self._normalizeFolderPath(dest);
		statInfo(src, function (info) {
			var isDir = !!(info && info.type === "dir");
			depth++;
			origCopy.call(fs, src, dest, function (err, res) {
				depth--;
				if (err) return callback(err, res);
				if (!isDir) return callback(null, res);
				self._syncFolderLayoutCopy(srcP, destP, function () { callback(null, res); });
			});
		});
	};

	var origRemove = fs.remove;
	if (typeof origRemove === "function") fs.remove = function (path, cb) {
		var callback = noopCb(cb);
		if (depth > 0 || self._isConfigPath(path)) return origRemove.call(fs, path, callback);
		var p = self._normalizeFolderPath(path);
		statInfo(path, function (info) {
			var isDir = !!(info && info.type === "dir");
			depth++;
			origRemove.call(fs, path, function (err, res) {
				depth--;
				if (err) return callback(err, res);
				if (!isDir) return callback(null, res);
				self._syncFolderLayoutDelete(p, function () { callback(null, res); });
			});
		});
	};

	var origRm = fs.rm;
	if (typeof origRm === "function") fs.rm = function (path, cb) {
		var callback = noopCb(cb);
		if (depth > 0 || self._isConfigPath(path)) return origRm.call(fs, path, callback);
		var p = self._normalizeFolderPath(path);
		statInfo(path, function (info) {
			var isDir = !!(info && info.type === "dir");
			depth++;
			origRm.call(fs, path, function (err, res) {
				depth--;
				if (err) return callback(err, res);
				if (!isDir) return callback(null, res);
				self._syncFolderLayoutDelete(p, function () { callback(null, res); });
			});
		});
	};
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

	var dialog = this.wm.openApp(app);
	if (!dialog) return false;

	if (!dialog._pendingFiles) dialog._pendingFiles = [];
	dialog._pendingFiles.push({
		file: path,
		path: typeof path === "string" ? path : (path && path.name ? path.name : String(path))
	});
	VulpOS.deliverPendingFiles(dialog);
	return true;
};

/**
 * @param {string} path
 * @param {any} [args]
 * @param {VfsCallback<any>} [cb]
 */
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
			dialog = wm.openApp(app);
			if (!dialog) return callback(new VfsError("ENOENT", p));
			if (!dialog._pendingFiles) dialog._pendingFiles = [];
			dialog._pendingFiles.push({ file: p, path: p, args: args });
			VulpOS.deliverPendingFiles(dialog);
			callback(null, dialog);
		}

		if (info.type === "dir") {
			var filesApp = am && typeof am.getApp === "function" ? am.getApp("files") : null;
			var dialog;
			if (!filesApp) return callback(new VfsError("ENOHANDLER", p));
			dialog = wm.openApp(filesApp);
			if (!dialog) return callback(new VfsError("ENOENT", p));
			if (!dialog._pendingFiles) dialog._pendingFiles = [];
			dialog._pendingFiles.push({ file: p, path: p, args: args });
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
		dialog = wm.openApp(app);
		if (!dialog) return callback(new VfsError("ENOENT", p));
		if (!dialog._pendingFiles) dialog._pendingFiles = [];
		dialog._pendingFiles.push({ file: p, path: p, args: args });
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
	return wm.openApp(app);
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

VulpOS.prototype._getNotificationContainer = function () {
	var doc = document;
	var el = doc.getElementById("notification-container");
	if (el) return el;
	el = doc.createElement("div");
	el.id = "notification-container";
	el.className = "notification-container";
	el.setAttribute("aria-live", "polite");
	el.setAttribute("aria-label", "Notifications");
	var parent = doc.body || doc.documentElement;
	if (parent) parent.appendChild(el);
	return el;
};

/** @param {any} appHint */
VulpOS.prototype._resolveNotificationApp = function (appHint) {
	if (appHint && typeof appHint === "object") {
		if (appHint.title || appHint.iconUrl || appHint.id) return appHint;
	}
	if (typeof appHint === "string" && typeof appManager !== "undefined" && appManager && typeof appManager.getApp === "function") {
		var byId = appManager.getApp(appHint);
		if (byId) return byId;
	}
	var wm = this.wm || (typeof windowManager !== "undefined" ? windowManager : null);
	var active = wm && wm.activeWindow;
	if (active && active.application) return active.application;
	return null;
};

/** @param {Application} app */
VulpOS.prototype._resolveNotificationIcon = function (app) {
	if (!app) return "Assets/icon-192.png";
	if (app.iconUrl) return app.iconUrl;
	var src = app.distSrc || app.src || "";
	if (src && typeof Helpers !== "undefined" && Helpers.getDomain) {
		var domain = Helpers.getDomain(src);
		if (domain) return "https://" + domain + "/favicon.ico";
	}
	return "Assets/icon-192.png";
};

/** @param {Notification|string} notification */
VulpOS.prototype.pushNotification = function (notification, appHint) {
	var text = typeof notification === "string" ? notification : String((notification && (notification.description || notification.title)) || "");
	var app = this._resolveNotificationApp(appHint);
	var title = (app && (app.title || app.id)) || "VulpOS";
	var iconUrl = this._resolveNotificationIcon(app);
	var iconPixelated = !!(app && app.iconPixelated);

	var container = this._getNotificationContainer();
	var toast = document.createElement("div");
	toast.className = "notification-toast";

	var icon = document.createElement("img");
	icon.className = "notification-icon";
	if (iconPixelated) {
		icon.className += " pixelated icon-pixelated pixelated-icon";
		icon.style.imageRendering = "pixelated";
	}
	icon.alt = "";
	icon.onerror = function () {
		if (icon.src.indexOf("Assets/icon-192.png") === -1) icon.src = "Assets/icon-192.png";
	};
	icon.src = iconUrl;
	toast.appendChild(icon);

	var body = document.createElement("div");
	body.className = "notification-body";

	var titleEl = document.createElement("div");
	titleEl.className = "notification-title";
	titleEl.appendChild(document.createTextNode(title));
	body.appendChild(titleEl);

	var messageEl = document.createElement("div");
	messageEl.className = "notification-message";
	messageEl.appendChild(document.createTextNode(text));
	body.appendChild(messageEl);

	toast.appendChild(body);
	container.appendChild(toast);

	var closed = false;
	function dismiss() {
		if (closed) return;
		closed = true;
		if (toast.parentNode) toast.parentNode.removeChild(toast);
	}

	toast.addEventListener("click", dismiss, false);
	setTimeout(dismiss, 4000);

	return toast;
};



/** @param {HTMLElement} element */
function dockFileElement(element) {
	element.classList.remove("placed");
	element.style.position = "";
	element.style.left = "";
	element.style.top = "";
	element.style.margin = "";
}

/** @param {HTMLElement} source */
function fileNameFromSource(source) {
	var clean = String(source || "").split(/[?#]/, 1)[0];
	var name = clean.substring(clean.lastIndexOf("/") + 1);
	try { name = decodeURIComponent(name); } catch (ex) { }
	return name || "file";
}

/** @param {any} payload */
function createFileElement(payload) {
	return Helpers.createList([{ label: payload.name, icon: payload.icon, iconPixelated: !!(payload && (payload.iconPixelated || payload.pixelated || (payload.file && payload.file.iconPixelated) || (payload.meta && payload.meta.iconPixelated))) }]).firstChild;
}

/**
 * @param {any} payload
 * @param {Event} ev
 * @param {HTMLElement} folder
 */
function findDropSource(payload, ev, folder) {
	var doc = (folder && folder.ownerDocument) || (ev && ev.target && ev.target.ownerDocument) || document;
	var source = payload.id && doc.getElementById(payload.id);
	if (!source && payload.id) source = document.getElementById(payload.id);
	return source || createFileElement(payload);
}

/**
 * @param {HTMLElement} element
 * @param {HTMLElement} folder
 * @param {number} clientX
 * @param {number} clientY
 */
function placeFileElement(element, folder, clientX, clientY) {
	var rect = folder.getBoundingClientRect();
	dockFileElement(element);
	if (element.parentNode) element.parentNode.removeChild(element);
	folder.appendChild(element);
	var position = Helpers.clampIconPosition(folder, clientX - rect.left - (element.offsetWidth || 80) / 2, clientY - rect.top - (element.offsetHeight || 88) / 2);
	element.style.position = "absolute";
	element.style.left = Helpers.toPixels(position.x);
	element.style.top = Helpers.toPixels(position.y);
	element.style.margin = "0";
	element.classList.add("placed");
	Helpers.saveDroppedIconPosition(folder, element, position.x, position.y);
	Helpers.selectFileItem(element);
}

/** @param {any} file */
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


window.addEventListener("dragover", function (ev) {
	if (!hasFilePayload(ev)) return;
	ev.preventDefault();
	if (ev.dataTransfer) ev.dataTransfer.dropEffect = "move";
}, true);

/**
 * @param {HTMLElement} folder
 * @param {string} name
 */
function joinVfsPath(folder, name) {
	return (folder === "/" ? "" : folder) + "/" + name;
}

/**
 * @param {any} fs
 * @param {HTMLElement} folder
 * @param {string} name
 * @param {VfsCallback<any>} cb
 */
function uniqueDropPath(fs, folder, name, cb) {
	var dot = name.lastIndexOf(".");
	var base = dot > 0 ? name.slice(0, dot) : name;
	var ext = dot > 0 ? name.slice(dot) : "";
	var attempt = 1;
	function next() {
		var candidate = attempt === 1 ? name : base + " (" + attempt + ")" + ext;
		var full = joinVfsPath(folder, candidate);
		fs.exists(full, function (err, exists) {
			if (err) return cb(err);
			if (!exists) return cb(null, candidate, full);
			attempt++;
			if (attempt > 999) return cb(new VfsError("EEXIST", full));
			next();
		});
	}
	next();
}

/**
 * @param {HTMLElement} folder
 * @param {string} destFolder
 * @param {string} name
 * @param {number} clientX
 * @param {number} clientY
 */
function finishDroppedFile(folder, destFolder, name, clientX, clientY) {
	var os = window.os;
	if (!os) return;
	var rect = folder.getBoundingClientRect();
	var position = Helpers.clampIconPosition(folder, clientX - rect.left - 40, clientY - rect.top - 44);
	os.loadLayout(destFolder, function (err, icons) {
		var next = Helpers.normalizeLayoutIcons(err ? {} : icons);
		next[name] = position;
		os.saveLayout(destFolder, next, function () {
			if (destFolder === "/home/Desktop" && window.desktopManager && typeof window.desktopManager.populateDesktopShortcuts === "function")
				window.desktopManager.populateDesktopShortcuts();
		});
	});
}

/**
 * @param {any} payload
 * @param {HTMLElement} folder
 * @param {Event} ev
 */
function persistDroppedFile(payload, folder, ev) {
	var os = window.os;
	var fs = os && os.fs;
	if (!fs || !payload || typeof payload.path !== "string" || payload.path.charAt(0) !== "/") return false;
	var destFolder = folder && folder._layoutFolder;
	if (!destFolder) return false;
	var source = fs.normalize(payload.path);
	var parent = source.slice(0, source.lastIndexOf("/")) || "/";
	var destNorm = fs.normalize(destFolder);
	var baseName = source.slice(source.lastIndexOf("/") + 1);
	if (!baseName) return false;
	if (parent === destNorm) {
		finishDroppedFile(folder, destNorm, baseName, ev.clientX, ev.clientY);
		return true;
	}
	fs.stat(source, function (err, info) {
		if (err || !info) return;
		var isApp = info.kind === "app" || /\.app$/i.test(baseName);
		if (isApp) {
			fs.read(source, function (readErr, app) {
				if (readErr || !app || typeof app !== "object") return;
				var appName = (typeof app.id === "string" && app.id ? app.id : baseName.replace(/\.app$/i, "")) + ".app";
				appName = appName.replace(/[\/\\]/g, "_");
				var existingFull = joinVfsPath(destNorm, appName);
				function writeShortcut(name, full) {
					var meta = {
						kind: "app",
						id: app.id || "",
						name: app.title || app.id || name,
						title: app.title || app.id || name,
						displayName: app.title || app.id || name,
						iconUrl: app.iconUrl || "",
						iconPixelated: !!app.iconPixelated
					};
					fs.mkdirp(destNorm, function (mkErr) {
						if (mkErr) return;
						fs.write(full, app, meta, function (writeErr) {
							if (writeErr) return;
							finishDroppedFile(folder, destNorm, name, ev.clientX, ev.clientY);
						});
					});
				}
				fs.exists(existingFull, function (existsErr, exists) {
					if (!existsErr && exists) {
						fs.read(existingFull, function (oldErr, existingApp) {
							if (!oldErr && existingApp && existingApp.id === app.id) {
								finishDroppedFile(folder, destNorm, appName, ev.clientX, ev.clientY);
								return;
							}
							uniqueDropPath(fs, destNorm, appName, function (uniqueErr, uniqueName, uniqueFull) {
								if (uniqueErr) return;
								writeShortcut(uniqueName, uniqueFull);
							});
						});
						return;
					}
					writeShortcut(appName, existingFull);
				});
			});
			return;
		}
		uniqueDropPath(fs, destNorm, baseName, function (uniqueErr, uniqueName, uniqueFull) {
			if (uniqueErr) return;
			fs.mkdirp(destNorm, function (mkErr) {
				if (mkErr) return;
				fs.copy(source, uniqueFull, function (copyErr) {
					if (copyErr) return;
					finishDroppedFile(folder, destNorm, uniqueName, ev.clientX, ev.clientY);
				});
			});
		});
	});
	return true;
}

window.addEventListener("drop", function (ev) {
	if (!hasFilePayload(ev)) return;
	var raw = ev.dataTransfer.getData("application/x-lvos-file");
	if (!raw) { Helpers.logDroppedData(ev, "window: no lvos payload"); return; }
	ev.preventDefault();
	ev.stopPropagation();

	var payload;
	try { payload = JSON.parse(raw); } catch (ex) { Helpers.logDroppedData(ev, "window: bad json"); return; }

	var folder = Helpers.closestFolderContent(ev.target) || document.getElementById("desktop-folder") || document.body;
	var fromThisDocument = !payload.origin || payload.origin === Helpers.dragOrigin;
	var source = null;
	if (fromThisDocument && payload.id) {
		var doc = (folder && folder.ownerDocument) || document;
		source = doc.getElementById(payload.id) || document.getElementById(payload.id);
	}
	if (!source) {
		if (persistDroppedFile(payload, folder, ev)) return;
		source = findDropSource(payload, ev, folder);
	}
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

/** @param {HTMLElement} folder */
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
			if (typeof handleWallpaperDrop === "function") handleWallpaperDrop(ev, folder);
			else {
				var files = ev.dataTransfer.files;
				for (var i = 0; i < files.length; i++)
					Helpers.addDesktopFile(files[i], ev.clientX + i * 24, ev.clientY + i * 24, undefined, undefined, folder);
			}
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
		if (!raw) { Helpers.logDroppedData(ev, "folder: no lvos payload"); return; }
		ev.preventDefault();
		ev.stopPropagation();

		var payload;
		try { payload = JSON.parse(raw); } catch (ex) { Helpers.logDroppedData(ev, "folder: bad json"); return; }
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

/** @param {any} icons */
Helpers.normalizeLayoutIcons = function (icons) {
	var out = {};
	if (!icons || typeof icons !== "object") return out;
	for (var key in icons) {
		if (!Object.prototype.hasOwnProperty.call(icons, key)) continue;
		var entry = icons[key];
		if (!entry || typeof entry !== "object") continue;
		if (typeof entry.x !== "number" || typeof entry.y !== "number") continue;
		if (!isFinite(entry.x) || !isFinite(entry.y)) continue;
		out[String(key)] = { x: entry.x, y: entry.y };
	}
	return out;
};

/** @param {HTMLElement} folder */
Helpers.hasScrollableAncestor = function (folder) {
	var node = folder ? folder.parentElement : null;
	while (node && node !== document.body && node !== document.documentElement) {
		try {
			var view = node.ownerDocument && node.ownerDocument.defaultView ? node.ownerDocument.defaultView : window;
			var style = view.getComputedStyle(node);
			var overflow = style.overflowY || style.overflow;
			if (overflow === "auto" || overflow === "scroll") return true;
		} catch (ex) {}
		node = node.parentElement;
	}
	return false;
};

/**
 * @param {HTMLElement} folder
 * @param {number} x
 * @param {number} y
 */
Helpers.clampIconPosition = function (folder, x, y) {
	var itemW = 80, itemH = 88, pad = 8;
	var width = folder.clientWidth || (folder.getBoundingClientRect ? folder.getBoundingClientRect().width : 0) || 1024;
	var scrollable = Helpers.hasScrollableAncestor(folder);
	var maxX = Math.max(0, width - itemW - pad);
	var clampedX = Math.max(pad, Math.min(x, maxX + pad));
	clampedX = Math.max(0, Math.min(clampedX, Math.max(0, width - itemW)));
	var clampedY = Math.max(0, y);
	if (!scrollable) {
		var height = folder.clientHeight || (folder.getBoundingClientRect ? folder.getBoundingClientRect().height : 0) || (window.innerHeight || 768);
		clampedY = Math.min(clampedY, Math.max(0, height - itemH));
	}
	return { x: Math.round(clampedX), y: Math.round(clampedY) };
};

/** @param {HTMLElement} folder */
Helpers.clearFolderLayout = function (folder) {
	if (!folder) return;
	if (typeof folder._layoutUnwatch === "function") {
		try { folder._layoutUnwatch(); } catch (ex) {}
	}
	folder._layoutUnwatch = null;
	folder._layoutFolder = null;
	folder._layoutIcons = null;
	var items = folder.querySelectorAll ? folder.querySelectorAll(".file-item") : [];
	for (var i = 0; i < items.length; i++) {
		if (!items[i]._layoutFolder) continue;
		items[i]._layoutFolder = null;
		items[i].style.position = "";
		items[i].style.left = "";
		items[i].style.top = "";
		items[i].style.margin = "";
	}
	if (folder.style) folder.style.minHeight = "";
};

/**
 * @param {HTMLElement} folder
 * @param {string} folderPath
 * @param {any} icons
 */
Helpers.installFolderLayout = function (folder, folderPath, icons) {
	if (!folder || !folderPath) return;
	Helpers.clearFolderLayout(folder);
	folder._layoutFolder = folderPath;
	folder._layoutIcons = Helpers.normalizeLayoutIcons(icons);
	var os = window.os;
	if (os && typeof os.watchLayout === "function") {
		folder._layoutUnwatch = os.watchLayout(folderPath, function (nextIcons) {
			if (folder._layoutFolder !== folderPath) return;
			folder._layoutIcons = Helpers.normalizeLayoutIcons(nextIcons);
			Helpers.repositionFolderIcons(folder);
		});
	}
	var items = folder.querySelectorAll(".file-item");
	for (var i = 0; i < items.length; i++) {
		items[i]._layoutFolder = folderPath;
		if (!items[i]._layoutName) {
			var label = items[i].querySelector("label");
			items[i]._layoutName = label ? String(label.textContent || "") : "";
		}
	}
	Helpers.repositionFolderIcons(folder);
};

/** @param {HTMLElement} folder */
Helpers.repositionFolderIcons = function (folder) {
	if (!folder || !folder._layoutFolder) return;
	var nodes = folder.querySelectorAll(".file-item");
	var elements = [];
	var i;
	for (i = 0; i < nodes.length; i++) {
		if (!nodes[i] || !nodes[i]._layoutName) continue;
		if (nodes[i]._layoutFolder && nodes[i]._layoutFolder !== folder._layoutFolder) continue;
		elements.push(nodes[i]);
	}
	var icons = Helpers.normalizeLayoutIcons(folder._layoutIcons);
	var itemW = 80, itemH = 88, cellW = 88, cellH = 96, pad = 8;
	var width = folder.clientWidth || (folder.getBoundingClientRect ? folder.getBoundingClientRect().width : 0) || 1024;
	var scrollable = Helpers.hasScrollableAncestor(folder);
	var height = folder.clientHeight || (folder.getBoundingClientRect ? folder.getBoundingClientRect().height : 0) || (window.innerHeight || 768);
	var maxX = Math.max(0, width - itemW);
	var maxY = scrollable ? Infinity : Math.max(0, height - itemH);
	var occupied = [];
	var pending = [];
	var maxBottom = 0;

	function overlaps(x, y) {
		for (var j = 0; j < occupied.length; j++) {
			var o = occupied[j];
			if (x < o.x + itemW && x + itemW > o.x && y < o.y + itemH && y + itemH > o.y) return true;
		}
		return false;
	}

	function place(element, x, y) {
		x = Math.max(0, Math.min(x, maxX));
		y = Math.max(0, y);
		if (!scrollable) y = Math.min(y, maxY);
		x = Math.round(x);
		y = Math.round(y);
		element.style.position = "absolute";
		element.style.left = Helpers.toPixels(x);
		element.style.top = Helpers.toPixels(y);
		element.style.margin = "0";
		occupied.push({ x: x, y: y });
		if (y + itemH > maxBottom) maxBottom = y + itemH;
	}

	for (i = 0; i < elements.length; i++) {
		var icon = icons[elements[i]._layoutName];
		if (icon) place(elements[i], icon.x, icon.y);
		else pending.push(elements[i]);
	}

	var maxCols = Math.max(1, Math.floor((width - pad) / cellW));
	var maxRows = scrollable ? 1000 : Math.max(1, Math.floor((maxY - pad) / cellH) + 1);
	function findFree() {
		for (var row = 0; row < maxRows; row++) {
			for (var col = 0; col < maxCols; col++) {
				var x = pad + col * cellW;
				var y = pad + row * cellH;
				if (!scrollable && y > maxY) y = maxY;
				if (!overlaps(x, y)) return { x: x, y: y };
			}
		}
		return { x: pad, y: scrollable ? pad + maxRows * cellH : maxY };
	}

	for (i = 0; i < pending.length; i++) {
		var spot = findFree();
		place(pending[i], spot.x, spot.y);
	}

	if (scrollable) {
		var parentHeight = folder.parentElement ? folder.parentElement.clientHeight : 0;
		var minHeight = Math.max(maxBottom + pad, parentHeight);
		folder.style.minHeight = Helpers.toPixels(minHeight);
	}
};

/**
 * @param {HTMLElement} folder
 * @param {HTMLElement} element
 * @param {number} x
 * @param {number} y
 */
Helpers.saveDroppedIconPosition = function (folder, element, x, y) {
	if (!folder || !folder._layoutFolder || !element || !element._layoutName) return;
	if (element._layoutFolder && element._layoutFolder !== folder._layoutFolder) return;
	element._layoutFolder = folder._layoutFolder;
	var icons = Helpers.normalizeLayoutIcons(folder._layoutIcons);
	icons[element._layoutName] = { x: Math.round(x), y: Math.round(y) };
	folder._layoutIcons = icons;
	var parentHeight = folder.parentElement ? folder.parentElement.clientHeight : 0;
	var needed = y + 88 + 8;
	var current = parseFloat(folder.style.minHeight) || 0;
	if (needed > current) folder.style.minHeight = Helpers.toPixels(Math.max(needed, parentHeight));
	var os = window.os;
	if (os && typeof os.saveLayout === "function") os.saveLayout(folder._layoutFolder, icons, function () {});
};

/**
 * @param {HTMLElement} element
 * @param {any} item
 */
Helpers.prepareFileItem = function(element, item) {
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
		var fileData = item.file;
		var filePath = "";
		if (typeof fileData === "string") filePath = fileData;
		else if (fileData && typeof fileData.path === "string") filePath = fileData.path;
		else if (fileData && typeof fileData.file === "string") filePath = fileData.file;
		var dragPayload = {
			id: element.id,
			name: item.label,
			icon: item.icon,
			origin: Helpers.dragOrigin
		};
		if (filePath) dragPayload.path = filePath;
		if (fileData && typeof fileData === "object" && typeof fileData.appId === "string") dragPayload.appId = fileData.appId;
		else if (element.getAttribute("data-app-id")) dragPayload.appId = element.getAttribute("data-app-id");
		ev.dataTransfer.setData("application/x-lvos-file", JSON.stringify(dragPayload));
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
			try {
				input.type = item.type || "text";
			} catch(ex) {
				console.warn("Couldn't craeate an input file dof this type because it rpolly doens't exist in this rbwoser: ", ex);
			}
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
			var isPixelatedIcon = !!(item && (item.iconPixelated || item.pixelated || item.pixelatedIcon || item.isPixelated || (item.file && typeof item.file === "object" && (item.file.iconPixelated || item.file.pixelated || item.file.pixelatedIcon || item.file.isPixelated || (item.file.meta && (item.file.meta.iconPixelated || item.file.meta.pixelated))))));
			if (isPixelatedIcon) {
				image.classList.add("pixelated", "icon-pixelated", "pixelated-icon");
				image.style.imageRendering = "pixelated";
			}
			var label = document.createElement("label");
			label.textContent = item.label;

			li.className = "file-item";
			li._layoutName = item.layoutName || item.label;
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