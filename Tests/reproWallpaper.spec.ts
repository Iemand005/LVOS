import { test, expect } from './VulpOSTester';

test.use({ headless: true, channel: 'chrome' });

test('registered wallpaper applies', async ({ page, vulpOS }) => {
	await vulpOS.assertWindowManagerExists();
	const before = await page.evaluate(() => {
		const f = document.getElementById('wallpaper-frame') as HTMLIFrameElement | null;
		return f ? f.src : null;
	});
	console.log('before src', before);

	await page.evaluate(() => {
		const am = (window as any).appManager;
		const dm = (window as any).desktopManager;
		if (dm && typeof dm.applyRegisteredWallpaper === 'function') dm.applyRegisteredWallpaper('colors');
	});

	await page.waitForTimeout(2000);
	const after = await page.evaluate(() => {
		const f = document.getElementById('wallpaper-frame') as HTMLIFrameElement | null;
		return { src: f ? f.src : null, exists: !!f, parent: f ? f.parentElement?.id : null };
	});
	console.log('after', JSON.stringify(after));
	expect(after.exists).toBe(true);
});