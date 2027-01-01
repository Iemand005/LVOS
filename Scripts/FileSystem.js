
/** @returns {{[k:string]: boolean}} */
function probeAllStorage() {
	return {
		OPFS: !!navigator.storage && typeof navigator.storage.getDirectory === "function",
		CacheAPI: "caches" in window,
		IndexedDB: !!window.indexedDB,
		ChromeFileSystem: "webkitRequestFileSystem" in window,
		LocalStorage: "localStorage" in window,
		WebSQL: "openDatabase" in window,
		GoogleGears: typeof window.GearsFactory !== "undefined",
		FlashBridge: (function () {
			try { return !!new ActiveXObject("ShockwaveFlash.ShockwaveFlash"); }
			catch (e) { return !!navigator.plugins && !!navigator.plugins["Shockwave Flash"]; }
		})(),
		IE_userData: (function () {
			try { return !!document.createElement("div").addBehavior; } catch (e) { return false; }
		})(),
		ActiveX_FSO: (function () {
			try { return !!new ActiveXObject("Scripting.FileSystemObject"); } catch (e) { return false; }
		})(),
		JavaApplets: typeof navigator.javaEnabled === "function" && navigator.javaEnabled()
	};
}

/** @class */
function FSDriver() {
	this.readOnly = false;
}
/** @param {VfsCallback<void>} cb */
FSDriver.prototype.init = function (/** @type {VfsCallback<void>} */ cb) { cb(null); };
/** @param {string} path @param {VfsCallback<VfsFileInfo>} cb */
FSDriver.prototype.stat = function (path, /** @type {VfsCallback<VfsFileInfo>} */ cb) { cb(new VfsError("ENOSYS", path)); };
/** @param {string} path @param {VfsCallback<string[]>} cb */
FSDriver.prototype.readdir = function (path, /** @type {VfsCallback<string[]>} */ cb) { cb(new VfsError("ENOSYS", path)); };
/** @param {string} path @param {VfsCallback<any>} cb */
FSDriver.prototype.read = function (path, /** @type {VfsCallback<any>} */ cb) { cb(new VfsError("ENOSYS", path)); };
/** @param {string} path @param {any} data @param {any} meta @param {VfsCallback<void>} cb */
FSDriver.prototype.write = function (path, data, meta, /** @type {VfsCallback<void>} */ cb) { cb(new VfsError(this.readOnly ? "EROFS" : "ENOSYS", path)); };
/** @param {string} path @param {VfsCallback<void>} cb */
FSDriver.prototype.mkdir = function (path, /** @type {VfsCallback<void>} */ cb) { cb(new VfsError(this.readOnly ? "EROFS" : "ENOSYS", path)); };
/** @param {string} path @param {VfsCallback<void>} cb */
FSDriver.prototype.remove = function (path, /** @type {VfsCallback<void>} */ cb) { cb(new VfsError(this.readOnly ? "EROFS" : "ENOSYS", path)); };
FSDriver.prototype.rename = null;

/** @param {VfsCallback<any>} cb @returns {(err:any,res?:any)=>void} */
function vfsDefer(/** @type {VfsCallback<any>} */ cb) {
	return function (err, res) {
		setTimeout(function () { cb(err, res); }, 0);
	};
}

/** @returns {number} */
function vfsNow() { return Date.now ? Date.now() : +new Date(); }

/** @param {string} path */
function vfsBasename(path) {
	var p = String(path || "/");
	if (p === "/") return "";
	return p.slice(p.lastIndexOf("/") + 1);
}

/** @param {string} path @returns {string} */
function vfsParent(path) {
	var p = String(path || "/");
	return p.slice(0, p.lastIndexOf("/")) || "/";
}

/** @param {string} path @returns {string} */
function vfsNormalize(path) {
	var out = [];
	var parts = String(path || "/").split("/");
	var i, part;
	for (i = 0; i < parts.length; i++) {
		part = parts[i];
		if (part === "..") out.pop();
		else if (part !== "" && part !== ".") out.push(part);
	}
	return "/" + out.join("/");
}

/** @param {string} base @param {string} name @returns {string} */
function vfsJoin(base, name) {
	return vfsNormalize((base === "/" ? "" : base) + "/" + name);
}

/** @param {"file"|"dir"|"symlink"} type @param {string} [kind] @param {number} [size] @param {any} [meta] @param {number} [created] @param {number} [modified] @returns {VfsFileInfo} */
function vfsFileInfo(type, kind, size, meta, created, modified) {
	var now = vfsNow();
	return {
		type: type,
		kind: kind || (type === "dir" ? "dir" : "file"),
		size: typeof size === "number" ? size : 0,
		created: typeof created === "number" ? created : now,
		modified: typeof modified === "number" ? modified : now,
		meta: meta || {}
	};
}

/** @template T @param {T} value @returns {T} */
function vfsClone(value) {
	if (value === null || typeof value === "undefined") return value;
	if (typeof JSON !== "undefined" && JSON && typeof JSON.stringify === "function") {
		try { return JSON.parse(JSON.stringify(value)); } catch (ex) {}
	}
	if (value instanceof Array) {
		var arr = [];
		var i;
		for (i = 0; i < value.length; i++) arr.push(vfsClone(value[i]));
		return arr;
	}
	if (typeof value === "object") {
		var copy = {};
		var key;
		for (key in value) if (Object.prototype.hasOwnProperty.call(value, key)) copy[key] = vfsClone(value[key]);
		return copy;
	}
	return value;
}

/** @param {any} data @returns {number} */
function vfsSize(data) {
	if (typeof data === "string") return data.length;
	if (typeof data === "undefined" || data === null) return 0;
	if (typeof JSON !== "undefined" && JSON && typeof JSON.stringify === "function") {
		try { return JSON.stringify(data).length; } catch (ex) { return 0; }
	}
	return 0;
}

/** @param {string} code @param {string} path @param {VfsCallback<any>} cb @returns {void} */
function vfsFail(code, path, /** @type {VfsCallback<any>} */ cb) { cb(new VfsError(code, path)); }

