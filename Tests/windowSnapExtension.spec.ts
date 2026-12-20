import { test, expect } from "./VulpOSTester";

function expectNear(actual: number, expected: number, tolerance = 4) {
	expect(Math.abs(actual - expected)).toBeLessThanOrEqual(tolerance);
}

test("window snap indicator can be disabled without breaking snapping", async ({ vulpOS }) => {
	const dialog = await vulpOS.openCube();
	await vulpOS.enableAeroSnap();

	await vulpOS.page.evaluate(() => {
		var wm = window.windowManager;
		var ext = wm.getExtension("window-snap");
		if (ext) wm.toggleExtensionEnabled(ext, false);
	});

	expect(await vulpOS.page.evaluate(() => !!document.getElementById("window-snap"))).toBe(false);

	await vulpOS.drag(await vulpOS.titleBarPoint(dialog), { x: 2, y: 400 });

	expect((await vulpOS.state(dialog)).snapped).toBe(true);
	const tiled = await vulpOS.measure(dialog);
	expectNear(tiled.width, tiled.sectionWidth / 2);
	expectNear(tiled.x, tiled.sectionX);
	expect(await vulpOS.page.evaluate(() => !!document.getElementById("window-snap"))).toBe(false);
});

test("indicator fades out after a snap-zone drop instead of retargeting behind the window", async ({ vulpOS }) => {
	const dialog = await vulpOS.openCube();
	await vulpOS.enableAeroSnap();

	await vulpOS.drag(await vulpOS.titleBarPoint(dialog), { x: 2, y: 400 });

	expect((await vulpOS.state(dialog)).snapped).toBe(true);

	const indicator = await vulpOS.page.evaluate(() => {
		const el = document.getElementById("window-snap") as HTMLElement | null;
		return {
			hidden: !!el && el.classList.contains("hidden"),
			animatingInset: !!el && el.classList.contains("animating-inset"),
			animatingTransform: !!el && el.classList.contains("animating-transform")
		};
	});

	expect(indicator.hidden).toBe(true);
	expect(indicator.animatingInset).toBe(false);
	expect(indicator.animatingTransform).toBe(false);
});
