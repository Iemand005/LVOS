import { test } from '@playwright/test';
test('debug3', async ({ page }) => {
  await page.goto('http://localhost:3621/');
  await page.waitForTimeout(3000);
  const before = await page.evaluate(() => Object.keys(window.windowManager.windows));
  await page.evaluate(() => { try { (window as any).initApps(); } catch(e){ console.error(e); } });
  await page.waitForTimeout(1000);
  const after = await page.evaluate(() => Object.keys(window.windowManager.windows));
  console.log('BEFORE:', before);
  console.log('AFTER:', after);
});
