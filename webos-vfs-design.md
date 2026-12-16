# Web OS: Virtual Filesystem Design

## 1. Goals

- Expose the operating system as `window.os`, with the filesystem API at `os.fs`.
- Make storage backends modular, so localStorage, IndexedDB, OPFS, ActiveX and others can be mounted.
- Store applications as JSON objects and launch them from file objects.
- Write classes as ES5 constructors with prototype methods.
- Use callbacks throughout, to support both synchronous and asynchronous backends and older browsers.

## 2. Architecture

Apps and the OS only talk to `os.fs`, and `os.fs` only talks to drivers.

```
apps / desktop / shell
        |
   os.openFile()       type handlers (app, text, image...)
        |
      os.fs             paths, mounts, errors, async guarantee
        |
  driver interface
   +----+--------+----------+--------+
 memory  localStorage  IndexedDB  OPFS  ActiveX
```

## 3. Driver interface

`FSDriver` is the base class. Each backend inherits from it and overrides what it supports. Every callback has the form `cb(err, result)`.

```javascript
function FSDriver() {}

FSDriver.prototype.init = function (cb) { cb(null); };
FSDriver.prototype.stat = function (path, cb) { cb({ code: 'ENOSYS', path: path }); };
FSDriver.prototype.readdir = function (path, cb) { cb({ code: 'ENOSYS', path: path }); };
FSDriver.prototype.read = function (path, cb) { cb({ code: 'ENOSYS', path: path }); };
FSDriver.prototype.write = function (path, data, meta, cb) { cb({ code: 'EROFS', path: path }); };
FSDriver.prototype.mkdir = function (path, cb) { cb({ code: 'EROFS', path: path }); };
FSDriver.prototype.remove = function (path, cb) { cb({ code: 'EROFS', path: path }); };
```

### File info

`stat` returns `{ type, kind, size, created, modified, meta }`. `type` is `file` or `dir`, and `kind` says what the file is (`app`, `text`, `image`).

`exists`, `mkdirp`, `copy`, `move` and recursive delete are built in `OmniFS` from the driver methods, so they are written only once.

## 4. VFS layer (`OmniFS`)

```javascript
function OmniFS() {
	this.mounts = {};
}

OmniFS.prototype.normalize = function (path) {
	var out = [];

	String(path).split('/').forEach(function (part) {
		if (part === '..') out.pop();
		else if (part !== '' && part !== '.') out.push(part);
	});

	return '/' + out.join('/');
};

OmniFS.prototype.parent = function (path) {
	return path.slice(0, path.lastIndexOf('/')) || '/';
};

/** Longest matching mount wins. The mount root is cut off. */
OmniFS.prototype.resolve = function (path) {
	var p = this.normalize(path), hops, at, mount, rest;

	for (hops = 0; hops < 16; hops++) {
		at = p;
		while (!this.mounts.hasOwnProperty(at)) {
			if (at === '/') return { err: { code: 'ENOENT', path: path } };
			at = this.parent(at);
		}

		mount = this.mounts[at];
		rest = at === '/' ? p : p.slice(at.length) || '/';
		if (mount.driver) return { driver: mount.driver, path: rest };

		p = this.normalize(mount.source + rest);
	}

	return { err: { code: 'ELOOP', path: path } };
};

/** Callbacks are always asynchronous. */
OmniFS.prototype.defer = function (cb) {
	return function (err, result) {
		setTimeout(function () { cb(err, result); }, 0);
	};
};

OmniFS.prototype.dispatch = function (method, path, args, cb) {
	var r = this.resolve(path), done = this.defer(cb);

	if (r.err) return done(r.err);

	r.driver[method].apply(r.driver, [r.path].concat(args, [done]));
};

OmniFS.prototype.stat = function (path, cb) {
	this.dispatch('stat', path, [], cb);
};

OmniFS.prototype.read = function (path, cb) {
	this.dispatch('read', path, [], cb);
};

OmniFS.prototype.write = function (path, data, meta, cb) {
	this.dispatch('write', path, [data, meta], cb);
};

OmniFS.prototype.mkdir = function (path, cb) {
	this.dispatch('mkdir', path, [], cb);
};

OmniFS.prototype.remove = function (path, cb) {
	if (this.mounts.hasOwnProperty(this.normalize(path))) {
		return this.defer(cb)({ code: 'EBUSY', path: path });
	}

	this.dispatch('remove', path, [], cb);
};

/** Also lists folders mounted directly inside this one. */
OmniFS.prototype.readdir = function (path, cb) {
	var self = this, p = this.normalize(path);

	this.dispatch('readdir', p, [], function (err, names) {
		var out, seen = {}, point, name;

		if (err) return cb(err);

		out = names.slice();
		out.forEach(function (n) { seen['$' + n] = true; });

		for (point in self.mounts) {
			if (!self.mounts.hasOwnProperty(point) || point === '/' || self.parent(point) !== p) continue;
			name = point.slice(point.lastIndexOf('/') + 1);
			if (!seen['$' + name]) out.push(name);
		}

		cb(null, out);
	});
};
```

