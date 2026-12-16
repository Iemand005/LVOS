import { test, expect } from '@playwright/test';
test.use({ headless: true, channel: 'chrome' });
test('debug os', async ({ page }) => {
  await page.goto('http://localhost:3621/');
  await page.waitForTimeout(5000);
  const info = await page.evaluate(() => ({
    hasWm: !!window.windowManager,
    hasOs: !!window.os,
    osSettings: !!(window.os && window.os.settings),
    hasAppManager: !!window.appManager,
    overlay: document.getElementById('overlay')?.className
  }));
  console.log('DEBUG OS:', JSON.stringify(info));
  expect(true).toBe(true);
});
