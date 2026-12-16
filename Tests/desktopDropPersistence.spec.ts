import { test, expect } from './VulpOSTester';

test.use({ headless: true, channel: 'chrome' });

async function booted(page: import('@playwright/test').Page) {
	await page.waitForFunction(() => {
		const os = (window as any).os;
		const overlay = document.getElementById('overlay');
		return Boolean(os && os._layoutReady && document.querySelector('#desktop-folder .file-item') && (!overlay || !overlay.classList.contains('open')));
	}, null, { timeout: 15000 });
}

async function openFolder(page: import('@playwright/test').Page, path: string) {
	await page.evaluate((target) => new Promise<void>((resolve, reject) => {
		(window as any).os.openFile(target, null, (err: any) => err ? reject(new Error(String(err))) : resolve());
	}), path);
	await page.waitForFunction(() => Boolean((window as any).windowManager.windows['files']));
	await page.evaluate(() => {
		const dialog = (window as any).windowManager.windows['files'];
		if (!dialog) return;
		dialog.move(20, 20);
		dialog.resize(400, 260);
	});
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

test('dragging an app from Applications to the desktop creates a saved shortcut that opens the app', async ({ vulpOS }) => {
	const page = vulpOS.page;
	await booted(page);

	await openFolder(page, '/home/Desktop/Applications');
	const frame = page.frameLocator('iframe[src*="explorer.html"]');
	await expect(frame.locator('#address')).toHaveValue('/home/Desktop/Applications');

	const appItem = frame.locator('#file-view .file-item').filter({ hasText: 'calculator.app' });
	await expect(appItem).toHaveCount(1);
	await appItem.dragTo(page.locator('#desktop-folder'), { targetPosition: { x: 850, y: 350 } });

	await page.waitForFunction(() => new Promise<boolean>(resolve => {
		const os = (window as any).os;
		os.fs.exists('/home/Desktop/calculator.app', (err: any, exists: boolean) => resolve(!err && Boolean(exists)));
	}));

	const shortcut = await page.evaluate(() => new Promise<any>(resolve => {
		(window as any).os.fs.read('/home/Desktop/calculator.app', (_err: any, data: any) => resolve(data));
	}));
	expect(shortcut.id).toBe('calculator');
	expect(shortcut.src).toContain('Calculator');

	await expect(page.locator('#desktop-folder .file-item').filter({ hasText: 'calculator.app' })).toHaveCount(1);

	// Dragging the same app again must not create a duplicate shortcut.
	await appItem.dragTo(page.locator('#desktop-folder'), { targetPosition: { x: 920, y: 420 } });
	await page.waitForTimeout(500);
	await expect(page.locator('#desktop-folder .file-item').filter({ hasText: 'calculator.app' })).toHaveCount(1);

	await page.evaluate(() => {
		const dialog = (window as any).windowManager.windows['files'];
		if (dialog) dialog.close();
	});
	await page.waitForFunction(() => {
		const dialog = (window as any).windowManager.windows['files'];
		return !dialog || !dialog.isOpen;
	});

	await page.reload();
	await booted(page);
	const restored = page.locator('#desktop-folder .file-item').filter({ hasText: 'calculator.app' });
	await expect(restored).toHaveCount(1);
	await restored.dblclick();
	await page.waitForFunction(() => {
		const dialog = (window as any).windowManager.windows['calculator'];
		return Boolean(dialog && dialog.isOpen);
	});
});

test('dragging a file from a folder to the desktop copies it into the persistent filesystem', async ({ vulpOS }) => {
	const page = vulpOS.page;
	await booted(page);
	await writeFile(page, '/home/DragSource/note.txt', 'saved to desktop');

	await openFolder(page, '/home/DragSource');
	const frame = page.frameLocator('iframe[src*="explorer.html"]');
	await expect(frame.locator('#address')).toHaveValue('/home/DragSource');
	const fileItem = frame.locator('#file-view .file-item').filter({ hasText: 'note.txt' });
	await expect(fileItem).toHaveCount(1);
	await fileItem.dragTo(page.locator('#desktop-folder'), { targetPosition: { x: 850, y: 350 } });

	await page.waitForFunction(() => new Promise<boolean>(resolve => {
		const os = (window as any).os;
		os.fs.exists('/home/Desktop/note.txt', (err: any, exists: boolean) => resolve(!err && Boolean(exists)));
	}));

	const copied = await page.evaluate(() => new Promise<any>(resolve => {
		(window as any).os.fs.read('/home/Desktop/note.txt', (_err: any, data: any) => resolve(data));
	}));
	expect(copied).toBe('saved to desktop');

	const sourceStillThere = await page.evaluate(() => new Promise<boolean>(resolve => {
		(window as any).os.fs.exists('/home/DragSource/note.txt', (_err: any, exists: boolean) => resolve(Boolean(exists)));
	}));
	expect(sourceStillThere).toBe(true);
	await expect(page.locator('#desktop-folder .file-item').filter({ hasText: 'note.txt' })).toHaveCount(1);

	await page.reload();
	await booted(page);
	await expect(page.locator('#desktop-folder .file-item').filter({ hasText: 'note.txt' })).toHaveCount(1);
});
