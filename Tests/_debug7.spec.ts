import { test } from '@playwright/test';
test('debug7', async ({ page }) => {
  await page.goto('http://localhost:3621/');
  await page.waitForTimeout(3000);
  const before = await page.evaluate(() => window.desktopManager.desktops.length);
  await page.evaluate(() => { window.desktopManager.init(); });
  const after = await page.evaluate(() => window.desktopManager.desktops.length);
  const flag = await page.evaluate(() => window.__dmInitCalled);
  const onLoad = await page.evaluate(() => window.__onLoadCalled);
  console.log('BEFORE', before, 'AFTER', after, 'FLAG', flag, 'ONLOAD', onLoad);
});
