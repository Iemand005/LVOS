import { test, expect } from './VulpOSTester';

test('taskbar shows pinned apps', async ({ vulpOS }) => {
	const texts = await vulpOS.page.locator('#dockapplist button').allTextContents();
	expect(texts).toContain('Browser');
	expect(texts).toContain('Console');
	expect(texts).toContain('Music');
});

test('opening an app adds it to the taskbar', async ({ vulpOS }) => {
	const dialog = await vulpOS.openCube();
	const texts = await vulpOS.page.locator('#dockapplist button').allTextContents();
	expect(texts).toContain('Cube');
	await vulpOS.closeWindow(dialog);
	const after = await vulpOS.page.locator('#dockapplist button').allTextContents();
	expect(after).not.toContain('Cube');
});