import { test, expect } from './VulpOSTester';

test.use({ headless: true, channel: 'chrome' });

test('probe explorer apps', async ({ vulpOS }) => {
	const page = vulpOS.page;
	page.on('console', m => { if (m.text().startsWith('explorer') || m.text().startsWith('IDB')) console.log('PAGE', m.text()); });
	page.on('pageerror', e => console.log('PAGEERROR', e.message, e.stack));
	await page.waitForFunction(() => Boolean((window as any).os && (window as any).os._layoutReady && document.querySelector('#desktop-folder .file-item')));
	await page.evaluate(() => new Promise<void>(resolve => {
		(window as any).os.openFile('/home/Desktop/Applications', null, () => resolve());
	}));
	await page.waitForFunction(() => Boolean((window as any).windowManager.windows['files']));
	const frame = page.frameLocator('iframe[src*="explorer.html"]');
	const start = Date.now();
	let count = 0;
	for (let i = 0; i < 20; i++) {
		await page.waitForTimeout(500);
		count = await frame.locator('#file-view .file-item').count();
		if (count) break;
	}
	console.log('AFTER_MS', Date.now() - start, 'COUNT', count);
	const state = await page.evaluate(() => {
		const os = (window as any).os;
		const d = os.fs.mounts['/config'] && os.fs.mounts['/config'].driver;
		return { ready: os._layoutReady, queue: os._layoutQueue.length, db: Boolean(d && d.db), watchers: Object.keys(os._layoutWatchers) };
	});
	console.log('STATE', JSON.stringify(state));
	const direct = await page.evaluate(() => new Promise<any>(resolve => {
		const os = (window as any).os;
		const timer = setTimeout(() => resolve({ timedOut: true }), 3000);
		os.loadLayout('/home/Desktop/Applications', (err: any, icons: any) => {
			clearTimeout(timer);
			resolve({ err, icons });
		});
	}));
	console.log('DIRECT', JSON.stringify(direct));
	const raw = await page.evaluate(() => new Promise<any>(resolve => {
		const os = (window as any).os;
		const timer = setTimeout(() => resolve({ timedOut: true }), 3000);
		os.fs.read('/config/layouts/' + encodeURIComponent('/home/Desktop/Applications') + '.json', (err: any, data: any) => {
			clearTimeout(timer);
			resolve({ err, data });
		});
	}));
	console.log('RAW', JSON.stringify(raw));
	expect(count).toBe(64);
});
