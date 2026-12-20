import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'url';
import { resolve, join } from 'path';
import { readFileSync, existsSync, mkdtempSync, rmSync } from 'fs';
import { execFileSync } from 'child_process';
import { tmpdir } from 'os';

test.use({ headless: true, channel: 'chrome' });

let dist: string;
let distUrl: string;
let devUrl: string;
const distPath = (...parts: string[]) => join(dist, ...parts);

test.beforeAll(() => {
	dist = mkdtempSync(join(tmpdir(), 'lvos-modern-'));
	execFileSync(process.execPath, [resolve('build.js'), '--modern', '--no-unity', '--out=' + dist], {
		cwd: resolve('.'),
		stdio: 'pipe'
	});
	// --out=DIR with --modern builds one variant; build both explicitly.
	rmSync(dist, { recursive: true, force: true });
	execFileSync(process.execPath, [resolve('build.js'), '--modern', '--no-unity', '--no-minify', '--out=' + join(dist, 'dev')], {
		cwd: resolve('.'),
		stdio: 'pipe'
	});
	execFileSync(process.execPath, [resolve('build.js'), '--modern', '--no-unity', '--out=' + join(dist, 'dist')], {
		cwd: resolve('.'),
		stdio: 'pipe'
	});
	devUrl = pathToFileURL(distPath('dev/index.html')).href;
	distUrl = pathToFileURL(distPath('dist/index.html')).href;
});

test.afterAll(() => {
	if (dist) rmSync(dist, { recursive: true, force: true });
});

test('modern dev build is readable ES6 and keeps source HTML/script layout', async ({ page }) => {
	const pageErrors: string[] = [];
	page.on('pageerror', (exception) => pageErrors.push(exception.stack || exception.message));

	await page.goto(devUrl);
	await page.waitForFunction(() => Boolean((window as any).windowManager && (window as any).desktopManager), null, { timeout: 15000 });

	const wm = readFileSync(distPath('dev/Scripts/WindowManager.js'), 'utf8');
	const html = readFileSync(distPath('dev/index.html'), 'utf8');
	expect(wm).toContain('=>');
	expect(wm).not.toContain('"use strict"');
	expect(wm).not.toMatch(/\bclass WindowManager\b/); // class transform is unsafe for this globals-based load order
	expect(html).toContain('Scripts/WindowManager.js'); // source HTML kept as-is
	expect(existsSync(distPath('dev/desktop.dist.js'))).toBe(false);
	expect(pageErrors.filter((m) => /is not defined|Cannot access|redeclaration/.test(m))).toEqual([]);
});

test('modern dist build is minified/bundled and boots as a static page', async ({ page }) => {
	const pageErrors: string[] = [];
	page.on('pageerror', (exception) => pageErrors.push(exception.stack || exception.message));

	await page.goto(distUrl);
	await page.waitForFunction(() => Boolean((window as any).windowManager && (window as any).desktopManager), null, { timeout: 15000 });

	const bundle = readFileSync(distPath('dist/desktop.dist.js'), 'utf8');
	const html = readFileSync(distPath('dist/index.html'), 'utf8');
	expect(bundle).toContain('=>');
	expect(bundle.length).toBeLessThan(260000); // minified
	expect(html).toContain('desktop.dist.js');
	expect(existsSync(distPath('dist/Styles'))).toBe(true);
	expect(existsSync(distPath('dist/Applications'))).toBe(true);
	expect(existsSync(distPath('dist/sw.js'))).toBe(true);
	expect(pageErrors.filter((m) => /is not defined|Cannot access|redeclaration/.test(m))).toEqual([]);
});
