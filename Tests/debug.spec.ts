import { test } from '@playwright/test';
test.use({ headless: true, channel: 'chrome' });

test('debug', async ({ page }) => {
  await page.goto('http://localhost:3621/');
  await page.waitForTimeout(12000);
  const info = await page.evaluate(() => new Promise<any>(resolve => {
    const os = (window as any).os;
    os.fs.readdir('/home/Desktop', (err: any, names: any) => resolve({ err, names }));
  }));
  console.log('DESKTOP_READDIR', JSON.stringify(info));
});