### Rules

- **Always async.** Every mount behaves the same way.
- **Shared error codes.** `ENOENT`, `EEXIST`, `ENOTDIR`, `ENOTEMPTY`, `EROFS`, `ENOSPC`, `ENOSYS`, `EBUSY`, `ELOOP`, `EISDIR`, `EIO`.
- **Cross-mount moves.** Copy first, then delete the source only if the copy succeeded.
- **Watching.** `watch(path, fn)` lets the desktop refresh after writes.

## 5. Mounting

The mount table lives in memory and is rebuilt at boot. The driver never sees the mount root: `/apps/notes.app` reaches the `/apps` driver as `/notes.app`.

```javascript
/** Mount a filesystem on a folder. */
OmniFS.prototype.mount = function (point, driver, cb) {
	var self = this;

	driver.init(this.defer(function (err) {
		if (!err) self.mounts[self.normalize(point)] = { driver: driver };
		cb(err);
	}));
};

/** Mount a folder on a folder. */
OmniFS.prototype.bind = function (source, target, cb) {
	this.mounts[this.normalize(target)] = { source: this.normalize(source) };
	this.defer(cb)(null);
};
```

A folder mount rewrites the path on each access, and the hop limit stops circular mounts. The parent of a mount point should already exist.

## 6. ApplicationFS

A read-only driver that presents `os.am.apps` as a folder. It **caches nothing**.

```javascript
/** @param {Function} getApps returns the current app list */
function AppFS(getApps) {
	this.getApps = getApps;
}

AppFS.prototype = Object.create(FSDriver.prototype);
AppFS.prototype.constructor = AppFS;

/** Apps are keyed by id, so "/notes.app" is a direct lookup. */
AppFS.prototype.find = function (path) {
	var apps = this.getApps(), id = path.slice(1, -4);

	if (path !== '/' + id + '.app' || !apps.hasOwnProperty(id)) return null;

	return apps[id];
};

AppFS.prototype.stat = function (path, cb) {
	var app;

	if (path === '/') return cb(null, { type: 'dir', size: 0, meta: {} });

	app = this.find(path);
	if (!app) return cb({ code: 'ENOENT', path: path });

	cb(null, {
		type: 'file',
		kind: 'app',
		size: 0,
		meta: { title: app.title || app.id, hidden: !!app.hidden, icon: app.iconUrl }
	});
};

AppFS.prototype.readdir = function (path, cb) {
	var names = [];

	if (path !== '/') return cb({ code: this.find(path) ? 'ENOTDIR' : 'ENOENT', path: path });

	Object.keys(this.getApps()).forEach(function (id) {
		names.push(id + '.app');
	});

	cb(null, names);
};

AppFS.prototype.read = function (path, cb) {
	var app = this.find(path);

	if (!app) return cb({ code: 'ENOENT', path: path });

	cb(null, app);
};
```

`read` returns the live app object, including its `permissions`. Give untrusted apps a copy.

## 7. OS setup and launching

`window.appManager` must exist before `VulpOS` is created. `/apps` is ready once the mount callback runs.

