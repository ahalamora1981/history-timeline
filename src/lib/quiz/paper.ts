import type { LevelFilter, Scope } from '../../../shared/types';
import type { BlockId } from '../../data/knowledge';
import { mulberry32, type Rng } from '../rng';
import { buildPool, blockPlan, type GenContext } from './pool';
import { makeChoice } from './choice';
import { makeMatch } from './match';
import { makeOrder } from './order';
import type { Paper, Question } from './types';

export interface PaperSettings {
  scope: Scope;
  level: LevelFilter;
  /** 错题加权：这些事件被抽中的概率 ×6 */
  focusIds?: string[];
}

export const PAPER_LAYOUT = {
  choice: 15,
  match: 5,
  order: 5,
  pointsPerQuestion: 4,
  total: 100,
} as const;

const MAX_RETRY = 60;

export interface Layout {
  choice: number;
  match: number;
  order: number;
}

/**
 * 题型配比自适应：
 * 单选题消耗 1 个事件，连线/排序各消耗 4 个。25 题 × 4 分不变，
 * 但题库不够 55 个事件时（例如「仅 ★」只有 41 条）把连线/排序让位给单选题，
 * 保证仍然是 25 题 / 100 分、事件不重复。
 */
export function planLayout(poolSize: number, total = 25): Layout {
  const extra = Math.min(10, Math.max(0, Math.floor((poolSize - total) / 3)));
  if (extra < 2) return { choice: total, match: 0, order: 0 };
  let match = Math.round(extra / 2);
  let order = extra - match;
  if (match < 1) {
    match = 1;
    order = extra - 1;
  }
  if (order < 1) {
    order = 1;
    match = extra - 1;
  }
  return { choice: total - match - order, match, order };
}

export function generatePaper(seed: number, settings: PaperSettings): Paper {
  const rng: Rng = mulberry32(seed >>> 0);
  const ctx: GenContext = {
    pool: buildPool(settings.level),
    used: new Set<string>(),
    rng,
    priority: settings.focusIds?.length ? new Set(settings.focusIds) : undefined,
  };
  const questions: Question[] = [];

  const layout = planLayout(ctx.pool.length);
  const total = layout.choice + layout.match + layout.order;
  const blocks: BlockId[] = Array.from({ length: total }, () => blockPlan(rng, settings.scope));

  let slot = 0;
  const nextBlock = (): BlockId => blocks[Math.min(slot, blocks.length - 1)];

  for (let i = 0; i < layout.choice; i += 1) {
    const block = nextBlock();
    slot += 1;
    let q = null;
    for (let t = 0; t < MAX_RETRY && !q; t += 1) q = makeChoice(ctx, settings.level, 0, block);
    if (q) questions.push(q);
  }

  for (let i = 0; i < layout.match; i += 1) {
    const block = nextBlock();
    slot += 1;
    let q = null;
    for (let t = 0; t < MAX_RETRY && !q; t += 1) q = makeMatch(ctx, settings.level, 0, block);
    if (q) questions.push(q);
  }

  for (let i = 0; i < layout.order; i += 1) {
    const block = nextBlock();
    slot += 1;
    let q = null;
    for (let t = 0; t < MAX_RETRY && !q; t += 1) q = makeOrder(ctx, settings.level, 0, block);
    if (q) questions.push(q);
  }

  // 兜底：任何题型失败都用单选题补齐，保证 25 题
  let guard = 0;
  while (questions.length < total && guard < 200) {
    guard += 1;
    const q = makeChoice(ctx, settings.level, 0);
    if (q) questions.push(q);
  }

  renumber(questions);
  return { seed, questions: questions.slice(0, total) };
}

function renumber(questions: Question[]): void {
  questions.forEach((q, i) => {
    q.no = i + 1;
  });
}
