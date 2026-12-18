import { test, expect } from './VulpOSTester';

test.use({ headless: true, channel: 'chrome' });

async function installApp(vulpOS: any, id: string, title: string) {
	await vulpOS.page.evaluate(({ id, title }: { id: string; title: string }) => {
		window.windowManager.installApp('./Applications/Cube/cube.html', title, id);
	}, { id, title });
}

async function openApp(vulpOS: any, id: string) {
	await vulpOS.page.evaluate((id: string) => {
		window.windowManager.openApp(window.appManager.getApp(id));
	}, id);
	return vulpOS.getWindow(id);
}

async function installAndOpen(vulpOS: any, id: string, title: string) {
	await installApp(vulpOS, id, title);
	return openApp(vulpOS, id);
}

test('an open window is restored after a reload', async ({ vulpOS }) => {
	await vulpOS.setAnimations(true);
	const dialog = await installAndOpen(vulpOS, 'restore-test', 'Restore Test');
	await dialog.evaluate(d => {
		d.move(200, 150, true, false);
		d.resize(320, 240);
	});

	// Save the geometry the same way a drag does.
	await vulpOS.page.evaluate(() => window.windowManager.saveState());

	await vulpOS.page.waitForFunction(() => {
		try {
			const state = JSON.parse(localStorage.getItem('windowState') || '{}');
			return Boolean(state['restore-test'] && state['restore-test'].open);
		} catch (ex) { return false; }
	});

	const before = await vulpOS.state(dialog);
	await vulpOS.page.reload();
	await vulpOS.page.waitForFunction(() => Boolean(window.windowManager && window.windowManager.windows['restore-test']));

	const restored = await vulpOS.getWindow('restore-test');
	expect(await restored.evaluate(d => d.isOpen)).toBe(true);
	const after = await vulpOS.state(restored);
	expect(Math.abs(after.x - before.x)).toBeLessThan(2);
	expect(Math.abs(after.y - before.y)).toBeLessThan(2);
	expect(Math.abs(after.width - before.width)).toBeLessThan(2);
	expect(Math.abs(after.height - before.height)).toBeLessThan(2);

	// Reloading again must keep the saved geometry instead of falling back to the defaults.
	await vulpOS.page.reload();
	await vulpOS.page.waitForFunction(() => Boolean(window.windowManager && window.windowManager.windows['restore-test']));
	const restoredAgain = await vulpOS.getWindow('restore-test');
	const afterAgain = await vulpOS.state(restoredAgain);
	expect(Math.abs(afterAgain.x - before.x)).toBeLessThan(2);
	expect(Math.abs(afterAgain.y - before.y)).toBeLessThan(2);
});

test('a reaped window reopens at its last position', async ({ vulpOS }) => {
	const dialog = await installAndOpen(vulpOS, 'reaper-restore', 'Reaper Restore');
	await dialog.evaluate(d => d.move(210, 160, true, false));

	await vulpOS.closeWindow(dialog);
	await expect.poll(() => dialog.evaluate(d => Boolean(d.target?.parentElement)), { timeout: 4000 }).toBe(false);

	const reopened = await openApp(vulpOS, 'reaper-restore');
	expect(await reopened.evaluate(d => d.isOpen)).toBe(true);
	const state = await vulpOS.state(reopened);
	expect(Math.abs(state.x - 210)).toBeLessThan(2);
	expect(Math.abs(state.y - 160)).toBeLessThan(2);
});

test('a closed window restores its position after a reload and another save', async ({ vulpOS }) => {
	const closed = await installAndOpen(vulpOS, 'closed-restore', 'Closed Restore');
	await closed.evaluate(d => d.move(180, 130, true, false));
	await vulpOS.closeWindow(closed);
	await expect.poll(() => closed.evaluate(d => Boolean(d.target?.parentElement)), { timeout: 4000 }).toBe(false);

	const open = await installAndOpen(vulpOS, 'open-restore', 'Open Restore');
	await open.evaluate(d => d.move(300, 200, true, false));
	await vulpOS.page.evaluate(() => window.windowManager.saveState());

	await vulpOS.page.reload();
	await vulpOS.page.waitForFunction(() => Boolean(window.windowManager && window.windowManager.windows['open-restore']));
	// A live window saving its state must not drop the closed window's saved position.
	await vulpOS.page.evaluate(() => window.windowManager.saveState());

	const reopened = await openApp(vulpOS, 'closed-restore');
	const state = await vulpOS.state(reopened);
	expect(Math.abs(state.x - 180)).toBeLessThan(2);
	expect(Math.abs(state.y - 130)).toBeLessThan(2);
});
