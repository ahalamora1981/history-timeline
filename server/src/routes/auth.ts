import { Router } from 'express';
import { COOKIE_NAME, config } from '../config.js';
import { clearFailures, isBlocked, recordFailure, verifyPassword } from '../auth.js';
import { fail, ok, readCookie, setSessionCookie, clearSessionCookie, wrap } from '../http.js';
import { createSession, destroySession } from '../store/sessions.js';
import { findByUsername, toPublic, touchLogin } from '../store/users.js';

export const authRouter = Router();

authRouter.post(
  '/login',
  wrap(async (req, res) => {
    const body = (req.body ?? {}) as { username?: unknown; password?: unknown };
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    if (!username || !password) {
      fail(res, 400, 'INVALID_INPUT', '请输入用户名和密码');
      return;
    }

    const key = `${req.ip ?? 'unknown'}:${username.toLowerCase()}`;
    if (isBlocked(key)) {
      fail(res, 429, 'TOO_MANY_ATTEMPTS', '尝试过于频繁，请稍后再试');
      return;
    }

    const user = await findByUsername(username);
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      recordFailure(key);
      fail(res, 401, 'INVALID_CREDENTIALS', '用户名或密码不正确');
      return;
    }
    if (user.disabled) {
      fail(res, 403, 'ACCOUNT_DISABLED', '账号已被停用，请联系管理员');
      return;
    }

    clearFailures(key);
    await touchLogin(user.id);
    const session = await createSession(user.id);
    setSessionCookie(res, session.token, config.sessionTtlDays * 86400);
    ok(res, { user: toPublic({ ...user, lastLoginAt: new Date().toISOString() }) });
  }),
);

authRouter.post(
  '/logout',
  wrap(async (req, res) => {
    const token = readCookie(req, COOKIE_NAME);
    if (token) await destroySession(token);
    clearSessionCookie(res);
    ok(res, { loggedOut: true });
  }),
);

authRouter.get(
  '/me',
  wrap(async (req, res) => {
    if (!req.user) {
      fail(res, 401, 'UNAUTHENTICATED', '未登录');
      return;
    }
    ok(res, { user: toPublic(req.user) });
  }),
);
