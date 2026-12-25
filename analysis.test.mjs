import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeCsv, parseCsv, toCsv } from './analysis.mjs';

const head = 'Transaction_ID,Sender_Account_Number,Receiver_UPI_ID,Amount,Transaction_Date,Transaction_Time,Transaction_Status';
function row(id, amount, time = '10:00:00', recipient = 'a@demo', status = 'Success', sender = '001') {
  return [id, sender, recipient, amount, '2026-12-25', time, status].join(',');
}
function run(...rows) { return analyzeCsv([head, ...rows].join('\n')); }
test('strict high-value threshold', () => {
  assert.equal(run(row('a', 10001)).records[0].Fraud_Rules, 'R1');
  assert.equal(run(row('a', 10000)).records[0].Fraud_Rules, '');
});
test('consecutive pair and strict combined threshold', () => {
  assert.deepEqual(run(row('a', 8000), row('b', 7000, '10:03')).records.map(r => r.Fraud_Rules), ['R2', 'R2']);
  assert.equal(run(row('a', 8000), row('b', 6000, '10:03')).stats.flagged, 0);
});
test('different recipient, sender and time window', () => {
  assert.equal(run(row('a', 8000), row('b', 7000, '10:03', 'b@demo')).stats.flagged, 0);
  assert.equal(run(row('a', 8000), row('b', 7000, '10:06')).stats.flagged, 0);
  assert.equal(run(row('a', 8000), row('b', 7000, '10:03', 'a@demo', 'Success', '002')).stats.flagged, 0);
});
test('independent rules and chronological sequencing', () => {
  const result = run(row('b', 15000, '10:05'), row('a', 1000));
  assert.equal(result.records[0].Fraud_Rules, 'R1|R2');
  assert.equal(result.stats.rule2Pairs, 1);
  assert.equal(result.stats.both, 1);
  assert.equal(run(row('a', 8000), row('b', 1, '10:01', 'b@demo'), row('c', 7000, '10:02')).stats.flagged, 0);
});
test('failed transactions do not count', () => {
  assert.equal(run(row('a', 8000), row('b', 15000, '10:01', 'a@demo', 'Failed')).stats.flagged, 0);
});
test('invalid and duplicate input rejected', () => {
  assert.throws(() => run(row('a', 1), row('a', 2)), /Duplicate/);
  assert.throws(() => run(row('a', -1)), /amount/);
  assert.throws(() => analyzeCsv(head + '\na,001,a@demo,1,2026-02-30,10:00,Success'), /date/);
  assert.throws(() => analyzeCsv('bad,header\na,b'), /columns/);
});
test('CSV quoting round trip', () => {
  assert.deepEqual(parseCsv(toCsv([{ name: 'A, "B"\nC' }], ['name'])), [['name'], ['A, "B"\nC']]);
});
