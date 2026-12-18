import { test, expect, type DialogHandle, type Point } from './VulpOSTester';

function expectNear(actual: number, expected: number, tolerance = 4) {
	expect(Math.abs(actual - expected)).toBeLessThanOrEqual(tolerance);
}

/** A spot in the lower half of the bar, clear of the top sizer and the buttons. */
async function headerPoint(window: DialogHandle) {
	return window.evaluate(window => {
		const bar = window.titleBar!;
		const rect = bar.getBoundingClientRect();
		const y = rect.bottom - 4;

		for (let i = 1; i < 20; i++) {
			const x = rect.left + (rect.width * i) / 20;
			const under = document.elementFromPoint(x, y);
			if (!under || under.closest('button')) continue;
			if (bar.contains(under) || window.target!.contains(under)) return { x, y };
		}

		throw new Error('No double-clickable spot on the header');
	});
}

/**
 * The drop handler reads the last drag position, which a bare click never updates.
 * Prime it so the clicks stay put instead of being read as a drop on the left edge.
 */
async function doubleClick(vulpOS: { page: any }, point: Point) {
	await vulpOS.page.evaluate((point: Point) => window.windowManager.setPointerPosition(point.x, point.y), point);
	await vulpOS.page.mouse.dblclick(point.x, point.y);
}

test('double clicking the header maximizes and restores', async ({ vulpOS }) => {
	const window = await vulpOS.openCube();

	await doubleClick(vulpOS, await headerPoint(window));
	await expect.poll(() => vulpOS.state(window).then(state => state.maximized)).toBe(true);
	expect((await vulpOS.state(window)).heightSnapped).toBe(false);

	await doubleClick(vulpOS, await headerPoint(window));
	await expect.poll(() => vulpOS.state(window).then(state => state.maximized)).toBe(false);
});

test('double clicking the top border height-snaps instead of maximizing', async ({ vulpOS }) => {
	const window = await vulpOS.openCube();
	await vulpOS.enableAeroSnap();
	const before = await vulpOS.state(window);
	const area = await vulpOS.measure(window);

	const top = await vulpOS.sizerPoint(window, 1);
	const onTop = await vulpOS.page.evaluate((point: Point) =>
		document.elementFromPoint(point.x, point.y)?.classList.contains('sizer-1'), top);
	expect(onTop).toBe(true);

	await doubleClick(vulpOS, top);
	await expect.poll(() => vulpOS.state(window).then(state => state.heightSnapped)).toBe(true);
	const snapped = await vulpOS.state(window);
	expect(snapped.maximized).toBe(false);
	const drawn = await vulpOS.measure(window);
	expectNear(drawn.y, area.sectionY);
	expectNear(drawn.height, area.sectionHeight);

	await doubleClick(vulpOS, await vulpOS.sizerPoint(window, 1));
	await expect.poll(() => vulpOS.state(window).then(state => state.heightSnapped)).toBe(false);
	const restored = await vulpOS.state(window);
	expect(restored.maximized).toBe(false);
	expectNear(restored.height, before.height);
});

test('double clicking a side edge leaves the window alone', async ({ vulpOS }) => {
	const window = await vulpOS.openCube();
	await vulpOS.enableAeroSnap();
	const area = await vulpOS.measure(window);
	const point = { x: area.x + area.width - 5, y: area.y + 25 };

	const onEdge = await vulpOS.page.evaluate((point: Point) =>
		document.elementFromPoint(point.x, point.y)?.classList.contains('sizer-2'), point);
	expect(onEdge).toBe(true);

	await doubleClick(vulpOS, point);
	await vulpOS.page.waitForTimeout(100);
	const state = await vulpOS.state(window);
	expect(state.maximized).toBe(false);
	expect(state.heightSnapped).toBe(false);
});
