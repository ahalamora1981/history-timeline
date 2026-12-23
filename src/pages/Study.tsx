import { useEffect, useMemo, useRef, useState } from 'react';
import { chapterById, chapterCounts, chapterItems, chapterOfItem, chapterTabs, tabOfChapter, type ChapterTabId } from '../data/chapters';
import { allItems, displayTime, type KItem } from '../data/knowledge';
import { mulberry32 } from '../lib/rng';
import { makeChoice } from '../lib/quiz/choice';
import type { GenContext } from '../lib/quiz/pool';
import type { ChoiceQ } from '../lib/quiz/types';
import type { Mistake, StudyProgress } from '../../shared/types';

interface Props {
  study: StudyProgress;
  focusItemId: string | null;
  onStudyChange: (s: StudyProgress) => void;
  onMistakes: (m: Mistake[]) => void;
  mistakes: Mistake[];
  onClearFocus: () => void;
  onTestChapter: (chapterId: string) => void;
}

type LevelFilter = 'all' | 'star' | 'check';

export default function Study({ study, focusItemId, onStudyChange, onMistakes, mistakes, onClearFocus }: Props) {
  const initialChapter = focusItemId ? chapterOfItem(focusItemId) : study.lastChapterId || 'c01';
  const [chapterId, setChapterId] = useState(initialChapter);
  const [tabId, setTabId] = useState<ChapterTabId>(() => tabOfChapter(initialChapter));
  const lastOfTab = useRef<Record<string, string>>({});
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<LevelFilter>('all');
  const [highlight, setHighlight] = useState<string | null>(focusItemId);
  const [selftest, setSelftest] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const chapter = chapterById.get(chapterId)!;
  const activeTab = chapterTabs.find((t) => t.id === tabId) ?? chapterTabs[0];
  const activeIndex = activeTab.chapters.findIndex((c) => c.id === chapterId);
  const countOf = (id: string) => chapterCounts.find((c) => c.id === id)?.count ?? 0;
  const chapListRef = useRef<HTMLOListElement>(null);

  // 移动端目录是横向滚动条，切换章节后把当前项滚到中间
  useEffect(() => {
    const list = chapListRef.current;
    if (!list || list.scrollWidth <= list.clientWidth) return;
    const el = list.querySelector<HTMLElement>(`[data-chap="${chapterId}"]`);
    if (!el) return;
    // 只滚目录容器自己的横向位置，不要用 scrollIntoView（会顺带滚动整页）
    const left = el.offsetLeft - (list.clientWidth - el.clientWidth) / 2;
    list.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
  }, [chapterId]);
  const items = chapterItems(chapterId);

  useEffect(() => {
    if (!focusItemId) return;
    const target = chapterOfItem(focusItemId);
    setChapterId(target);
    setTabId(tabOfChapter(target));
    setHighlight(focusItemId);
    const t = window.setTimeout(() => {
      const el = listRef.current?.querySelector<HTMLElement>(`[data-item="${focusItemId}"]`);
      el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 120);
    const t2 = window.setTimeout(() => {
      setHighlight(null);
      onClearFocus();
    }, 2600);
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(t2);
    };
  }, [focusItemId, onClearFocus]);

  const searching = query.trim().length > 0;
  const results = useMemo(() => {
    if (!searching) return [];
    const q = query.trim();
    return allItems.filter((it) => it.title.includes(q) || it.time.includes(q) || String(it.start[0]).includes(q));
  }, [query, searching]);

  const visible = useMemo(() => {
    const base = searching ? results : items;
    if (filter === 'all') return base;
    return base.filter((it) => it.level === filter);
  }, [searching, results, items, filter]);

  const starCount = items.filter((i) => i.level === 'star').length;
  const checkCount = items.filter((i) => i.level === 'check').length;

  const switchChapter = (id: string) => {
    setChapterId(id);
    setTabId(tabOfChapter(id));
    lastOfTab.current[tabOfChapter(id)] = id;
    setQuery('');
    onStudyChange({ lastChapterId: id });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const selectTab = (id: ChapterTabId) => {
    if (id === tabId) return;
    const tab = chapterTabs.find((t) => t.id === id);
    if (!tab || tab.chapters.length === 0) return;
    if (tab.chapters.some((c) => c.id === chapterId)) {
      setTabId(id);
      return;
    }
    const remembered = lastOfTab.current[id];
    const target = tab.chapters.find((c) => c.id === remembered) ?? tab.chapters[0];
    switchChapter(target.id);
  };

  const isLast = activeIndex === activeTab.chapters.length - 1;

  const goNext = () => {
    const next = activeTab.chapters[activeIndex + 1];
    if (next) switchChapter(next.id);
  };

  return (
    <div className="study">
      <aside className="chap">
        <div className="chap-head">
          <span>章节目录</span>
          <span>{chapterCounts.length} 节</span>
        </div>
        <div className="chap-tabs" role="tablist" aria-label="章节目录分类">
          {chapterTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={t.id === tabId}
              className={t.id === tabId ? 'on' : ''}
              onClick={() => selectTab(t.id)}
            >
              {t.name}
              <i>{t.chapters.length}</i>
            </button>
          ))}
        </div>
        <ol ref={chapListRef}>
          {activeTab.chapters.map((c, i) => {
            const cls = [];
            if (c.id === chapterId && !searching) cls.push('on');
            return (
              <li key={c.id} data-chap={c.id} className={cls.join(' ')} onClick={() => switchChapter(c.id)}>
                <b>{String(i + 1).padStart(2, '0')}</b>
                <span>{c.title}</span>
                <i>{countOf(c.id)}</i>
              </li>
            );
          })}
        </ol>
      </aside>

      <div className="read" ref={listRef}>
        <div className="chapter-head">
          <div className="ch-meta">
            <div className="eyebrow">{searching ? '搜索结果' : `第 ${activeIndex + 1} 章 · ${chapter.period}`}</div>
            {!searching && (
              <div className="eyebrow meta-nums">
                本章 {items.length} 条 · ★ {starCount} · ✓ {checkCount}
              </div>
            )}
          </div>
          <h2>{searching ? `「${query}」` : chapter.title}</h2>
          {!searching && <p className="intro">{chapter.intro}</p>}
        </div>

        <div className="tools">
          <div className="search">
            <span style={{ color: '#b8b1a1', fontSize: 14 }}>⌕</span>
            <input
              placeholder="搜索事件或年份，例如 1937"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="chips">
            <button className={filter === 'all' ? 'on' : ''} onClick={() => setFilter('all')}>
              全部
            </button>
            <button className={filter === 'star' ? 'on' : ''} onClick={() => setFilter('star')}>
              仅 ★
            </button>
            <button className={filter === 'check' ? 'on' : ''} onClick={() => setFilter('check')}>
              仅 ✓
            </button>
          </div>
        </div>

        <div className="timeline">
          {visible.map((it) => (
            <TimelineItem key={it.id} item={it} highlight={highlight === it.id} />
          ))}
          {visible.length === 0 && <div className="center-note">没有匹配的知识点</div>}
        </div>

        {!searching && (
          <div className="study-foot">
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => {
                const prev = activeTab.chapters[activeIndex - 1];
                if (prev) switchChapter(prev.id);
              }}
            >
              ← 上一节
            </button>
            <div style={{ display: 'flex', gap: 10, marginLeft: 'auto' }}>
              <button className="btn btn-ghost btn-sm" onClick={() => setSelftest(true)}>
                本节自测 · 5 题
              </button>
              <button className="btn btn-primary btn-sm" onClick={goNext} disabled={isLast}>
                {isLast ? '已是最后一节' : '下一节 →'}
              </button>
            </div>
          </div>
        )}
      </div>

      {selftest && (
        <SelfTest
          items={items}
          mistakes={mistakes}
          onMistakes={onMistakes}
          onClose={() => setSelftest(false)}
        />
      )}
    </div>
  );
}

