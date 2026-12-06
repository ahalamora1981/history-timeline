import { Router } from 'express';
import { fail, ok, wrap } from '../http.js';
import { requireAdmin } from '../middleware.js';
import {
  createUser,
  deleteUserRecord,
  findById,
  listUserRecords,
  toPublic,
  updateUser,
  validatePassword,
  validateUsername,
} from '../store/users.js';
import { deleteUserFile, ensureDataFile, loadUserData, statFor } from '../store/userData.js';
import { destroyUserSessions } from '../store/sessions.js';
import type { Role, UserStat } from '../../../shared/types.js';

export const adminRouter = Router();
adminRouter.use(requireAdmin);

adminRouter.get(
  '/users',
  wrap(async (_req, res) => {
    const records = await listUserRecords();
    const stats: UserStat[] = await Promise.all(
      records.map(async (rec) => ({ ...toPublic(rec), ...(await statFor(rec.id)) })),
    );
    ok(res, stats);
  }),
);

adminRouter.post(
  '/users',
  wrap(async (req, res) => {
    const b = (req.body ?? {}) as { username?: unknown; password?: unknown; role?: unknown };
    const username = typeof b.username === 'string' ? b.username.trim() : '';
    const password = typeof b.password === 'string' ? b.password : '';
    const role: Role = b.role === 'admin' ? 'admin' : 'user';

    const uErr = validateUsername(username);
    if (uErr) {
      fail(res, 400, 'INVALID_INPUT', uErr);
      return;
    }
    const pErr = validatePassword(password);
    if (pErr) {
      fail(res, 400, 'INVALID_INPUT', pErr);
      return;
    }

    try {
      const user = await createUser({ username, password, role });
      await ensureDataFile(user.id); // 预建数据文件
      ok(res, user);
    } catch (err) {
      const code = (err as { code?: string }).code;
      if (code === 'USERNAME_TAKEN') {
        fail(res, 409, 'USERNAME_TAKEN', '用户名已存在');
        return;
      }
      throw err;
    }
  }),
);

adminRouter.get(
  '/users/:id',
  wrap(async (req, res) => {
    const rec = await findById(req.params.id);
    if (!rec) {
      fail(res, 404, 'NOT_FOUND', '用户不存在');
      return;
    }
    const data = await loadUserData(rec.id);
    ok(res, {
      user: { ...toPublic(rec), ...(await statFor(rec.id)) },
      recentHistory: data.history.slice(0, 10),
      recentMistakes: data.mistakes.slice(0, 10),
      study: data.study,
    });
  }),
);

adminRouter.patch(
  '/users/:id',
  wrap(async (req, res) => {
    const id = req.params.id;
    const rec = await findById(id);
    if (!rec) {
      fail(res, 404, 'NOT_FOUND', '用户不存在');
      return;
    }
    const b = (req.body ?? {}) as { password?: unknown; role?: unknown; disabled?: unknown };
    const patch: { password?: string; role?: Role; disabled?: boolean } = {};

    if (typeof b.password === 'string' && b.password.length > 0) {
      const pErr = validatePassword(b.password);
      if (pErr) {
        fail(res, 400, 'INVALID_INPUT', pErr);
        return;
      }
      patch.password = b.password;
    }
    if (b.role === 'user' || b.role === 'admin') patch.role = b.role;
    if (typeof b.disabled === 'boolean') patch.disabled = b.disabled;

    if (rec.id === req.user!.id && (patch.disabled === true || patch.role === 'user')) {
      fail(res, 400, 'INVALID_INPUT', '不能停用或降级自己的账号');
      return;
    }

    const updated = await updateUser(id, patch);
    if (patch.password || patch.disabled) await destroyUserSessions(id);
    ok(res, updated);
  }),
);

adminRouter.delete(
  '/users/:id',
  wrap(async (req, res) => {
    const id = req.params.id;
    if (id === req.user!.id) {
      fail(res, 400, 'INVALID_INPUT', '不能删除自己的账号');
      return;
    }
    const rec = await findById(id);
    if (!rec) {
      fail(res, 404, 'NOT_FOUND', '用户不存在');
      return;
    }
    await destroyUserSessions(id);
    await deleteUserRecord(id);
    await deleteUserFile(id);
    ok(res, { deleted: true });
  }),
);
