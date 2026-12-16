import { test, expect } from './VulpOSTester';

test.use({ headless: true, channel: 'chrome' });

test('launchpad launches an app again after close', async ({ vulpOS }) => {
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
			className: dialog ? dialog.target.className : '',
			rect: dialog ? dialog.target.getBoundingClientRect().toJSON() : null,
		};
	}, id);

	for (let round = 0; round < 3; round++) {
		await vulpOS.page.evaluate(() => document.getElementById('start-button')!.click());
		expect(await clickInLaunchpad('Calculator'), 'click launchpad item round ' + round).toBe(true);
		await expect.poll(() => state('calculator'), { timeout: 4000 }).toMatchObject({ inDom: true, open: true, killing: false });

		if (round < 2) {
			await vulpOS.page.evaluate(() => {
				const dialog = window.windowManager.windows['calculator'];
				const buttons = dialog.titleBar.querySelectorAll('.window-buttons button');
				(buttons[buttons.length - 1] as HTMLButtonElement).click();
			});
			await expect.poll(() => state('calculator'), { timeout: 4000 }).toMatchObject({ inDom: false, open: false });
			console.log('closed round', round, JSON.stringify(await state('calculator')));
		}
	}
});
