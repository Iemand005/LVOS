import { test, expect } from './VulpOSTester';
test('wm exists', async ({ vulpOS }) => {
  await vulpOS.page.waitForFunction(() => typeof window.windowManager !== 'undefined');
  expect(true).toBe(true);
});
