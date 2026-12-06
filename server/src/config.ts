import path from 'node:path';

export const config = {
  port: Number(process.env.PORT ?? 8787),
  dataDir: path.resolve(process.env.DATA_DIR ?? 'server/data'),
  adminUsername: process.env.ADMIN_USERNAME ?? 'admin',
  adminPassword: process.env.ADMIN_PASSWORD ?? 'admin123',
  sessionTtlDays: Number(process.env.SESSION_TTL_DAYS ?? 7),
  cookiePath: process.env.COOKIE_PATH ?? '/history-timeline',
  trustProxy: process.env.TRUST_PROXY === '1',
  secureCookie: process.env.COOKIE_SECURE === '1',
  isProd: process.env.NODE_ENV === 'production',
} as const;

export const COOKIE_NAME = 'ht_session';
