import {
  allItems,
  blockOf,
  displayTime,
  familyOf,
  labelIsUnique,
  rangeSpan,
  yearOf,
  type BlockId,
  type KItem,
} from '../../data/knowledge';
import type { LevelFilter, Scope } from '../../../shared/types';
import type { Rng } from '../rng';

export interface GenContext {
  pool: KItem[];
  used: Set<string>;
  rng: Rng;
  /** 错题加权：命中集合的事件被抽中的概率更高 */
  priority?: Set<string>;
}

const LEVEL_WEIGHT: Record<string, number> = { star: 3, check: 2, none: 1 };

/** 范围是「侧重」而非硬过滤：小范围也能凑满 25 题 */
export function buildPool(level: LevelFilter): KItem[] {
  return allItems.filter((it) => {
    if (level === 'star' && it.level !== 'star') return false;
    if (level === 'checked' && it.level === 'none') return false;
    return true;
  });
}

export function weightOf(it: KItem, level: LevelFilter, priority?: Set<string>): number {
  const base = level === 'all' ? (LEVEL_WEIGHT[it.level] ?? 1) : 1;
  return priority?.has(it.id) ? base * 6 : base;
}

export function available(ctx: GenContext): KItem[] {
  return ctx.pool.filter((it) => !ctx.used.has(it.id));
}

const DEFAULT_PLAN: [BlockId, number][] = [
  ['jindai', 0.3],
  ['xiandai', 0.16],
  ['world', 0.37],
  ['ancient', 0.1],
  ['dynasty', 0.07],
];

export function blockPlan(rng: Rng, scope: Scope): BlockId {
  if (scope !== 'all' && rng() < 0.7) return scope;
  const r = rng();
  let acc = 0;
  for (const [block, weight] of DEFAULT_PLAN) {
    acc += weight;
    if (r <= acc) return block;
  }
  return 'jindai';
}

export function inBlock(items: KItem[], block: BlockId): KItem[] {
  return items.filter((it) => blockOf(it) === block);
}

/** 区间族事件是否重叠（避免两个选项都"说得通"） */
export function overlaps(a: KItem, b: KItem): boolean {
  if (familyOf(a) !== 'range' || familyOf(b) !== 'range') return false;
  const [a1, a2] = rangeSpan(a);
  const [b1, b2] = rangeSpan(b);
  return a1 <= b2 && b1 <= a2;
}

export function sameDisplay(a: KItem, b: KItem): boolean {
  return displayTime(a) === displayTime(b);
}

export function yearGap(a: KItem, b: KItem): number {
  return Math.abs(yearOf(a) - yearOf(b));
}

export { displayTime, familyOf, labelIsUnique, yearOf };
