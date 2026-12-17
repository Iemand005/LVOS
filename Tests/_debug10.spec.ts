import { test } from '@playwright/test';
test('debug10', async ({ page }) => {
  await page.goto('http://localhost:3621/');
  await page.waitForTimeout(3000);
  const src = await page.evaluate(async () => {
    const r = await fetch('/Scripts/DesktopManager.js', { cache: 'no-store' });
    const t = await r.text();
    return t.includes('__dmInitCalled');
  });
  console.log('FETCH HAS FLAG:', src);
});
