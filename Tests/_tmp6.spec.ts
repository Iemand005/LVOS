import { test } from '@playwright/test';
test.use({ headless: true, channel: 'chrome' });
test('tmp6', async ({ page }) => {
  page.on('console', m => console.log('BROWSER:', m.text()));
  await page.goto('http://localhost:3621/');
  await page.waitForFunction(() => !document.getElementById('overlay')?.classList.contains('open'), null, { timeout: 15000 });
  await page.waitForTimeout(3000);
  await page.evaluate(() => {
    const os = (window as any).os;
    os.fs.readdir('/home/Desktop/Applications', (e:any,n:any) => console.log('APPS', e, JSON.stringify(n)));
  });
  await page.waitForTimeout(2000);
});
