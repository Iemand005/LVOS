import { test, expect } from '@playwright/test';
test.use({ headless: true, channel: 'chrome' });
test('tmp', async ({ page }) => {
  await page.goto('http://localhost:3621/Applications/Files/explorer.html');
  await page.waitForTimeout(2000);
  const count = await page.locator('script[src*="VulpAPI.js"]').count();
  console.log('COUNT', count);
  const html = await page.content();
  console.log('HTML', html.slice(0,500));
});