/** @returns {FSDriver} */
function createMemoryDriver() {
	var root = { type: "dir", created: vfsNow(), modified: vfsNow(), meta: {}, children: {} };

	/** @param {string} path */
	function getNode(path) {
		var p = vfsNormalize(path);
		var parts = p === "/" ? [] : p.slice(1).split("/");
		var node = root;
		var i;
		for (i = 0; i < parts.length; i++) {
			if (!node || node.type !== "dir" || !node.children || !Object.prototype.hasOwnProperty.call(node.children, parts[i])) return null;
			node = node.children[parts[i]];
		}
		return node;
	}

	/** @param {string} path */
	function getParent(path) {
		var p = vfsNormalize(path);
		if (p === "/") return { parent: null, name: "" };
		var name = vfsBasename(p);
		return { parent: getNode(vfsParent(p)), name: name, path: p };
	}

	var driver = new FSDriver();
	driver.readOnly = false;
	/** @param {VfsCallback<void>} cb */
	driver.init = function (/** @type {VfsCallback<any>} */ cb) { cb(null); };
	/** @param {string} path @param {VfsCallback<VfsFileInfo>} cb */
	driver.stat = function (path, /** @type {VfsCallback<any>} */ cb) {
		var node = getNode(path);
		if (!node) return vfsFail("ENOENT", path, cb);
		cb(null, vfsFileInfo(node.type, node.kind, node.type === "dir" ? 0 : vfsSize(node.data), node.meta, node.created, node.modified));
	};
	/** @param {string} path @param {VfsCallback<string[]>} cb */
	driver.readdir = function (path, /** @type {VfsCallback<any>} */ cb) {
		var node = getNode(path);
		if (!node) return vfsFail("ENOENT", path, cb);
		if (node.type !== "dir") return vfsFail("ENOTDIR", path, cb);
		var names = [];
		var key;
		for (key in node.children) if (Object.prototype.hasOwnProperty.call(node.children, key)) names.push(key);
		cb(null, names);
	};
	/** @param {string} path @param {VfsCallback<any>} cb */
	driver.read = function (path, /** @type {VfsCallback<any>} */ cb) {
		var node = getNode(path);
		if (!node) return vfsFail("ENOENT", path, cb);
		if (node.type === "dir") return vfsFail("EISDIR", path, cb);
		cb(null, vfsClone(node.data));
	};
	/** @param {string} path @param {any} data @param {any} meta @param {VfsCallback<void>} cb */
	driver.write = function (path, data, meta, /** @type {VfsCallback<any>} */ cb) {
		var p = vfsNormalize(path);
		var info = getParent(p);
		if (!info.parent || info.parent.type !== "dir") return vfsFail("ENOENT", p, cb);
		var existing = info.parent.children[info.name];
		if (existing && existing.type === "dir") return vfsFail("EISDIR", p, cb);
		var now = vfsNow();
		info.parent.children[info.name] = {
			type: "file",
			kind: (meta && meta.kind) || (existing && existing.kind) || "file",
			data: vfsClone(data),
			meta: meta || (existing && existing.meta) || {},
			created: existing && existing.created ? existing.created : now,
			modified: now
		};
		info.parent.modified = now;
		cb(null);
	};
	/** @param {string} path @param {VfsCallback<void>} cb */
	driver.mkdir = function (path, /** @type {VfsCallback<any>} */ cb) {
		var p = vfsNormalize(path);
		if (p === "/") return cb(null);
		var info = getParent(p);
		if (!info.parent || info.parent.type !== "dir") return vfsFail("ENOENT", p, cb);
		var existing = info.parent.children[info.name];
		if (existing) return vfsFail("EEXIST", p, cb);
		var now = vfsNow();
		info.parent.children[info.name] = { type: "dir", kind: "dir", meta: {}, created: now, modified: now, children: {} };
		info.parent.modified = now;
		cb(null);
	};
	/** @param {string} path @param {VfsCallback<void>} cb */
	driver.remove = function (path, /** @type {VfsCallback<any>} */ cb) {
		var p = vfsNormalize(path);
		if (p === "/") return vfsFail("EPERM", p, cb);
		var info = getParent(p);
		if (!info.parent || info.parent.type !== "dir" || !Object.prototype.hasOwnProperty.call(info.parent.children, info.name))
			return vfsFail("ENOENT", p, cb);
		var node = info.parent.children[info.name];
		if (node.type === "dir") {
			var key;
			for (key in node.children) if (Object.prototype.hasOwnProperty.call(node.children, key)) return vfsFail("ENOTEMPTY", p, cb);
		}
		delete info.parent.children[info.name];
		info.parent.modified = vfsNow();
		cb(null);
	};
	/** @param {string} oldPath @param {string} newPath @param {VfsCallback<void>} cb */
	driver.rename = function (oldPath, newPath, /** @type {VfsCallback<any>} */ cb) {
		var oldP = vfsNormalize(oldPath);
		var newP = vfsNormalize(newPath);
		var src = getParent(oldP);
		var dest = getParent(newP);
		if (!src.parent || !Object.prototype.hasOwnProperty.call(src.parent.children, src.name)) return vfsFail("ENOENT", oldP, cb);
		if (!dest.parent || dest.parent.type !== "dir") return vfsFail("ENOENT", newP, cb);
		if (Object.prototype.hasOwnProperty.call(dest.parent.children, dest.name)) return vfsFail("EEXIST", newP, cb);
		dest.parent.children[dest.name] = src.parent.children[src.name];
		delete src.parent.children[src.name];
		src.parent.modified = vfsNow();
		dest.parent.modified = vfsNow();
		cb(null);
	};
	return driver;
}
/** @param {() => any[]} getApps @returns {FSDriver} */
function createAppFS(getApps) {
	var SUFFIX = ".app";

	/** @param {any} app @returns {string} */
	function appFileName(app) {
		var id = app && (app.id || app.title) ? String(app.id || app.title) : "app";
		return id + SUFFIX;
	}

	/** @param {string} path */
	function find(path) {
		var apps = typeof getApps === "function" ? getApps() : {};
		var key, app;
		for (key in apps) {
			if (!Object.prototype.hasOwnProperty.call(apps, key)) continue;
			app = apps[key];
			if (app && "/" + appFileName(app) === path) return app;
		}
		return null;
	}

	/** @param {string} path @param {VfsCallback<any>} cb */
	function readOnly(path, /** @type {VfsCallback<any>} */ cb) { vfsFail("EROFS", path, cb); }

	var driver = new FSDriver();
	driver.readOnly = true;
	/** @param {VfsCallback<any>|((...args:any[])=>void)} cb @returns {any} */
	driver.init = function (/** @type {VfsCallback<any>} */ cb) { cb(null); };
	driver.stat = function (path, /** @type {VfsCallback<any>} */ cb) {
		var p = vfsNormalize(path);
		if (p === "/") return cb(null, vfsFileInfo("dir", "dir", 0, {}));
		var app = find(p);
		if (!app) return vfsFail("ENOENT", p, cb);
		cb(null, vfsFileInfo("file", "app", vfsSize(app), { id: app.id, name: app.title || app.id, title: app.title || app.id, displayName: app.title || app.id, iconUrl: app.iconUrl || "", iconPixelated: !!app.iconPixelated }));
	};
	/** @param {string} path @param {VfsCallback<any>|((...args:any[])=>void)} cb */
	driver.readdir = function (path, /** @type {VfsCallback<any>} */ cb) {
		var p = vfsNormalize(path);
		if (p !== "/") return vfsFail(find(p) ? "ENOTDIR" : "ENOENT", p, cb);
		var apps = typeof getApps === "function" ? getApps() : {};
		var names = [];
		var key, app;
		for (key in apps) {
			if (!Object.prototype.hasOwnProperty.call(apps, key)) continue;
			app = apps[key];
			if (app) names.push(appFileName(app));
		}
		cb(null, names);
	};
	/** @param {string} path @param {VfsCallback<any>|((...args:any[])=>void)} cb */
	driver.read = function (path, /** @type {VfsCallback<any>} */ cb) {
		var p = vfsNormalize(path);
		var app = find(p);
		if (!app) return vfsFail("ENOENT", p, cb);
		cb(null, app);
	};
	/** @param {string} path @param {any} data @param {any} meta @param {VfsCallback<void>} cb */
	driver.write = function (path, data, meta, /** @type {VfsCallback<any>} */ cb) { readOnly(path, cb); };
	/** @param {string} path @param {VfsCallback<void>} cb */
	driver.mkdir = function (path, /** @type {VfsCallback<any>} */ cb) { readOnly(path, cb); };
	/** @param {string} path @param {VfsCallback<void>} cb */
	driver.remove = function (path, /** @type {VfsCallback<any>} */ cb) { readOnly(path, cb); };
	driver.rename = null;
	return driver;
}

