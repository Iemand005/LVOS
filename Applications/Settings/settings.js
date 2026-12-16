
Loader.onVulpOS(function (os) {
	var content = document.getElementById("content");
	var root = document.getElementById("root");
	if (!content || !root || !os || !os.settings) return;

	var api = os.settings;
	var pages = [];
	var navButtons = [];
	var activeIndex = 0;

	var THEME_LABELS = {
		"default-theme": "Default",
		"blur": "Blur",
		"flippy": "Flippy",
		"glass": "Glass (Blur)",
		"gnome": "GNOME",
		"mac-os": "macOS",
		"mica": "Mica",
		"modern": "Modern",
		"modern-blur": "Modern Blur",
		"windows": "Windows",
		"windows-10": "Windows 10",
		"windows-11": "Windows 11",
		"windows-95": "Windows 95"
	};

	var themeIds = api.THEMES || Object.keys(THEME_LABELS);
	var themeOptions = [{ value: "", label: "None" }];
	Object.keys(THEME_LABELS).forEach(function (id) {
		if (themeIds.indexOf(id) !== -1) themeOptions.push({ value: id, label: THEME_LABELS[id] });
	});
	themeIds.forEach(function (id) {
		if (THEME_LABELS[id] || themeOptions.some(function (option) { return option.value === id; })) return;
		themeOptions.push({ value: id, label: id });
	});

	function selectItem(label, value, options, onInput) {
		return { label: label, value: value, options: options, onInput: onInput };
	}

	function makePage(description) {
		var builder = os.newTag();
		builder.container.className = "settings-page";
		var intro = document.createElement("p");
		intro.className = "page-intro";
		intro.textContent = description;
		builder.container.appendChild(intro);
		return builder;
	}

	function addSection(page, title, items) {
		return page.addHeader(title).addList(items);
	}

	function buildPages(state) {

		var appearance = makePage("Make the desktop and its windows feel like yours. Changes apply instantly.");
		addSection(appearance, "Theme", [
			selectItem("Theme", state.theme, themeOptions, function (value) {
				api.setTheme(value);
				refresh();
			}),
			{ label: "Colour debug", state: state.colorDebug, onInput: function (enabled) {
				api.toggleColorDebug(enabled);
				refresh();
			} },
			{ label: "Squircles", state: state.squircles, onInput: function (enabled) {
				api.toggleSquircles(enabled);
				refresh();
			} }
		]);
		addSection(appearance, "Colours and borders", [
			{ label: "Window colour", value: state.color, type: "color", onInput: function (value) { api.setColor(value); } },
			{ label: "Reset window colour", onClick: function () { api.resetColor(); refresh(); } },
			{ label: "Accent colour", value: state.accentColor, type: "color", onInput: function (value) { api.setAccentColor(value); } },
			{ label: "Reset accent colour", onClick: function () { api.resetAccentColor(); refresh(); } },
			{ label: "Border size", value: state.borderSize, type: "range", min: 0, max: 50, step: 0.01,
				onInput: function (value) { api.setBorderSize(value); } }
		]);

		var wallpaper = makePage("Choose a live background, one of the built-in wallpapers, or your own image.");
		addSection(wallpaper, "Desktop background", [
			selectItem("Wallpaper", state.wallpaper, state.wallpaperOptions, function (value) {
				api.setWallpaper(value);
				refresh();
			}),
			{ label: "Choose image…", fileInput: true, accept: "image/*", onFiles: function (files) {
				var file = files && files[0];
				if (!file) return;
				var reader = new FileReader();
				reader.onload = function (event) {
					if (event.target) api.applyWallpaperDataUrl(String(event.target.result));
					refresh();
				};
				reader.readAsDataURL(file);
			} }
		]);

		var apps = makePage("Manage the apps that ship with VulpOS and add your own from the web.");
		addSection(apps, "Extensions", (os.wm.extensions || []).map(function (extension) {
			return { label: extension.name, state: extension.enabled || false, onInput: function (enabled) {
				os.wm.toggleExtensionEnabled(extension, enabled);
			} };
		}));
		var installUrl = "";
		var installSection = addSection(apps, "Install an app", [
			{ label: "App URL", value: "", type: "url", live: true, placeholder: "https://example.com",
				onInput: function (value) { installUrl = String(value || ""); } },
			{ label: "Install", onClick: function () { install(false); } },
			{ label: "Install proxied", onClick: function () { install(true); } }
		]);
		var urlInput = installSection.container.querySelector("input[type=url]");
		function install(useProxy) {
			var value = urlInput ? urlInput.value : installUrl;
			if (!String(value || "").trim()) return;
			api.installApp(value, useProxy);
			installUrl = "";
			if (urlInput) urlInput.value = "";
		}

		var advanced = makePage("Experimental switches. These are the same flags used by the desktop.");
		addSection(advanced, "Flags", Object.keys(os.flags).map(function (key) {
			if (key.charAt(0) === "_") return undefined;
			return { label: os.Helpers.formatCamelCase(key), state: os.flags[key] || false, onInput: function (enabled) {
				os.flags[key] = enabled;
			} };
		}));

		return [
			{ label: "🎨 Appearance", container: appearance.container },
			{ label: "🖼 Wallpaper", container: wallpaper.container },
			{ label: "🧩 Apps", container: apps.container },
			{ label: "⚙ Advanced", container: advanced.container }
		];
	}

	function show(index) {
		if (!pages[index]) return;
		activeIndex = index;
		content.replaceChildren(pages[index].container);
		navButtons.forEach(function (button, buttonIndex) {
			button.classList.toggle("active", buttonIndex === index);
		});
	}

	function isEditing() {
		var element = document.activeElement;
		return !!(element && content.contains(element) &&
			(element.tagName === "INPUT" || element.tagName === "SELECT"));
	}

	function refresh(data) {
		if (isEditing()) return;
		pages = buildPages(data || api.getState());
		show(activeIndex);
	}

	pages = buildPages(api.getState());
	// TabScroller
	var tabs = new os.ui.TabScroller(root, true);
	window.t = tabs;
	// if (tabs.element) tabs.element.style.display = "none";
	var originalActivateTab = tabs.activateTab.bind(tabs);
	tabs.activateTab = function (index, scrollToTab, updateHash) {
		originalActivateTab(index, scrollToTab, updateHash);
		show(index);
	};
	// pages.forEach(function (page, index) {
	// 	var wrapper = document.createElement("div");
	// 	wrapper.className = "tab-page";
	// 	tabs.addTab(wrapper, page.label);
	// 	wrapper.appendChild(pages[index].container)
	// });

	var state = os.settings.getState();
	
	var appearance = makePage("Make the desktop and its windows feel like yours. Changes apply instantly.");
	addSection(appearance, "Theme", [
		selectItem("Theme", state.theme, themeOptions, function (value) {
			api.setTheme(value);
			refresh();
		}),
		{ label: "Colour debug", state: state.colorDebug, onInput: function (enabled) {
			api.toggleColorDebug(enabled);
			refresh();
		} },
		{ label: "Squircles", state: state.squircles, onInput: function (enabled) {
			api.toggleSquircles(enabled);
			refresh();
		} }
	]);
	addSection(appearance, "Colours and borders", [
		{ label: "Window colour", value: state.color, type: "color", onInput: function (value) { api.setColor(value); } },
		{ label: "Reset window colour", onClick: function () { api.resetColor(); refresh(); } },
		{ label: "Accent colour", value: state.accentColor, type: "color", onInput: function (value) { api.setAccentColor(value); } },
		{ label: "Reset accent colour", onClick: function () { api.resetAccentColor(); refresh(); } },
		{ label: "Border size", value: state.borderSize, type: "range", min: 0, max: 50, step: 0.01,
			onInput: function (value) { api.setBorderSize(value); } }
	]);

	var wallpaper = makePage("Choose a live background, one of the built-in wallpapers, or your own image.");
	addSection(wallpaper, "Desktop background", [
		selectItem("Wallpaper", state.wallpaper, state.wallpaperOptions, function (value) {
			api.setWallpaper(value);
			refresh();
		}),
		{ label: "Choose image…", fileInput: true, accept: "image/*", onFiles: function (files) {
			var file = files && files[0];
			if (!file) return;
			var reader = new FileReader();
			reader.onload = function (event) {
				if (event.target) api.applyWallpaperDataUrl(String(event.target.result));
				refresh();
			};
			reader.readAsDataURL(file);
		} }
	]);

	var apps = makePage("Manage the apps that ship with VulpOS and add your own from the web.");
	addSection(apps, "Extensions", (os.wm.extensions || []).map(function (extension) {
		return { label: extension.name, state: extension.enabled || false, onInput: function (enabled) {
			os.wm.toggleExtensionEnabled(extension, enabled);
		} };
	}));
	var installUrl = "";
	var installSection = addSection(apps, "Install an app", [
		{ label: "App URL", value: "", type: "url", live: true, placeholder: "https://example.com",
			onInput: function (value) { installUrl = String(value || ""); } },
		{ label: "Install", onClick: function () { install(false); } },
		{ label: "Install proxied", onClick: function () { install(true); } }
	]);
	var urlInput = installSection.container.querySelector("input[type=url]");
	function install(useProxy) {
		var value = urlInput ? urlInput.value : installUrl;
		if (!String(value || "").trim()) return;
		api.installApp(value, useProxy);
		installUrl = "";
		if (urlInput) urlInput.value = "";
	}

	var advanced = makePage("Experimental switches. These are the same flags used by the desktop.");
	addSection(advanced, "Flags", Object.keys(os.flags).map(function (key) {
		if (key.charAt(0) === "_") return undefined;
		return { label: os.Helpers.formatCamelCase(key), state: os.flags[key] || false, onInput: function (enabled) {
			os.flags[key] = enabled;
		} };
	}));

	tabs.addTab(appearance.container, "Appearance");
	tabs.addTab(wallpaper.container, "Wallpaper");
	tabs.addTab(apps.container, "Apps");
	tabs.addTab(advanced.container, "Advanced");

	navButtons = Array.prototype.slice.call(tabs.buttonHeader.querySelectorAll("button"));

	document.querySelector("main")?.replaceWith(tabs.element)

	show(0);

	if (typeof LVMessenger !== "undefined" && LVMessenger.receive) {
		LVMessenger.receive(function (type, data) {
			if (type === "settings-change" && data) refresh(data);
		});
	}
});