```javascript
/** @param {Flags} flags */
function VulpOS(flags) {
	var self = this;

	this.wm = new WindowManager;
	this.fs = new OmniFS;
	this.am = window.appManager;
	this.flags = flags;
	this.Helpers = Helpers;
	/** @class */
	this.UIBuilder = UIBuilder;

	this.handlers = { app: this.launchApp };

	this.fs.mount('/apps', new AppFS(function () { return self.am.apps; }), function (err) {
		if (err && window.console) console.log(err);
	});
}

VulpOS.prototype.openerFor = function (kind) {
	var apps = this.am.apps;
	var id = Object.keys(apps).find(function (key) {
		return !!(apps[key].fileTypes || []).find(function (type) { return type === kind; });
	});

	return id === undefined ? null : apps[id];
};

VulpOS.prototype.openFile = function (path, args, cb) {
	var self = this;
	cb = cb || function () {};

	this.fs.stat(path, function (err, info) {
		var handler, app;

		if (err) return cb(err);

		handler = self.handlers[info.kind];
		if (!handler) {
			app = self.openerFor(info.kind);
			if (!app) return cb({ code: 'ENOHANDLER', path: path });
			self.am.open(app, { path: path });
			return cb(null, app);
		}

		self.fs.read(path, function (err, data) {
			if (err) return cb(err);
			handler.call(self, { path: path, info: info, data: data }, args, cb);
		});
	});
};

VulpOS.prototype.launchApp = function (file, args, cb) {
	try {
		this.am.open(file.data, args);
	} catch (e) {
		return cb(e);
	}

	cb(null, file.data);
};
```

`am.open` is a placeholder for your app manager's real launch method.

## 8. Application objects

Apps follow your `Application` interface. They are plain data, so they can be stored as JSON.

| Field | Used by the filesystem for |
|---|---|
| `id` | Filename in `/apps` (`<id>.app`) |
| `title` | Label in file viewers, falling back to `id` |
| `iconUrl` | Icon in file viewers |
| `hidden` | Lets viewers skip the entry |
| `fileTypes` | Choosing an app to open a file |

`src`, window options and `permissions` are left to the app manager and window manager. The design assumes `fileTypes` holds the same values as a file's `kind`.

## 9. Persistent config (`/config`)

`/config` is an IndexedDB mount for settings. Desktop icon positions are saved in `/config/desktop.json`.

Where Storage Buckets exist, it uses its own persistent bucket. Elsewhere it uses normal IndexedDB and asks for persistence for the whole site. The browser may refuse, and the user can still clear the data.

Each operation loads the whole store, which suits small config files only.

