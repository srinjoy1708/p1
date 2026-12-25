import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSimulation, classifySimulations } from './simulation-records.mjs';
import { parseUpiLink } from './payment-simulator.mjs';
const from = { name:'Sender', number:'100001', upi:'sender@bank' };
const to = { name:'Recipient', number:'100002', upi:'recipient@bank' };
test('reads UPI recipient and optional amount', () => {
  assert.deepEqual(parseUpiLink('upi://pay?pa=recipient%40bank&am=8000'), { recipient:'recipient@bank', amount:'8000' });
  assert.throws(() => parseUpiLink('https://example.com'));
});
test('simulations use local financial rules and India timestamps', () => {
  const a = makeSimulation(from,to,'8000','',new Date('2026-12-25T04:30:00Z'));
  const b = makeSimulation(from,to,'7000','',new Date('2026-12-25T04:33:00Z'));
  const results = classifySimulations([a,b]);
  assert.equal(a.Transaction_Time,'10:00:00');
  assert.deepEqual(results.map(r => r.Fraud_Rules),['R2','R2']);
  assert.notEqual(a.Transaction_ID,b.Transaction_ID);
});
