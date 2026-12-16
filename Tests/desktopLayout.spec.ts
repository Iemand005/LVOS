import { test, expect } from './VulpOSTester';

test.use({ headless: true, channel: 'chrome' });

async function booted(page: import('@playwright/test').Page) {
	await page.waitForFunction(() => {
		const os = (window as any).os;
		return Boolean(os && os._layoutReady && document.querySelector('#desktop-folder .file-item'));
	}, null, { timeout: 15000 });
}

async function writeFile(page: import('@playwright/test').Page, path: string, text: string) {
	await page.evaluate(({ path, text }) => new Promise<void>((resolve, reject) => {
		const os = (window as any).os;
		const parent = path.slice(0, path.lastIndexOf('/')) || '/';
		os.fs.mkdirp(parent, (err: any) => {
			if (err) return reject(err);
			os.fs.write(path, text, { kind: 'text' }, (writeErr: any) => writeErr ? reject(writeErr) : resolve());
		});
	}), { path, text });
}

test('desktop icon positions survive a reload', async ({ vulpOS }) => {
	const page = vulpOS.page;
	await booted(page);

	await writeFile(page, '/home/Desktop/position.txt', 'hello');
	await page.evaluate(() => (window as any).desktopManager.populateDesktopShortcuts());
	await page.waitForFunction(() => Array.from(document.querySelectorAll('#desktop-folder .file-item')).some(item => item.textContent?.includes('position.txt')));

	const item = page.locator('#desktop-folder .file-item').filter({ hasText: 'position.txt' });
	const target = page.locator('#desktop-folder');
	await item.dragTo(target, { targetPosition: { x: 400, y: 250 } });

	await page.waitForFunction(() => new Promise<boolean>(resolve => {
		const os = (window as any).os;
		os.loadLayout('/home/Desktop', (_err: any, icons: any) => resolve(Boolean(icons && icons['position.txt'])));
	}));

	const saved = await page.evaluate(() => new Promise<any>(resolve => {
		const os = (window as any).os;
		os.loadLayout('/home/Desktop', (_err: any, icons: any) => resolve(icons['position.txt']));
	}));
	expect(saved.x).toBeGreaterThan(300);
	expect(saved.y).toBeGreaterThan(150);

	await page.reload();
	await booted(page);
	await page.waitForFunction(() => Array.from(document.querySelectorAll('#desktop-folder .file-item')).some(item => item.textContent?.includes('position.txt')));

	const restored = await page.evaluate(() => new Promise<any>(resolve => {
		const os = (window as any).os;
		os.loadLayout('/home/Desktop', (_err: any, icons: any) => resolve(icons['position.txt']));
	}));
	expect(restored).toEqual(saved);
});

test('desktop layout saves and loads after the config store has been idle', async ({ vulpOS }) => {
	const page = vulpOS.page;
	await booted(page);
	await page.waitForTimeout(2000);

	await writeFile(page, '/home/Desktop/late.txt', 'late');
	await page.evaluate(() => (window as any).desktopManager.populateDesktopShortcuts());
	await page.waitForFunction(() => Array.from(document.querySelectorAll('#desktop-folder .file-item')).some(item => item.textContent?.includes('late.txt')));

	const item = page.locator('#desktop-folder .file-item').filter({ hasText: 'late.txt' });
	await item.dragTo(page.locator('#desktop-folder'), { targetPosition: { x: 420, y: 260 } });

	await page.waitForFunction(() => new Promise<boolean>(resolve => {
		const os = (window as any).os;
		const timer = setTimeout(() => resolve(false), 2000);
		os.loadLayout('/home/Desktop', (_err: any, icons: any) => {
			clearTimeout(timer);
			resolve(Boolean(icons && icons['late.txt']));
		});
	}));
});

