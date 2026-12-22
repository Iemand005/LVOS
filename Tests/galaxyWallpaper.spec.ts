import { test, expect } from './VulpOSTester';
import type { Frame } from '@playwright/test';

test.use({ headless: true, channel: 'chrome' });

async function booted(page: import('@playwright/test').Page) {
	await page.waitForFunction(() => Boolean((window as any).os && (window as any).os._layoutReady), null, { timeout: 20000 });
}

/** Returns the galaxy wallpaper frames paired with their desktop index. */
async function galaxyFrames(page: import('@playwright/test').Page): Promise<Map<number, Frame>> {
	const result = new Map<number, Frame>();
	for (const frame of page.frames()) {
		console.log('FRAME', frame.url());
		if (!frame.url().includes('GalaxyWallpaper')) continue;
		const idx = await frame.evaluate(() => {
			const el = window.frameElement;
			if (!el || !window.parent || !window.parent.document) return -1;
			const sections = Array.from(window.parent.document.querySelectorAll('.window-section'));
			console.log('DIAG', el.tagName, el.id, sections.length, sections.map((s) => s.contains(el)));
			return sections.indexOf(el.closest('.window-section'));
		}).catch((e) => { console.log('EVAL ERR', String(e)); return -1; });
		console.log('IDX', idx);
		if (idx >= 0) result.set(idx, frame);
	}
	return result;
}

async function instrument(frame: Frame) {
	await frame.waitForFunction(() => Boolean((window as any).galaxy && (window as any).galaxy.C));
	await frame.evaluate(() => {
		const g = (window as any).galaxy;
		if (g.__instrumented) return;
		g.__instrumented = true;
		(window as any).__drawCount = 0;
		const orig = g._drawFrame.bind(g);
		g._drawFrame = function (ms: number) { (window as any).__drawCount++; return orig(ms); };
	});
}

async function snapshot(page: import('@playwright/test').Page) {
	const frames = await galaxyFrames(page);
	const out: Array<{ index: number; paused: boolean; draws: number; hiddenByDesktop: boolean }> = [];
	for (const [index, frame] of frames) {
		out.push(await frame.evaluate((i) => {
			const g = (window as any).galaxy;
			return {
				index: i,
				paused: !!(g && g.paused),
				hiddenByDesktop: !!(g && g._hiddenByDesktop),
				draws: (window as any).__drawCount || 0,
			};
		}, index));
	}
	return out.sort((a, b) => a.index - b.index);
}

test('galaxy wallpaper pauses on off-screen desktops and resumes when selected', async ({ vulpOS }) => {
	const page = vulpOS.page;
	await booted(page);

	await page.evaluate(() => {
		const dm = (window as any).desktopManager;
		const src = (window as any).appManager.getApp('galaxy').src;
		dm.applyRegisteredWallpaper('galaxy');
		dm.desktopIndex = 0;
		// Simulate galaxy as the default wallpaper cloned onto every desktop.
		Array.from(document.querySelectorAll('.window-section')).forEach((s) => {
			const frame = s.querySelector<HTMLIFrameElement>('#wallpaper iframe');
			if (frame && frame.getAttribute('src') !== src) frame.src = src;
		});
	});

	// Wait for all three desktop wallpaper iframes to have loaded the galaxy app.
	await page.waitForFunction(() => {
		return document.querySelectorAll('.window-section').length >= 3 &&
			Array.from(document.querySelectorAll('.window-section'))
				.every((s) => {
					const f = s.querySelector<HTMLIFrameElement>('#wallpaper iframe');
					return f && f.contentWindow && (f.contentWindow as any).galaxy;
				});
	}, null, { timeout: 20000 });

	const frames = await galaxyFrames(page);
	expect(frames.size).toBeGreaterThanOrEqual(3);
	for (const frame of frames.values()) await instrument(frame);

	// Deterministic wait for the host visibility sync to mark desktop 0 active.
	await page.waitForFunction(() => {
		const g = document.querySelectorAll('.window-section')[0]?.querySelector<HTMLIFrameElement>('#wallpaper iframe')?.contentWindow as any;
		return g && g.galaxy && !g.galaxy._hiddenByDesktop;
	}, null, { timeout: 10000 });

	const first = await snapshot(page);
	expect(first.length).toBe(3);
	expect(first[0].paused).toBe(false);
	expect(first[1].paused).toBe(true);
	expect(first[2].paused).toBe(true);

	const before = await snapshot(page);
	await page.waitForTimeout(500);
	const after = await snapshot(page);
	expect(after[0].draws).toBeGreaterThan(before[0].draws);
	expect(after[1].draws).toBe(before[1].draws);
	expect(after[2].draws).toBe(before[2].draws);

	// Switch to the second desktop: only its wallpaper may animate.
	await page.evaluate(() => { (window as any).desktopManager.desktopIndex = 1; });
	await page.waitForFunction(() => {
		const g = document.querySelectorAll('.window-section')[1]?.querySelector<HTMLIFrameElement>('#wallpaper iframe')?.contentWindow as any;
		return g && g.galaxy && !g.galaxy._hiddenByDesktop;
	}, null, { timeout: 10000 });
	const midBefore = await snapshot(page);
	await page.waitForTimeout(500);
	const midAfter = await snapshot(page);
	expect(midAfter[0].paused).toBe(true);
	expect(midAfter[1].paused).toBe(false);
	expect(midAfter[2].paused).toBe(true);
	expect(midAfter[0].draws).toBe(midBefore[0].draws);
	expect(midAfter[1].draws).toBeGreaterThan(midBefore[1].draws);
	expect(midAfter[2].draws).toBe(midBefore[2].draws);
});

