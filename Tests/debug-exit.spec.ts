import { test } from './VulpOSTester';

test('debug exit', async ({ vulpOS }) => {
  const window = await vulpOS.openCube();
  await vulpOS.enableAeroSnap();
  await vulpOS.setAnimations(true);
  // enter snap zone
  const area = await vulpOS.measure(window);
  await vulpOS.drag(await vulpOS.titleBarPoint(window), { x: 2, y: 400 });
  await vulpOS.page.waitForTimeout(300);
  // now drag out to trigger hideBehind
  const start = await vulpOS.titleBarPoint(window);
  const client = await vulpOS.page.context().newCDPSession(vulpOS.page);
  await client.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: start.x, y: start.y, button: 'left', clickCount: 1 });
  await vulpOS.page.waitForTimeout(50);
  await client.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: start.x + 200, y: start.y, button: 'left' });
  await vulpOS.page.waitForTimeout(50);
  const mid = await vulpOS.page.evaluate(() => ({ classes: document.getElementById('window-snap')?.className, inset: getComputedStyle(document.getElementById('window-snap')!).inset, transform: getComputedStyle(document.getElementById('window-snap')!).transform }));
  console.log('EXIT_MID', JSON.stringify(mid));
  await client.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: start.x + 200, y: start.y, button: 'left', clickCount: 1 });
  await client.detach();
  	await vulpOS.page.waitForTimeout(300);
  const after = await vulpOS.page.evaluate(() => ({ classes: document.getElementById('window-snap')?.className, hidden: document.getElementById('window-snap')?.classList.contains('hidden') }));
  console.log('EXIT_AFTER', JSON.stringify(after));
});