/** @param {string} prefix @returns {FSDriver} */
function createLocalStorageDriver(prefix) {
	var base = String(prefix || "vfs:");
	/** @returns {Storage|null} */
	function storage() {
		try { return window.localStorage; } catch (ex) { return null; }
	}
	/** @param {string} path @returns {string} */
	function key(path) { return base + vfsNormalize(path); }
	/** @param {string} path */
	function load(path) {
		var store = storage();
		if (!store) return null;
		var raw = store.getItem(key(path));
		if (raw === null || typeof raw === "undefined") return null;
		try { return JSON.parse(raw); } catch (ex) { return null; }
	}
	/** @param {string} path @param {any} node @param {VfsCallback<void>} cb */
	function save(path, node, /** @type {VfsCallback<any>} */ cb) {
		var store = storage();
		if (!store) return vfsFail("ENOSPC", path, cb);
		try { store.setItem(key(path), JSON.stringify(node)); }
		catch (ex) { return vfsFail("ENOSPC", path, cb); }
		cb(null);
	}
	/** @param {VfsCallback<void>} cb */
	function ensureRoot(/** @type {VfsCallback<any>} */ cb) {
		var root = load("/");
		if (root && root.type === "dir") return cb(null);
		save("/", { type: "dir", kind: "dir", meta: {}, created: vfsNow(), modified: vfsNow() }, cb);
	}
	/** @param {string} path @returns {string[]} */
	function listChildren(path) {
		var store = storage();
		var names = [];
		var p = vfsNormalize(path);
		var prefixKey = base + (p === "/" ? "/" : p + "/");
		var i, k, rest, name, slash;
		if (!store) return names;
		for (i = 0; i < store.length; i++) {
			k = store.key(i);
			if (!k || k.indexOf(prefixKey) !== 0) continue;
			rest = k.slice(prefixKey.length);
			if (!rest) continue;
			slash = rest.indexOf("/");
			name = slash === -1 ? rest : rest.slice(0, slash);
			if (name && names.indexOf(name) === -1) names.push(name);
		}
		return names;
	}

	var driver = new FSDriver();
	driver.readOnly = false;
	/** @param {VfsCallback<void>} cb */
	driver.init = function (/** @type {VfsCallback<any>} */ cb) { ensureRoot(cb); };
	driver.stat = function (path, /** @type {VfsCallback<any>} */ cb) {
		var p = vfsNormalize(path);
		var node = load(p);
		if (!node) return vfsFail("ENOENT", p, cb);
		cb(null, vfsFileInfo(node.type, node.kind, node.type === "dir" ? 0 : vfsSize(node.data), node.meta, node.created, node.modified));
	};
	/** @param {string} path @param {VfsCallback<any>|((...args:any[])=>void)} cb */
	driver.readdir = function (path, /** @type {VfsCallback<any>} */ cb) {
		var p = vfsNormalize(path);
		var node = load(p);
		if (!node) return vfsFail("ENOENT", p, cb);
		if (node.type !== "dir") return vfsFail("ENOTDIR", p, cb);
		cb(null, listChildren(p));
	};
	/** @param {string} path @param {VfsCallback<any>|((...args:any[])=>void)} cb */
	driver.read = function (path, /** @type {VfsCallback<any>} */ cb) {
		var p = vfsNormalize(path);
		var node = load(p);
		if (!node) return vfsFail("ENOENT", p, cb);
		if (node.type === "dir") return vfsFail("EISDIR", p, cb);
		cb(null, vfsClone(node.data));
	};
	/** @param {string} path @param {any} data @param {any} meta @param {VfsCallback<any>|((...args:any[])=>void)} cb */
	driver.write = function (path, data, meta, /** @type {VfsCallback<any>} */ cb) {
		var p = vfsNormalize(path);
		var parent = load(vfsParent(p));
		if (!parent || parent.type !== "dir") return vfsFail("ENOENT", p, cb);
		var existing = load(p);
		if (existing && existing.type === "dir") return vfsFail("EISDIR", p, cb);
		var now = vfsNow();
		save(p, { type: "file", kind: (meta && meta.kind) || (existing && existing.kind) || "file", data: vfsClone(data), meta: meta || (existing && existing.meta) || {}, created: existing && existing.created ? existing.created : now, modified: now }, cb);
	};
	/** @param {string} path @param {VfsCallback<any>|((...args:any[])=>void)} cb */
	driver.mkdir = function (path, /** @type {VfsCallback<any>} */ cb) {
		var p = vfsNormalize(path);
		if (p === "/") return ensureRoot(cb);
		var parent = load(vfsParent(p));
		if (!parent || parent.type !== "dir") return vfsFail("ENOENT", p, cb);
		if (load(p)) return vfsFail("EEXIST", p, cb);
		var now = vfsNow();
		save(p, { type: "dir", kind: "dir", meta: {}, created: now, modified: now }, cb);
	};
	/** @param {string} path @param {VfsCallback<any>|((...args:any[])=>void)} cb */
	driver.remove = function (path, /** @type {VfsCallback<any>} */ cb) {
		var p = vfsNormalize(path);
		if (p === "/") return vfsFail("EPERM", p, cb);
		var node = load(p);
		var store = storage();
		if (!node) return vfsFail("ENOENT", p, cb);
		if (!store) return vfsFail("ENOSPC", p, cb);
		if (node.type === "dir" && listChildren(p).length) return vfsFail("ENOTEMPTY", p, cb);
		store.removeItem(key(p));
		cb(null);
	};
	driver.rename = null;
	return driver;
}
/** @param {string} dbName @param {string} storeName @param {{chromeLegacyFs?:boolean}=} options @returns {FSDriver} */
function createIndexedDBDriver(dbName, storeName, options) {
	var db = null;
	var storageBucket = null;
	var opening = false;
	var pending = [];
	var activeTransactions = [];
	var DB_NAME = String(dbName || "VulpOS_FS");
	var STORE_NAME = String(storeName || "nodes");
	var persistent = !!(options && options.persistent);

	/** @param {any} err */
	function finishOpen(err) {
		opening = false;
		var callbacks = pending;
		pending = [];
		var i;
		for (i = 0; i < callbacks.length; i++) callbacks[i](err || null, err ? undefined : db);
	}

	/** @param {any} factory @param {VfsCallback<any>} cb */
	function openWith(factory, /** @type {VfsCallback<any>} */ cb) {
		var idb = factory || window.indexedDB || window.webkitIndexedDB || window.mozIndexedDB || window.msIndexedDB;
		if (!idb) return cb(new VfsError("ENOSYS", "/"));
		var req;
		try { req = idb.open(DB_NAME, 1); } catch (ex) { return cb(new VfsError("ENOSYS", "/")); }
		/** @param {any} event */
		req.onupgradeneeded = function (event) {
			var database = req.result || (event && event.target && event.target.result);
			if (database && !database.objectStoreNames.contains(STORE_NAME)) database.createObjectStore(STORE_NAME);
		};
		/**  */
		req.onsuccess = function () { db = req.result; cb(null, db); };
		req.onerror = function () { cb(new VfsError("EIO", "/")); };
	}

	/** @param {VfsCallback<any>} cb */
	function openNormal(/** @type {VfsCallback<any>} */ cb) {
		if (typeof navigator !== "undefined" && navigator.storage && typeof navigator.storage.persist === "function") {
			try {
				var request = navigator.storage.persist();
				if (request && typeof request.then === "function") request.then(function () {}, function () {});
			} catch (ex) {}
		}
		openWith(window.indexedDB || window.webkitIndexedDB || window.mozIndexedDB || window.msIndexedDB, cb);
	}

	/** @param {VfsCallback<any>} cb */
	function openDb(/** @type {VfsCallback<any>} */ cb) {
		if (db) return cb(null, db);
		if (opening) { pending.push(cb); return; }
		opening = true;
		pending.push(cb);
		if (persistent && typeof navigator !== "undefined" && navigator.storageBuckets && typeof navigator.storageBuckets.open === "function") {
			try {
				navigator.storageBuckets.open(DB_NAME, { persisted: true, durability: "strict" }).then(function (bucket) {
					storageBucket = bucket;
					if (bucket && bucket.indexedDB) openWith(bucket.indexedDB, finishOpen);
					else openNormal(finishOpen);
				}, function () { openNormal(finishOpen); });
				return;
			} catch (ex) {}
		}
		openNormal(finishOpen);
	}
	/** @param {IDBTransactionMode} mode @param {VfsCallback<any>} cb @param {(store:IDBObjectStore, done:(err:any,res?:any)=>void)=>void} fn */
	function withStore(mode, /** @type {VfsCallback<any>} */ cb, fn) {
		openDb(function (err, database) {
			if (err) return cb(err);
			var tx, store;
			try {
				tx = database.transaction([STORE_NAME], mode);
				store = tx.objectStore(STORE_NAME);
			} catch (ex) { return cb(new VfsError("EIO", "/")); }
			activeTransactions.push(tx);
			/** @returns {void} */
			function release() {
				var index = activeTransactions.indexOf(tx);
				if (index !== -1) activeTransactions.splice(index, 1);
			}
			tx.oncomplete = release;
			tx.onabort = release;
			fn(store, tx);
		});
	}
	/** @param {IDBObjectStore} store @param {string} path @param {VfsCallback<any>} cb */
	function get(store, path, /** @type {VfsCallback<any>} */ cb) {
		var req = store.get(vfsNormalize(path));
		/**  */
		req.onsuccess = function () { cb(null, req.result || null); };
		req.onerror = function () { cb(new VfsError("EIO", path)); };
	}
	/** @param {IDBObjectStore} store @param {string} path @param {any} value @param {VfsCallback<void>} cb */
	function put(store, path, value, /** @type {VfsCallback<any>} */ cb) {
		var req = store.put(value, vfsNormalize(path));
		/**  */
		req.onsuccess = function () { cb(null); };
		req.onerror = function () { cb(new VfsError("EIO", path)); };
	}
	/** @param {IDBObjectStore} store @param {string} path @param {VfsCallback<void>} cb */
	function del(store, path, /** @type {VfsCallback<any>} */ cb) {
		var req = store["delete"](vfsNormalize(path));
		/**  */
		req.onsuccess = function () { cb(null); };
		req.onerror = function () { cb(new VfsError("EIO", path)); };
	}
	/** @param {IDBObjectStore} store @param {VfsCallback<any[]>} cb */
	function allKeys(store, /** @type {VfsCallback<any>} */ cb) {
		var keys = [];
		if (store.getAllKeys) {
			var req = store.getAllKeys();
			/**  */
			req.onsuccess = function () { cb(null, req.result || []); };
			req.onerror = function () { cb(new VfsError("EIO", "/")); };
			return;
		}
		var cursorReq = store.openCursor();
		/** @param {any} event */
		cursorReq.onsuccess = function (event) {
			var cursor = event && event.target ? event.target.result : cursorReq.result;
			if (cursor) { keys.push(cursor.key); cursor["continue"](); return; }
			cb(null, keys);
		};
		/**  */
		cursorReq.onerror = function () { cb(new VfsError("EIO", "/")); };
	}
	/** @param {VfsCallback<any>|((...args:any[])=>void)} cb */
	function ensureRoot(/** @type {VfsCallback<any>} */ cb) {
		withStore("readwrite", cb, function (store) {
			get(store, "/", function (err, node) {
				if (err) return cb(err);
				if (node && node.type === "dir") return cb(null);
				put(store, "/", { type: "dir", kind: "dir", meta: {}, created: vfsNow(), modified: vfsNow() }, cb);
			});
		});
	}
	/** @param {string} path @param {VfsCallback<string[]>} cb */
	function listChildren(path, /** @type {VfsCallback<any>} */ cb) {
		withStore("readonly", cb, function (store) {
			allKeys(store, function (err, keys) {
				if (err) return cb(err);
				var names = [];
				var p = vfsNormalize(path);
				var prefix = p === "/" ? "/" : p + "/";
				var i, k, rest, name, slash;
				for (i = 0; i < keys.length; i++) {
					k = String(keys[i]);
					if (k.indexOf(prefix) !== 0) continue;
					rest = k.slice(prefix.length);
					if (!rest) continue;
					slash = rest.indexOf("/");
					name = slash === -1 ? rest : rest.slice(0, slash);
					if (name && names.indexOf(name) === -1) names.push(name);
				}
				cb(null, names);
			});
		});
	}

	var driver = new FSDriver();
	driver.readOnly = false;
	/** @param {VfsCallback<any>|((...args:any[])=>void)} cb @returns {any} */
	driver.init = function (/** @type {VfsCallback<any>} */ cb) { ensureRoot(cb); };
	driver.stat = function (path, /** @type {VfsCallback<any>} */ cb) {
		var p = vfsNormalize(path);
		withStore("readonly", cb, function (store) {
			get(store, p, function (err, node) {
				if (err) return cb(err);
				if (!node) return vfsFail("ENOENT", p, cb);
				cb(null, vfsFileInfo(node.type, node.kind, node.type === "dir" ? 0 : vfsSize(node.data), node.meta, node.created, node.modified));
			});
		});
	};
	/** @param {string} path @param {VfsCallback<any>|((...args:any[])=>void)} cb */
	driver.readdir = function (path, /** @type {VfsCallback<any>} */ cb) {
		var p = vfsNormalize(path);
		withStore("readonly", cb, function (store) {
			get(store, p, function (err, node) {
				if (err) return cb(err);
				if (!node) return vfsFail("ENOENT", p, cb);
				if (node.type !== "dir") return vfsFail("ENOTDIR", p, cb);
				listChildren(p, cb);
			});
		});
	};
	/** @param {string} path @param {VfsCallback<any>|((...args:any[])=>void)} cb */
	driver.read = function (path, /** @type {VfsCallback<any>} */ cb) {
		var p = vfsNormalize(path);
		withStore("readonly", cb, function (store) {
			get(store, p, function (err, node) {
				if (err) return cb(err);
				if (!node) return vfsFail("ENOENT", p, cb);
				if (node.type === "dir") return vfsFail("EISDIR", p, cb);
				cb(null, vfsClone(node.data));
			});
		});
	};
	/** @param {string} path @param {any} data @param {any} meta @param {VfsCallback<any>|((...args:any[])=>void)} cb */
	driver.write = function (path, data, meta, /** @type {VfsCallback<any>} */ cb) {
		var p = vfsNormalize(path);
		withStore("readwrite", cb, function (store) {
			get(store, vfsParent(p), function (err, parent) {
				if (err) return cb(err);
				if (!parent || parent.type !== "dir") return vfsFail("ENOENT", p, cb);
				get(store, p, function (err2, existing) {
					if (err2) return cb(err2);
					if (existing && existing.type === "dir") return vfsFail("EISDIR", p, cb);
					var now = vfsNow();
					put(store, p, { type: "file", kind: (meta && meta.kind) || (existing && existing.kind) || "file", data: vfsClone(data), meta: meta || (existing && existing.meta) || {}, created: existing && existing.created ? existing.created : now, modified: now }, cb);
				});
			});
		});
	};
	/** @param {string} path @param {VfsCallback<any>|((...args:any[])=>void)} cb */
	driver.mkdir = function (path, /** @type {VfsCallback<any>} */ cb) {
		var p = vfsNormalize(path);
		if (p === "/") return ensureRoot(cb);
		withStore("readwrite", cb, function (store) {
			get(store, vfsParent(p), function (err, parent) {
				if (err) return cb(err);
				if (!parent || parent.type !== "dir") return vfsFail("ENOENT", p, cb);
				get(store, p, function (err2, existing) {
					if (err2) return cb(err2);
					if (existing) return vfsFail("EEXIST", p, cb);
					var now = vfsNow();
					put(store, p, { type: "dir", kind: "dir", meta: {}, created: now, modified: now }, cb);
				});
			});
		});
	};
	/** @param {string} path @param {VfsCallback<any>|((...args:any[])=>void)} cb */
	driver.remove = function (path, /** @type {VfsCallback<any>} */ cb) {
		var p = vfsNormalize(path);
		if (p === "/") return vfsFail("EPERM", p, cb);
		withStore("readwrite", cb, function (store) {
			get(store, p, function (err, node) {
				if (err) return cb(err);
				if (!node) return vfsFail("ENOENT", p, cb);
				if (node.type !== "dir") return del(store, p, cb);
				allKeys(store, function (err2, keys) {
					if (err2) return cb(err2);
					var prefix = p === "/" ? "/" : p + "/";
					var i, key;
					for (i = 0; i < keys.length; i++) {
						key = String(keys[i]);
						if (key !== p && key.indexOf(prefix) === 0) return vfsFail("ENOTEMPTY", p, cb);
					}
					del(store, p, cb);
				});
			});
		});
	};
	driver.rename = null;
	return driver;
}
/** @param {OmniFS} omni @param {string} name @returns {FSDriver} */
function createWebKitFSDriver(omni, name) {
	var fileName = String(name || "vfs.json");
	/** @param {VfsCallback<any>} cb */
	function readState(/** @type {VfsCallback<any>} */ cb) {
		if (!omni || !omni.webkitFs) return cb(new VfsError("ENOSYS", "/"));
		omni.readFromChromeLegacyFS(fileName).then(function (result) {
			try { cb(null, JSON.parse(String(result || ""))); } catch (ex) { cb(null, { "/": { type: "dir", kind: "dir", meta: {}, created: vfsNow(), modified: vfsNow() } }); }
		}, function () { cb(null, { "/": { type: "dir", kind: "dir", meta: {}, created: vfsNow(), modified: vfsNow() } }); });
	}
	/** @param {any} state @param {VfsCallback<void>} cb */
	function writeState(state, /** @type {VfsCallback<any>} */ cb) {
		if (!omni || !omni.webkitFs) return cb(new VfsError("ENOSYS", "/"));
		omni.writeToChromeLegacyFS(fileName, JSON.stringify(state)).then(function () { cb(null); }, function () { cb(new VfsError("EIO", "/")); });
	}
	/** @param {any} state @param {string} path @returns {string[]} */
	function listChildren(state, path) {
		var names = [];
		var p = vfsNormalize(path);
		var prefix = p === "/" ? "/" : p + "/";
		var key, rest, name, slash;
		for (key in state) {
			if (!Object.prototype.hasOwnProperty.call(state, key)) continue;
			if (key.indexOf(prefix) !== 0) continue;
			rest = key.slice(prefix.length);
			if (!rest) continue;
			slash = rest.indexOf("/");
			name = slash === -1 ? rest : rest.slice(0, slash);
			if (name && names.indexOf(name) === -1) names.push(name);
		}
		return names;
	}

	var driver = new FSDriver();
	driver.readOnly = false;
	/** @param {VfsCallback<any>|((...args:any[])=>void)} cb @returns {any} */
	driver.init = function (/** @type {VfsCallback<any>} */ cb) {
		if (!omni) return cb(new VfsError("ENOSYS", "/"));
		omni.init("WebKitFS", function (err) {
			if (err) return cb(err);
			readState(function (err2, state) {
				if (err2) return cb(err2);
				if (!state["/"]) state["/"] = { type: "dir", kind: "dir", meta: {}, created: vfsNow(), modified: vfsNow() };
				writeState(state, cb);
			});
		});
	};
	/** @param {string} path @param {VfsCallback<any>|((...args:any[])=>void)} cb */
	driver.stat = function (path, /** @type {VfsCallback<any>} */ cb) {
		readState(function (err, state) {
			var p = vfsNormalize(path);
			var node = state[p];
			if (err) return cb(err);
			if (!node) return vfsFail("ENOENT", p, cb);
			cb(null, vfsFileInfo(node.type, node.kind, node.type === "dir" ? 0 : vfsSize(node.data), node.meta, node.created, node.modified));
		});
	};
	/** @param {string} path @param {VfsCallback<any>|((...args:any[])=>void)} cb */
	driver.readdir = function (path, /** @type {VfsCallback<any>} */ cb) {
		readState(function (err, state) {
			var p = vfsNormalize(path);
			var node = state[p];
			if (err) return cb(err);
			if (!node) return vfsFail("ENOENT", p, cb);
			if (node.type !== "dir") return vfsFail("ENOTDIR", p, cb);
			cb(null, listChildren(state, p));
		});
	};
	/** @param {string} path @param {VfsCallback<any>|((...args:any[])=>void)} cb */
	driver.read = function (path, /** @type {VfsCallback<any>} */ cb) {
		readState(function (err, state) {
			var p = vfsNormalize(path);
			var node = state[p];
			if (err) return cb(err);
			if (!node) return vfsFail("ENOENT", p, cb);
			if (node.type === "dir") return vfsFail("EISDIR", p, cb);
			cb(null, vfsClone(node.data));
		});
	};
	/** @param {string} path @param {any} data @param {any} meta @param {VfsCallback<any>|((...args:any[])=>void)} cb */
	driver.write = function (path, data, meta, /** @type {VfsCallback<any>} */ cb) {
		readState(function (err, state) {
			var p = vfsNormalize(path);
			if (err) return cb(err);
			if (!state[vfsParent(p)] || state[vfsParent(p)].type !== "dir") return vfsFail("ENOENT", p, cb);
			var existing = state[p];
			if (existing && existing.type === "dir") return vfsFail("EISDIR", p, cb);
			var now = vfsNow();
			state[p] = { type: "file", kind: (meta && meta.kind) || (existing && existing.kind) || "file", data: vfsClone(data), meta: meta || (existing && existing.meta) || {}, created: existing && existing.created ? existing.created : now, modified: now };
			writeState(state, cb);
		});
	};
	/** @param {string} path @param {VfsCallback<any>|((...args:any[])=>void)} cb */
	driver.mkdir = function (path, /** @type {VfsCallback<any>} */ cb) {
		readState(function (err, state) {
			var p = vfsNormalize(path);
			if (err) return cb(err);
			if (p === "/") { if (!state["/"]) state["/"] = { type: "dir", kind: "dir", meta: {}, created: vfsNow(), modified: vfsNow() }; return writeState(state, cb); }
			if (!state[vfsParent(p)] || state[vfsParent(p)].type !== "dir") return vfsFail("ENOENT", p, cb);
			if (state[p]) return vfsFail("EEXIST", p, cb);
			var now = vfsNow();
			state[p] = { type: "dir", kind: "dir", meta: {}, created: now, modified: now };
			writeState(state, cb);
		});
	};
	/** @param {string} path @param {VfsCallback<any>|((...args:any[])=>void)} cb */
	driver.remove = function (path, /** @type {VfsCallback<any>} */ cb) {
		readState(function (err, state) {
			var p = vfsNormalize(path);
			if (err) return cb(err);
			if (p === "/") return vfsFail("EPERM", p, cb);
			var node = state[p];
			if (!node) return vfsFail("ENOENT", p, cb);
			if (node.type === "dir" && listChildren(state, p).length) return vfsFail("ENOTEMPTY", p, cb);
			delete state[p];
			writeState(state, cb);
		});
	};
	driver.rename = null;
	return driver;
}
/** @constructor */
function OmniFS() {
	this.webkitSize = 5 * 1024 * 1024;
	this.webkitFs = null;
	this.apis = [];
	this.mounts = {};
	this.watchers = {};
}

