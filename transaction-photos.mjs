const prefix = 'trustbank-transaction-photo:';

export function readTransactionPhoto(storage, id) {
  const raw = storage.getItem(prefix + id);
  if (!raw) return null;
  try {
    const record = JSON.parse(raw);
    return valid(record) ? record : null;
  } catch { return null; }
}

function valid(record) {
  return record && typeof record.photo === 'string' &&
    /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(record.photo) &&
    Number.isFinite(Date.parse(record.photoCapturedAt)) &&
    Number.isFinite(Date.parse(record.consentAt));
}

export function saveTransactionPhoto(storage, id, photo, consentAt) {
  const record = { photo:photo.photo, photoCapturedAt:photo.photoCapturedAt, consentAt };
  if (!valid(record)) throw new Error('A confirmed photo and consent are required.');
  storage.setItem(prefix + id, JSON.stringify(record));
  return record;
}

export function removeTransactionPhoto(storage, id) {
  storage.removeItem(prefix + id);
}
