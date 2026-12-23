import { Router } from 'express';
import { fail, ok, wrap } from '../http.js';
import { requireUser } from '../middleware.js';
import {
  appendHistory,
  clearUserData,
  loadUserData,
  setMistakes,
  setPaper,
  setSettings,
  setStudy,
} from '../store/userData.js';
import type {
  HistoryEntry,
  Mistake,
  PaperSnapshot,
  Settings,
  StudyProgress,
} from '../../../shared/types.js';

export const meRouter = Router();
meRouter.use(requireUser);

const num = (v: unknown, fallback = 0): number =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback;

function badSettings(body: unknown): Settings | null {
  const b = body as Partial<Settings> | null;
  if (!b) return null;
  const scopes = ['all', 'jindai', 'xiandai', 'ancient', 'dynasty', 'world'];
  const levels = ['all', 'checked', 'star'];
  if (!scopes.includes(String(b.scope)) || !levels.includes(String(b.level))) return null;
  return { scope: b.scope as Settings['scope'], level: b.level as Settings['level'] };
}

function badStudy(body: unknown): StudyProgress | null {
  const b = body as Partial<StudyProgress> | null;
  if (!b || typeof b.lastChapterId !== 'string') return null;
  return { lastChapterId: b.lastChapterId };
}

meRouter.get(
  '/data',
  wrap(async (req, res) => {
    ok(res, await loadUserData(req.user!.id));
  }),
);

meRouter.get(
  '/summary',
  wrap(async (req, res) => {
    const data = await loadUserData(req.user!.id);
    const sum = data.history.reduce((acc, h) => acc + h.score, 0);
    ok(res, {
      historyCount: data.history.length,
      avgScore: data.history.length ? Math.round(sum / data.history.length) : null,
      bestScore: data.history.length ? Math.max(...data.history.map((h) => h.score)) : null,
      mistakeCount: data.mistakes.length,
    });
  }),
);

meRouter.post(
  '/history',
  wrap(async (req, res) => {
    const b = (req.body ?? {}) as Record<string, unknown>;
    const breakdown = (b.breakdown ?? {}) as Record<string, unknown>;
    const counts = (b.counts ?? {}) as Record<string, unknown>;
    const entry: HistoryEntry = {
      id: String(Date.now()),
      date: new Date().toISOString(),
      seed: num(b.seed),
      score: Math.max(0, Math.min(100, Math.round(num(b.score)))),
      duration: Math.max(0, Math.round(num(b.duration))),
      breakdown: {
        choice: num(breakdown.choice),
        match: num(breakdown.match),
        order: num(breakdown.order),
      },
      counts: {
        choice: [num((counts.choice as unknown[])?.[0]), num((counts.choice as unknown[])?.[1], 15)],
        match: [num((counts.match as unknown[])?.[0]), num((counts.match as unknown[])?.[1], 5)],
        order: [num((counts.order as unknown[])?.[0]), num((counts.order as unknown[])?.[1], 5)],
      },
    };
    await appendHistory(req.user!.id, entry);
    ok(res, entry);
  }),
);

meRouter.put(
  '/mistakes',
  wrap(async (req, res) => {
    const list = (req.body as { mistakes?: unknown })?.mistakes;
    if (!Array.isArray(list)) {
      fail(res, 400, 'INVALID_INPUT', 'mistakes 必须是数组');
      return;
    }
    const clean: Mistake[] = list
      .filter((m): m is Record<string, unknown> => !!m && typeof m === 'object')
      .map((m) => ({
        itemId: String(m.itemId ?? ''),
        times: Math.max(1, Math.round(num(m.times, 1))),
        lastAt: typeof m.lastAt === 'string' ? m.lastAt : new Date().toISOString(),
        lastType: (['choice', 'match', 'order'] as const).includes(m.lastType as never)
          ? (m.lastType as Mistake['lastType'])
          : 'choice',
      }))
      .filter((m) => /^[JXD]\d{3}$/.test(m.itemId));
    await setMistakes(req.user!.id, clean);
    ok(res, { count: clean.length });
  }),
);

meRouter.put(
  '/study',
  wrap(async (req, res) => {
    const study = badStudy(req.body);
    if (!study) {
      fail(res, 400, 'INVALID_INPUT', 'study 结构不正确');
      return;
    }
    await setStudy(req.user!.id, study);
    ok(res, study);
  }),
);

meRouter.put(
  '/settings',
  wrap(async (req, res) => {
    const settings = badSettings(req.body);
    if (!settings) {
      fail(res, 400, 'INVALID_INPUT', 'settings 结构不正确');
      return;
    }
    await setSettings(req.user!.id, settings);
    ok(res, settings);
  }),
);

meRouter.put(
  '/paper',
  wrap(async (req, res) => {
    const paper = ((req.body as { paper?: unknown })?.paper ?? null) as PaperSnapshot | null;
    if (paper && (typeof paper.seed !== 'number' || typeof paper.index !== 'number')) {
      fail(res, 400, 'INVALID_INPUT', 'paper 结构不正确');
      return;
    }
    await setPaper(req.user!.id, paper);
    ok(res, { saved: !!paper });
  }),
);

meRouter.delete(
  '/data',
  wrap(async (req, res) => {
    await clearUserData(req.user!.id);
    ok(res, { cleared: true });
  }),
);

