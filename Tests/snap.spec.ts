import { test, expect } from './VulpOSTester';

/**
 * Pixel measurements of a layout that is not pixel-aligned to begin with: subpixel
 * rounding, and a border or two between the box CSS fills and the box we measure.
 */
function expectNear(actual: number, expected: number, tolerance = 4) {
	expect(Math.abs(actual - expected)).toBeLessThanOrEqual(tolerance);
}

test('tiles a window dropped on the left edge and lets go when it is dragged away', async ({ vulpOS }) => {
	const window = await vulpOS.openCube();
	await vulpOS.enableAeroSnap();

	// The pointer picks the zone, so the window tiles however it was grabbed, as long
	// as the pointer itself lands on the edge.
	await vulpOS.drag(await vulpOS.titleBarPoint(window), { x: 2, y: 400 });

	expect((await vulpOS.state(window)).snapped).toBe(true);

	const tiled = await vulpOS.measure(window);
	expectNear(tiled.width, tiled.sectionWidth / 2);
	expectNear(tiled.x, tiled.sectionX);

	// Away from every edge again, the floating geometry underneath comes straight back.
	const centre = {
		x: tiled.sectionX + tiled.sectionWidth / 2,
		y: tiled.sectionY + tiled.sectionHeight / 2,
	};
	await vulpOS.drag(await vulpOS.titleBarPoint(window), centre);

	expect((await vulpOS.state(window)).snapped).toBe(false);
});

test('maximize button unsnaps a snapped window and swaps the icon', async ({ vulpOS }) => {
	const window = await vulpOS.openCube();
	await vulpOS.enableAeroSnap();
	const before = await vulpOS.measure(window);
	const icon = () => window.evaluate(dialog => {
		const button = ((dialog as any)._maximizeButton || dialog.getButton(1)) as HTMLButtonElement;
		const maxIcon = button.querySelector('.maximize-icon') as HTMLElement | null;
		const restoreIcon = button.querySelector('.restore-icon') as HTMLElement | null;
		return {
			restored: button.classList.contains('restored'),
			maximizeVisible: !!maxIcon && getComputedStyle(maxIcon).display !== 'none',
			restoreVisible: !!restoreIcon && getComputedStyle(restoreIcon).display !== 'none',
		};
	});

	expect(await icon()).toEqual({ restored: false, maximizeVisible: true, restoreVisible: false });

	await vulpOS.drag(await vulpOS.titleBarPoint(window), { x: 2, y: 400 });
	await expect.poll(() => vulpOS.state(window).then(state => state.snapped), { timeout: 4000 }).toBe(true);
	expect(await icon()).toEqual({ restored: true, maximizeVisible: false, restoreVisible: true });

	await window.evaluate(dialog => (((dialog as any)._maximizeButton || dialog.getButton(1)) as HTMLButtonElement).click());
	await expect.poll(() => vulpOS.state(window).then(state => state.snapped), { timeout: 4000 }).toBe(false);
	expect((await vulpOS.state(window)).maximized).toBe(false);
	expect(await icon()).toEqual({ restored: false, maximizeVisible: true, restoreVisible: false });

	const after = await vulpOS.measure(window);
	expectNear(after.width, before.width);
});

