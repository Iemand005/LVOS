import { test, expect } from './VulpOSTester';

test.use({ headless: true, channel: 'chrome' });

async function booted(page: import('@playwright/test').Page) {
	await page.waitForFunction(() => {
		const os = (window as any).os;
		return Boolean(os && os._layoutReady);
	}, null, { timeout: 20000 });
}

test('os audio visualizer registration receives pushed packets', async ({ vulpOS }) => {
	const page = vulpOS.page;
	await booted(page);

	const received = await page.evaluate(async () => {
		return await new Promise((resolve) => {
			const os = (window as any).os;
			const cb = (data: any) => resolve({ hasFreq: !!(data && data.frequencyBins), binCount: data && data.binCount });
			os.registerAudioVisualizer(cb);
			os.pushAudioVisualizerData({ frequencyBins: new Uint8Array(512), timeDomain: new Uint8Array(512), binCount: 512, timestamp: Date.now() });
		});
	});

	expect((received as any).hasFreq).toBeTruthy();
	expect((received as any).binCount).toBe(512);
});