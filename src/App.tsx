import { useCallback, useEffect, useRef, useState } from 'react';
import TopNav from './components/TopNav';
import Login from './pages/Login';
import Admin from './pages/Admin';
import Start from './pages/Start';
import Exam from './pages/Exam';
import Result from './pages/Result';
import Study from './pages/Study';
import Mine from './pages/Mine';
import { api, ApiError } from './lib/api';
import { generatePaper } from './lib/quiz/paper';
import { gradePaper } from './lib/quiz/grade';
import type { Answer, GradeResult, Paper } from './lib/quiz/types';
import type { Mistake, PublicUser, Settings, StudyProgress, UserData } from '../shared/types';

type View = 'login' | 'study' | 'start' | 'exam' | 'result' | 'mine' | 'admin';

interface PendingSave {
  mistakes: Mistake[];
  grade: GradeResult;
  duration: number;
  seed: number;
}

function mergeMistakes(existing: Mistake[], wrong: { itemId: string; kind: string }[]): Mistake[] {
  const map = new Map(existing.map((m) => [m.itemId, { ...m }]));
  const now = new Date().toISOString();
  for (const w of wrong) {
    const prev = map.get(w.itemId);
    map.set(w.itemId, {
      itemId: w.itemId,
      times: (prev?.times ?? 0) + 1,
      lastAt: now,
      lastType: (w.kind as Mistake['lastType']) ?? 'choice',
    });
  }
  return [...map.values()].sort((a, b) => b.times - a.times).slice(0, 300);
}

