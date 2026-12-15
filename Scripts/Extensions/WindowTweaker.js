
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
}

/** @type {{[id: string]: WindowTweaker}} */
var tweakers = {};

// so I want this etensio to like flip windows or something if you do something like a shift click or something and then  you can set them on the back and it uses the OS UI builder classes to build a UI for the tweeaking. But also would ne nice to have an app like KWWin has to set rules for all windows?
window.windowManager.registerExtension({
	id: "window-tweaker",
	name: "Window Tweaker",
	description: "Lets you override the constraints of Windows with rulesets. Similar to KWin advanced window settings!",
	enabled: true,
	onWindowLaunch: function(dialog) {
		if (tweakers[dialog.id] ) return;
		var tb = dialog.titleBar;
		var windowTweaker = new WindowTweaker(dialog);
		tweakers[dialog.id] = windowTweaker;
		if (tb) {
			var btn = document.createElement("button");
			btn.textContent = "Hi";
			btn.onclick = function() {
				windowTweaker.flip();
			};
			tb.appendChild(btn);
		}
		var body = dialog.body;
		var content = dialog.content;
		if (body && content) {
			// Build a flipper wrapper inside the body so we can rotate one element
			// that contains two faces (front + back), like the working flip-card pattern.
			var flipper = document.createElement("div");
			flipper.className = "window-tweaker-flipper";
			flipper.style.position = "relative";
			flipper.style.width = "100%";
			flipper.style.height = "100%";
			flipper.style.transformStyle = "preserve-3d";
			flipper.style.webkitTransformStyle = "preserve-3d";

			// Move existing body children into the front face.
			var front = document.createElement("div");
			front.className = "window-tweaker-front";
			front.style.position = "relative";
			front.style.width = "100%";
			front.style.height = "100%";
			front.style.backfaceVisibility = "hidden";
			front.style.webkitBackfaceVisibility = "hidden";
			while (body.firstChild) front.appendChild(body.firstChild);

			// Back face: pre-rotated so it faces backward.
			var back = document.createElement("section");
			back.className = "window-tweaker-back";
			back.textContent = "I'm alive insject da uh settings tweaks here";
			back.style.position = "absolute";
			back.style.top = "0";
			back.style.left = "0";
			back.style.width = "100%";
			back.style.height = "100%";
			back.style.background = "var(--window-bg, #1e1e1e)";
			back.style.color = "inherit";
			back.style.padding = "8px";
			back.style.boxSizing = "border-box";
			back.style.overflow = "auto";
			back.style.transform = "rotateY(180deg)";
			back.style.backfaceVisibility = "hidden";
			back.style.webkitBackfaceVisibility = "hidden";

			flipper.appendChild(front);
			flipper.appendChild(back);
			body.appendChild(flipper);

			// Perspective on the parent of the transformed element gives a real 3D projection.
			body.style.perspective = "1000px";
			body.style.webkitPerspective = "1000px";

			// Flip the flipper (not the body itself).
			windowTweaker.flipper = flipper;
			windowTweaker.transform = new Transformable(flipper);
		}
	},
});