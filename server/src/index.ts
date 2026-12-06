import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { config } from './config.js';
import { attachUser } from './middleware.js';
import { fail } from './http.js';
import { authRouter } from './routes/auth.js';
import { meRouter } from './routes/me.js';
import { adminRouter } from './routes/admin.js';
import { ensureAdmin, listUserRecords } from './store/users.js';
import { reconcileFiles } from './store/userData.js';
import { cleanupSessions, flushSessions } from './store/sessions.js';
import { ensureDataDirs } from './jsonFile.js';

const app = express();
app.disable('x-powered-by');
if (config.trustProxy) app.set('trust proxy', 1);

app.use(express.json({ limit: '1mb' }));
app.use(attachUser);

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, data: { up: true, time: new Date().toISOString() } });
});

app.use('/api/auth', authRouter);
app.use('/api/me', meRouter);
app.use('/api/admin', adminRouter);

app.use('/api', (_req, res) => {
  fail(res, 404, 'NOT_FOUND', '接口不存在');
});

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const e = err as { code?: string; status?: number; message?: string };
  console.error('[error]', e?.message ?? err);
  if (res.headersSent) return;
  if (e?.code === 'NOT_FOUND') {
    fail(res, 404, 'NOT_FOUND', e.message ?? '资源不存在');
    return;
  }
  fail(res, 500, 'INTERNAL_ERROR', '服务器内部错误');
});

async function bootstrap(): Promise<void> {
  await ensureDataDirs();
  await ensureAdmin();
  const users = await listUserRecords();
  await reconcileFiles(users.map((u) => u.id));
  await cleanupSessions();

  setInterval(() => {
    void cleanupSessions().catch(() => undefined);
  }, 10 * 60 * 1000).unref();

  setInterval(() => {
    void flushSessions().catch(() => undefined);
  }, 30 * 1000).unref();

  const shutdown = async (signal: string): Promise<void> => {
    console.log(`\n[${signal}] 正在关闭，刷新会话…`);
    await flushSessions(true).catch(() => undefined);
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  app.listen(config.port, () => {
    console.log(`[api] http://127.0.0.1:${config.port}/api  (data: ${config.dataDir})`);
  });
}

bootstrap().catch((err) => {
  console.error('[bootstrap] 启动失败', err);
  process.exit(1);
});
