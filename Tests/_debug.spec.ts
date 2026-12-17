import { test } from '@playwright/test';
test('debug dock', async ({ page }) => {
  await page.goto('http://localhost:3621/');
  await page.waitForTimeout(3000);
  const info = await page.evaluate(() => ({
    dockAppList: !!document.getElementById('dockapplist'),
    dockButtons: Array.from(document.querySelectorAll('#dockapplist button')).map(b=>b.textContent),
    windows: Object.keys(window.windowManager.windows),
    wmExists: !!window.windowManager,
  }));
  console.log('DEBUG:', JSON.stringify(info));
});