test('maximizing a snapped window keeps the restore icon', async ({ vulpOS }) => {
	const window = await vulpOS.openCube();
	await vulpOS.enableAeroSnap();
	const icon = () => window.evaluate(dialog => {
		const button = (dialog as any)._maximizeButton as HTMLButtonElement | null
			|| dialog.target?.querySelector('.window-buttons button .maximize-icon')?.closest('button') as HTMLButtonElement | null
			|| dialog.getButton(1)!;
		const maxIcon = button.querySelector('.maximize-icon') as HTMLElement | null;
		const restoreIcon = button.querySelector('.restore-icon') as HTMLElement | null;
		return {
			restored: button.classList.contains('restored'),
			maximizeVisible: !!maxIcon && getComputedStyle(maxIcon).display !== 'none',
			restoreVisible: !!restoreIcon && getComputedStyle(restoreIcon).display !== 'none',
		};
	});

	await vulpOS.drag(await vulpOS.titleBarPoint(window), { x: 2, y: 400 });
	await expect.poll(() => vulpOS.state(window).then(state => state.snapped), { timeout: 4000 }).toBe(true);
	expect(await icon()).toEqual({ restored: true, maximizeVisible: false, restoreVisible: true });

	await window.evaluate(dialog => dialog.maximize());
	await expect.poll(() => vulpOS.state(window).then(state => state.maximized), { timeout: 4000 }).toBe(true);
	expect(await icon()).toEqual({ restored: true, maximizeVisible: false, restoreVisible: true });
});

test('expands the snap indicator on touch sizer pointerdown, before any move', async ({ vulpOS }) => {
	const window = await vulpOS.openCube();
	await vulpOS.enableAeroSnap();
	await vulpOS.setAnimations(true);

	const windowRect = await vulpOS.measure(window);
	const bottomSizer = await vulpOS.sizerPoint(window, 3);

	const readSnap = () => vulpOS.page.evaluate(() => {
		const element = document.getElementById('window-snap') as HTMLElement;
		const rect = element.getBoundingClientRect();
		return {
			hidden: element.classList.contains('hidden'),
			animating: element.classList.contains('animating'),
			top: rect.top,
			left: rect.left,
			right: rect.right,
			bottom: rect.bottom,
		};
	});

	const client = await vulpOS.page.context().newCDPSession(vulpOS.page);
	try {
		await client.send('Input.dispatchTouchEvent', {
			type: 'touchStart',
			touchPoints: [{ x: bottomSizer.x, y: bottomSizer.y }],
		});

		const started = await readSnap();
		expect(started.hidden).toBe(false);
		expect(started.animating).toBe(true);

		await expect.poll(async () => (await readSnap()).bottom, { timeout: 1000 })
			.toBeGreaterThan(windowRect.y + windowRect.height + 10);

		const expanded = await readSnap();
		expectNear(expanded.top, windowRect.y);
		expectNear(expanded.left, windowRect.x);
		expectNear(expanded.right, windowRect.x + windowRect.width);
	} finally {
		await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
		await client.detach();
	}
});

test('offers full height while resizing to the bottom edge, and only snaps on release', async ({ vulpOS }) => {
	const window = await vulpOS.openCube();
	await vulpOS.enableAeroSnap();

	const before = await vulpOS.state(window);
	const area = await vulpOS.measure(window);
	const bottomSizer = await vulpOS.sizerPoint(window, 3);

	// Hold the gesture on the edge: the indicator goes up to say what is on offer, but
	// the window is still its own until the drop says otherwise.
	await vulpOS.grabAt(bottomSizer);
	await vulpOS.moveTo({ x: bottomSizer.x, y: area.sectionY + area.sectionHeight - 1 });

	expect(await vulpOS.snapIndicatorShown()).toBe(true);
	const offered = await vulpOS.state(window);
	expect(offered.heightSnapped).toBe(false);
	// The resize that ran up to the edge is what leaves a size behind for the snap to
	// keep, so the gesture did have to change the window.
	expect(offered.height).toBeGreaterThan(before.height);

	await vulpOS.release();

	// Now the state is on: drawn edge to edge vertically while the geometry it keeps
	// underneath is the size the gesture left at, which is what leaving it hands back.
	const snapped = await vulpOS.state(window);
	expect(snapped.heightSnapped).toBe(true);
	expect(snapped.y).toBe(0);
	expect(snapped.height).toBe(offered.height);

	const drawn = await vulpOS.measure(window);
	expectNear(drawn.y, drawn.sectionY);
	expectNear(drawn.height, drawn.sectionHeight);
	expect(await vulpOS.snapIndicatorShown()).toBe(false);

	// Pulling it back down is the only thing that lets it go.
	const titleBar = await vulpOS.titleBarPoint(window);
	await vulpOS.drag(titleBar, { x: titleBar.x, y: titleBar.y + 120 });

	const released = await vulpOS.state(window);
	expect(released.heightSnapped).toBe(false);
	expect(released.height).toBe(offered.height);
	expectNear((await vulpOS.measure(window)).height, offered.height);
});

