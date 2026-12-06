import type { ApiResult } from '../../shared/types';

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
const API = `${BASE}/api`;

export class ApiError extends Error {
  code: string;
  status: number;
  constructor(code: string, message: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(API + path, {
      credentials: 'include',
      headers: init?.body ? { 'Content-Type': 'application/json' } : undefined,
      ...init,
    });
  } catch {
    throw new ApiError('NETWORK_ERROR', '网络异常，请检查连接', 0);
  }
  let payload: ApiResult<T> | null = null;
  try {
    payload = (await res.json()) as ApiResult<T>;
  } catch {
    payload = null;
  }
  if (!payload) throw new ApiError('BAD_RESPONSE', '服务器返回异常', res.status);
  if (!payload.ok) throw new ApiError(payload.error.code, payload.error.message, res.status);
  return payload.data;
}

export const api = {
  login: (username: string, password: string) =>
    request<{ user: import('../../shared/types').PublicUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  logout: () => request<{ loggedOut: boolean }>('/auth/logout', { method: 'POST' }),
  me: () => request<{ user: import('../../shared/types').PublicUser }>('/auth/me'),

  getData: () => request<import('../../shared/types').UserData>('/me/data'),
  getSummary: () =>
    request<{ historyCount: number; avgScore: number | null; bestScore: number | null; mistakeCount: number }>(
      '/me/summary',
    ),
  postHistory: (body: unknown) =>
    request<import('../../shared/types').HistoryEntry>('/me/history', { method: 'POST', body: JSON.stringify(body) }),
  putMistakes: (mistakes: unknown) =>
    request<{ count: number }>('/me/mistakes', { method: 'PUT', body: JSON.stringify({ mistakes }) }),
  putStudy: (study: unknown) =>
    request<unknown>('/me/study', { method: 'PUT', body: JSON.stringify(study) }),
  putSettings: (settings: unknown) =>
    request<unknown>('/me/settings', { method: 'PUT', body: JSON.stringify(settings) }),
  putPaper: (paper: unknown) =>
    request<{ saved: boolean }>('/me/paper', { method: 'PUT', body: JSON.stringify({ paper }) }),
  clearData: () => request<{ cleared: boolean }>('/me/data', { method: 'DELETE' }),

  adminList: () => request<import('../../shared/types').UserStat[]>('/admin/users'),
  adminCreate: (body: unknown) =>
    request<import('../../shared/types').PublicUser>('/admin/users', { method: 'POST', body: JSON.stringify(body) }),
  adminDetail: (id: string) =>
    request<{
      user: import('../../shared/types').UserStat;
      recentHistory: import('../../shared/types').HistoryEntry[];
      recentMistakes: import('../../shared/types').Mistake[];
      study: import('../../shared/types').StudyProgress;
    }>(`/admin/users/${id}`),
  adminUpdate: (id: string, body: unknown) =>
    request<import('../../shared/types').PublicUser>(`/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  adminDelete: (id: string) => request<{ deleted: boolean }>(`/admin/users/${id}`, { method: 'DELETE' }),
};