test('Files window shows the requested folder contents each time it opens a folder', async ({ vulpOS }) => {
	const page = vulpOS.page;
	await booted(page);

	await writeFile(page, '/home/FirstFolder/alpha.txt', 'alpha');
	await writeFile(page, '/home/SecondFolder/beta.txt', 'beta');

	await page.evaluate(() => new Promise<void>(resolve => {
		(window as any).os.openFile('/home/FirstFolder', null, () => resolve());
	}));
	const frame = page.frameLocator('iframe[src*="explorer.html"]');
	await expect(frame.locator('#address')).toHaveValue('/home/FirstFolder');
	await expect(frame.locator('#file-view .file-item')).toHaveCount(1);
	await expect(frame.locator('#file-view .file-item')).toContainText('alpha.txt');

	await page.evaluate(() => new Promise<void>(resolve => {
		(window as any).os.openFile('/home/SecondFolder', null, () => resolve());
	}));
	await expect(frame.locator('#address')).toHaveValue('/home/SecondFolder');
	await expect(frame.locator('#file-view .file-item')).toHaveCount(1);
	await expect(frame.locator('#file-view .file-item')).toContainText('beta.txt');
});

test('each folder has its own layout file and the Files app uses it', async ({ vulpOS }) => {
	const page = vulpOS.page;
	await booted(page);

	await writeFile(page, '/home/LayoutTest/alpha.txt', 'a');
	await writeFile(page, '/home/LayoutTest/beta.txt', 'b');

	await page.evaluate(() => new Promise<void>(resolve => {
		(window as any).os.openFile('/home/LayoutTest', null, () => resolve());
	}));
	await page.waitForFunction(() => Boolean((window as any).windowManager.windows['files']));
	const frame = page.frameLocator('iframe[src*="explorer.html"]');
	await expect(frame.locator('#file-view .file-item')).toHaveCount(2);

	const first = frame.locator('#file-view .file-item').filter({ hasText: 'alpha.txt' });
	await first.dragTo(frame.locator('#file-view'), { targetPosition: { x: 320, y: 180 } });

	await page.waitForFunction(() => new Promise<boolean>(resolve => {
		const os = (window as any).os;
		os.fs.read('/config/layouts/' + encodeURIComponent('/home/LayoutTest') + '.json', (err: any, data: any) => resolve(!err && Boolean(data && data.icons && data.icons['alpha.txt'])));
	}));

	const layout = await page.evaluate(() => new Promise<any>(resolve => {
		const os = (window as any).os;
		os.fs.read('/config/layouts/' + encodeURIComponent('/home/LayoutTest') + '.json', (_err: any, data: any) => resolve(data));
	}));
	expect(layout.version).toBe(1);
	expect(layout.icons['alpha.txt']).toBeTruthy();
	expect(await page.evaluate(() => new Promise<boolean>(resolve => {
		(window as any).os.fs.exists('/config/desktop.json', (_err: any, exists: boolean) => resolve(!exists));
	}))).toBe(true);

	await page.reload();
	await booted(page);
	await page.evaluate(() => new Promise<void>(resolve => {
		(window as any).os.openFile('/home/LayoutTest', null, () => resolve());
	}));
	const restoredFrame = page.frameLocator('iframe[src*="explorer.html"]');
	await expect(restoredFrame.locator('#file-view .file-item')).toHaveCount(2);
	const restored = await restoredFrame.locator('#file-view .file-item').filter({ hasText: 'alpha.txt' }).evaluate((element: any) => ({
		x: parseFloat(element.style.left),
		y: parseFloat(element.style.top)
	}));
	expect(Math.abs(restored.x - layout.icons['alpha.txt'].x)).toBeLessThanOrEqual(1);
	expect(Math.abs(restored.y - layout.icons['alpha.txt'].y)).toBeLessThanOrEqual(1);
});

