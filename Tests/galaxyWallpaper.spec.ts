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
		if (!frame.url().includes('GalaxyWallpaper')) continue;
		const idx = await frame.evaluate(() => {
			const el = window.frameElement;
			const dm = (window.parent as any).desktopManager;
			if (!el || !dm || !dm.desktops) return -1;
			return dm.desktops.findIndex((d: any) => d && d.target && d.target.contains(el));
		}).catch(() => -1);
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
		dm.desktops.forEach((d: any, i: number) => {
			if (i === 0) return;
			const host = d.target.querySelector('#wallpaper');
			if (!host) return;
			host.innerHTML = '';
			const frame = document.createElement('iframe');
			frame.id = 'wallpaper-frame';
			frame.src = src;
			host.appendChild(frame);
		});
	});

	// Wait for all three desktop wallpaper iframes to have loaded the galaxy app.
	await page.waitForFunction(() => {
		const dm = (window as any).desktopManager;
		return dm.desktops.length >= 3 && dm.desktops.every((d: any) => {
			const f = d.target.querySelector('#wallpaper iframe');
			return f && f.contentWindow && (f.contentWindow as any).galaxy;
		});
	}, null, { timeout: 20000 });

	const frames = await galaxyFrames(page);
	expect(frames.size).toBe(3);
	for (const frame of frames.values()) await instrument(frame);

	// Deterministic wait for the host visibility sync to mark desktop 0 active.
	await page.waitForFunction(() => {
		const dm = (window as any).desktopManager;
		const g = dm.desktops[0].target.querySelector('#wallpaper iframe')?.contentWindow as any;
		return g && g.galaxy && !g.galaxy._hiddenByDesktop;
	}, null, { timeout: 10000 });

	const first = await snapshot(page);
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
		const dm = (window as any).desktopManager;
		const g = dm.desktops[1].target.querySelector('#wallpaper iframe')?.contentWindow as any;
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
		const dm = (window as any).desktopManager;
		const f = dm.desktops[0].target.querySelector('#wallpaper iframe');
		return f && f.contentWindow && (f.contentWindow as any).galaxy;
	}, null, { timeout: 20000 });

	const active = (await galaxyFrames(page)).get(0);
	expect(active).toBeTruthy();
	await instrument(active!);

	await page.waitForFunction(() => {
		const g = (window as any).desktopManager.desktops[0].target.querySelector('#wallpaper iframe')?.contentWindow as any;
		return g && g.galaxy && !g.galaxy.paused;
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
