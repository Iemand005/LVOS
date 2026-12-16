import { test, expect } from './VulpOSTester';

test.use({ headless: true, channel: 'chrome' });

test('debug applications folder', async ({ vulpOS }) => {
	const page = vulpOS.page;
	page.on('console', m => console.log('PAGE', m.text()));
	page.on('pageerror', e => console.log('ERR', e.message));
	await page.waitForFunction(() => Boolean((window as any).os && (window as any).os._layoutReady && document.querySelector('#desktop-folder .file-item')));
	await page.evaluate(() => {
		const os = (window as any).os;
		const orig = os.loadLayout;
		os.loadLayout = function (folder: string, cb: any) {
			console.log('PAGE loadLayout call', folder);
			return orig.call(os, folder, function (err: any, icons: any) {
				console.log('PAGE loadLayout cb', folder, err, JSON.stringify(icons));
				cb(err, icons);
			});
		};
		const origRead = os.fs.read;
		os.fs.read = function (path: string, cb: any) {
			console.log('PAGE read call', path);
			return origRead.call(os.fs, path, function (err: any, data: any) {
				console.log('PAGE read cb', path, err && err.code);
				cb(err, data);
			});
		};
	});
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
	await page.waitForTimeout(2000);
	console.log('ADDR', await frame.locator('#address').inputValue());
	console.log('COUNT', await frame.locator('#file-count').textContent());
	const probe = await page.evaluate(() => new Promise<any>(resolve => {
		const os = (window as any).os;
		const p = '/config/layouts/' + encodeURIComponent('/home/Desktop/Applications') + '.json';
		const res = os.fs.resolve(p);
		const driver = os.fs.mounts['/config'] && os.fs.mounts['/config'].driver;
		const out: any = { resolved: Boolean(res.driver), rawPath: res.path, hasDriver: Boolean(driver), same: res.driver === driver };
		const timer = setTimeout(() => resolve(Object.assign(out, { timeout: true })), 1500);
		driver.read(res.path, (err: any, data: any) => { clearTimeout(timer); out.rawErr = err && err.code; resolve(out); });
	}));
	console.log('PROBE', JSON.stringify(probe));
	console.log('ITEMS', await frame.locator('#file-view .file-item').count());
	console.log('HTML', (await frame.locator('#file-view').innerHTML()).slice(0, 1000));
	console.log('FRAMES', page.frames().map(f => f.url()));
	expect(true).toBe(true);
});
