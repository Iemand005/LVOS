
/** @param {Dialog} dialog */
function WindowTweaker(dialog) {
	/** @type {string[]} */
	flippedDialogs: [],
	flipDialog: function(dialog) {
		if (dialog.transform) {
			if (this.flippedDialogs.indexOf(dialog.id) !== -1) {
				this.flippedDialogs = this.flippedDialogs.filter(id => dialog.id !== id);
				dialog.transform.rotate(0, 0, 0, true);
			}
			else {
				this.flippedDialogs.push(dialog.id);
				dialog.transform.rotate(0, 180, 0, true);
			}
		}
	}
};

// so I want this etensio to like flip windows or something if you do something like a shift click or something and then  you can set them on the back and it uses the OS UI builder classes to build a UI for the tweeaking. But also would ne nice to have an app like KWWin has to set rules for all windows?
window.windowManager.registerExtension({
	id: "window-tweaker",
	name: "Window Tweaker",
	description: "Lets you override the constraints of Windows with rulesets. Similar to KWin advanced window settings!",
	enabled: true,
	onWindowLaunch: function(dialog) {
		var tb = dialog.titleBar;
		if (tb) {
			var btn = document.createElement("button");
			btn.textContent = "Hi";
			btn.onclick = function() {
				windowTweaker.flipDialog(dialog);
			};
			tb.appendChild(btn);
		}
		var body = dialog.body;
		if (body) {
			var sect = document.createElement("section");
			sect.textContent = "I'm alive insject da uh settings tweaks here";
			sect.style.position= "absolute";
			body.appendChild(sect);
		}
	},
});