/** @param {string} path @returns {string} */
OmniFS.prototype.normalize = function (path) { return vfsNormalize(path); };

/** @param {string} path @param {string} type */
OmniFS.prototype._emit = function (path, type) {
	var p = this.normalize(path);
	var list = this.watchers[p];
	var evt = { type: type || "change", path: p };
	var i;
	if (!list) return;
	for (i = 0; i < list.length; i++) {
		try { list[i](evt); } catch (ex) {}
	}
};

/** @param {string} path @param {string} type */
OmniFS.prototype._notify = function (path, type) {
	this._emit(path, type);
};

/** @param {string} path @param {VfsWatchCallback} fn */
OmniFS.prototype.watch = function (path, fn) {
	var p = this.normalize(path);
	if (typeof fn !== "function") return;
	if (!this.watchers[p]) this.watchers[p] = [];
	this.watchers[p].push(fn);
};

/** @param {string} path @param {VfsWatchCallback} fn */
OmniFS.prototype.unwatch = function (path, fn) {
	var p = this.normalize(path);
	var list = this.watchers[p];
	var next = [];
	var i;
	if (!list) return;
	if (!fn) { delete this.watchers[p]; return; }
	for (i = 0; i < list.length; i++) if (list[i] !== fn) next.push(list[i]);
	if (next.length) this.watchers[p] = next; else delete this.watchers[p];
};

