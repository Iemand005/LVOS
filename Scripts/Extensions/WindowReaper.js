window.windowManager.registerExtension({
	id: "window-reaper",
	name: "Window Reaper",
	description: "Kills windows when they are closed.",
	enabled: true,
	settings: [
		{}
	]
	onWindowClose: function(dialog) { dialog.kill(); }
});