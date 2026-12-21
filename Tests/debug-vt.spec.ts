import { test as base } from '@playwright/test';

base('debug vt state', async ({ page }) => {
	page.on('pageerror', err => console.log('PAGEERROR', err.message));
	await page.goto('http://localhost:3621/');
	await page.waitForFunction(() => Boolean((window as any).windowManager && (window as any).flags));
	const info = await page.evaluate(async () => {
		(window as any).windowManager.installApp('./Applications/Cube/cube.html', 'Cube A', 'cube-a');
		const dialog = (window as any).windowManager.windows['cube-a'];
		dialog.launch();
		const target = dialog.target;
		return {
			id: dialog.id,
			ctor: target.constructor.name,
			hasDialog: 'dialog' in target,
			dialogProp: target.dialog && target.dialog.id,
			hasMethod: typeof target.setViewTransitionName,
			name: target.style.viewTransitionName,
			isConnected: target.isConnected,
			vt: dialog.windowTarget ? 'yes' : 'no'
		};
	});
	console.log(JSON.stringify(info, null, 2));
});
