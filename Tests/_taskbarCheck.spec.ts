import { test, expect } from './VulpOSTester';

test('taskbar shows open app', async ({ vulpOS }) => {
	const dialog = await vulpOS.openCube();
	const texts = await vulpOS.page.locator('#dockapplist button').allTextContents();
	console.log('DOCK BUTTONS:', texts);
	expect(texts).toContain('Cube');
});