/** @param {any} api @param {VfsCallback<void>} [cb] */
OmniFS.prototype.init = function (api, /** @type {VfsCallback<void>} */ cb) {
	var self = this;
	var callback = typeof cb === "function" ? cb : function () {};
	if (typeof api === "function") { callback = api; api = "WebKitFS"; }
	if (!api) api = "WebKitFS";
	if (this.apis.indexOf(api) !== -1) {
		vfsDefer(callback)(null);
		return typeof Promise !== "undefined" ? Promise.resolve() : { then: function (ok) { if (ok) ok(); return this; }, "catch": function () { return this; } };
	}
	/** @param {(v:any)=>void} resolve @param {(e:any)=>void} reject */
	function run(resolve, reject) {
		switch (api) {
			case "WebKitFS":
				if (!window.webkitRequestFileSystem) {
					self.apis.push(api);
					reject("webkitRequestFileSystem not supported here.");
					return;
				}
				window.webkitRequestFileSystem(window.PERSISTENT, self.webkitSize, function (fs) {
					self.webkitFs = fs;
					self.apis.push(api);
					resolve(fs);
				}, function (err) { reject(err); });
				return;
			default:
				self.apis.push(api);
				resolve(null);
				return;
		}
	}
	if (typeof Promise !== "undefined") {
		var promise = new Promise(function (resolve, reject) { run(resolve, reject); });
		promise.then(function (v) { callback(null, v); }, function (e) { callback(e); });
		return promise;
	}
	run(function (v) { vfsDefer(callback)(null, v); }, function (e) { vfsDefer(callback)(e); });
	return { then: function () { return this; }, "catch": function () { return this; } };
};

