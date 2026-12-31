import { test } from './VulpOSTester';
test.use({ headless: true, channel: 'chrome' });
test('check apps', async ({ vulpOS }) => {
  const page = vulpOS.page;
  await page.waitForFunction(() => Boolean((window as any).os && (window as any).os._layoutReady));
  await page.evaluate(() => new Promise<void>((resolve, reject) => (window as any).os.openFile('/home/Desktop/Applications', null, (err: any) => err ? reject(err) : resolve())));
  await page.waitForFunction(() => Boolean((window as any).windowManager.windows['files']));
  const frame = page.frameLocator('iframe[src*="explorer.html"]');
  await page.waitForTimeout(1000);
  const items = await frame.locator('#file-view .file-item').allTextContents();
  console.log('APPS ITEMS:', JSON.stringify(items));
});