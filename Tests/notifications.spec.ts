import { test, expect } from '@playwright/test';
import path from 'path';
import { pathToFileURL } from 'url';

test.use({ headless: true, channel: 'chrome' });

test('pushNotification shows app name, icon and string message', async ({ page }) => {
  const fileUrl = pathToFileURL(path.resolve('Dist/index.html')).href;
  await page.goto(fileUrl);

  await page.waitForFunction(() => !!(window as any).os && !!(window as any).windowManager && !!(window as any).appManager);

  // System/default notification (no active app).
  await page.evaluate(() => {
    (window as any).os.pushNotification('Hello from test');
  });

  const toast = page.locator('.notification-toast').last();
  await expect(toast).toBeVisible();
  await expect(toast.locator('.notification-title')).toHaveText('VulpOS');
  await expect(toast.locator('.notification-message')).toHaveText('Hello from test');
  await expect(toast.locator('.notification-icon')).toHaveAttribute('src', /Assets\/icon-192\.png/);

  // App-attributed notification: make settings the active app, then push a string.
  await page.evaluate(() => {
    const wm = (window as any).windowManager;
    const app = (window as any).appManager.getApp('settings');
    const dialog = wm.openApp(app);
    wm.focusDialog(dialog);
  });

  await page.waitForFunction(() => {
    const wm = (window as any).windowManager;
    return !!(wm.activeWindow && wm.activeWindow.application && wm.activeWindow.application.id === 'settings');
  });

  await page.evaluate(() => {
    (window as any).os.pushNotification('Settings says hi');
  });

  const appToast = page.locator('.notification-toast').last();
  await expect(appToast).toBeVisible();
  await expect(appToast.locator('.notification-title')).toHaveText('Settings App');
  await expect(appToast.locator('.notification-message')).toHaveText('Settings says hi');
  await expect(appToast.locator('.notification-icon')).toHaveAttribute('src', /.+/);
});
