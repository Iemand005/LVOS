import { test } from '@playwright/test';
test('debug8', async ({ page }) => {
  await page.goto('http://localhost:3621/');
  await page.waitForTimeout(3000);
  const src = await page.evaluate(() => window.desktopManager.init.toString());
  console.log('INIT_SRC', src.slice(0, 80));
});
