import { test, expect } from './VulpOSTester';

test.use({ headless: true, channel: 'chrome' });

async function selectDesktop(page: import('@playwright/test').Page, index: number) {
	await page.evaluate((i) => {
		(window as any).desktopManager.desktopIndex = i;
	}, index);
	await page.waitForFunction((i) => (window as any).desktopManager.desktopIndex === i, index);
}

async function parentDesktopIndex(page: import('@playwright/test').Page, id: string) {
	return page.evaluate((windowId) => {
		const dialog = (window as any).windowManager.windows[windowId];
		const parent = dialog && dialog.target && dialog.target.parentNode;
		const desktops = (window as any).desktopManager.desktops;
		return desktops.findIndex((d: any) => d && d.target === parent);
	}, id);
}

test('launching an app opens it on the currently active desktop', async ({ vulpOS }) => {
	const page = vulpOS.page;
	await page.waitForFunction(() => Boolean((window as any).desktopManager && (window as any).desktopManager.desktops.length >= 3));

	await page.evaluate(() => {
		(window as any).windowManager.loadApp({
			id: 'active-desktop.test',
			title: 'Active Desktop Test',
			src: './Applications/Cube/cube.html'
		});
	});

	await selectDesktop(page, 2);
	await page.evaluate(() => {
		(window as any).windowManager.openApp((window as any).appManager.getApp('active-desktop.test'));
	});

	expect(await parentDesktopIndex(page, 'active-desktop.test')).toBe(2);
});

test('double-clicking a desktop app shortcut opens it on that desktop', async ({ vulpOS }) => {
	const page = vulpOS.page;
	await page.waitForFunction(() => Boolean((window as any).os && (window as any).os._layoutReady));

	await page.evaluate(() => new Promise<void>((resolve, reject) => {
		(window as any).os.fs.write(
			'/home/Desktop/ActiveDesktopApp.app',
			{ id: 'active-desktop.dblclick', title: 'Active Desktop App', src: './Applications/Cube/cube.html' },
			{ kind: 'app', displayName: 'Active Desktop App' },
			(err: any) => err ? reject(err) : resolve()
		);
	}));
	await page.evaluate(() => (window as any).desktopManager.populateDesktopShortcuts());

	await selectDesktop(page, 1);
	const desktop = page.locator('.window-section').nth(0);
	const shortcut = desktop.locator('.desktop-folder .file-item').filter({ hasText: 'Active Desktop App' });
	await expect(shortcut).toHaveCount(1);
	await shortcut.dispatchEvent('dblclick');

	await page.waitForFunction(() => {
		const dialog = (window as any).windowManager.windows['active-desktop.dblclick'];
		return Boolean(dialog && dialog.target && dialog.target.parentNode);
	});
	const index = await page.evaluate(() => (window as any).desktopManager.desktopIndex);
	expect(await parentDesktopIndex(page, 'active-desktop.dblclick'), `active desktop index was ${index}`).toBe(1);
});

test('reopening an existing app brings it to the active desktop', async ({ vulpOS }) => {
	const page = vulpOS.page;
	await page.waitForFunction(() => Boolean((window as any).desktopManager && (window as any).desktopManager.desktops.length >= 3));

	await page.evaluate(() => {
		(window as any).windowManager.loadApp({
			id: 'active-desktop.existing',
			title: 'Active Desktop Existing',
			src: './Applications/Cube/cube.html'
		});
	});
	await selectDesktop(page, 0);
	await page.evaluate(() => {
		(window as any).windowManager.openApp((window as any).appManager.getApp('active-desktop.existing'));
	});
	expect(await parentDesktopIndex(page, 'active-desktop.existing')).toBe(0);

	await selectDesktop(page, 2);
	await page.evaluate(() => {
		(window as any).windowManager.openApp((window as any).appManager.getApp('active-desktop.existing'));
	});
	expect(await parentDesktopIndex(page, 'active-desktop.existing')).toBe(2);
});

test('spawning a multiple-instance app launches the new instance on the active desktop', async ({ vulpOS }) => {
	const page = vulpOS.page;
	await page.waitForFunction(() => Boolean((window as any).desktopManager && (window as any).desktopManager.desktops.length >= 3));

	await page.evaluate(() => {
		(window as any).windowManager.loadApp({
			id: 'active-desktop.multi',
			title: 'Active Desktop Multi',
			src: './Applications/Cube/cube.html',
			multiple: true
		});
	});

	await selectDesktop(page, 2);
	await page.evaluate(() => {
		(window as any).windowManager.openApp((window as any).appManager.getApp('active-desktop.multi'));
	});
	const spawned = await page.evaluate(() =>
		Object.keys((window as any).windowManager.windows).filter((k) => k.indexOf('active-desktop.multi') === 0)
	);
	const instance = spawned.find((k) => k.indexOf('#') > 0) || spawned[0];
	expect(await parentDesktopIndex(page, instance)).toBe(2);
});