```javascript
/** @param {string} name */
function IDBFS(name) {
	this.name = name;
	this.db = null;
}

IDBFS.prototype = Object.create(FSDriver.prototype);
IDBFS.prototype.constructor = IDBFS;

IDBFS.prototype.init = function (cb) {
	var self = this;

	function fail() { cb({ code: 'EIO', path: '/' }); }

	function open(factory) {
		var request = factory.open(self.name, 1);
		request.onupgradeneeded = function () { request.result.createObjectStore('files'); };
		request.onsuccess = function () { self.db = request.result; cb(null); };
		request.onerror = fail;
	}

	if (navigator.storageBuckets) {
		navigator.storageBuckets.open(this.name, { persisted: true, durability: 'strict' })
			.then(function (bucket) { open(bucket.indexedDB); }, fail);
		return;
	}

	if (!window.indexedDB) return cb({ code: 'ENOSYS', path: '/' });
	if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
	open(window.indexedDB);
};

/** One transaction per operation. The callback runs after it commits. */
IDBFS.prototype.run = function (mode, path, work, cb) {
	var tx = this.db.transaction('files', mode), store = tx.objectStore('files');
	var files = { '/': { type: 'dir' } }, result = {};

	store.openCursor().onsuccess = function (event) {
		var cursor = event.target.result;
		if (!cursor) {
			result = work(files, store);
			return;
		}
		files[cursor.key] = cursor.value;
		cursor['continue']();
	};

	tx.oncomplete = function () {
		cb(result.code ? { code: result.code, path: path } : null, result.value);
	};
	tx.onabort = function () {
		var full = tx.error && tx.error.name === 'QuotaExceededError';
		cb({ code: full ? 'ENOSPC' : 'EIO', path: path });
	};
};

IDBFS.prototype.parentOf = OmniFS.prototype.parent;

IDBFS.prototype.stat = function (path, cb) {
	this.run('readonly', path, function (files) {
		var f = files[path];
		if (!f) return { code: 'ENOENT' };
		return { value: { type: f.type, kind: f.kind, size: 0, created: f.created, modified: f.modified, meta: f.meta || {} } };
	}, cb);
};

IDBFS.prototype.readdir = function (path, cb) {
	var self = this;

	this.run('readonly', path, function (files) {
		if (!files[path]) return { code: 'ENOENT' };
		if (files[path].type !== 'dir') return { code: 'ENOTDIR' };

		return {
			value: Object.keys(files).filter(function (key) {
				return key !== '/' && self.parentOf(key) === path;
			}).map(function (key) {
				return key.slice(key.lastIndexOf('/') + 1);
			})
		};
	}, cb);
};

IDBFS.prototype.read = function (path, cb) {
	this.run('readonly', path, function (files) {
		if (!files[path]) return { code: 'ENOENT' };
		if (files[path].type === 'dir') return { code: 'EISDIR' };
		return { value: files[path].data };
	}, cb);
};

IDBFS.prototype.write = function (path, data, meta, cb) {
	var self = this;

	this.run('readwrite', path, function (files, store) {
		var old = files[path], dir = files[self.parentOf(path)], now = Date.now();
		if (!dir) return { code: 'ENOENT' };
		if (dir.type !== 'dir') return { code: 'ENOTDIR' };
		if (old && old.type === 'dir') return { code: 'EISDIR' };

		store.put({
			type: 'file', kind: meta && meta.kind, meta: meta || {}, data: data,
			created: old ? old.created : now, modified: now
		}, path);
		return {};
	}, cb);
};

IDBFS.prototype.mkdir = function (path, cb) {
	var self = this;

	this.run('readwrite', path, function (files, store) {
		var dir = files[self.parentOf(path)], now = Date.now();
		if (files[path]) return { code: 'EEXIST' };
		if (!dir) return { code: 'ENOENT' };
		if (dir.type !== 'dir') return { code: 'ENOTDIR' };

		store.put({ type: 'dir', created: now, modified: now }, path);
		return {};
	}, cb);
};

IDBFS.prototype.remove = function (path, cb) {
	var self = this;

	this.run('readwrite', path, function (files, store) {
		if (path === '/') return { code: 'EBUSY' };
		if (!files[path]) return { code: 'ENOENT' };
		if (Object.keys(files).find(function (key) { return key !== '/' && self.parentOf(key) === path; })) {
			return { code: 'ENOTEMPTY' };
		}

		store['delete'](path);
		return {};
	}, cb);
};
```

### Desktop icon layout

The file holds `{ version: 1, icons: { appId: { x, y } } }`.

```javascript
VulpOS.prototype.mountConfig = function (cb) {
	this.fs.mount('/config', new IDBFS('vulpos-config'), cb);
};

VulpOS.prototype.loadIconLayout = function (cb) {
	this.fs.read('/config/desktop.json', function (err, data) {
		if (err && err.code === 'ENOENT') return cb(null, {});
		cb(err, data && data.icons);
	});
};

VulpOS.prototype.saveIconLayout = function (icons, cb) {
	this.fs.write('/config/desktop.json', { version: 1, icons: icons }, { kind: 'config' }, cb);
};
```

At boot, call `mountConfig`, then `loadIconLayout`, then draw the icons. Call `saveIconLayout` when a drag ends.

## 10. Old browser support

- `Array.prototype.forEach` and `find` are polyfilled. Add `Object.create` and `Object.keys` shims for browsers that lack it. Write the core in ES3/ES5 style, and avoid method names such as `delete`.
- Load a JSON polyfill for IE7 and below.
- Feature-detect each driver. ActiveX file access only works in trusted IE contexts such as HTA.
- Convert OPFS promises to callbacks, and keep that driver in a separate script that old browsers never load.

## 11. Build order

1. Path handling, mounts, the memory driver and ApplicationFS.
2. A test suite that runs against any driver.
3. localStorage driver, then IndexedDB.
4. `os.openFile`, handlers and a process table.
5. OPFS and ActiveX drivers.

## 12. Open questions

- What is the app manager's launch method, and what arguments does it take?
- Does `fileTypes` hold kinds, file extensions or MIME types?
- Is `OmniFS` new, or existing code that this design needs to fit?