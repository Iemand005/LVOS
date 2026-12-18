import { test } from './VulpOSTester';

test('debug touch', async ({ vulpOS }) => {
  const window = await vulpOS.openCube();
  await vulpOS.enableAeroSnap();
  await vulpOS.setAnimations(true);
  	const tb = await vulpOS.titleBarPoint(window);
	// use CDP touch drag like tests
  const client = await vulpOS.page.context().newCDPSession(vulpOS.page);
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: tb.x, y: tb.y }] });
  await vulpOS.page.waitForTimeout(50);
  await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 2, y: 400 }] });
  await vulpOS.page.waitForTimeout(200);
  const during = await vulpOS.page.evaluate(() => ({
    classes: document.getElementById('window-snap')!.className,
    transition: getComputedStyle(document.getElementById('window-snap')!).transitionProperty,
    inset: getComputedStyle(document.getElementById('window-snap')!).inset,
  }));
  console.log('DURING', JSON.stringify(during));
  // move away to exit
  await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 300, y: 400 }] });
  await vulpOS.page.waitForTimeout(50);
  const exit = await vulpOS.page.evaluate(() => ({
    classes: document.getElementById('window-snap')!.className,
    transition: getComputedStyle(document.getElementById('window-snap')!).transitionProperty,
    inset: getComputedStyle(document.getElementById('window-snap')!).inset,
  }));
  console.log('EXIT', JSON.stringify(exit));
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await client.detach();
});