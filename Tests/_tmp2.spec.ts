import { test, expect } from '@playwright/test';
test.use({ headless: true, channel: 'chrome' });
test('tmp2', async ({ page }) => {
  await page.goto('http://localhost:3621/');
  await page.waitForFunction(() => !document.getElementById('overlay')?.classList.contains('open'), null, { timeout: 15000 });
  await page.evaluate(() => window.windowManager.installApp('./Applications/Files/explorer.html', 'Files', 'files'));
  await page.evaluate(() => window.windowManager.windows['files'].launch());
  await page.waitForTimeout(3000);
  const frame = page.frameLocator('iframe[src*="explorer.html"]');
  const count = await frame.locator('script[src*="VulpAPI.js"]').count();
  console.log('COUNT', count);
  const errs = await page.evaluate(() => (window as any).__errs || []);
  console.log('ERRS', errs);
});
