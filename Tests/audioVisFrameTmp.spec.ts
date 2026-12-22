import { test, expect } from './VulpOSTester';

test.use({ headless: true, channel: 'chrome' });

test('iframe app receives audio visualizer data', async ({ page, vulpOS }) => {
	await vulpOS.assertWindowManagerExists();
	await page.evaluate(() => {
		const wm = window.windowManager;
		const app = window.appManager.getApp('settings');
		const dialog = wm.launchApp(app);
		dialog.launch();
	});
	await page.waitForTimeout(1500);
	const iframe = page.frames().find(f => f.url().includes('settings.html'));
	if (!iframe) throw new Error('no iframe');
	await iframe.evaluate(() => {
		(window as any).__avResult = null;
		(window as any).Loader.onVulpOS((os: any) => {
			(window as any).__unsub = os.registerAudioVisualizer((d: any) => { (window as any).__avResult = d.binCount; });
		});
	});
	await page.waitForTimeout(1000);
	await page.evaluate(() => {
		(window as any).os.pushAudioVisualizerData({ frequencyBins: new Uint8Array([1]), binCount: 9, timestamp: 3 });
	});
	await page.waitForTimeout(300);
	const val = await iframe.evaluate(() => (window as any).__avResult);
	expect(val).toBe(9);
});
