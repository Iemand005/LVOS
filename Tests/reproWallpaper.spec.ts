import { test, expect } from './VulpOSTester';

test.use({ headless: true, channel: 'chrome' });

test('registered wallpaper via settings', async ({ page, vulpOS }) => {
	await vulpOS.assertWindowManagerExists();
	page.on('console', m => { if (m.type() === 'error') console.log('CONSOLEERR', m.text()); });
	page.on('requestfailed', r => console.log('REQFAIL', r.url(), r.failure()?.errorText));

	await page.evaluate(() => {
		const wm = window.windowManager;
		const app = window.appManager.getApp('settings');
		const dialog = wm.launchApp(app);
		dialog.launch();
	});
	const frame = page.frameLocator('iframe[src*="settings.html"]');
	await expect(frame.locator('#root button')).toHaveCount(4);
	await frame.locator('#root button').nth(1).click();
	await frame.locator('#content select').selectOption('registered:colors');

	await page.waitForTimeout(3000);
	const info = await page.evaluate(() => {
		const w = document.getElementById('wallpaper');
		const f = document.getElementById('wallpaper-frame') as HTMLIFrameElement | null;
		const ws = w ? getComputedStyle(w) : null;
		const fs = f ? getComputedStyle(f) : null;
		const fcs = f ? { width: fs?.width, height: fs?.height, top: fs?.top, left: fs?.left, right: fs?.right, bottom: fs?.bottom, transform: fs?.transform, margin: fs?.margin } : null;
		let content = null;
		try { content = f?.contentDocument?.body?.innerHTML?.slice(0, 100) ?? null; } catch (e) { content = 'cross-origin'; }
		return {
			wallpaper: w ? { id: w.id, rect: w.getBoundingClientRect(), display: ws?.display, visibility: ws?.visibility, opacity: ws?.opacity, zIndex: ws?.zIndex, position: ws?.position } : null,
			frame: f ? { src: f.src, rect: f.getBoundingClientRect(), display: fs?.display, visibility: fs?.visibility, opacity: fs?.opacity, zIndex: fs?.zIndex, position: fs?.position, css: fcs } : null,
			content
		};
	});
	console.log('INFO', JSON.stringify(info));
});