import { test as base, expect, Page, JSHandle } from '@playwright/test';
import type { CDPSession } from 'playwright-core';

export type DialogHandle = JSHandle<Dialog>;

/** A viewport point, which is all the pointer helpers speak. */
export type Point = { x: number; y: number };

export class VulpOSTester {

	constructor(readonly page: Page) {}

	async assertWindowManagerExists() {
		const exists = await this.page.evaluate(() =>
			typeof window.windowManager !== 'undefined'
		);

		expect(exists).toBe(true);
	}

	async assertAppManagerExists() {
		const exists = await this.page.evaluate(() =>
			typeof window.appManager !== 'undefined'
		);

		expect(exists).toBe(true);
	}

	async getWindow(windowId: string) {
		const dialog = await this.page.evaluateHandle((windowId) => window.windowManager.windows[windowId], windowId);

		expect(await dialog.evaluate(window => window !== undefined)).toBe(true);

		return dialog as DialogHandle;
	}

	async installApp(id = 'cube', name = 'Cube', path = './Applications/Cube/cube.html') {
		await this.page.evaluate(({ path, name, id }) => {
			window.windowManager.installApp(path, name, id);
		}, { path, name, id });

		return this.getWindow(id);
	}

	async assertAppInstalled(windowId: string) {
		await this.getWindow(windowId);
	}

	async assertWindowOpen(window: DialogHandle) {
		const open = await window.evaluate(window =>
			window.isOpen === true
		);

		expect(open).toBe(true);
	}

	async assertWindowClosed(window: DialogHandle) {
		const open = await window.evaluate(window =>
			window.isOpen === true
		);

		expect(open).toBe(false);
	}

	async assertWindowMaximized(window: DialogHandle) {
		const maximized = await window.evaluate(window =>
			window.maximized === true
		);

		expect(maximized).toBe(true);
	}

	async assertWindowNotMaximized(window: DialogHandle) {
		const maximized = await window.evaluate(window =>
			window.maximized === true
		);

		expect(maximized).toBe(false);
	}

	openWindow = async (window: DialogHandle) => window.evaluate(dialog => dialog.open());
	launchWindow = async (window: DialogHandle) => window.evaluate(dialog => dialog.launch());

	async maximizeWindow(window: DialogHandle) {
		await window.evaluate(window => {
			window.maximize();
		});

		await this.page.waitForFunction(window =>
			window.maximized === true,
			window
		);
	}

	async unmaximizeWindow(window: DialogHandle) {
		await window.evaluate(window => window.toggleMaximized(false));

		await this.page.waitForFunction(window =>
			window.maximized === false,
			window
		);
	}

	async closeWindow(window: DialogHandle) {
		await window.evaluate(window => {
			window.close();
		});

		await this.page.waitForFunction(window =>
			window.isOpen === false,
			window
		);
	}

	/** Install, launch and wait until the window exists to be measured. */
	async openCube(id = 'cube', name = 'Cube') {
		const dialog = await this.installApp(id, name);

		await this.launchWindow(dialog);
		await this.assertWindowOpen(dialog);
		await this.page.waitForFunction((windowId) => {
			const target = window.windowManager.windows[windowId];
			return Boolean(target && target.target);
		}, id);

		return dialog;
	}

	/**
	 * Aero snap is off unless asked for. Its rAF throttle goes with it: it would queue
	 * the last move of a gesture behind a frame, so the drop could decide on a zone the
	 * indicator never put up.
	 */
	async enableAeroSnap() {
		await this.page.evaluate(() => {
			window.flags.aeroSnap = true;
			window.flags.updateRateLimit = false;
		});
	}

	/**
	 * The fixture turns animations off after load, so a test that needs the real
	 * transitions on asks for them here instead of reaching into `window.flags`.
	 */
	async setAnimations(enabled: boolean) {
		await this.page.evaluate((enabled) => {
			window.flags.useAnimations = enabled;
		}, enabled);
	}

	/** The geometry the snap code stores, which the CSS layer deliberately leaves alone. */
	async state(window: DialogHandle) {
		return window.evaluate(window => ({
			snapped: window.snapped,
			heightSnapped: window.heightSnapped,
			maximized: window.maximized,
			x: window.x,
			y: window.y,
			width: window.width,
			height: window.height,
		}));
	}

	/** The boxes on screen: the window itself, and the area every snap lays out against. */
	async measure(window: DialogHandle) {
		return window.evaluate(window => {
			const rect = window.target!.getBoundingClientRect();
			const section = document.getElementById('window-section');
			const area = section ? section.getBoundingClientRect() : rect;
			const dock = document.getElementById('dockapplist');
			const dockStyle = dock ? getComputedStyle(dock) : null;
			const taskbarHeight = dock && dockStyle && dockStyle.display !== 'none' ? dock.offsetHeight : 0;

			return {
				x: rect.x,
				y: rect.y,
				width: rect.width,
				height: rect.height,
				sectionX: area.x,
				sectionY: area.y,
				sectionWidth: area.width,
				sectionHeight: area.height,
				taskbarHeight: taskbarHeight,
			};
		});
	}

