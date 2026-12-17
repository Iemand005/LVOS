import { test } from '@playwright/test';
test('debug6', async ({ page }) => {
  page.on('console', m => console.log('PAGE:', m.text()));
  page.on('pageerror', e => console.log('PAGEERROR:', e.message));
  await page.goto('http://localhost:3621/');
  await page.waitForTimeout(3000);
});
