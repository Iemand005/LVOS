import { test, expect } from './VulpOSTester';
test('cube', async ({ vulpOS }) => {
  await vulpOS.page.evaluate(() => window.windowManager.installApp('./Applications/Cube/cube.html', 'Cube', 'cube'));
  await vulpOS.page.waitForTimeout(500);
  const exists = await vulpOS.page.evaluate(() => !!window.windowManager.windows['cube']);
  console.log('exists', exists);
  expect(exists).toBe(true);
});