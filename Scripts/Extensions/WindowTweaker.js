
/** @param {Dialog} dialog */
function WindowTweaker(dialog) {
	if (!dialog.body) throw new Error("Dialog has no body, can't twaek it...");
	this.dialog = dialog;
	this.flipped = false;
	/** @type {HTMLElement|null} */
	this.flipper = null;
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
};

/** @param {HTMLElement} back */
WindowTweaker.prototype.buildBackface = function(back) {
	var dialog = this.dialog;
	var self = this;
	var os = window.os;

	back.innerHTML = "";
	back.style.overflow = "auto";
	back.style.pointerEvents = "auto";

	var title = document.createElement("h2");
	title.textContent = "Window Tweaker";
	title.style.margin = "0 0 8px 0";
	back.appendChild(title);

	var hint = document.createElement("p");
	hint.textContent = "Configure this window's properties. Flip back with the title bar button.";
	hint.style.margin = "0 0 12px 0";
	hint.style.opacity = "0.8";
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

	/** @param {string} label @param {string} prop @param {number} [min] @param {number} [max] @param {number} [step] */
	function numItem(label, prop, min, max, step) {
		var value = Number(dialog[prop]);
		return {
			label: label,
			type: "number",
			min: min,
			max: max,
			step: step,
			value: isFinite(value) ? value : 0,
			onInput: function(v) {
				if (typeof v !== "number" || !isFinite(v)) return;
				dialog[prop] = v;
			}
		};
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
		numItem("X", "x", 0, undefined, 1),
		numItem("Y", "y", 0, undefined, 1),
		numItem("Width", "width", 0, undefined, 1),
		numItem("Height", "height", 0, undefined, 1),
		numItem("Min width", "minWidth", 0, undefined, 1),
		numItem("Min height", "minHeight", 0, undefined, 1),
		numItem("Max width", "maxWidth", 0, undefined, 1),
		numItem("Max height", "maxHeight", 0, undefined, 1)
	]);

	builder.addHeader("Appearance");
	builder.addList([
		textItem("Title", "title"),
		numItem("Opacity", "opacity", 0, 1, 0.05),
		numItem("Border size", "borderSize", 0, undefined, 1)
	]);

	builder.addHeader("Aspect / constraints");
	builder.addList([
		boolItem("Constrain aspect ratio", "constrainAspectRatio"),
		numItem("Aspect ratio", "aspectRatioConstraint", 0, undefined, 0.01),
		boolItem("Constrain aspect inner (L)", "constrainAspectRatioInner"),
		boolItem("Constrain aspect on line", "constrainAspectRatioLine")
	]);
};

// so I want this etensio to like flip windows or something if you do something like a shift click or something and then  you can set them on the back and it uses the OS UI builder classes to build a UI for the tweeaking. But also would ne nice to have an app like KWWin has to set rules for all windows?
window.windowManager.registerExtension({
	id: "window-tweaker",
	name: "Window Tweaker",
	description: "Lets you override the constraints of Windows with rulesets. Similar to KWin advanced window settings!",
	enabled: true,
	onWindowLaunch: function(dialog) {
		var tb = dialog.titleBar;
		var windowTweaker = new WindowTweaker(dialog);
		if (tb) {
			var btn = document.createElement("button");
			btn.textContent = "Hi";
			btn.onclick = function() {
				windowTweaker.flip();
			};
			var buttons = tb.getElementsByClassName("window-buttons")[0];
			if (buttons) {
				buttons.insertBefore(btn, buttons.firstChild);
			}
		}
		// UIB
		var body = dialog.body;
		var content = dialog.content;
		if (body && content) {
			// Make body a positioned, 3D container (perspective on the parent of the
			// rotated element, like the working example).
			// body.style.position = body.style.position || "relative";
			body.style.perspective = "1000px";
			body.style.webkitPerspective = "1000px";
			body.style.overflow = "visible";

			// Flipper is the single element that rotates (matches the working pattern).
			var flipper = document.createElement("div");
			flipper.className = "window-tweaker-flipper";
			// flipper.style.position = "relative";
			flipper.style.width = "100%";
			flipper.style.height = "100%";
			flipper.style.transformStyle = "preserve-3d";
			flipper.style.webkitTransformStyle = "preserve-3d";
			flipper.style.transition = "transform 600ms ease";

			// Front face: holds the window's real content. Kept in-flow so the
			// flipper/body retains its size.
			var front = document.createElement("div");
			front.className = "window-tweaker-front";
			// front.style.position = "relative";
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
			back.style.padding = "8px";
			back.style.boxSizing = "border-box";
			back.style.overflow = "auto";
			back.style.transform = "rotateY(180deg)";
			back.style.backfaceVisibility = "hidden";
			back.style.webkitBackfaceVisibility = "hidden";

			flipper.appendChild(front);
			flipper.appendChild(back);
			body.appendChild(flipper);

			windowTweaker.flipper = flipper;
			windowTweaker.buildBackface(back);
		}
	},
});