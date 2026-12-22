import { test, expect } from './VulpOSTester';

test.use({ headless: true, channel: 'chrome' });

async function booted(page: import('@playwright/test').Page) {
	await page.waitForFunction(() => {
		const os = (window as any).os;
		return Boolean(os && os._layoutReady);
	}, null, { timeout: 20000 });
}

test('galaxy parse debug', async ({ vulpOS }) => {
	const page = vulpOS.page;
	await booted(page);

	const info = await page.evaluate(async () => {
		const am = (window as any).appManager;
		const app = am.getApp('galaxy');
		const url = app.distSrc || app.src;
		const html = await (window as any).Helpers.fetchHtmlString(url);
		const parser = new DOMParser();
		const doc = parser.parseFromString(html, 'text/html');
		return {
			bodyLength: doc.body ? doc.body.innerHTML.length : 0,
			bodySnippet: doc.body ? doc.body.innerHTML.slice(0, 300) : null,
			scriptCount: doc.querySelectorAll('script').length,
		};
	});
	console.log('INFO:', JSON.stringify(info));
});
