import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'url';
import { resolve, join } from 'path';
import { readFileSync, existsSync, readdirSync, mkdtempSync, rmSync } from 'fs';
import { execFileSync } from 'child_process';
import { tmpdir } from 'os';

test.use({ headless: true, channel: 'chrome' });

// The default build makes index.html the unity page. These specs cover the
// normal multi-file page, so build that variant into a temporary folder.
let dist: string;
let indexUrl: string;
let mobileUrl: string;
const distPath = (...parts: string[]) => join(dist, ...parts);

test.beforeAll(() => {
	dist = mkdtempSync(join(tmpdir(), 'lvos-dist-'));
	execFileSync(process.execPath, [resolve('build.js'), '--no-unity', '--out=' + dist], {
		cwd: resolve('.'),
		stdio: 'pipe'
	});
	indexUrl = pathToFileURL(distPath('index.html')).href;
	mobileUrl = pathToFileURL(distPath('mobile.html')).href;
});

test.afterAll(() => {
	if (dist) rmSync(dist, { recursive: true, force: true });
});

/**
 * Boots the built Dist bundle straight from disk and checks that the scripts that
 * used to live in index.html are available: ScrollTabs and ElementPicker are part
 * of the bundle, while WebGraphics is compiled into deferred library bundles and
 * the screenshot tool is a deferred extension that uses `os.graphics`.
 */
test('dist bundle boots with all index.html-only scripts available', async ({ page }) => {
	const pageErrors: string[] = [];
	page.on('pageerror', (exception) => pageErrors.push(exception.message));

	await page.goto(indexUrl);

	await page.waitForFunction(() => Boolean((window as any).desktopManager), null, { timeout: 15000 })
		.catch(() => {});
	await page.waitForFunction(() => (window as any).os?.graphics?.ready === true, null, { timeout: 15000 })
		.catch(() => {});
	await page.waitForFunction(() => Boolean((window as any).windowManager?.getExtension?.('screen-shooter')), null, { timeout: 15000 })
		.catch(() => {});
	await page.waitForFunction(() => (window as any).os?.graphics?.screenshotReady === true, null, { timeout: 15000 })
		.catch(() => {});

	const names = [
		'windowManager',
		'desktopManager',
		'TabScroller',
		'Tab',
		'ScreenShooter',
		'CanvasMaker',
		'Graphics2D',
		'Graphics3D',
		'GraphicsBase',
		'ElementPicker',
	];

	// Class declarations are block-scoped (global lexical, not window props), so test
	// each name through eval() which resolves the shared global scope either way.
	const globals = await page.evaluate((names) => {
		const out: Record<string, string> = {};
		for (const name of names) out[name] = typeof (0, eval)(name);
		return out;
	}, names);

	expect(globals.windowManager, 'windowManager missing from bundle').not.toBe('undefined');
	expect(globals.desktopManager, 'desktopManager did not boot').not.toBe('undefined');
	expect(globals.TabScroller, 'TabScroller was not available').toBe('function');
	expect(globals.Tab, 'Tab was not available').toBe('function');
	expect(globals.ScreenShooter, 'ScreenShooter was not available').toBe('function');
	expect(globals.CanvasMaker, 'CanvasMaker was not available').toBe('function');
	expect(globals.Graphics2D, 'Graphics2D was not available').toBe('function');
	expect(globals.Graphics3D, 'Graphics3D was not available').toBe('function');
	expect(globals.GraphicsBase, 'GraphicsBase was not available').toBe('function');
	expect(globals.ElementPicker, 'ElementPicker was not available').toBe('function');

	const fatal = pageErrors.filter((message) =>
		/TabScroller|ScreenShooter|CanvasMaker|Graphics3D|ElementPicker|is not defined/.test(message)
	);
	expect(fatal, 'bundle threw for a script that should be embedded:\n' + fatal.join('\n')).toEqual([]);

	const api = await page.evaluate(() => {
		const graphics = (window as any).os.graphics;
		return {
			ready: graphics.ready,
			canvasReady: graphics.canvasReady,
			screenshotReady: graphics.screenshotReady,
			Graphics: typeof graphics.Graphics,
			Graphics2D: typeof graphics.Graphics2D,
			Graphics3D: typeof graphics.Graphics3D,
			CanvasMaker: typeof graphics.CanvasMaker,
			ScreenShooter: typeof graphics.ScreenShooter,
			screenShooterExtension: Boolean((window as any).windowManager.getExtension('screen-shooter')),
		};
	});

	expect(api.ready, 'os.graphics was not published').toBe(true);
	expect(api.canvasReady, 'CanvasMaker was not published').toBe(true);
	expect(api.screenshotReady, 'ScreenShooter was not published').toBe(true);
	expect(api.Graphics, 'os.graphics.Graphics missing').toBe('function');
	expect(api.Graphics2D, 'os.graphics.Graphics2D missing').toBe('function');
	expect(api.Graphics3D, 'os.graphics.Graphics3D missing').toBe('function');
	expect(api.CanvasMaker, 'os.graphics.CanvasMaker missing').toBe('function');
	expect(api.ScreenShooter, 'os.graphics.ScreenShooter missing').toBe('function');
	expect(api.screenShooterExtension, 'screen-shooter extension did not register').toBe(true);
});

