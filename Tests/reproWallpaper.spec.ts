import { test, expect } from './VulpOSTester';

test.use({ headless: true, channel: 'chrome' });

test('ancestors after settings', async ({ page, vulpOS }) => {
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

	await page.waitForTimeout(3000);
	const info = await page.evaluate(() => {
		const f = document.getElementById('wallpaper-frame') as HTMLElement;
		const chain = [];
		let el: HTMLElement | null = f;
		while (el) {
			const cs = getComputedStyle(el);
			chain.push({ tag: el.tagName, id: el.id, className: el.className, transform: cs.transform, position: cs.position, rect: el.getBoundingClientRect() });
			el = el.parentElement;
		}
		// also check body classes and scroll
		return { bodyClass: document.body.className, scrollX: window.scrollX, scrollY: window.scrollY, chain };
	});
	console.log('INFO', JSON.stringify(info));
});