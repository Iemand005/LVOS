import { test } from '@playwright/test';
test('debug2', async ({ page }) => {
  await page.goto('http://localhost:3621/');
  await page.waitForTimeout(3000);
  const info = await page.evaluate(() => ({
    initApps: typeof (window as any).initApps,
    dockAppList: typeof (window as any).dockAppList,
    desktopManager: !!window.desktopManager,
    desktops: window.desktopManager ? window.desktopManager.desktops.length : -1,
  }));
  console.log('DEBUG2:', JSON.stringify(info));
});
