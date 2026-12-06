import fs from 'node:fs/promises';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { config } from './config.js';

const locks = new Map<string, Promise<unknown>>();

export async function ensureDir(dir: string): Promise<void> {
  await fs.mkdir(dir, { recursive: true });
}

export async function ensureDataDirs(): Promise<void> {
  await ensureDir(config.dataDir);
  await ensureDir(path.join(config.dataDir, 'users'));
}

/** 串行化对同一文件的写入，避免并发写互相覆盖 */
export function withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = locks.get(key) ?? Promise.resolve();
  const next = prev.then(fn, fn);
  locks.set(key, next.catch(() => undefined));
  return next;
}

/** 原子写：临时文件 → fsync → rename */
export async function writeJsonAtomic(file: string, data: unknown): Promise<void> {
  await ensureDir(path.dirname(file));
  const tmp = `${file}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
  const body = JSON.stringify(data, null, 2);
  const fh = await fs.open(tmp, 'w');
  try {
    await fh.writeFile(body, 'utf8');
    await fh.sync();
  } finally {
    await fh.close();
  }
  await fs.rename(tmp, file);
}

export async function readJson<T>(file: string, fallback: () => T): Promise<T> {
  try {
    const raw = await fs.readFile(file, 'utf8');
    return JSON.parse(raw) as T;
  } catch (err) {
    const e = err as NodeJS.ErrnoException;
    if (e.code === 'ENOENT') return fallback();
    // 文件损坏：备份后返回空结构，不让一个坏文件拖垮服务
    try {
      const backup = `${file}.corrupt-${Date.now()}`;
      await fs.rename(file, backup);
      console.error('[jsonFile] 文件损坏，已备份为', backup, e.message);
    } catch {
      console.error('[jsonFile] 文件损坏且备份失败', file, e.message);
    }
    return fallback();
  }
}

export async function readJsonIfExists<T>(file: string): Promise<T | null> {
  try {
    const raw = await fs.readFile(file, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}
