import { test as base } from '@playwright/test';

base('debug page errors', async ({ page }) => {
	page.on('pageerror', err => console.log('PAGEERROR', err.message));
	page.on('console', msg => { if (msg.type() === 'error') console.log('CONSOLE', msg.text()); });
	await page.goto('http://localhost:3621/');
	await page.waitForTimeout(3000);
	console.log('STATE', await page.evaluate(() => ({
		manager: typeof (window as any).windowManager,
		flags: typeof (window as any).flags
	})));
});
