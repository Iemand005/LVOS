import { test } from './VulpOSTester';

test.use({ headless: true, channel: 'chrome' });

test('debug ctx new file', async ({ vulpOS }) => {
	const dialog = await vulpOS.installApp('files', 'Files', './Applications/Files/explorer.html');
	await vulpOS.launchWindow(dialog);
	await vulpOS.assertWindowOpen(dialog);
	const frame = vulpOS.page.frameLocator('iframe[src*="explorer.html"]');
	const f = vulpOS.page.frames().find(x => x.url().includes('explorer.html'))!;
	await vulpOS.page.waitForTimeout(1000);
	vulpOS.page.on('console', msg => console.log('PAGE:', msg.text()));

	// navigate to root
	await frame.locator('#address').fill('/');
	await frame.locator('#address').press('Enter');
	await vulpOS.page.waitForTimeout(1000);
	const before = await frame.locator('#file-count').textContent();
	console.log('BEFORE:', before);

	await frame.locator('#file-view').click({ button: 'right' });
	await vulpOS.page.waitForTimeout(500);
	const jsCount = await f.evaluate(() => document.querySelectorAll('.context-menu').length);
	console.log('JS .context-menu count:', jsCount);
	const openCount = await f.evaluate(() => document.querySelectorAll('.context-menu.open').length);
	console.log('JS .context-menu.open count:', openCount);
	const html = await frame.locator('body').innerHTML();
	console.log('BODY HAS CONTEXT-MENU:', html.includes('context-menu'));
	await frame.locator('.context-menu button').first().click();
	await vulpOS.page.waitForTimeout(1000);
	const after = await frame.locator('#file-count').textContent();
	console.log('AFTER:', after);
	const items = await frame.locator('#file-view .file-item').allTextContents();
	console.log('ITEMS:', JSON.stringify(items));
});