export default function App() {
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [data, setData] = useState<UserData | null>(null);
  const [view, setView] = useState<View>('login');

  const [paper, setPaper] = useState<Paper | null>(null);
  const [answers, setAnswers] = useState<Record<number, Answer>>({});
  const [startIndex, setStartIndex] = useState(0);
  const [startElapsed, setStartElapsed] = useState(0);
  const [startConfirmed, setStartConfirmed] = useState<number[]>([]);

  const [result, setResult] = useState<{ grade: GradeResult; duration: number; paper: Paper } | null>(null);
  const [saveState, setSaveState] = useState<'saving' | 'saved' | 'error'>('saved');
  const pending = useRef<PendingSave | null>(null);

  const [focusItem, setFocusItem] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; bad?: boolean } | null>(null);

  const showToast = useCallback((msg: string, bad = false) => {
    setToast({ msg, bad });
    window.setTimeout(() => setToast(null), 2600);
  }, []);

  // ---------- 启动：恢复会话 ----------
  useEffect(() => {
    (async () => {
      try {
        const { user: me } = await api.me();
        setUser(me);
        if (me.role === 'admin') {
          setView('admin');
        } else {
          const d = await api.getData();
          setData(d);
          setView('start');
        }
      } catch {
        setView('login');
      } finally {
        setBooting(false);
      }
    })();
  }, []);

  const loadUserData = useCallback(async () => {
    const d = await api.getData();
    setData(d);
    return d;
  }, []);

  const handleLoggedIn = async (u: PublicUser) => {
    setUser(u);
    if (u.role === 'admin') {
      setView('admin');
      return;
    }
    try {
      const d = await loadUserData();
      setView('start');
      if (d.paper) showToast('检测到未完成的试卷，可在首页继续');
    } catch (err) {
      showToast((err as ApiError).message, true);
    }
  };

  const logout = async () => {
    try {
      await api.logout();
    } catch {
      /* 忽略 */
    }
    setUser(null);
    setData(null);
    setPaper(null);
    setResult(null);
    setView('login');
  };

  // ---------- 设置 / 学习进度 ----------
  const saveSettings = async (s: Settings) => {
    setData((d) => (d ? { ...d, settings: s } : d));
    try {
      await api.putSettings(s);
    } catch {
      showToast('设置保存失败', true);
    }
  };

  const saveStudy = async (s: StudyProgress) => {
    setData((d) => (d ? { ...d, study: s } : d));
    try {
      await api.putStudy(s);
    } catch {
      showToast('学习进度保存失败', true);
    }
  };

  const saveMistakes = async (m: Mistake[]) => {
    setData((d) => (d ? { ...d, mistakes: m } : d));
    try {
      await api.putMistakes(m);
    } catch {
      showToast('错题保存失败', true);
    }
  };

  // ---------- 组卷 ----------
  const newPaper = (settings: Settings, focusIds?: string[]) => {
    const seed = Math.floor(Date.now() % 2147483647);
    const p = generatePaper(seed, { ...settings, focusIds });
    setPaper(p);
    setAnswers({});
    setStartIndex(0);
    setStartElapsed(0);
    setStartConfirmed([]);
    setResult(null);
    setView('exam');
    setData((d) =>
      d
        ? {
            ...d,
            paper: {
              seed,
              createdAt: new Date().toISOString(),
              index: 0,
              elapsed: 0,
              answers: {},
              confirmed: [],
              focusIds: focusIds ?? [],
              settings,
            },
          }
        : d,
    );
  };

  const resumePaper = () => {
    if (!data?.paper) return;
    const snap = data.paper;
    const p = generatePaper(snap.seed, { ...(snap.settings ?? data.settings), focusIds: snap.focusIds });
    setPaper(p);
    setAnswers((snap.answers ?? {}) as Record<number, Answer>);
    setStartIndex(snap.index ?? 0);
    setStartElapsed(snap.elapsed ?? 0);
    setStartConfirmed(snap.confirmed ?? []);
    setView('exam');
  };

  const autosavePaper = (snapshot: {
    seed: number;
    createdAt: string;
    index: number;
    elapsed: number;
    answers: Record<number, Answer>;
    confirmed: number[];
  }) => {
    if (!data) return;
    const withSettings = { ...snapshot, settings: data.settings, focusIds: data.paper?.focusIds ?? [] };
    setData((d) => (d ? { ...d, paper: withSettings } : d));
    api.putPaper(withSettings).catch(() => undefined);
  };

  // ---------- 交卷 ----------
  const persistResult = async (p: PendingSave) => {
    setSaveState('saving');
    try {
      await api.putMistakes(p.mistakes);
      await api.postHistory({
        seed: p.seed,
        score: p.grade.total,
        duration: p.duration,
        breakdown: p.grade.breakdown,
        counts: p.grade.counts,
      });
      await api.putPaper(null);
      await loadUserData();
      setSaveState('saved');
      pending.current = null;
    } catch {
      setSaveState('error');
      pending.current = p;
    }
  };

  const submitPaper = (finalAnswers: Record<number, Answer>, elapsed: number) => {
    if (!paper || !data) return;
    const grade = gradePaper(paper, finalAnswers);
    const mistakes = mergeMistakes(data.mistakes, grade.wrongItemIds);
    setAnswers(finalAnswers);
    setResult({ grade, duration: elapsed, paper });
    setData((d) => (d ? { ...d, mistakes } : d));
    setView('result');
    void persistResult({ mistakes, grade, duration: elapsed, seed: paper.seed });
  };

  const retrySave = () => {
    if (pending.current) void persistResult(pending.current);
  };

  const removeMistake = (itemId: string) => {
    if (!data) return;
    const next = data.mistakes.filter((m) => m.itemId !== itemId);
    setData((d) => (d ? { ...d, mistakes: next } : d));
    api.putMistakes(next).catch(() => showToast('移除失败，请稍后重试', true));
  };

  const openItem = (itemId: string) => {
    setFocusItem(itemId);
    setView('study');
  };

  const clearMyData = async () => {
    try {
      await api.clearData();
      await loadUserData();
      showToast('数据已清空');
    } catch (err) {
      showToast((err as ApiError).message, true);
    }
  };

  // ---------- 渲染 ----------
  if (booting) {
    return <div className="center-note">加载中…</div>;
  }

  if (!user || view === 'login') {
    return <Login onLoggedIn={handleLoggedIn} />;
  }

  const isAdmin = user.role === 'admin';
  const navCurrent = view === 'exam' || view === 'result' ? 'start' : view;

  return (
    <div className="wrap">
      {view !== 'exam' && (
        <TopNav
          variant={isAdmin ? 'admin' : 'user'}
          username={user.username}
          current={navCurrent}
          onNavigate={(to) => setView(to)}
          onLogout={logout}
        />
      )}

      {isAdmin && view === 'admin' && <Admin />}

      {!isAdmin && view === 'start' && data && (
        <Start
          settings={data.settings}
          historyCount={data.history.length}
          mistakeCount={data.mistakes.length}
          hasUnfinished={!!data.paper}
          onSettings={saveSettings}
          onGenerate={() => newPaper(data.settings)}
          onResume={resumePaper}
          onStudy={() => setView('study')}
          onMine={() => setView('mine')}
        />
      )}

      {!isAdmin && view === 'study' && data && (
        <Study
          study={data.study}
          focusItemId={focusItem}
          onStudyChange={saveStudy}
          onMistakes={saveMistakes}
          mistakes={data.mistakes}
          onClearFocus={() => setFocusItem(null)}
          onTestChapter={() => undefined}
        />
      )}

      {!isAdmin && view === 'exam' && paper && (
        <Exam
          key={paper.seed}
          paper={paper}
          initialAnswers={answers}
          initialIndex={startIndex}
          initialElapsed={startElapsed}
          initialConfirmed={startConfirmed}
          onAutosave={autosavePaper}
          onSubmit={submitPaper}
          onQuit={() => setView('start')}
        />
      )}

      {!isAdmin && view === 'result' && result && (
        <Result
          paper={result.paper}
          result={result.grade}
          duration={result.duration}
          saveState={saveState}
          onRetrySave={retrySave}
          onAgain={() => data && newPaper(data.settings)}
          onOnlyMistakes={() => data && newPaper(data.settings, data.mistakes.map((m) => m.itemId))}
          onHome={() => setView('start')}
          onOpenItem={openItem}
        />
      )}

      {!isAdmin && view === 'mine' && data && (
        <Mine
          data={data}
          username={user.username}
          onReviewItem={openItem}
          onOnlyMistakes={() => newPaper(data.settings, data.mistakes.map((m) => m.itemId))}
          onClear={clearMyData}
          onRemoveMistake={removeMistake}
        />
      )}

      {toast && <div className={`toast${toast.bad ? ' bad' : ''}`}>{toast.msg}</div>}
    </div>
  );
}
