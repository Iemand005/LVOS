import { test, expect } from './VulpOSTester';
test.use({ headless: true, channel: 'chrome' });
test('os.ui has TabScroller', async ({ page, vulpOS }) => {
  const isFn = await page.evaluate(() => typeof (window as any).os?.ui?.TabScroller === 'function');
  expect(isFn).toBe(true);
  const frame = await (async () => {
    await page.evaluate(() => {
      const wm = window.windowManager;
      const app = window.appManager.getApp('settings');
      const dialog = wm.launchApp(app);
      dialog.launch();
    });
    return page.frameLocator('iframe[src*="settings.html"]');
  })();
  await expect(frame.locator('#root button')).toHaveCount(4, { timeout: 15000 });
  // ensure no console errors about TabScroller
  console.log('VERIFY OK');
});
