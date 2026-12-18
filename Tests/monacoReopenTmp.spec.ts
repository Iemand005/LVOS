import { test, expect } from './VulpOSTester';
test.use({ headless: true, channel: 'chrome' });
test('monaco reopen', async ({ vulpOS }) => {
	vulpOS.page.on('console', m => console.log('PAGE[' + Date.now() + ']:', m.text()));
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
	await vulpOS.page.waitForTimeout(500);
	const info = await vulpOS.page.evaluate(() => {
		const d = (window as any).windowManager.windows.monaco;
		return { hasHandler: typeof d.fileOpenHandler === 'function', pending: d._pendingFiles && d._pendingFiles.length, isOpen: d.isOpen, stateOpen: d._stateOpen };
	});
	console.log('AFTER OPEN SECOND:', JSON.stringify(info));
	await vulpOS.launchWindow(dialog);
	await vulpOS.assertWindowOpen(dialog);
	await vulpOS.page.waitForTimeout(1000);
	const info2 = await vulpOS.page.evaluate(() => {
		const d = (window as any).windowManager.windows.monaco;
		const frame = d.frame;
		const ed = frame && frame.contentWindow && (frame.contentWindow as any).monacoEditor;
		return { hasHandler: typeof d.fileOpenHandler === 'function', pending: d._pendingFiles && d._pendingFiles.length, isOpen: d.isOpen, stateOpen: d._stateOpen, val: ed ? ed.getValue() : null };
	});
	console.log('AFTER LAUNCH:', JSON.stringify(info2));
});