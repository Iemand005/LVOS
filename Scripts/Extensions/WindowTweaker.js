
/** @param {Dialog} dialog */
function WindowTweaker(dialog) {
	if (!dialog.body) throw new Error("Dialog has no body, can't twaek it...");
	this.dialog = dialog;
	this.flipped = false;
	/** @type {HTMLElement|null} */
	this.flipper = null;
	/** @type {HTMLElement|null} */
	this.front = null;
	/** @type {HTMLElement|null} */
	this.back = null;
};

WindowTweaker.prototype.syncFaces = function() {
	var front = this.front;
	var back = this.back;
	if (front) front.style.pointerEvents = this.flipped ? "none" : "auto";
	if (back) back.style.pointerEvents = this.flipped ? "auto" : "none";
};

WindowTweaker.prototype.flip = function() {
	var flipper = this.flipper;
	if (!flipper) return;
	this.flipped = !this.flipped;
	// Keep perspective in the transform (like the working example) so the 3D
	// projection is always applied to the element that rotates.
	flipper.style.transform = this.flipped
		? "perspective(1000px) rotateY(180deg)"
		: "perspective(1000px) rotateY(0deg)";
	this.syncFaces();
};

/** @param {HTMLElement} back */
WindowTweaker.prototype.buildBackface = function(back) {
	var dialog = this.dialog;
	var self = this;
	var os = window.os;

	back.innerHTML = "";

	var title = document.createElement("h2");
	title.textContent = "Window Tweaker";
	back.appendChild(title);

	var hint = document.createElement("p");
	hint.textContent = "Configure this window's properties. Flip back with the title bar button.";
	back.appendChild(hint);

	function refresh() { self.buildBackface(back); }

	/** @param {string} label @param {string} prop @param {boolean} [rebuild] */
	function boolItem(label, prop, rebuild) {
		return {
			label: label,
			state: !!dialog[prop],
			onInput: function(enabled) {
				dialog[prop] = enabled;
				if (rebuild) refresh();
			}
		};
	}

	/** @param {string} label @param {()=>number} get @param {(v:number)=>void} set @param {number} [min] @param {number} [max] @param {number} [step] @param {"number"|"range"} [type] */
	function numItem(label, get, set, min, max, step, type) {
		var value = Number(get());
		return {
			label: label,
			type: type || "number",
			min: min,
			max: max,
			step: step,
			value: isFinite(value) ? value : 0,
			onInput: function(v) {
				if (typeof v !== "number" || !isFinite(v)) return;
				set(v);
			}
		};
	}

	/** @param {string} label @param {string} prop @param {number} [min] @param {number} [max] @param {number} [step] @param {"number"|"range"} [type] */
	function propNum(label, prop, min, max, step, type) {
		return numItem(label, function() { return dialog[prop]; }, function(v) { dialog[prop] = v; }, min, max, step, type);
	}

	/** @param {string} label @param {string} prop */
	function textItem(label, prop) {
		var value = dialog[prop];
		return {
			label: label,
			type: "text",
			value: value == null ? "" : String(value),
			onInput: function(v) { dialog[prop] = String(v); }
		};
	}

	var builder = os && os.to ? os.to(back) : null;
	if (!builder) return;

	builder.addHeader("State");
	builder.addList([
		boolItem("Maximized", "maximized"),
		boolItem("Snapped", "snapped"),
		boolItem("Height snapped", "heightSnapped"),
		boolItem("Always on top (fixed)", "fixed"),
		boolItem("Resizable", "resizable", true),
		boolItem("Scroll", "scroll"),
		boolItem("Use transform", "useTransform"),
		boolItem("Use scale", "useScale"),
		{ label: "Refresh values", onClick: refresh }
	]);

	builder.addHeader("Size & position");
	builder.addList([
		propNum("X", "x", 0, undefined, 1),
		propNum("Y", "y", 0, undefined, 1),
		propNum("Width", "width", 0, undefined, 1),
		propNum("Height", "height", 0, undefined, 1),
		propNum("Min width", "minWidth", 0, undefined, 1),
		propNum("Min height", "minHeight", 0, undefined, 1),
		propNum("Max width", "maxWidth", 0, undefined, 1),
		propNum("Max height", "maxHeight", 0, undefined, 1)
	]);

	builder.addHeader("Appearance");
	builder.addList([
		textItem("Title", "title"),
		propNum("Opacity", "opacity", 0, 1, 0.05, "range"),
		propNum("Border size", "borderSize", 0, 64, 1, "range")
	]);

	builder.addHeader("Aspect / constraints");
	builder.addList([
		boolItem("Constrain aspect ratio", "constrainAspectRatio"),
		propNum("Aspect ratio", "aspectRatioConstraint", 0, 5, 0.01, "range"),
		boolItem("Constrain aspect inner (L)", "constrainAspectRatioInner"),
		boolItem("Constrain aspect on line", "constrainAspectRatioLine")
	]);

	builder.addHeader("Transform");
	builder.addList([
		numItem("Scale X", function() { return dialog._scaleX || 1; }, function(v) { dialog.setScale(v, dialog._scaleY || 1, true); }, 0.1, 3, 0.01, "range"),
		numItem("Scale Y", function() { return dialog._scaleY || 1; }, function(v) { dialog.setScale(dialog._scaleX || 1, v, true); }, 0.1, 3, 0.01, "range"),
		propNum("Rotation (deg)", "rotation", -180, 180, 1, "range"),
		propNum("Skew (deg)", "skew", -89, 89, 1, "range")
	]);
};

