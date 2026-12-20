
var reapDelay = 10000;
var timeout = 0;

if (window.windowManager) window.windowManager.registerExtension({
	id: "window-reaper",
	name: "Window Reaper",
	description: "Kills windows when they are closed.",
	enabled: true,
	settings: {
		get delay() { return reapDelay; },
		set delay(value) { reapDelay = value; }
	},
	onWindowOpen: function() {
		if (timeout) clearTimeout(timeout);
	},
	onWindowClose: function(dialog) {
		timeout = setTimeout(function () {
			dialog.kill();
		}, reapDelay);
	}
});