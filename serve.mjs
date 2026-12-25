import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const files = new Set(['index.html','landing.css','workspace.html','customer.html','workspace.css','workspace.mjs',
  'records.mjs','core.mjs','downloads.mjs','profile-camera.mjs','transaction-photos.mjs','payment-simulator.mjs','qr-reader.mjs','simulation-records.mjs','csv.html','styles.css','ui.mjs','transactions-template.csv']);
const types = { html:'text/html', css:'text/css', mjs:'text/javascript', csv:'text/csv' };
createServer(async (req,res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  const file = path === '/' ? 'index.html' : path.slice(1);
  if (!files.has(file)) { res.writeHead(404); res.end('Not found'); return; }
  try {
    const content = await readFile(new URL('./' + file, import.meta.url));
    res.writeHead(200, { 'Content-Type': types[file.split('.').at(-1)] + '; charset=utf-8' }); res.end(content);
  } catch { res.writeHead(404); res.end('Not found'); }
}).listen(process.env.PORT || 3000, () => console.log('Trustbank preview on http://localhost:' + (process.env.PORT || 3000)));
