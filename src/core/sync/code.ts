/** The sync code, and the name and key made from it. The code itself never leaves your devices. */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const LENGTH = 20; // 32^20 possibilities: nobody's guessing one

export const newSyncCode = () => Array.from(crypto.getRandomValues(new Uint8Array(LENGTH)), (n) => ALPHABET[n % 32]).join('');
export const spaced = (code: string) => code.match(/.{1,5}/g)?.join('-') ?? '';
/** What was typed or scanned, tidied up, or null if it isn't a whole code. */
export function readCode(s: string): string | null {
  const c = s.toUpperCase().replace(/[\s-]/g, '');
  return c.length === LENGTH && [...c].every((x) => ALPHABET.includes(x)) ? c : null;
}

export interface Keys { id: string; key: CryptoKey }
export async function keysFor(code: string): Promise<Keys> {
  const from = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'HKDF', false, ['deriveBits', 'deriveKey']);
  const part = (info: string) => ({ name: 'HKDF', hash: 'SHA-256', salt: new TextEncoder().encode('asyou sync 1'), info: new TextEncoder().encode(info) });
  const id = new Uint8Array(await crypto.subtle.deriveBits(part('id'), from, 128));
  const key = await crypto.subtle.deriveKey(part('key'), from, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  return { id: [...id].map((n) => n.toString(16).padStart(2, '0')).join(''), key };
}

const text = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return btoa(s);
};
export async function lock(data: unknown, { key }: Keys): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const box = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(data))));
  const all = new Uint8Array(12 + box.length);
  all.set(iv);
  all.set(box, 12);
  return text(all);
}
export async function unlock(s: string, { key }: Keys): Promise<unknown> {
  const all = Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.subarray(0, 12) }, key, all.subarray(12))));
}