// so I want this etensio to like flip windows or something if you do something like a shift click or something and then  you can set them on the back and it uses the OS UI builder classes to build a UI for the tweeaking. But also would ne nice to have an app like KWWin has to set rules for all windows?
window.windowManager.registerExtension({
	id: "window-tweaker",
	name: "Window Tweaker",
	description: "Lets you override the constraints of Windows with rulesets. Similar to KWin advanced window settings!",
	stylesheet: "./Scripts/Extensions/styles/WindowTweaker.css",
	enabled: true,
	onWindowLaunch: function(dialog) {
		var tb = dialog.titleBar;
		var windowTweaker = new WindowTweaker(dialog);
		if (tb) {
			var btn = document.createElement("button");
			btn.className = "window-tweaker-button";
			btn.type = "button";
			btn.title = "Window Tweaker";
			btn.setAttribute("aria-label", "Window Tweaker");
			btn.innerHTML = '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">'
				+ '<path fill="currentColor" d="M19.14 12.94a7.43 7.43 0 0 0 .05-.94c0-.32-.02-.64-.05-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96a7.3 7.3 0 0 0-1.63-.94l-.36-2.54A.5.5 0 0 0 13.9 2h-3.8a.5.5 0 0 0-.49.42l-.36 2.54c-.58.23-1.12.54-1.63.94l-2.39-.96a.5.5 0 0 0-.6.22L2.71 8.48a.5.5 0 0 0 .12.64l2.03 1.58c-.03.3-.05.62-.05.94s.02.64.05.94l-2.03 1.58a.5.5 0 0 0-.12.64l1.92 3.32c.13.22.39.3.6.22l2.39-.96c.5.4 1.05.72 1.63.94l.36 2.54c.04.24.25.42.49.42h3.8c.24 0 .45-.18.49-.42l.36-2.54c.58-.23 1.12-.54 1.63-.94l2.39.96c.22.08.47 0 .6-.22l1.92-3.32a.5.5 0 0 0-.12-.64l-2.03-1.58zM12 15.5A3.5 3.5 0 1 1 12 8a3.5 3.5 0 0 1 0 7.5z"/>'
				+ '</svg>';
			btn.onclick = function() {
				windowTweaker.flip();
			};
			var buttons = tb.getElementsByClassName("window-buttons")[0];
			if (buttons) {
				buttons.insertBefore(btn, buttons.firstChild);
			} else {
				tb.appendChild(btn);
			}
		}
		// UIB
		var body = dialog.body;
		var content = dialog.content;
		if (body && content) {
			// 3D container: perspective lives on the parent of the rotated element.
			body.style.perspective = "1000000000000px";
			body.style.webkitPerspective = "1000000000000px";
			body.style.overflow = "visible";

			// Flipper is the single element that rotates (matches the working pattern).
			var flipper = document.createElement("div");
			flipper.className = "window-tweaker-flipper";
			flipper.style.width = "100%";
			flipper.style.height = "100%";
			flipper.style.transformStyle = "preserve-3d";
			flipper.style.webkitTransformStyle = "preserve-3d";
			flipper.style.transition = "transform 600ms ease";

			// Front face: holds the window's real content. Kept in-flow so the
			// flipper/body retains its size.
			var front = document.createElement("div");
			front.className = "window-tweaker-front";
			front.style.width = "100%";
			front.style.height = "100%";
			front.style.overflow = "auto";
			front.style.backfaceVisibility = "hidden";
			front.style.webkitBackfaceVisibility = "hidden";
			front.style.transform = "rotateY(0deg)";
			while (body.firstChild) front.appendChild(body.firstChild);

			// Back face: pre-rotated so it faces backward; visible when flipper flips.
			var back = document.createElement("section");
			back.className = "window-tweaker-back";
			back.style.position = "absolute";
			back.style.top = "0";
			back.style.left = "0";
			back.style.width = "100%";
			back.style.height = "100%";
			back.style.transform = "rotateY(180deg)";
			back.style.backfaceVisibility = "hidden";
			back.style.webkitBackfaceVisibility = "hidden";
			back.style.pointerEvents = "none";
			// Prevent the hidden face from stealing clicks in browsers that
			// still hit-test backface-hidden elements.
			front.style.pointerEvents = "auto";

			flipper.appendChild(front);
			flipper.appendChild(back);
			body.appendChild(flipper);

			windowTweaker.flipper = flipper;
			windowTweaker.front = front;
			windowTweaker.back = back;
			windowTweaker.syncFaces();
			windowTweaker.buildBackface(back);
		}
	},
});