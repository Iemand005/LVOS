
Loader.onVulpOS(function(os) {
	var main = document.querySelector("main");
	if (main) os.to(main).addList(os.wm.extensions.map(function (extension) {
		return { label: extension.name, state: extension.enabled || false, onInput: function (enabled) {
			os.wm.toggleExtensionEnabled(extension, enabled);
		}};
	}));
});