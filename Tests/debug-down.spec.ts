import { test } from './VulpOSTester';

test('debug down', async ({ vulpOS }) => {
  const window = await vulpOS.openCube();
  await vulpOS.enableAeroSnap();
  await vulpOS.setAnimations(true);
  const bottomSizer = await vulpOS.sizerPoint(window, 3);
  const client = await vulpOS.page.context().newCDPSession(vulpOS.page);
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: bottomSizer.x, y: bottomSizer.y }] });
  await vulpOS.page.waitForTimeout(100);
  const during = await vulpOS.page.evaluate(() => ({
    classes: document.getElementById('window-snap')!.className,
    transition: getComputedStyle(document.getElementById('window-snap')!).transitionProperty,
    transform: getComputedStyle(document.getElementById('window-snap')!).transform,
    inset: getComputedStyle(document.getElementById('window-snap')!).inset,
    shown: !document.getElementById('window-snap')!.classList.contains('hidden'),
  }));
  console.log('DOWN', JSON.stringify(during));
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await client.detach();
});