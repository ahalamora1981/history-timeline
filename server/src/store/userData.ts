import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { readJson, writeJsonAtomic, withLock, ensureDir, readJsonIfExists } from '../jsonFile.js';
import { isUserId } from '../ids.js';
import {
  LIMITS,
  type HistoryEntry,
  type Mistake,
  type PaperSnapshot,
  type Settings,
  type StudyProgress,
  type UserData,
} from '../../../shared/types.js';

const dir = () => path.join(config.dataDir, 'users');
const fileOf = (userId: string) => path.join(dir(), `${userId}.json`);

export function defaultUserData(userId: string): UserData {
  return {
    version: 1,
    userId,
    updatedAt: new Date().toISOString(),
    settings: { scope: 'all', level: 'all' },
    paper: null,
    history: [],
    mistakes: [],
    study: { lastChapterId: 'c01' },
  };
}

function normalize(data: Partial<UserData>, userId: string): UserData {
  const base = defaultUserData(userId);
  return {
    ...base,
    ...data,
    version: 1,
    userId,
    settings: { ...base.settings, ...(data.settings ?? {}) },
    study: { ...base.study, ...(data.study ?? {}) },
    history: Array.isArray(data.history) ? data.history.slice(0, LIMITS.history) : [],
    mistakes: Array.isArray(data.mistakes) ? data.mistakes.slice(0, LIMITS.mistakes) : [],
    paper: data.paper ?? null,
  };
}

function assertId(userId: string): void {
  if (!isUserId(userId)) {
    throw Object.assign(new Error('用户不存在'), { code: 'NOT_FOUND' });
  }
}

export async function ensureDataFile(userId: string): Promise<void> {
  assertId(userId);
  try {
    await fs.access(fileOf(userId));
  } catch {
    await writeJsonAtomic(fileOf(userId), defaultUserData(userId));
  }
}

export async function loadUserData(userId: string): Promise<UserData> {
  assertId(userId);
  const data = await readJson<Partial<UserData>>(fileOf(userId), () => defaultUserData(userId));
  return normalize(data, userId);
}

export async function mutateUserData<T>(
  userId: string,
  fn: (data: UserData) => T | Promise<T>,
): Promise<T> {
  assertId(userId);
  return withLock(`user:${userId}`, async () => {
    const data = await loadUserData(userId);
    const result = await fn(data);
    data.updatedAt = new Date().toISOString();
    await writeJsonAtomic(fileOf(userId), data);
    return result;
  });
}

export async function appendHistory(userId: string, entry: HistoryEntry): Promise<void> {
  await mutateUserData(userId, (data) => {
    data.history.unshift(entry);
    if (data.history.length > LIMITS.history) data.history.length = LIMITS.history;
  });
}

export async function setMistakes(userId: string, mistakes: Mistake[]): Promise<void> {
  await mutateUserData(userId, (data) => {
    data.mistakes = mistakes.slice(0, LIMITS.mistakes);
  });
}

export async function setStudy(userId: string, study: StudyProgress): Promise<void> {
  await mutateUserData(userId, (data) => {
    data.study = study;
  });
}

export async function setSettings(userId: string, settings: Settings): Promise<void> {
  await mutateUserData(userId, (data) => {
    data.settings = settings;
  });
}

export async function setPaper(userId: string, paper: PaperSnapshot | null): Promise<void> {
  await mutateUserData(userId, (data) => {
    data.paper = paper;
  });
}

export async function clearUserData(userId: string): Promise<void> {
  await mutateUserData(userId, (data) => {
    const fresh = defaultUserData(userId);
    data.history = fresh.history;
    data.mistakes = fresh.mistakes;
    data.study = fresh.study;
    data.paper = null;
    data.settings = fresh.settings;
  });
}

export async function deleteUserFile(userId: string): Promise<void> {
  assertId(userId);
  await fs.rm(fileOf(userId), { force: true });
}

/** 管理员列表用的聚合信息 */
export async function statFor(userId: string): Promise<{ historyCount: number; mistakeCount: number; avgScore: number | null }> {
  const raw = await readJsonIfExists<Partial<UserData>>(fileOf(userId));
  if (!raw) return { historyCount: 0, mistakeCount: 0, avgScore: null };
  const history = Array.isArray(raw.history) ? raw.history : [];
  const mistakes = Array.isArray(raw.mistakes) ? raw.mistakes : [];
  const sum = history.reduce((acc, h) => acc + (Number(h?.score) || 0), 0);
  return {
    historyCount: history.length,
    mistakeCount: mistakes.length,
    avgScore: history.length ? Math.round(sum / history.length) : null,
  };
}

/** 启动一致性检查：有账号无文件 → 建空文件；有文件无账号 → 改名保留 */
export async function reconcileFiles(validUserIds: string[]): Promise<void> {
  await ensureDir(dir());
  const entries = await fs.readdir(dir()).catch(() => [] as string[]);
  const known = new Set(entries);

  for (const id of validUserIds) {
    if (!known.has(`${id}.json`)) {
      await writeJsonAtomic(fileOf(id), defaultUserData(id));
    }
  }

  const valid = new Set(validUserIds.map((id) => `${id}.json`));
  for (const name of entries) {
    if (!name.endsWith('.json')) continue;
    if (valid.has(name)) continue;
    const from = path.join(dir(), name);
    const to = `${from}.orphan-${Date.now()}`;
    await fs.rename(from, to).catch(() => undefined);
    console.warn('[userData] 发现无主的用户数据文件，已改名保留：', to);
  }
}
