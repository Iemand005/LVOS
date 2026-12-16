import { test } from '@playwright/test';
test('dt', async ({ page }) => {
  await page.goto('http://localhost:3621/');
  const r = await page.evaluate(() => {
    const dt = new DataTransfer();
    dt.setData('application/json', '{"a":1}');
    return dt.getData('application/json');
  });
  console.log('DTRESULT', JSON.stringify(r));
});
