import type { PlanetId } from '../types/sigil';
import type { PenKind } from './calligraphy';

// ─────────────────────────────────────────────────────────────
//  Letter codec: a letter ⇄ a short shareable code.
//  Format:  SF<c>[E].<base64url>
//    c = 1 → deflate-compressed JSON, 0 → plain JSON (old browsers)
//    E    → AES-GCM encrypted with a password (PBKDF2, 150k rounds)
// ─────────────────────────────────────────────────────────────

export interface Letter {
  to: string;
  from: string;
  subject: string;
  body: string;
  date: string; // YYYY-MM-DD
  planet: PlanetId;
  cursive: boolean;
  paper: LetterPaper;
  initial: boolean;
  pen?: PenKind;
  ornament?: 'tezhip' | 'sade';
  /** ISO time before which the seal stays locked (time-locked letter). */
  unlockAt?: string;
}

export type LetterPaper = 'leather' | 'parchment';

const enc = new TextEncoder();
const dec = new TextDecoder();

function toB64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64Url(s: string): Uint8Array {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

const canCompress = typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream as unknown as TransformStream<Uint8Array, Uint8Array>);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

async function keyFrom(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: 150_000, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encodeLetter(letter: Letter, password?: string): Promise<string> {
  const json = JSON.stringify({ v: 1, ...letter });
  let bytes = enc.encode(json);
  const compressed = canCompress;
  if (compressed) bytes = await pipe(bytes, new CompressionStream('deflate-raw'));
  let flag = '';
  if (password) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await keyFrom(password, salt);
    const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes as BufferSource));
    const all = new Uint8Array(salt.length + iv.length + cipher.length);
    all.set(salt, 0);
    all.set(iv, salt.length);
    all.set(cipher, salt.length + iv.length);
    bytes = all;
    flag = 'E';
  }
  return `SF${compressed ? 1 : 0}${flag}.${toB64Url(bytes)}`;
}

export class NeedsPassword extends Error {}
export class WrongPassword extends Error {}

const CODE_RE = /SF[01]E?\.[A-Za-z0-9_-]{8,}/;

/** Finds a letter code inside any pasted text (a link, a whole message…). */
export function extractCode(text: string): string | null {
  return text.match(CODE_RE)?.[0] ?? null;
}

export function isEncrypted(code: string): boolean {
  return /^SF[01]E\./.test(code);
}

export async function decodeLetter(code: string, password?: string): Promise<Letter> {
  const m = code.match(/^SF([01])(E?)\.(.+)$/);
  if (!m) throw new Error('Bu bir mektup kodu değil.');
  const [, c, e, data] = m;
  let bytes = fromB64Url(data);
  if (e) {
    if (!password) throw new NeedsPassword('Bu mektup şifreli.');
    try {
      const key = await keyFrom(password, bytes.subarray(0, 16));
      bytes = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.subarray(16, 28) as BufferSource }, key, bytes.subarray(28) as BufferSource));
    } catch {
      throw new WrongPassword('Şifre yanlış.');
    }
  }
  if (c === '1') {
    if (!canCompress) throw new Error('Bu tarayıcı mektubu açamıyor; güncel bir tarayıcı dene.');
    bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
  }
  let raw: Partial<Letter>;
  try {
    raw = JSON.parse(dec.decode(bytes));
  } catch {
    throw new Error('Mektup kodu bozuk ya da eksik kopyalanmış.');
  }
  return {
    to: String(raw.to ?? ''),
    from: String(raw.from ?? ''),
    subject: String(raw.subject ?? ''),
    body: String(raw.body ?? ''),
    date: String(raw.date ?? ''),
    planet: (raw.planet ?? 'saturn') as PlanetId,
    cursive: raw.cursive === true,
    paper: raw.paper === 'parchment' ? 'parchment' : 'leather',
    initial: raw.initial !== false,
    pen: raw.pen === 'fine' || raw.pen === 'broad' || raw.pen === 'hat' ? raw.pen : 'mono',
    ornament: raw.ornament === 'sade' ? 'sade' : 'tezhip',
    unlockAt: typeof raw.unlockAt === 'string' && !Number.isNaN(Date.parse(raw.unlockAt)) ? raw.unlockAt : undefined,
  };
}

/** Share link pointing back to this app with the code in the hash. */
export function letterLink(code: string): string {
  return `${window.location.origin}${window.location.pathname}#letter?m=${code}`;
}