test('the graphics libraries are compiled into separate deferred bundles', () => {
	const pageHtml = readFileSync(distPath('index.html'), 'utf8');
	const extension = readFileSync(distPath('Scripts/Extensions/ScreenShooter.js'), 'utf8');
	const graphics = distPath('Scripts/WebGraphics/graphics.dist.js');
	const htmlInCanvas = distPath('Scripts/WebGraphics/html-in-canvas.dist.js');
	const screenShooter = distPath('Scripts/WebGraphics/screen-shooter.dist.js');

	expect(existsSync(graphics), 'graphics bundle is missing from the dist folder').toBe(true);
	expect(existsSync(htmlInCanvas), 'html-in-canvas bundle is missing from the dist folder').toBe(true);
	expect(existsSync(screenShooter), 'screen-shooter bundle is missing from the dist folder').toBe(true);
	expect(pageHtml).toContain('<script src="./Scripts/WebGraphics/graphics.dist.js" defer></script>');
	expect(pageHtml).toContain('<script src="./Scripts/WebGraphics/html-in-canvas.dist.js" defer></script>');
	expect(pageHtml).toContain('<script src="./Scripts/Extensions/ScreenShooter.js" defer></script>');

	// The screenshot class is a library file requested by the extension, not a
	// script that the page loads on its own.
	expect(pageHtml).not.toContain('screen-shooter.dist.js');
	expect(extension).toContain('screen-shooter.dist.js');

	const graphicsCode = readFileSync(graphics, 'utf8');
	const canvasCode = readFileSync(htmlInCanvas, 'utf8');
	const shooterCode = readFileSync(screenShooter, 'utf8');
	expect(graphicsCode).toContain('GraphicsBase');
	expect(graphicsCode).toContain('Graphics2D');
	expect(graphicsCode).toContain('Graphics3D');
	expect(canvasCode).toContain('CanvasMaker');
	expect(shooterCode).toContain('class ScreenShooter');
	expect(graphicsCode + canvasCode).not.toContain('class ScreenShooter');
	expect(extension).not.toContain('class ScreenShooter');
});

/**
 * The extensions are never baked into a bundle. The dist folder holds them as
 * files of their own that the page loads (deferred), so an extension can be
 * added, changed or left out without rebuilding the bundle.
 */
