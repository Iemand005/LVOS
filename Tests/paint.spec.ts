import { test, expect } from './VulpOSTester';

test.use({ headless: true, channel: 'chrome' });

test('Paint renders a yellow canvas using os.graphics.Graphics2D', async ({ page, vulpOS }) => {
	await vulpOS.assertWindowManagerExists();

	await page.evaluate(() => {
		window.windowManager.installApp('./Applications/Paint/paint.html', 'Paint', 'paint-test');
		const app = window.appManager.getApp('paint-test');
		if (!app) throw new Error('Paint app was not installed');
		const dialog = window.windowManager.launchApp(app);
		dialog.launch();
	});

	const frame = page.frameLocator('iframe[src*="paint.html"]');
	const canvas = frame.locator('#paint-canvas');
	await expect(canvas).toBeVisible();

	const pixel = await canvas.evaluate(element => {
		const target = element as HTMLCanvasElement;
		const ctx = target.getContext('2d');
		if (!ctx) return null;
		return Array.from(ctx.getImageData(10, 10, 1, 1).data);
	});

	expect(pixel).toEqual([255, 255, 0, 255]);
});
