import { test } from '@playwright/test';
test('dt2', async ({ page }) => {
  await page.goto('http://localhost:3621/');
  const r = await page.evaluate(() => {
    const dt = new DataTransfer();
    const el = document.createElement('div');
    document.body.appendChild(el);
    el.addEventListener('dragstart', (e:any) => {
      e.dataTransfer.setData('application/json', '{"b":2}');
    });
    const ev = new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt });
    el.dispatchEvent(ev);
    return { same: ev.dataTransfer === dt, got: dt.getData('application/json') };
  });
  console.log('DT2RESULT', JSON.stringify(r));
});