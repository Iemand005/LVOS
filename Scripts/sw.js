// lvos service worker
//
// Strategy
//  - Shell (HTML, bundles, manifests, icons): precached into a cache named after the build and
//    served cache-first. On Chrome 123+ the static routing API answers these straight from that
//    cache without even starting this worker. Other browsers go through the fetch handler below.
//  - Other same-origin static files (Assets, Applications, ...): stale-while-revalidate in an
//    unversioned runtime cache, so big files survive deploys and refresh in the background.
//  - Not handled: cross-origin, non-GET and Range requests (media seeking).
//  - Updates: the build step stamps BUILD_ID, so every build produces a different sw.js, which
//    installs a new worker with a fresh shell cache. The shell is never patched in place, so the
//    HTML and the bundles always come from the same build.
//  - Unstamped (BUILD_ID still starts with "__"): dev mode. The worker does no caching at all.

const BUILD_ID = '__BUILD_ID__';
const DEV = BUILD_ID.indexOf('__') === 0;

const STATIC_CACHE = 'lvos-static-' + BUILD_ID;
const RUNTIME_CACHE = 'lvos-runtime';

// If any of these fail, install fails and the previous worker stays in charge.
const REQUIRED = [
	'./',
	'./index.html', // drop if nothing ever navigates to /index.html, it duplicates './'
	'./mobile.html',
	'./manifest.json',
	'./desktop.dist.js',
	'./mobile.dist.js'
];

// A failure here does not block install.
const OPTIONAL = [
	'./manifest-mobile.json',
	'./icon-192.png',
	'./icon-512.png'
];

function isStaticAsset(url) {
	return /\/(Styles|Scripts|Assets|Applications)\//.test(url.pathname) ||
		/\.(css|js|mjs|json|png|jpe?g|gif|svg|webp|avif|ico|woff2?|ttf|otf|mp3|ogg|wav|mp4|webm)$/i.test(url.pathname);
}

// Static routing rules for the precached shell only. Paths come from the registration scope, so
// this also works when the app is deployed under a subpath. Anything not listed here (runtime
// assets, unknown navigations) is deliberately left to the fetch handler so it can cache it.
function escapePattern(path) {
	return path.replace(/[+*?(){}:\\]/g, '\\$&');
}

function buildRoutes() {
	return REQUIRED.concat(OPTIONAL).map(function (url) {
		var pathname = escapePattern(new URL(url, self.registration.scope).pathname);
		var condition = { requestMethod: 'get', urlPattern: pathname };
		if (/(\/|\.html)$/.test(pathname)) {
			condition.requestMode = 'navigate';
		}
		return { condition: condition, source: { cacheName: STATIC_CACHE } };
	});
}

async function precache() {
	var cache = await caches.open(STATIC_CACHE);
	// cache: 'reload' bypasses the HTTP cache so we never precache a stale copy
	var add = function (url) { return cache.add(new Request(url, { cache: 'reload' })); };
	await Promise.all(REQUIRED.map(add));
	await Promise.allSettled(OPTIONAL.map(add));
}

async function handleNavigation(request) {
	var cache = await caches.open(STATIC_CACHE);
	// ignoreSearch: /?source=pwa and similar still get the shell
	var cached = await cache.match(request, { ignoreSearch: true });
	if (cached) return cached;
	try {
		return await fetch(request);
	} catch (error) {
		return (await cache.match('./index.html')) || Response.error();
	}
}

async function handleAsset(event) {
	var request = event.request;

	// Precached shell files (reached here only when static routing is unavailable)
	var precached = await (await caches.open(STATIC_CACHE)).match(request);
	if (precached) return precached;

	var cache = await caches.open(RUNTIME_CACHE);
	var cached = await cache.match(request);
	var refresh = fetch(request).then(function (response) {
		// 200 only: Cache.put rejects partial (206) responses, and errors shouldn't be kept
		if (response.status === 200) {
			event.waitUntil(cache.put(request, response.clone()).catch(function () {}));
		}
		return response;
	});
	if (cached) {
		event.waitUntil(refresh.catch(function () {}));
		return cached;
	}
	return refresh;
}

self.addEventListener('install', function (event) {
	if (!DEV) {
		event.waitUntil(precache());
		// Must be called while the install event is dispatching, so it is not placed after an await
		if (typeof event.addRoutes === 'function') {
			try {
				event.waitUntil(event.addRoutes(buildRoutes()).catch(function (error) {
					console.warn('Static route registration failed:', error);
				}));
			} catch (error) {
				console.warn('Static route registration failed:', error);
			}
		}
	}
	self.skipWaiting();
});

self.addEventListener('activate', function (event) {
	event.waitUntil((async function () {
		// Earlier versions enabled navigation preload and the setting persists on the registration.
		// Answering navigations from cache would make every preload request wasted bandwidth.
		var preload = self.registration.navigationPreload;
		if (preload && typeof preload.disable === 'function') {
			try { await preload.disable(); } catch (error) {}
		}
		var keys = await caches.keys();
		await Promise.all(keys.filter(function (key) {
			return key.indexOf('lvos-') === 0 && key !== STATIC_CACHE && key !== RUNTIME_CACHE;
		}).map(function (key) {
			return caches.delete(key);
		}));
		await self.clients.claim();
	})());
});

self.addEventListener('fetch', function (event) {
	if (DEV) return;
	var request = event.request;
	if (request.method !== 'GET') return;
	if (request.cache === 'only-if-cached' && request.mode !== 'same-origin') return;
	var url = new URL(request.url);
	if (url.origin !== self.location.origin) return;
	if (request.mode === 'navigate') {
		event.respondWith(handleNavigation(request));
		return;
	}
	if (request.headers.has('range')) return;
	if (isStaticAsset(url)) {
		event.respondWith(handleAsset(event));
	}
});
