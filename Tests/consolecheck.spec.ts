import { test } from '@playwright/test';
test('console', async ({ page }) => {
  const msgs:any[] = [];
  page.on('console', m => msgs.push(m.type()+': '+m.text()));
  page.on('pageerror', e => msgs.push('PAGEERROR: '+e.message+'\n'+(e.stack||'')));
  await page.goto('file:///C:/Users/Lasse/Documents/Projects/VulpOS/Dist/modern/index.html');
  await page.waitForTimeout(6000);
  console.log('MSGS:\n'+msgs.join('\n'));
});
