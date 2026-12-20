import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'url';
import { resolve, join } from 'path';
import { readFileSync, existsSync, mkdtempSync, rmSync } from 'fs';
import { execFileSync } from 'child_process';
import { tmpdir } from 'os';

test.use({ headless: true, channel: 'chrome' });

let dist: string;
let indexUrl: string;
const distPath = (...parts: string[]) => join(dist, ...parts);

test.beforeAll(() => {
	dist = mkdtempSync(join(tmpdir(), 'lvos-modern-'));
	execFileSync(process.execPath, [resolve('build.js'), '--modern', '--no-unity', '--no-minify', '--out=' + dist], {
		cwd: resolve('.'),
		stdio: 'pipe'
	});
	indexUrl = pathToFileURL(distPath('index.html')).href;
});

test.afterAll(() => {
	if (dist) rmSync(dist, { recursive: true, force: true });
});

test('modern bundle boots from the static Dist folder', async ({ page }) => {
	const pageErrors: string[] = [];
	page.on('pageerror', (exception) => { pageErrors.push(exception.message); console.log('PAGEERROR', exception.stack || exception.message); });
	page.on('console', (message) => { if (message.type() === 'error') console.log('CONSOLE', message.text()); });

	await page.goto(indexUrl);
	await page.waitForFunction(() => Boolean((window as any).windowManager && (window as any).desktopManager));

	const globals = await page.evaluate(() => {
		const names = ['windowManager', 'desktopManager', 'WindowManager', 'DesktopManager', 'Dialog', 'TabScroller'];
		const out: Record<string, string> = {};
		for (const name of names) out[name] = typeof (0, eval)(name);
		return out;
	});

	expect(globals.windowManager).not.toBe('undefined');
	expect(globals.desktopManager).not.toBe('undefined');
	expect(globals.WindowManager).toBe('function');
	expect(globals.DesktopManager).toBe('function');
	expect(globals.Dialog).toBe('function');
	expect(globals.TabScroller).toBe('function');
	expect(pageErrors.filter((message) => /is not defined|Cannot access/.test(message))).toEqual([]);
});

test('modern output contains ES6 code in the bundle and copied scripts', () => {
	const bundle = readFileSync(distPath('desktop.dist.js'), 'utf8');
	const extension = readFileSync(distPath('Scripts/Extensions/ScreenShooter.js'), 'utf8');
	const animation = readFileSync(distPath('Scripts/Animation.js'), 'utf8');

	expect(bundle).toContain('class WindowManager');
	expect(bundle).toContain('=>');
	expect(bundle).toContain('`');
	expect(bundle).not.toContain('"use strict"');
	expect(extension + animation).toMatch(/=>|class|const |let /);
});

test('modern Dist folder is a complete static page', () => {
	const html = readFileSync(distPath('index.html'), 'utf8');
	const scripts = [
		'desktop.dist.js',
		'Scripts/Extensions/ScreenShooter.js',
		'Scripts/WebGraphics/graphics.dist.js',
		'Scripts/WebGraphics/html-in-canvas.dist.js'
	];
	for (const script of scripts) {
		expect(existsSync(distPath(script)), script + ' missing').toBe(true);
		expect(html, script + ' not referenced').toContain(script);
	}
	expect(existsSync(distPath('Styles'))).toBe(true);
	expect(existsSync(distPath('Applications'))).toBe(true);
	expect(existsSync(distPath('manifest.json'))).toBe(true);
	expect(existsSync(distPath('sw.js'))).toBe(true);
});
