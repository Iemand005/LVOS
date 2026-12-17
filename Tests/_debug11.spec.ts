import { test } from '@playwright/test';
test('debug11', async ({ page }) => {
  await page.goto('http://localhost:3621/');
  await page.waitForTimeout(3000);
  const info = await page.evaluate(() => {
    const entries = performance.getEntriesByType('resource') as any[];
    const dm = entries.find(e => e.name.includes('DesktopManager'));
    return dm ? { name: dm.name, transferSize: dm.transferSize, encodedBodySize: dm.encodedBodySize } : null;
  });
  console.log('RESOURCE:', JSON.stringify(info));
});
