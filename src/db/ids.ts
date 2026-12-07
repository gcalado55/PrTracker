import * as Crypto from 'expo-crypto';

/** A new row id. Made on the phone (UUID v4), so rows can be created offline. */
export function newId(): string {
  return Crypto.randomUUID();
}
