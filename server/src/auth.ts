import { scrypt, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt) as (
  password: string,
  salt: Buffer,
  keylen: number,
  options: { N: number; r: number; p: number; maxmem: number },
) => Promise<Buffer>;

const PARAMS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const KEYLEN = 64;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, KEYLEN, PARAMS);
  return [
    'scrypt',
    String(PARAMS.N),
    String(PARAMS.r),
    String(PARAMS.p),
    salt.toString('base64'),
    key.toString('base64'),
  ].join('$');
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  try {
    const parts = stored.split('$');
    if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
    const [, n, r, p, saltB64, hashB64] = parts;
    const salt = Buffer.from(saltB64, 'base64');
    const expected = Buffer.from(hashB64, 'base64');
    const key = await scryptAsync(password, salt, expected.length, {
      N: Number(n),
      r: Number(r),
      p: Number(p),
      maxmem: 128 * Number(n) * Number(r) * 2,
    });
    if (key.length !== expected.length) return false;
    return timingSafeEqual(key, expected);
  } catch {
    return false;
  }
}

/** 登录限流：同一 IP+用户名，1 分钟内失败 5 次锁 60 秒 */
const attempts = new Map<string, { fails: number; first: number; blockedUntil: number }>();
const WINDOW_MS = 60_000;
const MAX_FAILS = 5;
const BLOCK_MS = 60_000;

export function isBlocked(key: string): boolean {
  const rec = attempts.get(key);
  if (!rec) return false;
  if (rec.blockedUntil > Date.now()) return true;
  if (Date.now() - rec.first > WINDOW_MS) attempts.delete(key);
  return false;
}

export function recordFailure(key: string): void {
  const now = Date.now();
  const rec = attempts.get(key);
  if (!rec || now - rec.first > WINDOW_MS) {
    attempts.set(key, { fails: 1, first: now, blockedUntil: 0 });
    return;
  }
  rec.fails += 1;
  if (rec.fails >= MAX_FAILS) rec.blockedUntil = now + BLOCK_MS;
}

export function clearFailures(key: string): void {
  attempts.delete(key);
}

export function newSessionToken(): string {
  return randomBytes(32).toString('hex');
}
