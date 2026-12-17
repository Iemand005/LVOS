import { test, expect } from './VulpOSTester';

test.use({ headless: true, channel: 'chrome' });

test('debug ctx new file', async ({ vulpOS }) => {
	const dialog = await vulpOS.installApp('files', 'Files', './Applications/Files/explorer.html');
	await vulpOS.launchWindow(dialog);
	await vulpOS.assertWindowOpen(dialog);
	const frame = vulpOS.page.frameLocator('iframe[src*="explorer.html"]');
	await vulpOS.page.waitForTimeout(1000);

	const parentCM = await vulpOS.page.evaluate(() => typeof (window as any).os?.ContextMenu);
	console.log('PARENT OS ContextMenu type:', parentCM);
	const same = await vulpOS.page.evaluate(() => {
		const f = document.querySelector('iframe[src*="explorer.html"]') as HTMLIFrameElement;
		return f && f.contentWindow ? (f.contentWindow as any).os === window.os : 'no';
	});
	console.log('SAME OS REF:', same);
	const f = vulpOS.page.frames().find(x => x.url().includes('explorer.html'))!;
	const hasCM = await f.evaluate(() => typeof (window as any).os?.ContextMenu);
	console.log('FRAME OS ContextMenu type:', hasCM);

	// navigate to root
	await frame.locator('#address').fill('/');
	await frame.locator('#address').press('Enter');
	await vulpOS.page.waitForTimeout(1000);
	const before = await frame.locator('#file-count').textContent();
	console.log('BEFORE:', before);

	await frame.locator('#file-view').click({ button: 'right' });
	await vulpOS.page.waitForTimeout(500);
	const menuVisible = await frame.locator('.context-menu.open').count();
	console.log('MENU OPEN:', menuVisible);
	await frame.locator('.context-menu button').first().click();
	await vulpOS.page.waitForTimeout(1000);
	const after = await frame.locator('#file-count').textContent();
	console.log('AFTER:', after);
	const items = await frame.locator('#file-view .file-item').allTextContents();
	console.log('ITEMS:', JSON.stringify(items));
});