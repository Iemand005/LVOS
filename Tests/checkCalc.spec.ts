import { test } from './VulpOSTester';
test.use({ headless: true, channel: 'chrome' });
test('check calc text', async ({ vulpOS }) => {
  const page = vulpOS.page;
  await page.waitForFunction(() => Boolean((window as any).os && (window as any).os._layoutReady && document.querySelector('#desktop-folder .file-item')));
  const items = await page.evaluate(() => Array.from(document.querySelectorAll('#desktop-folder .file-item')).map(i => i.textContent));
  console.log('DESKTOP ITEMS:', JSON.stringify(items));
});