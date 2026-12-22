import { test, expect } from './VulpOSTester';

test.use({ headless: true, channel: 'chrome' });

test('registered wallpaper via settings', async ({ page, vulpOS }) => {
	await vulpOS.assertWindowManagerExists();
	page.on('console', m => { if (m.type() === 'error') console.log('CONSOLEERR', m.text()); });
	page.on('requestfailed', r => console.log('REQFAIL', r.url(), r.failure()?.errorText));
	page.on('pageerror', e => console.log('PAGEERROR', e.message));

	// open settings app
	await page.evaluate(() => {
		const wm = window.windowManager;
		const app = window.appManager.getApp('settings');
		const dialog = wm.launchApp(app);
		dialog.launch();
	});
	const frame = page.frameLocator('iframe[src*="settings.html"]');
	await expect(frame.locator('#root button')).toHaveCount(4);
	await frame.locator('#root button').nth(1).click();

	const registered = 'registered:colors';
	console.log('registered option', registered);
	await frame.locator('#content select').selectOption(registered);

	await page.waitForTimeout(3000);
	const after = await page.evaluate(() => {
		const f = document.getElementById('wallpaper-frame') as HTMLIFrameElement | null;
		return { src: f ? f.src : null, exists: !!f };
	});
	console.log('after', JSON.stringify(after));
	expect(after.src).toContain(registered.slice('registered:'.length) === 'colors' ? 'FrostedColours' : 'Galaxy');
});