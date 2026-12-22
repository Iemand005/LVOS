import { test, expect } from './VulpOSTester';

test.use({ headless: true, channel: 'chrome' });

test('main wallpaper after settings', async ({ page, vulpOS }) => {
	await vulpOS.assertWindowManagerExists();
	page.on('console', m => { if (m.type() === 'error') console.log('CONSOLEERR', m.text()); });

	await page.evaluate(() => {
		const wm = window.windowManager;
		const app = window.appManager.getApp('settings');
		const dialog = wm.launchApp(app);
		dialog.launch();
	});
	const frame = page.frameLocator('iframe[src*="settings.html"]');
	await expect(frame.locator('#root button')).toHaveCount(4);
	await frame.locator('#root button').nth(1).click();
	await frame.locator('#content select').selectOption('registered:galaxy');

	await page.waitForTimeout(4000);
	const info = await page.evaluate(() => {
		const w = document.querySelectorAll('#wallpaper')[0];
		const f = w.querySelector('iframe') as HTMLIFrameElement | null;
		let content = null;
		try { content = f?.contentDocument?.body?.innerHTML?.slice(0, 80) ?? null; } catch (e) { content = 'cross-origin/err'; }
		return { src: f?.src, content };
	});
	console.log('MAIN', JSON.stringify(info));
});