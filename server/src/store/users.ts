import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { config } from '../config.js';
import { readJson, writeJsonAtomic, withLock, ensureDir } from '../jsonFile.js';
import { hashPassword } from '../auth.js';
import type { PublicUser, Role } from '../../../shared/types.js';

export interface UserRecord {
  id: string;
  username: string;
  role: Role;
  passwordHash: string;
  disabled: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

interface UsersFile {
  version: 1;
  users: UserRecord[];
}

const FILE = () => path.join(config.dataDir, 'users.json');

const empty = (): UsersFile => ({ version: 1, users: [] });

export function newUserId(): string {
  return 'u_' + randomBytes(6).toString('hex');
}

export async function loadUsers(): Promise<UsersFile> {
  const data = await readJson<UsersFile>(FILE(), empty);
  if (!data || !Array.isArray(data.users)) return empty();
  data.users = data.users.filter((u) => u && typeof u.id === 'string');
  return data;
}

async function mutate<T>(fn: (file: UsersFile) => Promise<T> | T): Promise<T> {
  return withLock('users', async () => {
    const file = await loadUsers();
    const result = await fn(file);
    await writeJsonAtomic(FILE(), file);
    return result;
  });
}

export function toPublic(u: UserRecord): PublicUser {
  return {
    id: u.id,
    username: u.username,
    role: u.role,
    disabled: u.disabled,
    createdAt: u.createdAt,
    lastLoginAt: u.lastLoginAt,
  };
}

export async function findByUsername(username: string): Promise<UserRecord | null> {
  const file = await loadUsers();
  const key = username.trim().toLowerCase();
  return file.users.find((u) => u.username.toLowerCase() === key) ?? null;
}

export async function findById(id: string): Promise<UserRecord | null> {
  const file = await loadUsers();
  return file.users.find((u) => u.id === id) ?? null;
}

export async function listUserRecords(): Promise<UserRecord[]> {
  const file = await loadUsers();
  return [...file.users].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export const USERNAME_RE = /^[\w\u4e00-\u9fa5]{3,32}$/u;

export function validateUsername(username: string): string | null {
  if (!USERNAME_RE.test(username)) return '用户名需 3–32 位，仅允许字母、数字、下划线或中文';
  return null;
}

export function validatePassword(password: string): string | null {
  if (password.length < 6) return '密码至少 6 位';
  if (password.length > 72) return '密码过长';
  return null;
}

export async function createUser(input: {
  username: string;
  password: string;
  role: Role;
}): Promise<PublicUser> {
  const passwordHash = await hashPassword(input.password);
  return mutate((file) => {
    const key = input.username.trim().toLowerCase();
    if (file.users.some((u) => u.username.toLowerCase() === key)) {
      throw Object.assign(new Error('用户名已存在'), { code: 'USERNAME_TAKEN' });
    }
    const rec: UserRecord = {
      id: newUserId(),
      username: input.username.trim(),
      role: input.role,
      passwordHash,
      disabled: false,
      createdAt: new Date().toISOString(),
      lastLoginAt: null,
    };
    file.users.push(rec);
    return toPublic(rec);
  });
}

export async function updateUser(
  id: string,
  patch: { password?: string; role?: Role; disabled?: boolean },
): Promise<PublicUser> {
  const passwordHash = patch.password ? await hashPassword(patch.password) : null;
  return mutate((file) => {
    const rec = file.users.find((u) => u.id === id);
    if (!rec) throw Object.assign(new Error('用户不存在'), { code: 'NOT_FOUND' });
    if (passwordHash) rec.passwordHash = passwordHash;
    if (patch.role) rec.role = patch.role;
    if (typeof patch.disabled === 'boolean') rec.disabled = patch.disabled;
    return toPublic(rec);
  });
}

export async function touchLogin(id: string): Promise<void> {
  await mutate((file) => {
    const rec = file.users.find((u) => u.id === id);
    if (rec) rec.lastLoginAt = new Date().toISOString();
  });
}

export async function deleteUserRecord(id: string): Promise<void> {
  await mutate((file) => {
    const idx = file.users.findIndex((u) => u.id === id);
    if (idx === -1) throw Object.assign(new Error('用户不存在'), { code: 'NOT_FOUND' });
    file.users.splice(idx, 1);
  });
}

/** 首次启动创建默认管理员 */
export async function ensureAdmin(): Promise<void> {
  await ensureDir(config.dataDir);
  const file = await loadUsers();
  if (file.users.some((u) => u.role === 'admin')) return;
  const passwordHash = await hashPassword(config.adminPassword);
  await mutate((f) => {
    if (f.users.some((u) => u.role === 'admin')) return;
    f.users.push({
      id: 'u_admin',
      username: config.adminUsername,
      role: 'admin',
      passwordHash,
      disabled: false,
      createdAt: new Date().toISOString(),
      lastLoginAt: null,
    });
    console.warn('');
    console.warn('  ⚠ 已创建默认管理员账号');
    console.warn(`    用户名：${config.adminUsername}`);
    console.warn(`    密码：  ${config.adminPassword}`);
    console.warn('    请尽快登录后台修改密码，或通过 ADMIN_PASSWORD 环境变量覆盖后重建。');
    console.warn('');
  });
}
