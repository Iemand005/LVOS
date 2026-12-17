import { test } from '@playwright/test';
test('debug4', async ({ page }) => {
  page.on('console', m => console.log('PAGE:', m.text()));
  await page.goto('http://localhost:3621/');
  await page.waitForTimeout(3000);
});
