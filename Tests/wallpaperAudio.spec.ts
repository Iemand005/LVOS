import { test, expect } from './VulpOSTester';

test.use({ headless: true, channel: 'chrome' });

async function booted(page: import('@playwright/test').Page) {
	await page.waitForFunction(() => {
		const os = (window as any).os;
		return Boolean(os && os._layoutReady);
	}, null, { timeout: 20000 });
}

test('galaxy wallpaper logs when it receives audio data', async ({ vulpOS }) => {
	const page = vulpOS.page;
	const logs: string[] = [];
	page.on('console', (m) => { logs.push(m.text()); });

	await booted(page);

	await page.evaluate(() => {
		const dm = (window as any).desktopManager;
		if (dm && typeof dm.applyRegisteredWallpaper === 'function') dm.applyRegisteredWallpaper('galaxy');
	});

	// Wait for the galaxy iframe to load and register with the OS.
	await page.waitForTimeout(5000);

	await page.evaluate(() => {
		(window as any).os.pushAudioVisualizerData({
			frequencyBins: new Uint8Array([1, 2, 3]),
			timeDomain: new Uint8Array([4, 5, 6]),
			binCount: 3,
			timestamp: Date.now(),
		});
	});

	await page.waitForTimeout(2000);
	expect(logs.some((l) => /GalaxyWallpaper received audio data/i.test(l))).toBeTruthy();
});