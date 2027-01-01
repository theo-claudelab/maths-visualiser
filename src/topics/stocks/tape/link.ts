import { useIsOff } from '@/core/features';
import { storedList } from '@/core/stored';
import { readKept } from './portfolio';
import type { Kept } from './portfolio';

/**
 * Asyou joins TAPE's sync the way another phone would, and only ever reads. The code finds the saved copy and
 * unlocks its key, both worked out here: neither the code nor the key is sent anywhere.
 * The link stays on this device. It's left out of Asyou's own sync on purpose.
 */
interface Link { space: string; device: string; token: string; key: string }
const kept = storedList<Link>('tape-link', []);
/** Nothing while TAPE is switched off, but the link is kept for when it's back on. */
export function useLinked(): Link | null {
  const link = kept.use()[0] ?? null;
  return useIsOff('tape') ? null : link;
}
export type { Link };

const LETTERS = /^[0-9ABCDEFGHJKMNPQRSTVWXYZ]{20}$/;
/** The code as typed or pasted, or the link that TAPE's QR code opens. Letters that look like others are put right. */
export function readTapeCode(text: string): string | null {
  const s = (/#sync=([^&\s]+)/i.exec(text)?.[1] ?? text).toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/U/g, 'V').replace(/[^0-9A-Z]/g, '');
  return LETTERS.test(s) ? s : null;
}

const bytes = (s: string) => new TextEncoder().encode(s);
const from64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const to64 = (b: Uint8Array) => btoa(Array.from(b, (x) => String.fromCharCode(x)).join(''));
async function open(key: CryptoKey, sealed: string): Promise<Uint8Array<ArrayBuffer>> {
  const all = from64(sealed);
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.subarray(0, 12) }, key, all.subarray(12)));
}
async function seal(key: CryptoKey, what: Uint8Array<ArrayBuffer>): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const shut = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, what));
  return to64(new Uint8Array([...iv, ...shut]));
}
export async function fromCode(code: string): Promise<{ id: string; wrap: CryptoKey }> {
  const id = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes(`tape-join:${code}`))), (b) => b.toString(16).padStart(2, '0')).join('');
  const base = await crypto.subtle.importKey('raw', bytes(code), 'PBKDF2', false, ['deriveKey']);
  const wrap = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: bytes('tape-wrap-v2'), iterations: 200_000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  return { id, wrap };
}
const dataKey = (raw: Uint8Array<ArrayBuffer>) => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);

export class TapeError extends Error {
  constructor(readonly why: 'busy' | 'none' | 'removed') {
    super(why);
  }
}
export async function askTape<T>(op: string, body: object): Promise<T> {
  const r = await fetch('/api/tape', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op, ...body }) }).catch(() => null);
  if (!r?.ok) throw new TapeError(r?.status === 404 ? 'none' : r?.status === 401 ? 'removed' : 'busy');
  return (await r.json()) as T;
}
const who = (l: Link) => ({ space_id: l.space, device_id: l.device, token: l.token });

export async function linkUp(code: string): Promise<void> {
  const { id, wrap } = await fromCode(code);
  const j = await askTape<{ space_id: string; device_id: string; token: string; wrapped_key: string }>('join', { join_id: id, label_blob: 'AA==' });
  const raw = await open(wrap, j.wrapped_key);
  const link = { space: j.space_id, device: j.device_id, token: j.token, key: to64(raw) };
  kept.set([link]);
  // What it's called in TAPE's list of devices. Not worth failing over
  const ua = navigator.userAgent;
  const on = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows PC' : 'computer';
  await seal(await dataKey(raw), bytes(JSON.stringify(`Asyou · ${on}`))).then((label_blob) => askTape('rename', { ...who(link), target: link.device, label_blob })).catch(() => {});
}

/** Forgotten here whatever happens, and taken off TAPE's list if it can be reached. */
export function unlink(l: Link): void {
  kept.set([]);
  void askTape('leave', who(l)).catch(() => {});
}
export const forget = () => kept.set([]);

export async function readPortfolios(l: Link): Promise<Kept> {
  const { blob } = await askTape<{ blob: string }>('pull', who(l));
  return readKept(JSON.parse(new TextDecoder().decode(await open(await dataKey(from64(l.key)), blob))));
}
