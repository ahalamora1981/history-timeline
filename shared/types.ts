export type Role = 'admin' | 'user';

export interface PublicUser {
  id: string;
  username: string;
  role: Role;
  disabled: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface UserStat extends PublicUser {
  historyCount: number;
  mistakeCount: number;
  avgScore: number | null;
}

export type Scope = 'all' | 'jindai' | 'xiandai' | 'ancient' | 'dynasty' | 'world';
export type LevelFilter = 'all' | 'checked' | 'star';

export interface Settings {
  scope: Scope;
  level: LevelFilter;
}

export interface HistoryEntry {
  id: string;
  date: string;
  seed: number;
  score: number;
  duration: number;
  breakdown: { choice: number; match: number; order: number };
  counts: { choice: [number, number]; match: [number, number]; order: [number, number] };
}

export type QuestionKind = 'choice' | 'match' | 'order';

export interface Mistake {
  itemId: string;
  times: number;
  lastAt: string;
  lastType: QuestionKind;
}

export interface StudyProgress {
  /** 上次阅读的章节，用于「接着上次读」 */
  lastChapterId: string;
}

export interface PaperSnapshot {
  seed: number;
  createdAt: string;
  index: number;
  elapsed: number;
  answers: Record<number, unknown>;
  /** 已确认顺序的排序题题号（未确认的不计入“已答”） */
  confirmed?: number[];
  /** 只练错题卷的加权事件集合，续做时同样要带上 */
  focusIds?: string[];
  settings?: Settings;
}

export interface UserData {
  version: 1;
  userId: string;
  updatedAt: string;
  settings: Settings;
  paper: PaperSnapshot | null;
  history: HistoryEntry[];
  mistakes: Mistake[];
  study: StudyProgress;
}

export interface ApiOk<T> { ok: true; data: T }
export interface ApiErr { ok: false; error: { code: string; message: string } }
export type ApiResult<T> = ApiOk<T> | ApiErr;

export const LIMITS = {
  history: 100,
  mistakes: 300,
} as const;
