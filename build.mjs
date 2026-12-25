import { mkdir, copyFile, unlink } from 'node:fs/promises';
const files = [
  'index.html','landing.css','workspace.html','customer.html','workspace.css','workspace.mjs',
  'records.mjs','core.mjs','downloads.mjs','profile-camera.mjs','transaction-photos.mjs','payment-simulator.mjs','qr-reader.mjs','simulation-records.mjs','csv.html','styles.css','ui.mjs','transactions-template.csv','assets/trustbank-logo.png','assets/trustbank-background.png'
];
await mkdir('dist', { recursive:true });
await mkdir('dist/assets', { recursive:true });
for (const old of ['demo-data.mjs','camera-demo.mjs','sample.csv']) {
  await unlink('dist/' + old).catch(error => { if (error.code !== 'ENOENT') throw error; });
}
await Promise.all(files.map(file => copyFile(file, 'dist/' + file)));
console.log('Built ' + files.length + ' static assets in dist.');
