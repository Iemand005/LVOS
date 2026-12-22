import { test, expect } from './VulpOSTester';

test.use({ headless: true, channel: 'chrome' });

async function booted(page: import('@playwright/test').Page) {
	await page.waitForFunction(() => {
		const os = (window as any).os;
		return Boolean(os && os._layoutReady);
	}, null, { timeout: 20000 });
}

test('galaxy wallpaper receives audio data', async ({ vulpOS }) => {
	const page = vulpOS.page;
	await booted(page);

	await page.evaluate(() => {
		const dm = (window as any).desktopManager;
		if (dm && typeof dm.applyRegisteredWallpaper === 'function') dm.applyRegisteredWallpaper('galaxy');
	});

	await page.waitForTimeout(5000);

	await page.evaluate(() => {
		(window as any).os.pushAudioVisualizerData({
			frequencyBins: new Uint8Array(256).fill(200),
			timeDomain: new Uint8Array(256).fill(128),
			binCount: 256,
			timestamp: Date.now(),
		});
	});

	await page.waitForTimeout(2000);

	const frame = page.frames().find((f) => f.url().includes('GalaxyWallpaper'));
	expect(frame).toBeTruthy();
	const state = await frame!.evaluate(() => {
		const g = (window as any).galaxy;
		return { hasAudioData: !!(g && g.audioData), audioSmooth: g ? g.audioSmooth : 0 };
	});
	expect(state.hasAudioData).toBeTruthy();
	expect(state.audioSmooth).toBeGreaterThan(0);
});