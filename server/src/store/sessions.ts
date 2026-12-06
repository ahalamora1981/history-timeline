import path from 'node:path';
import { config } from '../config.js';
import { readJson, writeJsonAtomic } from '../jsonFile.js';
import { newSessionToken } from '../auth.js';

export interface SessionRec {
  token: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

interface SessionsFile {
  version: 1;
  sessions: SessionRec[];
}

const FILE = () => path.join(config.dataDir, 'sessions.json');
const ttlMs = () => config.sessionTtlDays * 24 * 60 * 60 * 1000;

let memory: Map<string, SessionRec> | null = null;
let dirty = false;

async function ensureLoaded(): Promise<Map<string, SessionRec>> {
  if (memory) return memory;
  const file = await readJson<SessionsFile>(FILE(), () => ({ version: 1, sessions: [] }));
  const now = Date.now();
  memory = new Map();
  for (const s of file.sessions ?? []) {
    if (s && typeof s.token === 'string' && Date.parse(s.expiresAt) > now) memory.set(s.token, s);
  }
  return memory;
}

async function persist(): Promise<void> {
  if (!memory) return;
  const payload: SessionsFile = { version: 1, sessions: [...memory.values()] };
  await writeJsonAtomic(FILE(), payload);
  dirty = false;
}

export async function createSession(userId: string): Promise<SessionRec> {
  const store = await ensureLoaded();
  const now = Date.now();
  const rec: SessionRec = {
    token: newSessionToken(),
    userId,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + ttlMs()).toISOString(),
  };
  store.set(rec.token, rec);
  dirty = true;
  await persist();
  return rec;
}

export async function getSession(token: string): Promise<SessionRec | null> {
  const store = await ensureLoaded();
  const rec = store.get(token);
  if (!rec) return null;
  if (Date.parse(rec.expiresAt) <= Date.now()) {
    store.delete(token);
    dirty = true;
    return null;
  }
  // 滑动过期
  rec.expiresAt = new Date(Date.now() + ttlMs()).toISOString();
  dirty = true;
  return rec;
}

export async function destroySession(token: string): Promise<void> {
  const store = await ensureLoaded();
  if (store.delete(token)) {
    dirty = true;
    await persist();
  }
}

export async function destroyUserSessions(userId: string): Promise<void> {
  const store = await ensureLoaded();
  let changed = false;
  for (const [token, rec] of store) {
    if (rec.userId === userId) {
      store.delete(token);
      changed = true;
    }
  }
  if (changed) {
    dirty = true;
    await persist();
  }
}

export async function flushSessions(force = false): Promise<void> {
  if (!memory) return;
  if (!dirty && !force) return;
  await persist();
}

export async function cleanupSessions(): Promise<void> {
  const store = await ensureLoaded();
  const now = Date.now();
  let changed = false;
  for (const [token, rec] of store) {
    if (Date.parse(rec.expiresAt) <= now) {
      store.delete(token);
      changed = true;
    }
  }
  if (changed) {
    dirty = true;
    await flushSessions();
  }
}
