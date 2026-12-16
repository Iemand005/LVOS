import { test } from './VulpOSTester';
test('dragCtrlDbg', async ({ vulpOS }) => {
  const dialog = await vulpOS.openCube();
  const result = await dialog.evaluate((w: any) => {
    const dataTransfer = new DataTransfer();
    const orig = w.target.ondragstart;
    w.target.ondragstart = function (ev: any) {
      try { return orig(ev); }
      catch (e) { console.error('DRAGERR', e && e.message); throw e; }
    };
    const event = new DragEvent('dragstart', { bubbles: true, cancelable: true, ctrlKey: true, dataTransfer });
    w.target.dispatchEvent(event);
    return { prevented: event.defaultPrevented, json: dataTransfer.getData('application/json'), same: event.dataTransfer === dataTransfer, eventJson: event.dataTransfer ? event.dataTransfer.getData('application/json') : null, hasApp: !!w.application, ctrlDrag: w._ctrlDrag };
  });
  console.log('DCDBG', JSON.stringify(result));
});