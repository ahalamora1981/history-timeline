import { randomBytes } from 'node:crypto';

export function newUserId(): string {
  return 'u_' + randomBytes(6).toString('hex'); // u_ + 12 位 hex
}

export const USER_ID_RE = /^u_[a-z0-9]{8,32}$/;

export function isUserId(v: unknown): v is string {
  return typeof v === 'string' && USER_ID_RE.test(v);
}
