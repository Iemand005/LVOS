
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
		if (body) {
			var sect = document.createElement("section");
			sect.textContent = "I'm alive insject da uh settings tweaks here";
			sect.style.position = "absolute";
			sect.style.top = "0";
			sect.style.left = "0";
			sect.style.right = "0";
			sect.style.bottom = "0";
			sect.style.background = "var(--window-bg, #1e1e1e)";
			sect.style.color = "inherit";
			sect.style.padding = "8px";
			sect.style.boxSizing = "border-box";
			sect.style.backfaceVisibility = "hidden";
			sect.style.transform = "rotateY(180deg)";
			sect.style.overflow = "auto";

			body.appendChild(sect);
			body.style.transformStyle = "preserve-3d";
			body.style.backfaceVisibility = "hidden";

			var parent = body.parentElement;
			if (parent) parent.style.perspective = "800px";
		}
	},
});