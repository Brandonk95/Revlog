// Receipt helpers. Receipts are PocketBase `file` fields on entries and upgrades.
// They're protected, so viewing one needs a short-lived file token.
//
// In the UI a receipt is: { id, name, type, size?, file?, rec? }
//   - saved receipt:   id = stored filename, rec = { id, collectionId, collectionName }
//   - pending receipt: file = the File to upload when the form is saved

import { pb } from './pb.js';

export function tempId() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

const TYPES = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', heic: 'image/heic', heif: 'image/heif' };

/** "receipt_photo_a1b2c3d4e5.jpg" -> "receipt photo.jpg" */
function prettyName(filename) {
  const m = filename.match(/^(.*)_[a-z0-9]{10}(\.[^.]+)?$/i);
  const base = m ? `${m[1]}${m[2] || ''}` : filename;
  return base.replace(/_/g, ' ');
}

/** Saved receipts on a PocketBase record -> receipt objects for the UI. */
export function receiptsOf(record) {
  const rec = { id: record.id, collectionId: record.collectionId, collectionName: record.collectionName };
  return (record.receipts || []).map((filename) => ({
    id: filename,
    name: prettyName(filename),
    type: TYPES[filename.split('.').pop()?.toLowerCase()] || 'application/octet-stream',
    rec,
  }));
}

let tokenCache = { value: null, at: 0 };
async function fileToken() {
  // tokens last ~2 minutes; refresh well before that
  if (!tokenCache.value || Date.now() - tokenCache.at > 60_000) {
    tokenCache = { value: await pb.files.getToken(), at: Date.now() };
  }
  return tokenCache.value;
}

/** Token-signed URL for any protected file on a record. */
export async function fileUrl(rec, filename, { thumb, download } = {}) {
  const token = await fileToken();
  const opts = { token };
  if (thumb) opts.thumb = thumb;
  if (download) opts.download = 1;
  return pb.files.getURL(rec, filename, opts);
}

/** URL for a saved receipt (optionally a thumbnail). */
export function receiptUrl(receipt, opts) {
  return fileUrl(receipt.rec, receipt.id, opts);
}

/** A machine's photo for the UI: { name, rec } or null. */
export function photoOf(record) {
  if (!record.photo) return null;
  return { name: record.photo, rec: { id: record.id, collectionId: record.collectionId, collectionName: record.collectionName } };
}

/** Shrink large photos before upload so a phone camera shot doesn't eat storage. */
export async function shrinkImage(file, maxSide = 2000) {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 2 * 1024 * 1024) return file;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.85));
    if (!blob) return file;
    const name = file.name.replace(/\.[^.]+$/, '') + '.jpg';
    return new File([blob], name, { type: 'image/jpeg' });
  } catch {
    return file; // e.g. HEIC on browsers that can't decode it: upload as-is
  }
}

/** Prepare picked files as pending receipts (not uploaded yet). */
export async function prepareReceipts(files) {
  const out = [];
  for (const f of files) {
    const file = await shrinkImage(f);
    out.push({ id: tempId(), name: file.name, type: file.type, size: file.size, file });
  }
  return out;
}
