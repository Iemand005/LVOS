import { test, expect } from './VulpOSTester';
test.use({ headless: true, channel: 'chrome' });
test('monaco reopen', async ({ vulpOS }) => {
	await vulpOS.page.evaluate(() => {
		(window as any).os.fs.write('/home/Desktop/first.txt', 'FIRST CONTENT', {}, () => {});
		(window as any).os.fs.write('/home/Desktop/second.txt', 'SECOND CONTENT', {}, () => {});
	});
	await vulpOS.page.evaluate(() => (window as any).os.open('/home/Desktop/first.txt'));
	const dialog = await vulpOS.getWindow('monaco');
	await vulpOS.launchWindow(dialog);
	await vulpOS.assertWindowOpen(dialog);
	await vulpOS.page.waitForFunction(() => {
		const frame = (window as any).windowManager.windows.monaco.frame;
		const ed = frame && frame.contentWindow && (frame.contentWindow as any).monacoEditor;
		return !!ed && ed.getValue().includes('FIRST CONTENT');
	}, null, { timeout: 15000 });

	// close
	await vulpOS.closeWindow(dialog);
	await vulpOS.page.waitForTimeout(500);

	// open second
	await vulpOS.page.evaluate(() => (window as any).os.open('/home/Desktop/second.txt'));
	await vulpOS.launchWindow(dialog);
	await vulpOS.assertWindowOpen(dialog);

	await vulpOS.page.waitForFunction(() => {
		const frame = (window as any).windowManager.windows.monaco.frame;
		const ed = frame && frame.contentWindow && (frame.contentWindow as any).monacoEditor;
		return !!ed && ed.getValue().includes('SECOND CONTENT');
	}, null, { timeout: 15000 });
});