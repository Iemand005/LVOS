
/** @param {Dialog} dialog */
function WindowTweaker(dialog) {
	if (!dialog.body) throw new Error("Dialog has no body, can't twaek it...");
	this.dialog = dialog;
	this.flipped = false;
	this.transform = new Transformable(dialog.body);
};

WindowTweaker.prototype.flip = function() {
	if (this.flipped) {
		this.transform.rotate(0, 0, 0, true);
		this.flipped = false;
	}
	else {
		this.transform.rotate(0, 180, 0, true);
		this.flipped = true;
	}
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
			// Hide front-side children when they face away.
			for (var i = 0; i < body.children.length; i++) {
				var child = body.children[i];
				child.style.backfaceVisibility = "hidden";
				child.style.webkitBackfaceVisibility = "hidden";
			}

			// Back face: pre-rotated so it faces backward. When the body flips
			// 180deg this turns to face the viewer.
			var back = document.createElement("section");
			back.className = "window-tweaker-back";
			back.textContent = "I'm alive insject da uh settings tweaks here";
			back.style.position = "absolute";
			back.style.top = "0";
			back.style.left = "0";
			back.style.right = "0";
			back.style.bottom = "0";
			back.style.background = "var(--window-bg, #1e1e1e)";
			back.style.color = "inherit";
			back.style.padding = "8px";
			back.style.boxSizing = "border-box";
			back.style.overflow = "auto";
			back.style.transform = "rotateY(180deg)";
			back.style.backfaceVisibility = "hidden";
			back.style.webkitBackfaceVisibility = "hidden";

			if (!body.style.position) body.style.position = "relative";
			body.appendChild(back);

			// The body is the flipper. preserve-3d keeps children in 3D space.
			body.style.transformStyle = "preserve-3d";
			body.style.webkitTransformStyle = "preserve-3d";
			body.style.transition = "transform 600ms ease";
			// Keep body's own backface visible so the pre-rotated back child
			// isn't culled when the body turns around.
			body.style.backfaceVisibility = "visible";
			body.style.webkitBackfaceVisibility = "visible";

			// Perspective on the parent of the transformed element gives a real 3D projection.
			content.style.perspective = "1000px";
			content.style.webkitPerspective = "1000px";
		}
	},
});