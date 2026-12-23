import raw from '../../data/chapters.json';
import { allItems, blockOfItem, yearOf, type KItem } from './knowledge';

export interface Chapter {
  id: string;
  title: string;
  period: string;
  from: number | null;
  to: number | null;
  block: 'modern' | 'dynasty' | 'world' | 'ancient';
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
  // 世界史 → block='world' 章节；古代史大事 → block='ancient' 章节；中国近现代 → block='modern' 章节
  const chapterBlock = block === 'world' ? 'world' : block === 'ancient' ? 'ancient' : 'modern';
  const target = chapters.find(
    (c) =>
      c.block === chapterBlock &&
      c.from !== null &&
      c.to !== null &&
      y >= c.from &&
      y <= c.to,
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

/** 学习页章节目录的 tab 分组 */
export type ChapterTabId = 'ancient' | 'modern' | 'world';

export interface ChapterTab {
  id: ChapterTabId;
  name: string;
  chapters: Chapter[];
}

const ANCIENT_ORDER = ['ancient', 'dynasty'];

export const chapterTabs: ChapterTab[] = [
  {
    id: 'ancient',
    name: '中国古代',
    chapters: chapters
      .filter((c) => ANCIENT_ORDER.includes(c.block))
      .sort((a, b) => ANCIENT_ORDER.indexOf(a.block) - ANCIENT_ORDER.indexOf(b.block)),
  },
  { id: 'modern', name: '中国近现代', chapters: chapters.filter((c) => c.block === 'modern') },
  { id: 'world', name: '世界史', chapters: chapters.filter((c) => c.block === 'world') },
];

export function tabOfChapter(chapterId: string): ChapterTabId {
  for (const tab of chapterTabs) {
    if (tab.chapters.some((c) => c.id === chapterId)) return tab.id;
  }
  return chapterTabs[0].id;
}