test('galaxy accent color keeps following live aura color changes', async ({ vulpOS }) => {
	const page = vulpOS.page;
	await booted(page);

	await page.evaluate(() => {
		(window as any).desktopManager.applyRegisteredWallpaper('galaxy');
		(window as any).desktopManager.desktopIndex = 0;
	});

	await page.waitForFunction(() => {
		const f = document.querySelector<HTMLIFrameElement>('#window-section #wallpaper iframe');
		return f && f.contentWindow && (f.contentWindow as any).galaxy;
	}, null, { timeout: 20000 });

	console.log('MAIN DIAG', await page.evaluate(() => ({
		ancestry: (() => { const f = document.querySelector('iframe'); const a = []; let n = f; while (n && a.length < 8) { a.push(n.tagName + '#' + n.id + '.' + n.className); n = n.parentElement; } return a; })(),
		sectionCount: document.querySelectorAll('.window-section').length,
		wallpaperCount: document.querySelectorAll('#wallpaper').length,
		exposeFlag: (window as any).flags.exposeAndDesktops,
		scrollTabs: !!(window as any).desktopManager.scrollTabs,
		desktops: (window as any).desktopManager.desktops.length,
		bodyClass: document.body.className,
		iframes: Array.from(document.querySelectorAll('iframe')).map((f) => ({
			src: f.getAttribute('src'),
			id: f.id,
			inSection: Array.from(document.querySelectorAll('.window-section')).indexOf(f.closest('.window-section')),
			hasGalaxy: !!f.contentWindow && !!(f.contentWindow as any).galaxy,
			sandbox: f.getAttribute('sandbox'),
		})),
	})));
	console.log('OLD DIAG', await page.evaluate(() => Array.from(document.querySelectorAll('iframe')).map((f) => ({
		src: f.getAttribute('src'),
		id: f.id,
		inSection: Array.from(document.querySelectorAll('.window-section')).indexOf(f.closest('.window-section')),
		hasGalaxy: !!f.contentWindow && !!(f.contentWindow as any).galaxy,
		sandbox: f.getAttribute('sandbox'),
	}))));
	const active = (await galaxyFrames(page)).get(0);
	expect(active).toBeTruthy();
	await instrument(active!);

	await page.waitForFunction(() => {
		const g = (document.querySelector<HTMLIFrameElement>('#window-section #wallpaper iframe')?.contentWindow as any)?.galaxy;
		return g && !g.paused;
	}, null, { timeout: 10000 });

	const colors = [{ r: 255, g: 85, b: 0 }, { r: 0, g: 255, b: 170 }];
	const keys: unknown[] = [];
	for (const color of colors) {
		await page.evaluate((c) => {
			(window as any).os.pushAudioVisualizerData({
				frequencyBins: new Uint8Array(256).fill(180),
				timeDomain: new Uint8Array(256).fill(128),
				binCount: 256,
				timestamp: Date.now(),
				color: c,
			});
		}, color);
		await page.waitForTimeout(250);
		keys.push(await active!.evaluate(() => {
			const g = (window as any).galaxy;
			return { aura: g.auraColor, key: g._auraColorKey };
		}));
	}
	expect(keys[0]).not.toEqual(keys[1]);
});
