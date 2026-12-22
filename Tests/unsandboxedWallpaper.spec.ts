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

	const result = await page.evaluate(async () => {
		const am = (window as any).appManager;
		const app = am ? am.getApp('galaxy') : null;
		const url = app && (app.distSrc || app.src);
		try {
			const html = await (window as any).Helpers.fetchHtmlString(url);
			return { url, ok: true, length: html.length };
		} catch (e: any) {
			return { url, ok: false, error: String(e) };
		}
	});
	console.log('fetch result:', JSON.stringify(result));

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