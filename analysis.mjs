import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve, join } from 'node:path';

export function parseCsv(text) {
  text = text.replace(/^\uFEFF/, '');
  const rows = []; let row = [], field = '', quoted = false, closed = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') { quoted = false; closed = true; }
      else field += c;
    } else if (c === '"' && !field && !closed) quoted = true;
    else if (c === ',') { row.push(field); field = ''; closed = false; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); if (row.some(v => v !== '')) rows.push(row);
      row = []; field = ''; closed = false;
    } else {
      if (closed || c === '"') throw new Error('Invalid CSV quoting');
      field += c;
    }
  }
  if (quoted) throw new Error('Unclosed CSV field');
  row.push(field); if (row.some(v => v !== '')) rows.push(row);
  return rows;
}

const required = ['Transaction_ID', 'Sender_Account_Number', 'Receiver_UPI_ID', 'Amount', 'Transaction_Date', 'Transaction_Time', 'Transaction_Status'];
function cents(value) {
  if (!/^\d+(\.\d{1,2})?$/.test(value)) throw new Error('Invalid amount');
  const [whole, fraction = ''] = value.split('.');
  const n = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(n) || n <= 0) throw new Error('Amount must be positive');
  return n;
}
function timestamp(date, time) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(time)) throw new Error('Invalid date or time');
  const local = `${date}T${time.length === 5 ? time + ':00' : time}`;
  const check = new Date(local + 'Z');
  if (!Number.isFinite(check.getTime()) || check.toISOString().slice(0, 19) !== local) throw new Error('Invalid calendar date');
  return Date.parse(local + '+05:30');
}

export function analyzeCsv(input, { highValue = '10000', pairValue = '14000', minutes = 5 } = {}) {
  const high = cents(highValue), pair = cents(pairValue);
  if (!Number.isFinite(minutes) || minutes <= 0) throw new Error('Invalid time window');
  const [headers, ...data] = parseCsv(input);
  if (!headers || required.some(h => !headers.includes(h)) || new Set(headers).size !== headers.length) throw new Error('Missing or duplicate CSV columns');
  const ids = new Set();
  const records = data.map((cells, index) => {
    if (cells.length !== headers.length) throw new Error(`Row ${index + 2}: wrong column count`);
    const fields = Object.fromEntries(headers.map((h, i) => [h, cells[i].trim()]));
    if (required.some(h => !fields[h])) throw new Error(`Row ${index + 2}: missing required value`);
    if (ids.has(fields.Transaction_ID)) throw new Error(`Duplicate transaction ID: ${fields.Transaction_ID}`);
    ids.add(fields.Transaction_ID);
    return { fields, amount: cents(fields.Amount), at: timestamp(fields.Transaction_Date, fields.Transaction_Time), index, rules: [] };
  });
  const successful = records.filter(r => r.fields.Transaction_Status.toLowerCase() === 'success' || r.fields.Transaction_Status.toLowerCase() === 'successful').sort((a, b) => a.at - b.at || a.index - b.index);
  const previous = new Map(); let pairs = 0;
  for (const r of successful) {
    if (r.amount > high) r.rules.push('R1');
    const sender = r.fields.Sender_Account_Number;
    const prev = previous.get(sender);
    if (prev && prev.fields.Receiver_UPI_ID === r.fields.Receiver_UPI_ID && r.at - prev.at <= minutes * 60000 && prev.amount + r.amount > pair) {
      if (!prev.rules.includes('R2')) prev.rules.push('R2');
      r.rules.push('R2'); pairs++;
    }
    previous.set(sender, r);
  }
  const flagged = records.filter(r => r.rules.length);
  const stats = { total: records.length, successful: successful.length, flagged: flagged.length, normalSuccessful: successful.length - flagged.length, suspiciousValue: flagged.reduce((s, r) => s + r.amount, 0) / 100, rule1: flagged.filter(r => r.rules.includes('R1')).length, rule2Pairs: pairs, both: flagged.filter(r => r.rules.length === 2).length };
  return { stats, headers, records: records.map(r => ({ ...r.fields, Fraud_Rules: r.rules.join('|'), Photograph_Status: 'Not Available' })) };
}

export function toCsv(rows, headers) {
  const quote = value => '"' + String(value ?? '').replaceAll('"', '""') + '"';
  return [headers.map(quote).join(','), ...rows.map(r => headers.map(h => quote(r[h])).join(','))].join('\r\n') + '\r\n';
}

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
