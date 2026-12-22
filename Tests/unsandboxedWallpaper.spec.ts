import { test, expect } from './VulpOSTester';

test.use({ headless: true, channel: 'chrome' });

async function booted(page: import('@playwright/test').Page) {
	await page.waitForFunction(() => {
		const os = (window as any).os;
		return Boolean(os && os._layoutReady);
	}, null, { timeout: 20000 });
}

test('galaxy wallpaper loads unsandboxed into DOM', async ({ vulpOS }) => {
	const page = vulpOS.page;
	await booted(page);

	await page.evaluate(() => (window as any).desktopManager.applyRegisteredWallpaper('galaxy'));

	await page.waitForTimeout(5000);

	const hasIframe = await page.evaluate(() => {
		const wallpaper = (window as any).DesktopManager.getWallpaper();
		return !!wallpaper && !!wallpaper.querySelector('iframe');
	});
	const htmlLength = await page.evaluate(() => {
		const wallpaper = (window as any).DesktopManager.getWallpaper();
		return wallpaper ? wallpaper.innerHTML.length : 0;
	});

	console.log('hasIframe:', hasIframe, 'htmlLength:', htmlLength);
	expect(hasIframe).toBe(false);
	expect(htmlLength).toBeGreaterThan(0);
});