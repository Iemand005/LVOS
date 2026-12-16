import { test, expect } from './VulpOSTester';

test.use({ headless: true, channel: 'chrome' });

async function openInstalledApp(vulpOS: any, id: string) {
	const info = await vulpOS.page.evaluate((id: string) => {
		const app = window.appManager.getApp(id);
		const dialog = window.windowManager.openApp(app);
		return { app: Boolean(app), dialog: Boolean(dialog), ids: Object.keys(window.windowManager.windows) };
	}, id);
	if (!info.dialog) throw new Error('openApp failed: ' + JSON.stringify(info));
	return vulpOS.getWindow(id);
}

test('an open window is restored after a reload', async ({ vulpOS }) => {
	await vulpOS.setAnimations(true);
	await vulpOS.installApp('restore-test', 'Restore Test', './Applications/Cube/cube.html');
	const dialog = await openInstalledApp(vulpOS, 'restore-test');
	await dialog.evaluate(d => {
		d.move(200, 150, true, false);
		d.resize(320, 240);
	});

	await vulpOS.page.waitForFunction(() => {
		try {
			const state = JSON.parse(localStorage.getItem('windowState') || '{}');
			return Boolean(state['restore-test'] && state['restore-test'].open);
		} catch (ex) { return false; }
	});

	// Save the geometry the same way a drag does.
	await vulpOS.page.evaluate(() => window.windowManager.saveState());

	const before = await vulpOS.state(dialog);
	await vulpOS.page.reload();
	await vulpOS.page.waitForFunction(() => Boolean(window.windowManager && window.windowManager.windows['restore-test']));

	const restored = await vulpOS.getWindow('restore-test');
	expect(await restored.evaluate(d => d.isOpen)).toBe(true);
	const after = await vulpOS.state(restored);
	expect(Math.abs(after.x - before.x)).toBeLessThan(2);
	expect(Math.abs(after.y - before.y)).toBeLessThan(2);

	// Reloading again must keep the saved geometry instead of falling back to the defaults.
	await vulpOS.page.reload();
	await vulpOS.page.waitForFunction(() => Boolean(window.windowManager && window.windowManager.windows['restore-test']));
	const restoredAgain = await vulpOS.getWindow('restore-test');
	const afterAgain = await vulpOS.state(restoredAgain);
	expect(Math.abs(afterAgain.x - before.x)).toBeLessThan(2);
	expect(Math.abs(afterAgain.y - before.y)).toBeLessThan(2);
});

test('a reaped window reopens at its last position', async ({ vulpOS }) => {
	await vulpOS.installApp('reaper-restore', 'Reaper Restore', './Applications/Cube/cube.html');
	const dialog = await openInstalledApp(vulpOS, 'reaper-restore');
	await dialog.evaluate(d => d.move(210, 160, true, false));

	await vulpOS.closeWindow(dialog);
	await expect.poll(() => dialog.evaluate(d => Boolean(d.target?.parentElement)), { timeout: 4000 }).toBe(false);

	await vulpOS.page.evaluate(() => {
		const app = window.appManager.getApp('reaper-restore');
		window.windowManager.openApp(app);
	});
	const reopened = await vulpOS.getWindow('reaper-restore');
	expect(await reopened.evaluate(d => d.isOpen)).toBe(true);
	const state = await vulpOS.state(reopened);
	expect(Math.abs(state.x - 210)).toBeLessThan(2);
	expect(Math.abs(state.y - 160)).toBeLessThan(2);
});
