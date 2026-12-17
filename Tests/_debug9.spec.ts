import { test } from '@playwright/test';
test('debug9', async ({ page }) => {
  await page.goto('http://localhost:3621/');
  await page.waitForTimeout(3000);
  const sw = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return 'none';
    const regs = await navigator.serviceWorker.getRegistrations();
    return regs.map(r => r.scope).join(',');
  });
  console.log('SW REGS:', sw);
});
