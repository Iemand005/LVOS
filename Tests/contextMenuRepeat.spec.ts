import { test, expect } from './VulpOSTester';

test.use({ headless: true, channel: 'chrome' });

test('context menu can be opened repeatedly', async ({ vulpOS }) => {
	const page = vulpOS.page;
	// open once
	await page.click('#desktop-folder', { button: 'right' });
	await expect(page.locator('.context-menu.open')).toBeVisible();
	// close
	await page.mouse.click(10, 10);
	await expect(page.locator('.context-menu.open')).toHaveCount(0);

	// open again
	await page.click('#desktop-folder', { button: 'right' });
	await expect(page.locator('.context-menu.open')).toBeVisible();
});