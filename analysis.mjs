import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve, join } from 'node:path';
import { analyzeCsv, toCsv } from './core.mjs';
export { analyzeCsv, parseCsv, toCsv } from './core.mjs';

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const [input, output = 'reports'] = process.argv.slice(2);
    if (!input) throw new Error('Usage: node analysis.mjs input.csv [output-directory]');
    const result = analyzeCsv(await readFile(input, 'utf8'));
    const columns = [...result.headers, 'Fraud_Rules', 'Photograph_Status'];
    const flagged = result.records.filter(r => r.Fraud_Rules);
    const normal = result.records.filter(r => !r.Fraud_Rules && ['success', 'successful'].includes(r.Transaction_Status.toLowerCase()));
    await mkdir(output, { recursive: true });
    await Promise.all([
      writeFile(join(output, 'summary.json'), JSON.stringify(result.stats, null, 2)),
      writeFile(join(output, 'flagged.csv'), toCsv(flagged, columns)),
      writeFile(join(output, 'normal.csv'), toCsv(normal, columns)),
      writeFile(join(output, 'full.csv'), toCsv(result.records, columns)),
      writeFile(join(output, 'report.json'), JSON.stringify(result, null, 2))
    ]);
    console.log(JSON.stringify(result.stats, null, 2));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}

