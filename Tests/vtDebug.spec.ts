import { test, expect } from './VulpOSTester';

test.use({ headless: true, channel: 'chrome' });

test('debug view transition path', async ({ page, vulpOS }) => {
	const cube = await vulpOS.openCube();
	await vulpOS.setAnimations(true);
	await page.evaluate(() => {
		(globalThis as any).__vt = [];
		const orig = document.startViewTransition.bind(document);
		document.startViewTransition = cb => {
			(globalThis as any).__vt.push('start');
			const t = orig(cb);
			t.ready.then(() => (globalThis as any).__vt.push('ready'),
				e => (globalThis as any).__vt.push('ready-error:' + e.name));
			return t;
		};
	});
	console.log('PRE:', await cube.evaluate((d: any) => ({
		vtFlag: flags.useViewTransitionMaximize,
		hasTarget: !!d.windowTarget,
		hasMethod: typeof d.windowTarget?.toggleMaximizedVT,
		dialogRef: d.target.dialog === d
	})));
	await cube.evaluate((d: any) => d.maximize());
	await page.waitForTimeout(60);
	console.log('DURING:', await page.evaluate(() => ({
		active: !!document.activeViewTransition,
		vt: (globalThis as any).__vt,
		names: Array.from(document.querySelectorAll('[is="window-div"]')).map((e: any) => e.style.viewTransitionName)
	})));
	await page.waitForTimeout(1000);
	console.log('AFTER:', await page.evaluate(() => ({
		active: !!document.activeViewTransition,
		vt: (globalThis as any).__vt,
		names: Array.from(document.querySelectorAll('[is="window-div"]')).map((e: any) => e.style.viewTransitionName)
	})));
	expect(true).toBe(true);
});
