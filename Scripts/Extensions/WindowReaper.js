
var reapDelay = 10000;
var timeout = 0;

window.windowManager.registerExtension({
	id: "window-reaper",
	name: "Window Reaper",
	description: "Kills windows when they are closed.",
	enabled: true,
	settings: {
		get delay() { return reapDelay; },
		set delay(value) { reapDelay = value; }
	},
	onWindowClose: function(dialog) {
		if (timeout) clearTimeout(timeout);
		timeout = setTimeout(function () {
			
			dialog.kill();
		}, reapDelay);
	}
});