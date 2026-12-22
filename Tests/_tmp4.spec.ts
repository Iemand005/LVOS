import { test } from '@playwright/test';
test.use({ headless: true, channel: 'chrome' });
test('tmp4', async ({ page }) => {
  page.on('console', m => console.log('BROWSER:', m.text()));
  await page.goto('http://localhost:3621/');
  await page.waitForFunction(() => !document.getElementById('overlay')?.classList.contains('open'), null, { timeout: 15000 });
  await page.waitForTimeout(5000);
  await page.evaluate(() => {
    (window as any).os.fs.readdir('/home/Desktop', (err: any, names: any) => {
      console.log('READDIR', err, JSON.stringify(names));
    });
  });
  await page.waitForTimeout(2000);
});
