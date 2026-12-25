import { mkdir, copyFile } from 'node:fs/promises';
const files = [
  'index.html','landing.css','workspace.html','workspace.css','workspace.mjs',
  'demo-data.mjs','core.mjs','downloads.mjs','camera-demo.mjs','csv.html','styles.css','ui.mjs','sample.csv'
];
await mkdir('dist', { recursive:true });
await Promise.all(files.map(file => copyFile(file, 'dist/' + file)));
console.log('Built ' + files.length + ' static assets in dist.');
