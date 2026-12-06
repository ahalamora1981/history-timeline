import type { NextFunction, Request, Response } from 'express';
import { COOKIE_NAME } from './config.js';
import { fail, readCookie } from './http.js';
import { getSession } from './store/sessions.js';
import { findById, type UserRecord } from './store/users.js';

declare global {
  namespace Express {
    interface Request {
      user?: UserRecord;
    }
  }
}

async function resolveUser(req: Request): Promise<UserRecord | null> {
  const token = readCookie(req, COOKIE_NAME);
  if (!token) return null;
  const session = await getSession(token);
  if (!session) return null;
  const user = await findById(session.userId);
  if (!user) return null;
  if (user.disabled) return null;
  return user;
}

export async function attachUser(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await resolveUser(req);
    if (user) req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    fail(res, 401, 'UNAUTHENTICATED', '请先登录');
    return;
  }
  next();
}

export function requireUser(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    fail(res, 401, 'UNAUTHENTICATED', '请先登录');
    return;
  }
  if (req.user.role !== 'user') {
    fail(res, 403, 'FORBIDDEN', '管理员账号无法访问该功能');
    return;
  }
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    fail(res, 401, 'UNAUTHENTICATED', '请先登录');
    return;
  }
  if (req.user.role !== 'admin') {
    fail(res, 403, 'FORBIDDEN', '需要管理员权限');
    return;
  }
  next();
}