	/**
	 * Whether the snap indicator is offering anything right now. It starts out as a
	 * border-only shell rather than a hidden one, so its size is part of the answer
	 * as much as the class is.
	 */
	async snapIndicatorShown() {
		return this.page.evaluate(() => {
			const element = document.getElementById('window-snap');
			if (!element || element.classList.contains('hidden')) return false;

			const rect = element.getBoundingClientRect();
			return rect.width > 10 && rect.height > 10;
		});
	}

	/**
	 * Somewhere on the title bar a drag will actually start from: it refuses to begin
	 * on a button, and on a narrow window the buttons can swallow the whole middle of
	 * the bar, so walk it from end to end instead. Points an edge sizer is covering
	 * fall out anyway, because the sizer is not inside the bar.
	 */
	async titleBarPoint(window: DialogHandle) {
		return window.evaluate(window => {
			const bar = window.titleBar || window.target!;
			const rect = bar.getBoundingClientRect();
			const y = rect.y + rect.height / 2;

			for (let i = 1; i < 20; i++) {
				const x = rect.x + (rect.width * i) / 20;
				const under = document.elementFromPoint(x, y);
				const interactive = under && under.closest('button, a, input, select, label, output, [contenteditable]');

				if (under && (bar.contains(under) || window.target!.contains(under)) && !interactive) return { x, y };
			}

			throw new Error('No draggable spot on the title bar');
		});
	}

	/** The centre of a resize sizer: 1 top, 2 right, 3 bottom, 4 left. */
	async sizerPoint(window: DialogHandle, direction: number) {
		return window.evaluate((window, direction) => {
			const target = window.target!;
			const sizer = target.querySelector<HTMLElement>('.sizer-' + direction);
			const rect = sizer ? sizer.getBoundingClientRect() : target.getBoundingClientRect();

			return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
		}, direction);
	}

	async grabAt(point: Point) {
		await this.page.mouse.move(point.x, point.y);
		await this.page.mouse.down();
	}

	async moveTo(point: Point) {
		await this.page.mouse.move(point.x, point.y, { steps: 12 });
	}

	async release() {
		await this.page.mouse.up();
	}

	/** A whole gesture: press at `from`, drag to `to`, let go. */
	async drag(from: Point, to: Point) {
		await this.grabAt(from);
		await this.moveTo(to);
		await this.release();
	}

	/**
	 * Trusted touch input through CDP, so the page sees real pointerType: "touch"
	 * events rather than synthetic MouseEvents. Only used for the touch drag path,
	 * which mouse helpers cannot reach. The whole gesture runs on one session: CDP
	 * tracks the touch sequence per session, so a fresh one per event would reset it.
	 */
	private async touchPoints(client: CDPSession, points: Point[]) {
		await client.send('Input.dispatchTouchEvent', {
			type: points.length > 1 ? 'touchMove' : 'touchStart',
			touchPoints: points.map(function (p) { return { x: p.x, y: p.y }; }),
		});
	}

	private async touchEnd(client: CDPSession) {
		await client.send('Input.dispatchTouchEvent', {
			type: 'touchEnd',
			touchPoints: [],
		});
	}

	/** A whole touch gesture: press at `from`, drag to `to`, let go. */
	async touchDrag(from: Point, to: Point) {
		const client = await this.page.context().newCDPSession(this.page);
		try {
			await this.touchPoints(client, [from]);
			// A few interpolated stops, the way a finger actually travels.
			const steps = 8;
			for (let i = 1; i <= steps; i++) {
				const t = i / steps;
				await this.touchPoints(client, [{
					x: from.x + (to.x - from.x) * t,
					y: from.y + (to.y - from.y) * t,
				}]);
			}
			await this.touchEnd(client);
		} finally {
			await client.detach();
		}
		// Let any pointerup handlers and rAF frames settle before measuring.
		await this.page.waitForTimeout(50);
	}
}

export const test = base.extend<{ vulpOS: VulpOSTester }>({
	vulpOS: async ({ page }, use) => {

		await page.goto('http://localhost:3621/');
		await page.waitForFunction(() => {
			const overlay = document.getElementById('overlay');
			return !overlay || !overlay.classList.contains('open');
		}, null, { timeout: 15000 });

		const vulpOS = new VulpOSTester(page);
		await vulpOS.setAnimations(false);

		await use(vulpOS);
	},
});

export { expect };
