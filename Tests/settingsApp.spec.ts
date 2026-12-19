import { test, expect, Page, FrameLocator } from './VulpOSTester';

test.use({ headless: true, channel: 'chrome' });

async function openSettingsApp(page: Page): Promise<FrameLocator> {
	page.on('pageerror', error => console.log('PAGEERROR:', error.message));
	page.on('console', message => { if (message.type() === 'error') console.log('CONSOLE:', message.text()); });
	console.log('STATE:', await page.evaluate(() => ({
		hasWm: !!window.windowManager,
		hasOs: !!(window as any).os,
		hasSettings: !!(window as any).settings,
		osSettings: !!((window as any).os && (window as any).os.settings),
		hasAppManager: !!(window as any).appManager
	})));
	await page.waitForFunction(() => {
		const os = (window as any).os;
		return !!(window.windowManager && os && os.settings && (window as any).appManager);
	}, null, { timeout: 15000 });

	await page.evaluate(() => {
		const wm = window.windowManager;
		const app = window.appManager.getApp('settings');
		if (!app) throw new Error('Settings app is not registered');
		const dialog = wm.launchApp(app);
		dialog.launch();
	});

	const frame = page.frameLocator('iframe[src*="settings.html"]');
	await expect(frame.locator('#root button')).toHaveCount(4);
	return frame;
}

test('settings app shows every charms option in four categories', async ({ page, vulpOS }) => {
	await vulpOS.assertWindowManagerExists();
	const frame = await openSettingsApp(page);

	// The nav owns the buttons; the content pane owns exactly one settings page.
	await expect(frame.locator('#root .tab-header button')).toHaveCount(4);
	await expect(frame.locator('#root .settings-page')).toHaveCount(0);
	await expect(frame.locator('#content .settings-page')).toHaveCount(1);

	const labels = await frame.locator('#root button').allTextContents();
	expect(labels.join(' ')).toContain('Appearance');
	expect(labels.join(' ')).toContain('Wallpaper');
	expect(labels.join(' ')).toContain('Apps');
	expect(labels.join(' ')).toContain('Advanced');

	// Appearance holds all the visual controls that used to be charms-only.
	await expect(frame.locator('#content select').first()).toBeVisible();
	await expect(frame.locator('#content input[type="checkbox"]')).toHaveCount(2);
	await expect(frame.locator('#content input[type="color"]')).toHaveCount(2);
	await expect(frame.locator('#content input[type="range"]')).toHaveCount(1);

	// Wallpaper dropdown includes the registered providers and an image picker.
	await frame.locator('#root button').nth(1).click();
	const wallpaperValues = await frame.locator('#content select option').evaluateAll(
		options => options.map(option => (option as HTMLOptionElement).value));
	expect(wallpaperValues).toContain('');
	expect(wallpaperValues).toContain('image');
	expect(wallpaperValues.some(value => value.indexOf('registered:') === 0)).toBe(true);
	await expect(frame.locator('#content input[type="file"]')).toHaveCount(1);
	await expect(frame.locator('#content button', { hasText: 'Choose image' })).toHaveCount(1);

	// Apps keeps the existing extensions/flags and adds app installation.
	await frame.locator('#root button').nth(2).click();
	await expect(frame.locator('#content input[type="url"]')).toHaveCount(1);
	await expect(frame.locator('#content button', { hasText: 'Install proxied' })).toHaveCount(1);

	await frame.locator('#root button').nth(3).click();
	await expect(frame.locator('#content input[type="checkbox"]').first()).toBeVisible();
});

test('theme, colour and wallpaper can be changed from the settings app', async ({ page, vulpOS }) => {
	await vulpOS.assertWindowManagerExists();
	const frame = await openSettingsApp(page);

	await frame.locator('#content select').first().selectOption('mica');
	expect(await page.evaluate(() => document.body.classList.contains('mica'))).toBe(true);
	expect(await page.evaluate(() => window.settings.get('theme'))).toBe('mica');

	await frame.locator('#content label', { hasText: 'Squircles' }).locator('input').check();
	expect(await page.evaluate(() => document.body.classList.contains('squircles'))).toBe(true);

	await frame.locator('#content input[type="color"]').first().evaluate(input => {
		const element = input as HTMLInputElement;
		element.value = '#123456';
		element.dispatchEvent(new Event('input', { bubbles: true }));
	});
	expect(await page.evaluate(() => window.settings.get('color'))).toBe('#123456');
	expect(await page.evaluate(() => document.querySelector('meta[name="theme-color"]')!.getAttribute('content'))).toBe('#123456');

	await frame.locator('#root button').nth(1).click();
	const registered = await frame.locator('#content select option').evaluateAll(
		options => options.map(option => (option as HTMLOptionElement).value)
			.find(value => value.indexOf('registered:') === 0) || '');
	expect(registered).not.toBe('');
	await frame.locator('#content select').selectOption(registered);
	expect(await page.evaluate(() => window.settings.get('wallpaper'))).toBe(registered);
});
