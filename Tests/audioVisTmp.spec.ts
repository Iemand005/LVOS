import { test, expect } from './VulpOSTester';

test.use({ headless: true, channel: 'chrome' });

test('audio visualizer registration receives pushed data', async ({ page, vulpOS }) => {
	await vulpOS.assertWindowManagerExists();
	const received = await page.evaluate(() => {
		return new Promise((resolve) => {
			const os = (window as any).os;
			let done = false;
			const unsub = os.registerAudioVisualizer((data: any) => {
				if (!done) { done = true; resolve({ binCount: data.binCount, hasBins: !!data.frequencyBins }); unsub(); }
			});
			os.pushAudioVisualizerData({ frequencyBins: new Uint8Array([1,2,3]), binCount: 3, timestamp: 1 });
		});
	});
	expect((received as any).binCount).toBe(3);
	expect((received as any).hasBins).toBe(true);
});
