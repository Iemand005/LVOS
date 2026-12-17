import { test } from '@playwright/test';
test('debug12', async ({ page }) => {
  await page.goto('http://localhost:3621/');
  await page.waitForTimeout(3000);
  const names = await page.evaluate(() => performance.getEntriesByType('resource').map((e:any)=>e.name));
  console.log('NAMES:', names.filter(n=>n.includes('Script')||n.includes('Manager')).join(','));
});
