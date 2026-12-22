import { test, expect } from '@playwright/test';
test.use({ headless: true, channel: 'chrome' });
test('tmp3', async ({ page }) => {
  const logs: string[] = [];
  page.on('console', m => logs.push(m.text()));
  page.on('pageerror', e => logs.push('PAGEERROR: ' + e.message));
  await page.goto('http://localhost:3621/');
  await page.waitForFunction(() => !document.getElementById('overlay')?.classList.contains('open'), null, { timeout: 15000 });
  await page.evaluate(() => window.windowManager.installApp('./Applications/Files/explorer.html', 'Files', 'files'));
  await page.evaluate(() => window.windowManager.windows['files'].launch());
  await page.waitForTimeout(5000);
  const frame = page.frameLocator('iframe[src*="explorer.html"]');
  const count = await frame.locator('#file-view .file-item').count();
  console.log('FILECOUNT', count);
  console.log('LOGS', logs.slice(-20).join('\n'));
});