/** @param {string} fileName @param {string} textData @returns {Promise<any>} */
OmniFS.prototype.writeToChromeLegacyFS = function (fileName, textData) {
	var self = this;
	return new Promise(function (resolve, reject) {
		if (!self.webkitFs) return reject("webkitRequestFileSystem not initialized.");
		self.webkitFs.root.getFile(fileName, { create: true }, function (fileEntry) {
			fileEntry.createWriter(function (fileWriter) {
				/**  */
				fileWriter.onwriteend = function () { resolve("Saved via Chrome Legacy FS to" + fileEntry.toURL()); };
				fileWriter.onerror = reject;
				var blob = new Blob([textData], { type: "text/plain" });
				fileWriter.write(blob);
			}, reject);
		}, reject);
	});
};

/** @param {string} fileName @returns {Promise<any>} */
OmniFS.prototype.readFromChromeLegacyFS = function (fileName) {
	var self = this;
	return new Promise(function (resolve, reject) {
		if (!self.webkitFs) return reject("webkitRequestFileSystem not initialized.");
		self.webkitFs.root.getFile(fileName, { create: false }, function (fileEntry) {
			fileEntry.file(function (file) {
				var reader = new FileReader();
				/**  */
				reader.onloadend = function () { resolve(this.result); };
				reader.onerror = reject;
				reader.readAsText(file);
			}, reject);
		}, reject);
	});
};

