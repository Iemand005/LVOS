import { test, expect } from './VulpOSTester';

test.use({ headless: true, channel: 'chrome' });

async function booted(page: import('@playwright/test').Page) {
	await page.waitForFunction(() => {
		const os = (window as any).os;
		return Boolean(os && os._layoutReady);
	}, null, { timeout: 20000 });
}

test('galaxy wallpaper uses shadow dom', async ({ vulpOS }) => {
	const page = vulpOS.page;
	await booted(page);

	await page.evaluate(() => (window as any).desktopManager.applyRegisteredWallpaper('galaxy'));
	await page.waitForTimeout(6000);

	const info = await page.evaluate(() => {
		const wallpaper = (window as any).DesktopManager.getWallpaper();
		const root = wallpaper && wallpaper.shadowRoot;
		return {
			hasShadow: !!root,
			styleCount: root ? root.querySelectorAll('style, link[rel="stylesheet"]').length : 0,
			scriptCount: root ? root.querySelectorAll('script').length : 0,
			childCount: root ? root.childElementCount : 0,
		};
	});
	console.log('info:', JSON.stringify(info));
	expect(info.hasShadow).toBe(true);
	expect(info.childCount).toBeGreaterThan(0);
});