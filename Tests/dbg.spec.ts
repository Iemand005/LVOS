import { test } from './VulpOSTester';
test.use({ headless: true, channel: 'chrome' });
test('dbg', async ({ page, vulpOS }) => {
  await vulpOS.assertWindowManagerExists();
  await page.evaluate(() => {
    const app = window.appManager.getApp('paint');
    const dialog = window.windowManager.launchApp(app);
    dialog.launch();
  });
  const frame = page.frameLocator('iframe[src*="paint.html"]');
  page.on('console', m => console.log('PAGECONSOLE:', m.text()));
  await frame.locator('#paint-canvas').waitFor();
  await page.waitForTimeout(500);
  const info = await frame.locator('#paint-canvas').evaluate((el:any) => {
    const c = el as HTMLCanvasElement;
    const ctx = c.getContext('2d');
    return { w: c.width, h: c.height, cssW: c.clientWidth, cssH: c.clientHeight, dpr: window.devicePixelRatio, px: ctx ? Array.from(ctx.getImageData(10,10,1,1).data) : null };
  });
  console.log('INFO', JSON.stringify(info));
});