test('filesystem changes move copy and delete folder layouts', async ({ vulpOS }) => {
	const page = vulpOS.page;
	await booted(page);
	await writeFile(page, '/home/LayoutOps/Sub/one.txt', 'one');

	await page.evaluate(() => new Promise<void>((resolve, reject) => {
		const os = (window as any).os;
		os.saveLayout('/home/LayoutOps', { Sub: { x: 10, y: 20 } }, (err: any) => {
			if (err) return reject(err);
			os.saveLayout('/home/LayoutOps/Sub', { 'one.txt': { x: 30, y: 40 } }, (saveErr: any) => saveErr ? reject(saveErr) : resolve());
		});
	}));

	const call = (name: string, args: any[]) => page.evaluate(({ name, args }) => new Promise<any>((resolve, reject) => {
		const os = (window as any).os;
		os.fs[name].apply(os.fs, args.concat((err: any, value: any) => err ? reject(err) : resolve(value)));
	}), { name, args });

	await call('rename', ['/home/LayoutOps', '/home/LayoutOps2']);
	await call('copy', ['/home/LayoutOps2', '/home/LayoutOpsCopy']);
	await call('rm', ['/home/LayoutOpsCopy']);
	await call('rename', ['/home/LayoutOps2/Sub/one.txt', '/home/LayoutOps2/Sub/two.txt']);

	const result = await page.evaluate(() => new Promise<any>(resolve => {
		const os = (window as any).os;
		os.loadLayout('/home/LayoutOps2/Sub', (_layoutErr: any, icons: any) => {
			os.fs.exists('/config/layouts/' + encodeURIComponent('/home/LayoutOpsCopy') + '.json', (_existsErr: any, copyExists: boolean) => {
				os.loadLayout('/home/LayoutOps', (_oldErr: any, oldIcons: any) => {
					resolve({ oldIcons, icons, copyExists });
				});
			});
		});
	}));
	expect(result.copyExists).toBe(false);
	expect(result.oldIcons).toEqual({});
	expect(result.icons['two.txt']).toEqual({ x: 30, y: 40 });
	expect(result.icons['one.txt']).toBeUndefined();
});

test('old desktop.json is migrated to the desktop folder layout once', async ({ vulpOS }) => {
	const page = vulpOS.page;
	await booted(page);
	await writeFile(page, '/home/Desktop/demo.app', 'demo');
	await page.evaluate(() => new Promise<void>((resolve, reject) => {
		const os = (window as any).os;
		os.fs.write('/config/desktop.json', { version: 1, icons: { demo: { x: 150, y: 160 } } }, { kind: 'config' }, (err: any) => err ? reject(err) : resolve());
	}));

	await page.reload();
	await booted(page);

	const migrated = await page.evaluate(() => new Promise<any>(resolve => {
		const os = (window as any).os;
		os.loadLayout('/home/Desktop', (_err: any, icons: any) => {
			os.fs.exists('/config/desktop.json', (_existsErr: any, oldExists: boolean) => resolve({ icons, oldExists }));
		});
	}));
	expect(migrated.icons['demo.app']).toEqual({ x: 150, y: 160 });
	expect(migrated.oldExists).toBe(false);
});

test('every desktop shows the desktop folder icons', async ({ vulpOS }) => {
	const page = vulpOS.page;
	await booted(page);

	await writeFile(page, '/home/Desktop/shared.txt', 'shared');
	await page.evaluate(() => (window as any).desktopManager.populateDesktopShortcuts());
	await page.waitForFunction(() => {
		const folders = Array.from(document.querySelectorAll('#desktop-folder, .desktop-folder'));
		return folders.length > 1 && folders.every(folder =>
			Array.from(folder.querySelectorAll('.file-item')).some(item => item.textContent?.includes('shared.txt'))
		);
	});

	const snapshots = await page.evaluate(() =>
		Array.from(document.querySelectorAll('#desktop-folder, .desktop-folder')).map(folder =>
			Array.from(folder.querySelectorAll('.file-item')).map(item => item.textContent).sort()
		)
	);
	expect(snapshots.length).toBeGreaterThan(1);
	for (const names of snapshots) expect(names).toEqual(snapshots[0]);
});

test('an invalid layout file does not block a folder from opening', async ({ vulpOS }) => {
	const page = vulpOS.page;
	await booted(page);
	await writeFile(page, '/home/BadLayout/note.txt', 'note');
	await page.evaluate(() => new Promise<void>((resolve, reject) => {
		const os = (window as any).os;
		os.fs.mkdirp('/config/layouts', (mkdirErr: any) => {
			if (mkdirErr) return reject(mkdirErr);
			os.fs.write('/config/layouts/' + encodeURIComponent('/home/BadLayout') + '.json', '{not valid', { kind: 'config' }, (err: any) => err ? reject(err) : resolve());
		});
	}));

	await page.evaluate(() => new Promise<void>(resolve => {
		(window as any).os.openFile('/home/BadLayout', null, () => resolve());
	}));
	const frame = page.frameLocator('iframe[src*="explorer.html"]');
	await expect(frame.locator('#file-view .file-item')).toHaveCount(1);
});
