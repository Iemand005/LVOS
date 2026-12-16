import { test, expect } from './VulpOSTester';

test.use({ headless: true, channel: 'chrome' });

test('launchpad uses robust app activation and start button toggles', async ({ vulpOS }) => {
	await vulpOS.page.evaluate(() => { window.flags.useAnimations = true; });

	const clickInLaunchpad = (title: string) => vulpOS.page.evaluate((title) => {
		const items = Array.from(document.querySelectorAll('#launchpad li'));
		const item = items.find(li => (li.querySelector('label')?.textContent || '') === title);
		const button = item?.querySelector('button') as HTMLButtonElement | null;
		if (!button) return false;
		button.click();
		return true;
	}, title);

	const state = (id: string) => vulpOS.page.evaluate((id) => {
		const dialog = window.windowManager.windows[id];
		return {
			exists: Boolean(dialog),
			inDom: Boolean(dialog && dialog.target.parentElement),
			open: Boolean(dialog && dialog.isOpen),
			stateOpen: Boolean(dialog && dialog._stateOpen),
			killing: Boolean(dialog && dialog._killing),
			focused: Boolean(dialog && dialog.target.getAttribute('focus') === 'true'),
			animating: Boolean(dialog && dialog.target.classList.contains('animating')),
		};
	}, id);

	const start = () => vulpOS.page.evaluate(() => {
		const button = document.getElementById('start-button')!;
		return {
			active: button.classList.contains('active'),
			expanded: button.getAttribute('aria-expanded'),
			menuOpen: document.getElementById('launchpad')!.classList.contains('open'),
		};
	});

	// Start toggles the launchpad open and closed and shows the active state.
	expect(await start()).toMatchObject({ active: false, menuOpen: false });
	await vulpOS.page.evaluate(() => document.getElementById('start-button')!.click());
	expect(await start()).toMatchObject({ active: true, expanded: 'true', menuOpen: true });
	await vulpOS.page.evaluate(() => document.getElementById('start-button')!.click());
	expect(await start()).toMatchObject({ active: false, expanded: 'false', menuOpen: false });

	// Launch, close, then launch again through the launchpad.
	await vulpOS.page.evaluate(() => document.getElementById('start-button')!.click());
	expect(await clickInLaunchpad('Calculator')).toBe(true);
	await expect.poll(() => state('calculator'), { timeout: 4000 }).toMatchObject({ inDom: true, open: true, killing: false, animating: false });
	expect(await start()).toMatchObject({ active: false, menuOpen: false });

	await vulpOS.page.evaluate(() => {
		const dialog = window.windowManager.windows['calculator'];
		const buttons = dialog.titleBar.querySelectorAll('.window-buttons button');
		(buttons[buttons.length - 1] as HTMLButtonElement).click();
	});
	await expect.poll(() => state('calculator'), { timeout: 4000 }).toMatchObject({ inDom: false, open: false });

	await vulpOS.page.evaluate(() => document.getElementById('start-button')!.click());
	expect(await clickInLaunchpad('Calculator')).toBe(true);
	await expect.poll(() => state('calculator'), { timeout: 4000 }).toMatchObject({ inDom: true, open: true, killing: false });

	// Clicking while open activates the existing window instead of relaunching it.
	await vulpOS.page.evaluate(() => document.getElementById('start-button')!.click());
	expect(await clickInLaunchpad('Calculator')).toBe(true);
	await expect.poll(() => state('calculator'), { timeout: 4000 }).toMatchObject({ inDom: true, open: true, focused: true });
});
