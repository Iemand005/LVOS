import fs from 'node:fs/promises';

const output = './Dist/windows-package.zip';

const manifest = JSON.parse(await fs.readFile('./manifest.json', 'utf8'));

const payload = {
	name: manifest.name || manifest.short_name,
	packageId: 'Foxyz.VulpOS',
	url: 'https://vulpos.tepartive.net',
	manifestUrl: 'https://vulpos.tepartive.net/manifest.json',
	version: '1.0.1',
	allowSigning: true,
	publisher: {
		displayName: 'Foxyz',
		commonName: 'CN=A1A20172-41C4-49BA-8C2A-CA19143766D2'
	},
	classicPackage: {
		generate: true,
		version: '1.0.0'
	}
};

console.log(`Packaging "${payload.name}"...`);

const response = await fetch('https://pwabuilder-windows-docker.azurewebsites.net/msix/generatezip', {
	method: 'POST',
	headers: { 'Content-Type': 'application/json' },
	body: JSON.stringify(payload)
});

if (!response.ok) {
	const errText = await response.text();
	throw new Error(`Packaging failed (${response.status}): ${errText}`);
}

const buffer = Buffer.from(await response.arrayBuffer());
await fs.writeFile(output, buffer);

console.log(`Done! Saved to ${output}`);
