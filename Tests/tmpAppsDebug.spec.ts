import { test, expect } from './VulpOSTester';

test.use({ headless: true, channel: 'chrome' });

test('debug applications folder', async ({ vulpOS }) => {
	const page = vulpOS.page;
	page.on('console', m => console.log('PAGE', m.text()));
	page.on('pageerror', e => console.log('ERR', e.message));
	await page.waitForFunction(() => Boolean((window as any).os && (window as any).os._layoutReady));
	const data = await page.evaluate(() => new Promise<any>(resolve => {
		const os = (window as any).os;
		os.fs.readdir('/home/Desktop', (e1: any, n1: any) => {
			os.fs.readdir('/home/Desktop/Applications', (e2: any, n2: any) => {
				os.fs.readdir('/apps', (e3: any, n3: any) => {
					resolve({ e1, n1, e2, n2, e3, n3, apps: Object.keys((window as any).appManager.apps).length });
				});
			});
		});
	}));
	console.log('DATA', JSON.stringify(data));
	await page.evaluate(() => new Promise<void>(resolve => {
		(window as any).os.openFile('/home/Desktop/Applications', null, () => resolve());
	}));
	await page.waitForFunction(() => Boolean((window as any).windowManager.windows['files']));
	const frame = page.frameLocator('iframe[src*="explorer.html"]');
	await page.waitForTimeout(1500);
	console.log('ADDR', await frame.locator('#address').inputValue());
	console.log('COUNT', await frame.locator('#file-count').textContent());
	console.log('ITEMS', await frame.locator('#file-view .file-item').count());
	console.log('HTML', (await frame.locator('#file-view').innerHTML()).slice(0, 1000));
	console.log('FRAMES', page.frames().map(f => f.url()));
	expect(true).toBe(true);
});
