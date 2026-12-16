import { test, expect, Page, FrameLocator } from './VulpOSTester';
test.use({ headless: true, channel: 'chrome' });
async function openSettingsApp(page: Page): Promise<FrameLocator> {
  await page.evaluate(() => {
    const wm = window.windowManager;
    const app = window.appManager.getApp('settings');
    if (!app) throw new Error('Settings app is not registered');
    const dialog = wm.launchApp(app);
    dialog.launch();
  });
  const frame = page.frameLocator('iframe[src*="settings.html"]');
  await expect(frame.locator('#root button')).toHaveCount(4, { timeout: 15000 });
  return frame;
}
test('debug settings', async ({ page, vulpOS }) => {
  const frame = await openSettingsApp(page);
  console.log('SETTINGS OK');
});
