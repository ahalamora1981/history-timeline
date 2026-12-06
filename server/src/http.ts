import type { NextFunction, Request, Response } from 'express';

export interface ApiError extends Error {
  code?: string;
  status?: number;
}

export function fail(res: Response, status: number, code: string, message: string): void {
  res.status(status).json({ ok: false, error: { code, message } });
}

export function ok<T>(res: Response, data: T): void {
  res.json({ ok: true, data });
}

export function codeOf(err: unknown, fallback = 'INTERNAL_ERROR'): string {
  const e = err as ApiError;
  return e?.code ?? fallback;
}

export function readCookie(req: Request, name: string): string | null {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) return decodeURIComponent(part.slice(idx + 1).trim());
  }
  return null;
}

export function setSessionCookie(res: Response, token: string, maxAgeSec: number): void {
  const parts = [
    `ht_session=${token}`,
    `Path=${configCookiePath()}`,
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSec}`,
  ];
  if (process.env.COOKIE_SECURE === '1') parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `ht_session=; Path=${configCookiePath()}; HttpOnly; SameSite=Lax; Max-Age=0`,
  );
}

function configCookiePath(): string {
  return process.env.COOKIE_PATH ?? '/history-timeline';
}

export type AsyncHandler = (req: Request, res: Response, next: NextFunction) => Promise<void>;

export function wrap(fn: AsyncHandler) {
  return (req: Request, res: Response, next: NextFunction): void => {
    fn(req, res, next).catch(next);
  };
}
