import { test } from './VulpOSTester';
test.use({ headless: true, channel: 'chrome' });
async function booted(page: any) { await page.waitForFunction(() => (window as any).os && (window as any).os._layoutReady, null, { timeout: 20000 }); }
test('dbg', async ({ vulpOS }) => {
	const page = vulpOS.page;
	page.on('console', (m: any) => console.log('PC:', m.type(), m.text()));
	await booted(page);
	await page.evaluate(() => (window as any).desktopManager.applyRegisteredWallpaper('galaxy'));
	await page.waitForTimeout(2000);
	// open music app to generate audio push
	const frame = page.frames().find((f: any) => f.url().includes('GalaxyWallpaper'));
	if (frame) {
		await page.evaluate(() => (window as any).os.pushAudioVisualizerData({ frequencyBins: new Uint8Array(8), timeDomain: new Uint8Array(8), binCount: 8, timestamp: Date.now(), color: { r: 255, g: 0, b: 0 } }));
		await page.waitForTimeout(500);
		const c1 = await frame.evaluate(() => (window as any).galaxy ? (window as any).galaxy.auraColor : null);
		console.log('COLOR1', JSON.stringify(c1));
		await page.evaluate(() => (window as any).os.pushAudioVisualizerData({ frequencyBins: new Uint8Array(8), timeDomain: new Uint8Array(8), binCount: 8, timestamp: Date.now(), color: { r: 0, g: 0, b: 255 } }));
		await page.waitForTimeout(500);
		const c2 = await frame.evaluate(() => (window as any).galaxy ? (window as any).galaxy.auraColor : null);
		console.log('COLOR2', JSON.stringify(c2));
	}
});