function TimelineItem({ item, highlight }: { item: KItem; highlight: boolean }) {
  const dot = item.level === 'star' ? 's' : item.level === 'check' ? 'c' : '';
  return (
    <div className={`titem ${dot}`} data-item={item.id}>
      <div className={`tcard${highlight ? ' hl' : ''}`}>
        <span className="tm">{displayTime(item)}</span>
        <div className="ev">
          {item.title}
          {item.level === 'star' && <span className="star">★</span>}
          {item.level === 'check' && <span className="chk">✓</span>}
        </div>
      </div>
    </div>
  );
}

interface SelfTestProps {
  items: KItem[];
  mistakes: Mistake[];
  onMistakes: (m: Mistake[]) => void;
  onClose: () => void;
}

function buildMiniQuiz(items: KItem[], count: number): ChoiceQ[] {
  const rng = mulberry32((Date.now() & 0xffffffff) >>> 0);
  const ctx: GenContext = { pool: items, used: new Set(), rng };
  const out: ChoiceQ[] = [];
  for (let i = 0; i < count; i += 1) {
    let q = null;
    for (let t = 0; t < 30 && !q; t += 1) q = makeChoice(ctx, 'all', i + 1);
    if (q) out.push(q);
  }
  return out;
}

function SelfTest({ items, mistakes, onMistakes, onClose }: SelfTestProps) {
  const [quiz] = useState(() => buildMiniQuiz(items, 5));
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [wrong, setWrong] = useState<string[]>([]);
  const [done, setDone] = useState(false);

  const q = quiz[idx];

  const choose = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    if (i !== q.answer) setWrong((w) => (w.includes(q.itemId) ? w : [...w, q.itemId]));
  };

  const next = () => {
    if (idx + 1 >= quiz.length) {
      setDone(true);
      if (wrong.length) {
        const now = new Date().toISOString();
        const map = new Map(mistakes.map((m) => [m.itemId, m]));
        for (const id of wrong) {
          const prev = map.get(id);
          map.set(id, { itemId: id, times: (prev?.times ?? 0) + 1, lastAt: now, lastType: 'choice' });
        }
        onMistakes([...map.values()]);
      }
      return;
    }
    setIdx(idx + 1);
    setPicked(null);
  };

  return (
    <div className="modal-mask" onClick={onClose}>
      <div className="card modal selftest" onClick={(e) => e.stopPropagation()}>
        {!q || done ? (
          <>
            <h3>本节自测完成</h3>
            <p className="modal-sub">
              共 {quiz.length} 题，答对 {quiz.length - wrong.length} 题。
              {wrong.length > 0 ? '错的知识点已记入错题本。' : '全部答对，这一节掌握得不错。'}
            </p>
            <div className="modal-foot">
              <button className="btn btn-ghost btn-sm" onClick={onClose}>
                关闭
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="st-head">
              <h3>本节自测</h3>
              <span className="st-prog">
                {idx + 1} / {quiz.length}
              </span>
            </div>
            <div className="st-stem">
              {q.direction === 'timeToEvent' ? (
                <>
                  <span className="mono" style={{ background: 'var(--timebg)', padding: '1px 7px', borderRadius: 4 }}>
                    {q.prompt}
                  </span>{' '}
                  发生的历史事件是？
                </>
              ) : (
                <>{q.prompt} 发生于何时？</>
              )}
            </div>
            <div className="opts">
              {q.options.map((opt, i) => {
                const cls = ['opt'];
                if (picked !== null) {
                  if (i === q.answer) cls.push('correct');
                  else if (i === picked) cls.push('wrong');
                }
                return (
                  <button key={i} className={cls.join(' ')} onClick={() => choose(i)} disabled={picked !== null}>
                    <span className="k">{['A', 'B', 'C', 'D'][i]}</span>
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>
            {picked !== null && (
              <div className={`st-feedback ${picked === q.answer ? 'ok' : 'bad'}`}>
                {picked === q.answer ? '正确' : '答错了'} · 正确答案：
                <em>{['A', 'B', 'C', 'D'][q.answer]} {q.options[q.answer]}</em>
              </div>
            )}
            <div className="modal-foot">
              {picked !== null ? (
                <button className="btn btn-primary btn-sm" onClick={next}>
                  {idx + 1 >= quiz.length ? '完成' : '下一题 →'}
                </button>
              ) : (
                <button className="btn btn-ghost btn-sm" onClick={onClose}>
                  退出
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
