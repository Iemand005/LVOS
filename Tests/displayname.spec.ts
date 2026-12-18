import { test, expect } from './VulpOSTester';

test.use({ headless: true, channel: 'chrome' });

test('apps show display names but fs keeps .app', async ({ vulpOS, page }) => {
  const dialog = await vulpOS.installApp('files', 'Files', './Applications/Files/explorer.html');
  await vulpOS.launchWindow(dialog);
  await vulpOS.assertWindowOpen(dialog);

  // fs real names
  const names = await page.evaluate(() => new Promise<string[]>(resolve => {
    (window as any).os.fs.readdir('/apps', (e: any, n: any) => resolve(n || []));
  }));
  console.log('APPS', JSON.stringify(names));
  expect(names.every(n => /\.app$/i.test(n))).toBe(true);

  // navigate explorer to Applications
  const frame = page.frameLocator('iframe[src*="explorer.html"]');
  await frame.locator('#address').fill('/home/Desktop/Applications');
  await frame.locator('#address').press('Enter');
  await page.waitForTimeout(1000);

  const labels = await frame.locator('#file-view .file-item label').allTextContents();
  console.log('LABELS', JSON.stringify(labels));
  // should not include .app
  expect(labels.every(l => !/\.app$/i.test(l))).toBe(true);
  // at least one known app title
  expect(labels.some(l => /calculator/i.test(l))).toBe(true);
});