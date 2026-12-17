import { test } from '@playwright/test';
test.use({ headless: true, channel: 'chrome' });

test('debug', async ({ page }) => {
  page.on('console', m => console.log('CONSOLE', m.type(), m.text()));
  page.on('pageerror', e => console.log('PAGEERROR', e.message));
  await page.goto('http://localhost:3621/');
  await page.evaluate(async () => { if (navigator.serviceWorker) { const regs = await navigator.serviceWorker.getRegistrations(); for (const r of regs) await r.unregister(); } });
  await page.reload();
  await page.waitForTimeout(8000);
  await (page as any).evaluate(() => { (window as any).flags.useAnimations = false; });
  const state = await page.evaluate(() => ({ overlay: document.getElementById('overlay')?.className, open: document.getElementById('overlay')?.classList.contains('open'), flags: (window as any).flags, os: typeof (window as any).os }));
  console.log('STATE', JSON.stringify(state));
});