(function () {
	var FILE_ICON = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'><path fill='%23ffffff' stroke='%23999999' stroke-width='2' stroke-linejoin='round' d='M12 4h17l9 9v31H12z'/><path fill='none' stroke='%23999999' stroke-width='2' stroke-linejoin='round' d='M29 4v9h9'/></svg>";
	var APP_ICON = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'><rect x='6' y='6' width='36' height='36' rx='7' fill='%236b7280'/><rect x='15' y='15' width='8' height='8' rx='1.5' fill='%23ffffff'/><rect x='25' y='15' width='8' height='8' rx='1.5' fill='%23ffffff'/><rect x='15' y='25' width='8' height='8' rx='1.5' fill='%23ffffff'/><rect x='25' y='25' width='8' height='8' rx='1.5' fill='%23ffffff'/></svg>";
	var FOLDER_ICON = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'><path fill='%23f4c542' d='M3 11h15l4 5h23v25H3z'/></svg>";

	LVMessenger.get("os", function (os) {
		var viewElement = document.getElementById("file-view");
		if (!viewElement) return;
		var view = viewElement;
		/** @type {HTMLInputElement | null} */
		var address = /** @type {HTMLInputElement | null} */ (document.getElementById("address"));
		/** @type {HTMLElement | null} */
		var count = document.getElementById("file-count");
		/** @type {HTMLInputElement | null} */
		var searchInput = /** @type {HTMLInputElement | null} */ (document.getElementById("search"));
		/** @type {string} */
		var searchQuery = "";
		/** @type {HTMLSelectElement | null} */
		var viewSelect = /** @type {HTMLSelectElement | null} */ (document.getElementById("view"));
		/** @type {string} */
		var viewMode = "grid";
		/** @type {string[]} */
		var history = [];
		var historyIndex = -1;
		var currentPath = "/home/Desktop";
		var navigationToken = 0;

		function setStatus(message) {
			if (count) count.textContent = message;
		}
		function updateCount() {
			if (!count) return;
			var total = view.querySelectorAll(".file-item").length;
			count.textContent = total + (total === 1 ? " item" : " items");
		}
		function applySearchFilter() {
			var q = String(searchQuery || "").trim().toLowerCase();
			view.querySelectorAll(".file-item").forEach(function (item) {
				var labelEl = item.querySelector("label");
				var label = labelEl ? (labelEl.textContent || "") : (item.textContent || "");
				var match = !q || String(label).toLowerCase().indexOf(q) !== -1;
				item.classList.toggle("search-hidden", !match);
				item.classList.toggle("hidden", !match);
			});
		}
		var VIEW_CLASSES = ["list", "list-view", "view-list", "listview", "grid", "grid-view", "view-grid", "gridview", "icons"];
		function viewClassesFor(mode) {
			if (mode === "list") return ["list", "list-view", "view-list", "listview"];
			return ["grid", "grid-view", "view-grid", "gridview", "icons"];
		}
		function applyViewMode() {
			var toAdd = viewClassesFor(viewMode);
			function applyTo(el) {
				if (!el || !el.classList) return;
				VIEW_CLASSES.forEach(function (c) { el.classList.remove(c); });
				toAdd.forEach(function (c) { el.classList.add(c); });
			}
			applyTo(view);
			var lists = view.querySelectorAll("ul");
			for (var i = 0; i < lists.length; i++) {
				applyTo(lists[i], i, lists);
			}

		}
		function normalizePath(path) {
			if (!os || !os.fs || typeof os.fs.normalize !== "function") return path || "/";
			return os.fs.normalize(path || "/");
		}
		function joinPath(base, name) {
			var b = normalizePath(base);
			return normalizePath((b === "/" ? "" : b) + "/" + name);
		}
		function parentPath(path) {
			var p = normalizePath(path);
			if (p === "/") return "/";
			return p.slice(0, p.lastIndexOf("/")) || "/";
		}
		function labelFor(path) {
			var p = normalizePath(path);
			return p === "/" ? "/" : p.slice(p.lastIndexOf("/") + 1);
		}
		function openPath(path) {
			var p = normalizePath(path);
			if (!os || typeof os.openFile !== "function") return;
			os.openFile(p, null, function (err) {
				if (err) {
					console.error("Could not open " + p, err);
					setStatus("Could not open " + labelFor(p));
				}
			});
		}

		function renderEntries(path, names, token) {
			if (token !== navigationToken || currentPath !== path) return;
			if (!names || !names.length) {
				renderWithLayout(path, [], token);
				return;
			}
			var pending = names.length;
			var entries = [];
			names.forEach(function (name) {
				var full = joinPath(path, name);
				os.fs.stat(full, function (err, info) {
					if (token !== navigationToken || currentPath !== path) return;
					var kind = (!err && info && info.type === "dir") ? "dir" : "file";
					var icon = FILE_ICON;
					if (kind === "dir") icon = FOLDER_ICON;
					else if (/.app$/i.test(name)) icon = (info && info.meta && info.meta.iconUrl) || APP_ICON;
					var iconPixelated = !!(info && info.meta && info.meta.iconPixelated);
					var displayName = name;
					if (!err && info && info.meta) {
						displayName = info.meta.displayName || info.meta.name || info.meta.title || displayName;
					}
					if (displayName === name && /.app$/i.test(name)) displayName = name.replace(/\.app$/i, "");
					entries.push({ name: displayName, layoutName: name, path: full, file: full, kind: kind, icon: icon, iconPixelated: iconPixelated });
					pending--;
					if (pending > 0) return;
					entries.sort(function (a, b) {
						if (a.kind === b.kind) return String(a.name).localeCompare(String(b.name));
						return a.kind === "dir" ? -1 : 1;
					});
					renderWithLayout(path, entries, token);
				});
			});
		}

		function renderWithLayout(path, entries, token) {
			if (token !== navigationToken || currentPath !== path) return;
			function draw(icons) {
				if (token !== navigationToken || currentPath !== path) return;
				view.replaceChildren();
				os.to(view).addFileView(entries.map(function (entry) {
					return {
						name: entry.name,
						layoutName: entry.layoutName,
						icon: entry.icon,
						iconPixelated: !!entry.iconPixelated,
						file: entry.path,
						onFileDoubleClick: function () {
							if (entry.kind === "dir") goTo(entry.path, true);
							else openPath(entry.path);
						}
					};
				}), undefined, undefined, { folder: path, icons: icons || {} });
				var __items = view.querySelectorAll(".file-item");
				entries.forEach(function (entry, i) {
					var __item = __items[i];
					if (__item) { __item.dataset.path = entry.path; __item.dataset.name = entry.layoutName; }
				});
				applySearchFilter();
				applyViewMode();
				if (entries.length) updateCount();
				else setStatus("0 items");
			}
			if (typeof os.loadLayout === "function") {
				os.loadLayout(path, function (err, icons) {
					if (token !== navigationToken || currentPath !== path) return;
					draw(err ? {} : (icons || {}));
				});
				return;
			}
			draw({});
		}

		function goTo(path, push) {
			var p = normalizePath(path);
			currentPath = p;
			navigationToken++;
			var token = navigationToken;
			if (push) {
				history = history.slice(0, historyIndex + 1);
				history.push(p);
				historyIndex++;
			}
			if (address) address.value = p;
			os.fs.readdir(p, function (err, names) {
				if (token !== navigationToken || currentPath !== p) return;
				if (err) {
					view.replaceChildren();
					setStatus("Could not read " + p);
					return;
				}
				renderEntries(p, names || [], token);
			});
		}

		var mount = document.getElementById("mount");
		if (mount) mount.style.display = "none";

		var back = document.querySelector('nav button[aria-label="Back"]');
		if (back) back.addEventListener("click", function () {
			var index = historyIndex - 1;
			if (index < 0 || index >= history.length) return;
			historyIndex = index;
			goTo(history[index], false);
		});
		var forward = document.querySelector('nav button[aria-label="Forward"]');
		if (forward) forward.addEventListener("click", function () {
			var index = historyIndex + 1;
			if (index < 0 || index >= history.length) return;
			historyIndex = index;
			goTo(history[index], false);
		});
		var up = document.querySelector('nav button[aria-label="Up"]');
		if (up) up.addEventListener("click", function () { goTo(parentPath(currentPath), true); });
		var refresh = document.querySelector('nav button[aria-label="Refresh"]');
		if (refresh) refresh.addEventListener("click", function () { goTo(currentPath, false); });

		if (searchInput) {
			searchInput.addEventListener("input", function () {
				searchQuery = searchInput.value || "";
				applySearchFilter();
			});
		}

		if (address) {
			address.addEventListener("keydown", function (ev) {
				if (ev.key === "Enter") {
					ev.preventDefault();
					goTo(address.value, true);
				}
			});
		}

		if (viewSelect) {
			viewSelect.addEventListener("change", function () {
				viewMode = viewSelect.value || "grid";
				applyViewMode();
			});
		}

		function createNewFile() {
			var name = "new file.txt";
			var index = 1;
			function attempt() {
				var full = joinPath(currentPath, name);
				os.fs.exists(full, function (err, exists) {
					if (exists) {
						name = "new file (" + index + ").txt";
						index++;
						attempt();
						return;
					}
					os.fs.write(full, "", {}, function (writeErr) {
						if (writeErr) {
							console.error("Could not create file", writeErr);
							setStatus("Could not create file");
							return;
						}
						goTo(currentPath, false);
					});
				});
			}
			attempt();
		}

		var contextMenu = null;
		function getContextMenu() {
			if (contextMenu) return contextMenu;
			if (os && typeof os.createContextMenu === "function") contextMenu = os.createContextMenu(document);
			else if (os && typeof os.ContextMenu === "function") {
				contextMenu = new os.ContextMenu();
				if (contextMenu && contextMenu.element && !contextMenu.element.parentNode && document.body)
					document.body.appendChild(contextMenu.element);
			}
			return contextMenu;
		}
		function renameItem(oldPath) {
			var oldName = labelFor(oldPath);
			var newName = window.prompt("Rename to:", oldName);
			if (!newName || newName === oldName) return;
			var newPath = joinPath(parentPath(oldPath), newName);
			os.fs.rename(oldPath, newPath, function (err) {
				if (err) {
					console.error("Could not rename " + oldPath, err);
					setStatus("Could not rename");
					return;
				}
				goTo(currentPath, false);
			});
		}

		document.addEventListener("contextmenu", function (ev) {
			var cm = getContextMenu();
			if (!cm) return;
			ev.preventDefault();
			var targetItem = ev.target && typeof ev.target.closest === "function" ? ev.target.closest(".file-item") : null;
			var targetPath = targetItem && targetItem.dataset ? targetItem.dataset.path : null;
			var items = [{ label: "New file", onClick: createNewFile }];
			if (targetPath) items.push({ label: "Rename", onClick: function () { renameItem(targetPath); } });
			cm.setItems(items);
			cm.open(ev.clientX, ev.clientY);
		});
					document.addEventListener("mousedown", function (ev) {
				if (contextMenu && contextMenu.element && contextMenu.element.contains(ev.target)) return;
				if (contextMenu) contextMenu.close();
			});

		applyViewMode();

		var started = false;
		function openRequestedPath(file, path) {
			var target = typeof path === "string" && path ? path : (typeof file === "string" ? file : "");
			if (!target) return false;
			if (target.charAt(0) !== "/") return false;
			var p = normalizePath(target);
			started = true;
			goTo(p, true);
			return true;
		}

		var start = "/home/Desktop";
		try {
			var pending = LVMessenger.callParent("get-mounted-directory");
			if (typeof pending === "string" && pending) start = pending;
			else if (pending && typeof pending === "object" && typeof pending.path === "string") start = pending.path;
		} catch (ex) {}

		if (typeof LVMessenger.registerFileOpenHandler === "function")
			LVMessenger.registerFileOpenHandler(function (file, path) {
				openRequestedPath(file, path);
			});

		if (!started) goTo(start, true);

		if (typeof LVMessenger.receive === "function") {
			LVMessenger.receive(function (type, data) {
				if (type === "open-path" && data && data.path) goTo(String(data.path), true);
			});
		}
	});
})();