test('the dist loads the extensions as separate deferred scripts', async ({ page }) => {
	const bundle = readFileSync(distPath('desktop.dist.js'), 'utf8');
	const pageHtml = readFileSync(distPath('index.html'), 'utf8');

	// The extension is shipped as a file of its own.
	expect(existsSync(distPath('Scripts/Extensions/Mica.js')), 'the Mica extension is missing from the dist folder').toBe(true);

	// And the page loads it separately, deferred, after the bundle.
	expect(pageHtml, 'the page should load the extension as a deferred script').toContain(
		'<script src="./Scripts/Extensions/Mica.js" defer></script>'
	);

	// The bundle holds the framework, not the extension.
	expect(bundle, 'the bundle must not hold an extension implementation').not.toContain('MICA_WINDOW_CLASS');
	expect(bundle, 'the bundle must not hold an extension implementation').not.toContain('registerExtension(micaExtension');

	// The extension registers itself with the window manager when it loads.
	const pageErrors: string[] = [];
	page.on('pageerror', (exception) => pageErrors.push(exception.message));

	await page.goto(indexUrl);

	await page.waitForFunction(() => Boolean((window as any).windowManager), null, { timeout: 15000 })
		.catch(() => {});

	const extensions = await page.evaluate(() => {
		const wm = (window as any).windowManager;
		return wm.extensions.map((extension: any) => ({ id: extension.id, enabled: extension.enabled }));
	});

	expect(extensions.some((extension: any) => extension.id === 'mica'), 'the Mica extension did not register itself').toBe(true);
	expect(pageErrors, 'the page threw:\n' + pageErrors.join('\n')).toEqual([]);
});

/**
 * The type declarations are only needed to type check the sources. The dist
 * folder runs in a browser, so it should not carry them.
 */
test('the screenshot extension installs the Shift+S picker', async ({ page }) => {
	await page.goto(indexUrl);
	await page.waitForFunction(() => (window as any).os?.graphics?.ready === true, null, { timeout: 15000 });
	await page.waitForFunction(() => Boolean((window as any).windowManager?.getExtension?.('screen-shooter')), null, { timeout: 15000 });
	await page.waitForFunction(() => (window as any).os?.graphics?.screenshotReady === true, null, { timeout: 15000 });

	await page.keyboard.press('Shift+S');
	await page.waitForFunction(() => document.body.classList.contains('picking'), null, { timeout: 5000 });

	await page.keyboard.press('Escape');
	await page.waitForFunction(() => !document.body.classList.contains('picking'), null, { timeout: 5000 });
});

test('the dist folder holds no type declarations', () => {
	/** @param {string} folder */
	const typeDeclarations = (folder: string): string[] => {
		if (!existsSync(folder)) return [];
		const found: string[] = [];
		for (const entry of readdirSync(folder, { withFileTypes: true })) {
			const path = join(folder, entry.name);
			if (entry.isDirectory()) {
				found.push(...typeDeclarations(path));
			} else if (entry.name.endsWith('.d.ts')) {
				found.push(path);
			}
		}
		return found;
	};

	const found = typeDeclarations(resolve('Dist/Scripts'))
		.concat(typeDeclarations(resolve('Dist/Styles')));

	expect(found, 'the dist folder holds type declarations:\n' + found.join('\n')).toEqual([]);
});

test('mobile bundle boots without errors', async ({ page }) => {
	const pageErrors: string[] = [];
	page.on('pageerror', (exception) => pageErrors.push(exception.message));

	await page.goto(mobileUrl);

	await page.waitForFunction(() => typeof (0, eval)('appManager') !== 'undefined', null, { timeout: 15000 })
		.catch(() => {});

	const globals = await page.evaluate(() => ({
		appManager: typeof (0, eval)('appManager'),
		Launchpad: typeof (0, eval)('Launchpad'),
		launchpad: typeof (0, eval)('launchpad'),
	}));

	expect(globals.appManager, 'appManager missing from mobile bundle').toBe('object');
	expect(globals.Launchpad, 'Launchpad missing from mobile bundle').toBe('function');
	expect(globals.launchpad, 'launchpad was not initialized').not.toBe('undefined');
	expect(pageErrors, 'mobile bundle threw:\n' + pageErrors.join('\n')).toEqual([]);
});
