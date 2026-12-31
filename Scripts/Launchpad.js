
function Launchpad() {
	/** @type {HTMLElement | null} */
	this.element = null;
	this.list = document.createElement("ul");
	this._isMobile = true;
	/** @type {null | ((app: Application)=>void) | null} */
	this.onAppLaunch = null;
	/** @type {HTMLElement | null} */
	this.toggleButton = null;
}

function MobileFrameManager() {
	/** @type {{[id: string]: HTMLIFrameElement}} */
	this._frames = {};
	/** @type {string?} */
	this._activeId = null;
	/** @type {HTMLElement?} */
	this._container = null;
}
/** @param {HTMLElement} container */
MobileFrameManager.prototype.init = function(container) {
	this._container = container;
};

/** @param {Application} app */
MobileFrameManager.prototype.open = function(app) {
	if (!app.id || !app.src || !this._container) return;

	if (this._frames[app.id]) {
		this._showFrame(app.id);
		return;
	}

	var frame = document.createElement("iframe");
	frame.setAttribute("frameborder", "0");
	frame.src = app.src;
	this._frames[app.id] = frame;
	this._container.appendChild(frame);
	this._showFrame(app.id);
};

/** @param {string} id */
MobileFrameManager.prototype._showFrame = function(id) {
	if (!this._container) return;
	var keys = Object.keys(this._frames);
	for (var i = 0; i < keys.length; i++) {
		var key = keys[i];
		if (key) {
			var frame = this._frames[key];
			if (frame) frame.style.display = key === id ? "block" : "none";
		}
	}
	this._activeId = id;
	this._container.classList.add("open");
};

MobileFrameManager.prototype.hide = function() {
	if (!this._container) return;
	this._container.classList.remove("open");
};

MobileFrameManager.prototype.goBack = function() {
	if (!this._activeId) return false;
	var frame = this._frames[this._activeId];
	if (frame && frame.contentWindow) {
		frame.contentWindow.history.back();
		return true;
	}
	return false;
};

MobileFrameManager.prototype.getActiveFrame = function() {
	if (!this._activeId) return null;
	return this._frames[this._activeId] || null;
};

MobileFrameManager.prototype.getActiveId = function() {
	return this._activeId;
};

var mobileFrameManager = new MobileFrameManager;
window.mobileFrameManager = mobileFrameManager;

/** @param {HTMLElement} element */
Launchpad.prototype.init = function(element) {
	var self = this;
	var actions = document.createElement("div");
	actions.className = "launchpad-actions";

	var closeButton = document.createElement("button");
	closeButton.onclick = function() { self.close(); };
	closeButton.textContent = "Close";
	actions.appendChild(closeButton);

	var rebootButton = document.createElement("button");
	rebootButton.className = "launchpad-reboot";
	rebootButton.textContent = "Reboot";
	rebootButton.onclick = function() { location.reload(); };
	actions.appendChild(rebootButton);

	element.appendChild(actions);
	element.appendChild(this.list);
	this.element = element;
	this.toggleButton = document.getElementById("start-button");
	this._syncToggle();

	var container = document.getElementById("main-frame");
	if (container) mobileFrameManager.init(container);
};

Launchpad.prototype._syncToggle = function() {
	if (!this.toggleButton) return;
	var open = this.isOpen;
	this.toggleButton.classList.toggle("active", open);
	this.toggleButton.setAttribute("aria-expanded", String(open));
};

Launchpad.prototype.open = function() {
	if (!this.element) return;
	this.element.classList.add("open");
	this._syncToggle();
};

Launchpad.prototype.close = function() {
	if (!this.element) return;
	this.element.classList.remove("open");
	this._syncToggle();
};

Launchpad.prototype.toggle = function() {
	if (!this.element) return;
	if (this.isOpen) this.close();
	else this.open();
};

Object.defineProperty(Launchpad.prototype, "isOpen", {
	get: function() { return Boolean(this.element && this.element.classList.contains("open")); }
});

/** @param {Application} app */
Launchpad.prototype._createMobileButton = function(app) {
	var title = (app && app.title) || "?";
	var openButton = document.createElement("button");
	openButton.appendChild(document.createTextNode(title.charAt(0).toUpperCase()));

	if (app && app.accentColor) openButton.style.background = app.accentColor;

	var iconUrl = app && app.iconUrl;
	if (iconUrl) {
		var icon = document.createElement("img");
		icon.onload = function() {
			openButton.textContent = "";
			openButton.appendChild(icon);
		};
		icon.src = iconUrl;
		icon.alt = app.title + " Logo";
		if (app && app.iconPixelated) {
			icon.classList.add("pixelated", "icon-pixelated", "pixelated-icon");
			icon.style.imageRendering = "pixelated";
		}
	}

	return openButton;
};

/** @param {Dialog | Application} app */
Launchpad.prototype.addApp = function(app) {
	var appElement = document.createElement("li");
	var openButton;

	if ("createOpenButton" in app) {
		openButton = app.createOpenButton();
	} else {
		openButton = this._createMobileButton(app);
		openButton.onclick = function() {
			var os = window.os;
			if (os && typeof os.openAppById === "function" && app && app.id) {
				os.openAppById(app.id);
				if (launchpad) launchpad.close();
				return;
			}
			var wm = window.windowManager;
			if (wm && typeof wm.openApp === "function") {
				wm.openApp(app);
				if (launchpad) launchpad.close();
				return;
			}
			if (wm && typeof wm.launchApp === "function") {
				var dialog = app && app.multiple ? wm.spawnApp(app) : (wm.windows && app && app.id ? wm.windows[app.id] : null);
				if (!dialog) dialog = wm.launchApp(app);
				if (dialog && typeof dialog.launch === "function") dialog.launch();
				if (launchpad) launchpad.close();
				return;
			}
			mobileFrameManager.open(app);
		};

		var appLabel = document.createElement("label");
		appLabel.textContent = (app && app.title) || "Unknown";
		appElement.appendChild(appLabel);
	}

	appElement.appendChild(openButton);
	this.list.appendChild(appElement);
};

Object.defineProperty(Launchpad.prototype, "isMobile", {
	get: function() { return this._isMobile; },
	set: function(value) { this._isMobile = value; }
});
