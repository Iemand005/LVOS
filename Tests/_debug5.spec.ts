import { test } from '@playwright/test';
test('debug5', async ({ page }) => {
  page.on('console', m => console.log('PAGE:', m.text()));
  await page.goto('http://localhost:3621/');
  await page.waitForTimeout(3000);
  const info = await page.evaluate(() => ({
    ctor: window.desktopManager.constructor.name,
    hasInit: typeof window.desktopManager.init,
    desktops: window.desktopManager.desktops.length,
    scrollTabs: !!window.desktopManager.scrollTabs,
    dmInitCalled: (window as any).__dmInitCalled,
    onLoadCalled: (window as any).__onLoadCalled,
  }));
  console.log('INFO5:', JSON.stringify(info));
});
