import raw from '../../data/chapters.json';
import { allItems, blockOfItem, yearOf, type KItem } from './knowledge';

export interface Chapter {
  id: string;
  title: string;
  period: string;
  from: number | null;
  to: number | null;
  block: 'modern' | 'dynasty';
  intro: string;
  override: Record<string, string>;
}

export const chapters: Chapter[] = (raw as unknown as { chapters: Chapter[] }).chapters;

const byChapter = new Map<string, KItem[]>(chapters.map((c) => [c.id, []]));

for (const item of allItems) {
  const forced = chapters.find((c) => c.override[item.id]);
  if (forced) {
    byChapter.get(forced.id)?.push(item);
    continue;
  }
  const block = blockOfItem.get(item.id);
  if (block === 'dynasty') {
    byChapter.get('c11')?.push(item);
    continue;
  }
  const y = yearOf(item);
  const target = chapters.find(
    (c) => c.block === 'modern' && c.from !== null && c.to !== null && y >= c.from && y <= c.to,
  );
  if (target) byChapter.get(target.id)?.push(item);
}

for (const [, items] of byChapter) {
  items.sort((a, b) => (a.start[0] - b.start[0]) || (a.start[1] ?? 0) - (b.start[1] ?? 0));
}

export const chapterItems = (id: string): KItem[] => byChapter.get(id) ?? [];

export const chapterById = new Map(chapters.map((c) => [c.id, c]));

export function chapterOfItem(itemId: string): string {
  for (const [id, items] of byChapter) {
    if (items.some((it) => it.id === itemId)) return id;
  }
  return 'c01';
}

export const chapterCounts = chapters.map((c) => ({ ...c, count: chapterItems(c.id).length }));
