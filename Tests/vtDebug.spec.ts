import { test, expect } from './VulpOSTester';

test.use({ headless: true, channel: 'chrome' });

test('debug view transition path', async ({ page, vulpOS }) => {
	const cube = await vulpOS.openCube();
	console.log('CLASS:', await page.evaluate(() => {
		const C: any = customElements.get('window-div');
		return { ctor: C.toString().slice(0, 220), props: Object.getOwnPropertyNames(C.prototype) };
	}));
	console.log('INSTANCE:', await cube.evaluate((d: any) => ({
		own: Object.getOwnPropertyNames(d.target),
		dialog: d.target.dialog,
		descriptor: Object.getOwnPropertyDescriptor(d.target, 'dialog')
	})));
	expect(true).toBe(true);
});
