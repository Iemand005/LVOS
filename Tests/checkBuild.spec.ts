import { test } from '@playwright/test';

test.use({ headless: true, channel: 'chrome' });

test('check build', async ({ page }) => {
	await page.goto('file:///C:/Users/Lasse/Documents/Projects/VulpOS/Dist/index.html');
	await page.waitForTimeout(10000);
	const info = await page.evaluate(() => {
		const folder = document.getElementById('desktop-folder');
		const r = folder ? folder.getBoundingClientRect() : null;
		const el = document.elementFromPoint(window.innerWidth/2, window.innerHeight/2);
		return { folderRect: r, topElement: el ? el.tagName + (el.id ? '#'+el.id : '') : null };
	});
	console.log('INFO:', JSON.stringify(info));
});