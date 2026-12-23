import raw from '../../data/knowledge.json';

export type Level = 'star' | 'check' | 'none';

export interface KItem {
  id: string;
  time: string;
  title: string;
  precision: string;
  start: number[];
  end: number[] | null;
  level: Level;
  mark: string;
  importance: 'high' | 'medium' | 'low';
  importanceCN: string;
  note?: string;
}

export type BlockId = 'jindai' | 'xiandai' | 'ancient' | 'dynasty' | 'world';

interface RawBlock {
  id: string;
  name: string;
  groups: { id: string; name: string; items: KItem[] }[];
}

const blocks = (raw as unknown as { blocks: RawBlock[] }).blocks;

export const allItems: KItem[] = [];
export const blockOfItem = new Map<string, BlockId>();

for (const block of blocks) {
  for (const group of block.groups) {
    const bid: BlockId = block.id === 'dynasty' ? 'dynasty' : (group.id as BlockId);
    for (const item of group.items) {
      allItems.push(item);
      blockOfItem.set(item.id, bid);
    }
  }
}

export const byId = new Map(allItems.map((it) => [it.id, it]));

export const yearOf = (it: KItem): number => it.start[0];
export const endYearOf = (it: KItem): number => it.end?.[0] ?? it.start[0];
export const sortKeyOf = (it: KItem): number => {
  const [y, m = 1, d = 1] = it.start;
  return y * 10000 + m * 100 + d;
};
export const isBC = (it: KItem): boolean => it.start[0] < 0;
export const blockOf = (it: KItem): BlockId => blockOfItem.get(it.id) ?? 'jindai';

const YEAR_FAMILY = new Set(['year', 'month', 'day', 'season', 'year-end']);
export const familyOf = (it: KItem): 'year' | 'range' =>
  YEAR_FAMILY.has(it.precision) ? 'year' : 'range';

/** 展示用时间：年精度族统一截断到年份，区间族保留原文 */
export function displayTime(it: KItem): string {
  if (familyOf(it) === 'range') return it.time;
  const y = it.start[0];
  return y < 0 ? `公元前${-y}年` : `${y}年`;
}

export function rangeSpan(it: KItem): [number, number] {
  return [yearOf(it), endYearOf(it)];
}

/** 每个展示年份对应多少条事件，用于判断「给年份选事件」是否唯一 */
const labelCount = new Map<string, number>();
for (const it of allItems) {
  const label = displayTime(it);
  labelCount.set(label, (labelCount.get(label) ?? 0) + 1);
}
export const labelIsUnique = (it: KItem): boolean => (labelCount.get(displayTime(it)) ?? 0) === 1;

export const stats = {
  total: allItems.length,
  star: allItems.filter((it) => it.level === 'star').length,
  check: allItems.filter((it) => it.level === 'check').length,
  low: allItems.filter((it) => it.level === 'none').length,
};