/** @param {string} fileName @param {string} content @returns {Promise<any>} */
OmniFS.prototype.prototypewriteToOPFS = function (fileName, content) {
	return new Promise(function (resolve, reject) {
		if (!navigator.storage || typeof navigator.storage.getDirectory !== "function") {
			return reject(new Error("OPFS wordt niet ondersteund door deze browser."));
		}
		navigator.storage.getDirectory().then(function (root) {
			return root.getFileHandle(fileName, { create: true });
		}).then(function (fileHandle) {
			var currentWritable;
			return fileHandle.createWritable().then(function (writable) {
				currentWritable = writable;
				return writable.write(content);
			}).then(function () {
				return currentWritable.close();
			});
		}).then(function () {
			resolve("Data veilig opgeslagen in OPFS sandbox!");
		})["catch"](function (error) {
			reject(error);
		});
	});
};
/** @param {string} path @returns {VfsResolved} */
OmniFS.prototype.resolve = function (path) {
	var p = this.normalize(path);
	var hops, at, mount, rest;
	for (hops = 0; hops < 16; hops++) {
		at = p;
		while (!Object.prototype.hasOwnProperty.call(this.mounts, at)) {
			if (at === "/") return { err: new VfsError("ENOENT", path) };
			at = vfsParent(at);
		}
		mount = this.mounts[at];
		rest = at === "/" ? p : p.slice(at.length) || "/";
		if (mount && mount.driver) return { driver: mount.driver, path: rest, mount: at };
		if (mount && typeof mount.source === "string") {
			p = this.normalize(mount.source + (rest === "/" ? "" : rest));
			continue;
		}
		return { err: new VfsError("ENOENT", path) };
	}
	return { err: new VfsError("ELOOP", path) };
};

/** @param {string} point @param {FSDriver} driver @param {VfsCallback<void>} cb */
OmniFS.prototype.mount = function (point, driver, /** @type {VfsCallback<any>} */ cb) {
	var self = this;
	var p = this.normalize(point);
	var callback = typeof cb === "function" ? cb : function () {};
	if (!driver || typeof driver.init !== "function") return vfsDefer(callback)(new VfsError("EINVAL", p));
	driver.init(vfsDefer(function (err) {
		if (!err) self.mounts[p] = { driver: driver };
		callback(err || null);
	}));
};

/** @param {string} source @param {string} target @param {VfsCallback<void>} cb */
OmniFS.prototype.bind = function (source, target, /** @type {VfsCallback<any>} */ cb) {
	var callback = typeof cb === "function" ? cb : function () {};
	this.mounts[this.normalize(target)] = { source: this.normalize(source) };
	vfsDefer(callback)(null);
};

/** @param {string} path @param {VfsCallback<any>} cb @param {(driver:FSDriver, inner:string)=>void} fn */
OmniFS.prototype._withResolved = function (path, /** @type {VfsCallback<any>} */ cb, fn) {
	var resolved = this.resolve(path);
	if (resolved.err) return vfsDefer(cb)(resolved.err);
	fn(resolved);
};

/** @param {string} path @param {VfsCallback<VfsFileInfo>} cb */
OmniFS.prototype.stat = function (path, /** @type {VfsCallback<any>} */ cb) {
	var self = this;
	var p = this.normalize(path);
	this._withResolved(p, cb, function (resolved) {
		resolved.driver.stat(resolved.path, vfsDefer(function (err, info) {
			if (!err) return cb(null, info);
			if (err.code === "ENOENT" && self._isMountPoint(p)) return cb(null, vfsFileInfo("dir", "dir", 0, {}));
			cb(err);
		}));
	});
};

/** @param {string} path @returns {boolean} */
OmniFS.prototype._isMountPoint = function (path) {
	var p = this.normalize(path);
	var point;
	for (point in this.mounts) {
		if (!Object.prototype.hasOwnProperty.call(this.mounts, point)) continue;
		if (point === p) return true;
	}
	return false;
};

/** @param {string} path @returns {boolean} */
OmniFS.prototype._hasMountedChild = function (path) {
	var p = this.normalize(path);
	var point;
	for (point in this.mounts) {
		if (!Object.prototype.hasOwnProperty.call(this.mounts, point)) continue;
		if (point !== "/" && vfsParent(point) === p) return true;
	}
	return false;
};

/** @param {string} path @param {VfsCallback<string[]>} cb */
OmniFS.prototype.readdir = function (path, /** @type {VfsCallback<any>} */ cb) {
	var self = this;
	var p = this.normalize(path);
	var resolved = this.resolve(p);
	/** @param {any} err @param {any} names */
	function merge(err, names) {
		var out = err ? [] : names.slice();
		var point, name, i, found;
		if (err && !(err.code === "ENOENT" && self._hasMountedChild(p))) return cb(err);
		for (point in self.mounts) {
			if (!Object.prototype.hasOwnProperty.call(self.mounts, point)) continue;
			if (point === "/" || vfsParent(point) !== p) continue;
			name = vfsBasename(point);
			found = false;
			for (i = 0; i < out.length; i++) if (out[i] === name) { found = true; break; }
			if (!found) out.push(name);
		}
		cb(null, out);
	}
	if (resolved.err) return merge(resolved.err, []);
	resolved.driver.readdir(resolved.path, vfsDefer(merge));
};