test('leaves a window alone when a resize never reaches the edge', async ({ vulpOS }) => {
	const window = await vulpOS.openCube();
	await vulpOS.enableAeroSnap();

	const bottomSizer = await vulpOS.sizerPoint(window, 3);

	// Shrink from the bottom instead: the edge starts wherever the window was placed
	// and moves away from the screen, so there is nothing to offer.
	await vulpOS.grabAt(bottomSizer);
	expect(await vulpOS.snapIndicatorShown()).toBe(false);

	await vulpOS.moveTo({ x: bottomSizer.x, y: bottomSizer.y - 150 });

	const shrunk = await vulpOS.measure(window);
	expect(shrunk.y + shrunk.height).toBeLessThan(shrunk.sectionY + shrunk.sectionHeight - 40);
	expect(await vulpOS.snapIndicatorShown()).toBe(false);

	await vulpOS.release();

	expect((await vulpOS.state(window)).heightSnapped).toBe(false);
	expect(await vulpOS.snapIndicatorShown()).toBe(false);
});

test('tiles a window dragged to the side with touch, even while animations run', async ({ vulpOS }) => {
	const window = await vulpOS.openCube();
	await vulpOS.enableAeroSnap();

	// The touch drop path restores the drag scale after the snap applies. With
	// animations on, that restore runs its own animation on the window element, which
	// cancels the pending class application — the indicator offers the snap and the
	// window then stays floating. Reproducing that needs the transitions on.
	await vulpOS.setAnimations(true);

	const titleBar = await vulpOS.titleBarPoint(window);
	await vulpOS.touchDrag(titleBar, { x: 2, y: 400 });

	const snapped = await vulpOS.state(window);
	expect(snapped.snapped).toBe(true);

	await vulpOS.page.waitForTimeout(800);
	const tiled = await vulpOS.measure(window);
	expectNear(tiled.width, tiled.sectionWidth / 2);
	expectNear(tiled.x, tiled.sectionX);
});

test('tiles a window dropped on the right edge', async ({ vulpOS }) => {
	const window = await vulpOS.openCube();
	await vulpOS.enableAeroSnap();

	const before = await vulpOS.measure(window);
	const start = await vulpOS.titleBarPoint(window);
	await vulpOS.drag(start, { x: before.sectionX + before.sectionWidth - 2, y: start.y });

	expect((await vulpOS.state(window)).snapped).toBe(true);

	const tiled = await vulpOS.measure(window);
	expectNear(tiled.width, tiled.sectionWidth / 2);
	expectNear(tiled.x + tiled.width, tiled.sectionX + tiled.sectionWidth);
});

test('lets go of a full-height snap by dragging the top edge down', async ({ vulpOS }) => {
	const window = await vulpOS.openCube();
	await vulpOS.enableAeroSnap();

	// Enter full-height snap the same way the offer test does: resize to the bottom
	// edge and drop there.
	const area = await vulpOS.measure(window);
	const bottomSizer = await vulpOS.sizerPoint(window, 3);
	await vulpOS.grabAt(bottomSizer);
	await vulpOS.moveTo({ x: bottomSizer.x, y: area.sectionY + area.sectionHeight - 1 });
	await vulpOS.release();

	expect((await vulpOS.state(window)).heightSnapped).toBe(true);

	// The top edge of the drawn frame is what the user holds: grab it and pull down.
	// The resize has to start from the full height the window is drawn at, not from
	// the size stored underneath the CSS layer, or the top edge would not follow.
	const topSizer = await vulpOS.sizerPoint(window, 1);
	const pulled = 120;
	await vulpOS.drag(topSizer, { x: topSizer.x, y: topSizer.y + pulled });

	const released = await vulpOS.state(window);
	expect(released.heightSnapped).toBe(false);
	expectNear(released.y, pulled);
	expectNear(released.height, area.sectionHeight - pulled);

	const drawn = await vulpOS.measure(window);
	expectNear(drawn.y, drawn.sectionY + pulled);
	expectNear(drawn.height, drawn.sectionHeight - pulled);
});

