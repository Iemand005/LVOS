import { test } from '@playwright/test';

test('debug', async ({ page }) => {
  page.on('console', m => console.log('CONSOLE', m.type(), m.text()));
  page.on('pageerror', e => console.log('PAGEERROR', e.message));
  await page.goto('http://localhost:3621/');
  await page.waitForTimeout(8000);
  const state = await page.evaluate(() => ({ overlay: document.getElementById('overlay')?.className, flags: (window as any).flags, os: typeof (window as any).os }));
  console.log('STATE', JSON.stringify(state));
});