/** @param {string} path @param {VfsCallback<any>} cb */
OmniFS.prototype.read = function (path, /** @type {VfsCallback<any>} */ cb) {
	this._withResolved(path, cb, function (resolved) {
		resolved.driver.read(resolved.path, vfsDefer(cb));
	});
};

/** @param {string} path @param {any} data @param {any} meta @param {VfsCallback<void>} cb */
OmniFS.prototype.write = function (path, data, meta, /** @type {VfsCallback<any>} */ cb) {
	var self = this;
	var p = this.normalize(path);
	var callback = typeof cb === "function" ? cb : (typeof meta === "function" ? meta : function () {});
	var m = typeof meta === "function" ? {} : (meta || {});
	this._withResolved(p, callback, function (resolved) {
		resolved.driver.write(resolved.path, data, m, vfsDefer(function (err, res) {
			if (!err) self._notify(p, "write");
			callback(err, res);
		}));
	});
};

/** @param {string} path @param {VfsCallback<void>} cb */
OmniFS.prototype.mkdir = function (path, /** @type {VfsCallback<any>} */ cb) {
	var self = this;
	var p = this.normalize(path);
	var callback = typeof cb === "function" ? cb : function () {};
	this._withResolved(p, callback, function (resolved) {
		resolved.driver.mkdir(resolved.path, vfsDefer(function (err, res) {
			if (!err) self._notify(p, "mkdir");
			callback(err, res);
		}));
	});
};

/** @param {string} path @param {VfsCallback<void>} cb */
OmniFS.prototype.remove = function (path, /** @type {VfsCallback<any>} */ cb) {
	var self = this;
	var p = this.normalize(path);
	var callback = typeof cb === "function" ? cb : function () {};
	if (this._isMountPoint(p)) return vfsDefer(callback)(new VfsError("EBUSY", p));
	if (this._hasMountedChild(p)) return vfsDefer(callback)(new VfsError("EBUSY", p));
	this._withResolved(p, callback, function (resolved) {
		resolved.driver.remove(resolved.path, vfsDefer(function (err, res) {
			if (!err) self._notify(p, "remove");
			callback(err, res);
		}));
	});
};

/** @param {string} oldPath @param {string} newPath @param {VfsCallback<void>} cb */
OmniFS.prototype.rename = function (oldPath, newPath, /** @type {VfsCallback<any>} */ cb) {
	var self = this;
	var src = this.normalize(oldPath);
	var dest = this.normalize(newPath);
	var callback = typeof cb === "function" ? cb : function () {};
	if (this._isMountPoint(src) || this._isMountPoint(dest)) return vfsDefer(callback)(new VfsError("EBUSY", this._isMountPoint(src) ? src : dest));
	var rs = this.resolve(src);
	var rd = this.resolve(dest);
	if (rs.err) return vfsDefer(callback)(rs.err);
	if (rd.err) return vfsDefer(callback)(rd.err);
	if (rs.driver === rd.driver && typeof rs.driver.rename === "function") {
		return rs.driver.rename(rs.path, rd.path, vfsDefer(function (err, res) {
			if (!err) { self._notify(src, "rename"); self._notify(dest, "rename"); }
			callback(err, res);
		}));
	}
	this.copy(src, dest, function (err) {
		if (err) return callback(err);
		self.rm(src, function (err2) {
			if (err2) return callback(err2);
			self._notify(src, "rename");
			self._notify(dest, "rename");
			callback(null);
		});
	});
};
/** @param {string} path @param {VfsCallback<boolean>} cb */
OmniFS.prototype.exists = function (path, /** @type {VfsCallback<boolean>} */ cb) {
	var callback = typeof cb === "function" ? cb : function () {};
	this.stat(path, function (err) {
		if (!err) return callback(null, true);
		if (err && err.code === "ENOENT") return callback(null, false);
		callback(err);
	});
};

/** @param {string} path @param {VfsCallback<void>} cb */
OmniFS.prototype.mkdirp = function (path, /** @type {VfsCallback<any>} */ cb) {
	var self = this;
	var p = this.normalize(path);
	var callback = typeof cb === "function" ? cb : function () {};
	if (p === "/") return vfsDefer(callback)(null);
	this.stat(p, function (err, info) {
		if (!err) return info && info.type === "dir" ? callback(null) : callback(new VfsError("ENOTDIR", p));
		if (err.code !== "ENOENT") return callback(err);
		self.mkdirp(vfsParent(p), function (err2) {
			if (err2) return callback(err2);
			self.mkdir(p, function (err3) {
				if (!err3 || err3.code === "EEXIST") return callback(null);
				callback(err3);
			});
		});
	});
};

/** @param {string} src @param {string} dest @param {VfsCallback<void>} cb */
OmniFS.prototype.copy = function (src, dest, /** @type {VfsCallback<any>} */ cb) {
	var self = this;
	var source = this.normalize(src);
	var target = this.normalize(dest);
	var callback = typeof cb === "function" ? cb : function () {};
	this.stat(source, function (err, info) {
		if (err) return callback(err);
		if (!info) return callback(new VfsError("ENOENT", source));
		if (info.type === "dir") {
			self.mkdir(target, function (err2) {
				if (err2 && err2.code !== "EEXIST") return callback(err2);
				self.readdir(source, function (err3, names) {
					var i = 0;
					if (err3) return callback(err3);
					/** @returns {void} */
		function next() {
						if (i >= names.length) return callback(null);
						var name = names[i++];
						self.copy(vfsJoin(source, name), vfsJoin(target, name), function (err4) {
							if (err4) return callback(err4);
							next();
						});
					}
					next();
				});
			});
			return;
		}
		self.read(source, function (err2, data) {
			if (err2) return callback(err2);
			self.write(target, data, info.meta || {}, callback);
		});
	});
};

/** @param {string} src @param {string} dest @param {VfsCallback<void>} cb */
OmniFS.prototype.move = function (src, dest, /** @type {VfsCallback<any>} */ cb) {
	this.rename(src, dest, cb);
};

/** @param {string} path @param {VfsCallback<void>} cb */
OmniFS.prototype.rm = function (path, /** @type {VfsCallback<any>} */ cb) {
	var self = this;
	var p = this.normalize(path);
	var callback = typeof cb === "function" ? cb : function () {};
	this.stat(p, function (err, info) {
		if (err) return callback(err);
		if (!info || info.type !== "dir") return self.remove(p, callback);
		self.readdir(p, function (err2, names) {
			var i = 0;
			if (err2) return callback(err2);
			/**  */
			function next() {
				if (i >= names.length) return self.remove(p, callback);
				var name = names[i++];
				self.rm(vfsJoin(p, name), function (err3) {
					if (err3) return callback(err3);
					next();
				});
			}
			next();
		});
	});
};
