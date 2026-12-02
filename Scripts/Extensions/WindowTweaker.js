

window.windowManager.registerExtension({
	id: "window-tweaker",
	name: "Window Tweaker",
	description: "Lets you override the constraints of Windows with rulesets. Similar to KWin advanced window settings!",
	enabled: true,
	onWindowClose: function(dialog) {
		if (dialog && dialog.killable) dialog.kill();
	}
});