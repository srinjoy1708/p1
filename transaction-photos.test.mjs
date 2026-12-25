import test from 'node:test';
import assert from 'node:assert/strict';
import { readTransactionPhoto, saveTransactionPhoto, removeTransactionPhoto } from './transaction-photos.mjs';

function storage() {
  const data = new Map();
  return { getItem:key => data.get(key) ?? null, setItem:(key,value) => data.set(key,value), removeItem:key => data.delete(key) };
}
const photo = { photo:'data:image/jpeg;base64,YWJj', photoCapturedAt:'2026-12-25T10:00:00Z' };
const consentAt = '2026-12-25T09:59:00Z';
test('stores consent and photo per transaction and removes it', () => {
  const s = storage();
  saveTransactionPhoto(s,'one',photo,consentAt);
  assert.deepEqual(readTransactionPhoto(s,'one'),{ ...photo, consentAt });
  assert.equal(readTransactionPhoto(s,'two'),null);
  removeTransactionPhoto(s,'one');
  assert.equal(readTransactionPhoto(s,'one'),null);
});
test('requires a confirmed image and consent and propagates storage failures', () => {
  const s = storage();
  assert.throws(() => saveTransactionPhoto(s,'one',photo,null));
  assert.throws(() => saveTransactionPhoto(s,'one',{ ...photo, photo:'https://example.test' },consentAt));
  assert.equal(readTransactionPhoto(s,'one'),null);
  assert.throws(() => saveTransactionPhoto({ setItem() { throw new Error('full'); } },'one',photo,consentAt));
});
