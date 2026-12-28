import { validateExercise } from './exercise-model';
import type { ExerciseDraft } from './exercise-model';

const PREFIX = 'PRTEX1.';
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const MAX_CODE = 2048;
const MAX_BYTES = 1024;
const FIELDS = ['name', 'body_region', 'muscle', 'equipment', 'kind'] as const;

function utf8Encode(value: string): number[] {
  const bytes: number[] = [];
  for (const char of value) {
    const cp = char.codePointAt(0)!;
    if (cp >= 0xd800 && cp <= 0xdfff) throw new Error('Invalid Unicode.');
    if (cp < 0x80) bytes.push(cp);
    else if (cp < 0x800) bytes.push(0xc0 | cp >> 6, 0x80 | cp & 63);
    else if (cp < 0x10000) bytes.push(0xe0 | cp >> 12, 0x80 | cp >> 6 & 63, 0x80 | cp & 63);
    else bytes.push(0xf0 | cp >> 18, 0x80 | cp >> 12 & 63, 0x80 | cp >> 6 & 63, 0x80 | cp & 63);
  }
  return bytes;
}
function utf8Decode(bytes: number[]): string {
  let text = '';
  for (let i = 0; i < bytes.length;) {
    const first = bytes[i++];
    if (first < 0x80) { text += String.fromCodePoint(first); continue; }
    const count = first >= 0xc2 && first <= 0xdf ? 1 : first >= 0xe0 && first <= 0xef ? 2 : first >= 0xf0 && first <= 0xf4 ? 3 : -1;
    if (count < 0 || i + count > bytes.length) throw new Error('Invalid UTF-8.');
    let cp = first & (count === 1 ? 31 : count === 2 ? 15 : 7);
    for (let n = 0; n < count; n++) { const next = bytes[i++]; if ((next & 0xc0) !== 0x80) throw new Error('Invalid UTF-8.'); cp = cp << 6 | next & 63; }
    if ((count === 1 && cp < 0x80) || (count === 2 && cp < 0x800) || (count === 3 && cp < 0x10000) || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) throw new Error('Invalid UTF-8.');
    text += String.fromCodePoint(cp);
  }
  return text;
}
function base64url(bytes: number[]): string {
  let result = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const value = bytes[i] << 16 | (bytes[i + 1] ?? 0) << 8 | (bytes[i + 2] ?? 0);
    result += ALPHABET[value >> 18 & 63] + ALPHABET[value >> 12 & 63];
    if (i + 1 < bytes.length) result += ALPHABET[value >> 6 & 63];
    if (i + 2 < bytes.length) result += ALPHABET[value & 63];
  }
  return result;
}
function decodeBase64(value: string): number[] {
  if (!value || !/^[A-Za-z0-9_-]+$/.test(value) || value.length % 4 === 1) throw new Error('Invalid exercise code.');
  const bytes: number[] = [];
  let accumulator = 0, bits = 0;
  for (const char of value) {
    accumulator = accumulator << 6 | ALPHABET.indexOf(char); bits += 6;
    if (bits >= 8) { bits -= 8; bytes.push(accumulator >> bits & 255); accumulator &= (1 << bits) - 1; }
  }
  if (bytes.length > MAX_BYTES || base64url(bytes) !== value) throw new Error('Invalid exercise code.');
  return bytes;
}
export function encodeExerciseCode(input: ExerciseDraft): string {
  const valid = validateExercise(input);
  const definition = { name: valid.name, body_region: valid.body_region, muscle: valid.muscle, equipment: valid.equipment, kind: valid.kind };
  const bytes = utf8Encode(JSON.stringify(definition));
  const code = PREFIX + base64url(bytes);
  if (bytes.length > MAX_BYTES || code.length > MAX_CODE) throw new Error('Exercise code is too long.');
  return code;
}
export function decodeExerciseCode(code: string): ExerciseDraft {
  if (typeof code !== 'string' || code.length > MAX_CODE || !code.startsWith(PREFIX)) throw new Error('Unsupported or invalid exercise code.');
  let value: unknown;
  let json: string;
  try { json = utf8Decode(decodeBase64(code.slice(PREFIX.length))); value = JSON.parse(json); } catch { throw new Error('Invalid exercise code.'); }
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid exercise definition.');
  const record = value as Record<string, unknown>;
  if (Object.keys(record).length !== FIELDS.length || FIELDS.some(field => !Object.prototype.hasOwnProperty.call(record, field)) || typeof record.name !== 'string' || FIELDS.slice(1).some(field => record[field] !== null && typeof record[field] !== 'string')) throw new Error('Invalid exercise definition.');
  // The allowed object is flat and has only string or null values. Count its
  // literal keys too: JSON.parse otherwise silently accepts duplicate keys.
  const keys: string[] = [];
  let i = 0;
  const whitespace = () => { while (/\s/.test(json[i] ?? '') && i < json.length) i++; };
  const readString = () => {
    const start = i++;
    while (i < json.length) {
      if (json[i] === '\\') { i += 2; continue; }
      if (json[i++] === '"') return JSON.parse(json.slice(start, i)) as string;
    }
    throw new Error('Invalid exercise definition.');
  };
  whitespace(); i++; whitespace();
  while (json[i] !== '}') {
    keys.push(readString()); whitespace(); i++; whitespace();
    if (json[i] === '"') readString(); else i += 4; // null
    whitespace(); if (json[i] === ',') { i++; whitespace(); } else break;
  }
  if (keys.length !== FIELDS.length || new Set(keys).size !== FIELDS.length) throw new Error('Invalid exercise definition.');
  return validateExercise(record as ExerciseDraft);
}
