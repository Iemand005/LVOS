import { test } from './VulpOSTester';

test('debug explorer', async ({ vulpOS }) => {
    const dialog = await vulpOS.installApp('files', 'Files', './Applications/Files/explorer.html');
    await vulpOS.launchWindow(dialog);
    vulpOS.page.on('console', m => console.log('PAGE:', m.text()));
    await vulpOS.page.waitForTimeout(2000);
    const frame = vulpOS.page.frameLocator('iframe[src*="explorer.html"]');
    console.log('COUNT', await frame.locator('#file-view .file-item').count());
    console.log('HTML', await frame.locator('#file-view').innerHTML());
});