test('eases the indicator in from behind the window, not from where it was last hidden', async ({ vulpOS }) => {
	const dialog = await vulpOS.openCube();
	await vulpOS.enableAeroSnap();

	// The indicator is one shared element that spends most of its life hidden at the
	// last window it dropped behind. Coming back up it must ease in from behind the
	// window the offer is about, not fly in from the window it was parked at.
	await vulpOS.setAnimations(true);

	const from = await dialog.evaluate(async (d: any) => {
		const ext = window.windowManager.getExtension('window-snap') as any;
		const snap = ext && (ext._instance || ext.instance);
		const el = document.getElementById('window-snap') as HTMLElement;
		if (!snap || !el) return { top: 0, left: 0, right: 0, bottom: 0 };

		// The state a finished drag leaves behind: hidden, parked somewhere else.
		el.classList.add('hidden');
		el.classList.remove('animating');
		el.style.inset = '10px 10px 10px 10px';
		void el.offsetWidth;

		snap._snapped = '';
		snap.snap('left', d);

		// Let the snap's rAF install the target so its transition exists, then read the
		// geometry it is easing away from.
		await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

		const transitions = el.getAnimations().filter(a => a instanceof CSSTransition) as CSSTransition[];
		const inset: Record<string, number> = {};
		for (const t of transitions) inset[t.transitionProperty] = parseFloat(((t.effect as KeyframeEffect).getKeyframes()[0] as any)[t.transitionProperty]);
		return inset;
	});

	expect(from.top).not.toBe(10);
	expect(from.left).not.toBe(10);
	expect(from.right).not.toBe(10);
	expect(from.bottom).not.toBe(10);
});

test('keeps the right window on the right half when unsnapping the left window', async ({ vulpOS }) => {
	const win1 = await vulpOS.openCube();
	const win2 = await vulpOS.openCube('cube2', 'Cube 2');
	await vulpOS.enableAeroSnap();

	const area = await vulpOS.measure(win2);
	await vulpOS.drag(await vulpOS.titleBarPoint(win2), { x: area.sectionX + area.sectionWidth - 2, y: 400 });
	await win1.evaluate(d => (d as any).activate());
	await vulpOS.drag(await vulpOS.titleBarPoint(win1), { x: 2, y: 400 });

	expect((await vulpOS.state(win1)).snapped).toBe(true);
	expect((await vulpOS.state(win2)).snapped).toBe(true);

	const tiled = await vulpOS.measure(win2);
	const centre = {
		x: tiled.sectionX + tiled.sectionWidth / 2,
		y: tiled.sectionY + tiled.sectionHeight / 2,
	};

	// Unsnap left window by dragging it to center
	await vulpOS.drag(await vulpOS.titleBarPoint(win1), centre);
	expect((await vulpOS.state(win1)).snapped).toBe(false);

	// Right window should remain snapped on right half
	const after = await vulpOS.state(win2);
	expect(after.snapped).toBe(true);
	const afterMeasured = await vulpOS.measure(win2);
	expectNear(afterMeasured.width, afterMeasured.sectionWidth / 2);
	expectNear(afterMeasured.x, afterMeasured.sectionX + afterMeasured.sectionWidth / 2);
});
