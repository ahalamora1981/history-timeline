import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ChoiceQuestion from '../components/ChoiceQuestion';
import ConfirmDialog from '../components/ConfirmDialog';
import MatchQuestion from '../components/MatchQuestion';
import OrderQuestion from '../components/OrderQuestion';
import type { Answer, MatchQ, Paper, Question } from '../lib/quiz/types';

interface Props {
  paper: Paper;
  initialAnswers: Record<number, Answer>;
  initialIndex: number;
  initialElapsed: number;
  initialConfirmed: number[];
  onAutosave: (snapshot: {
    seed: number;
    createdAt: string;
    index: number;
    elapsed: number;
    answers: Record<number, Answer>;
    confirmed: number[];
  }) => void;
  onSubmit: (answers: Record<number, Answer>, elapsed: number) => void;
  onQuit: () => void;
}

const KIND_LABEL: Record<Question['kind'], string> = {
  choice: '选择题',
  match: '连连看',
  order: '时序排序',
};

/** 排序题必须点过「确认本题顺序」才算已答；单选/连线按实际作答判断 */
function isAnswered(q: Question, ans: Answer | undefined, confirmed: boolean): boolean {
  if (q.kind === 'choice') return typeof ans === 'number';
  if (q.kind === 'match') return !!ans && typeof ans === 'object' && Object.keys(ans as object).length === 4;
  return confirmed;
}

export default function Exam({ paper, initialAnswers, initialIndex, initialElapsed, initialConfirmed, onAutosave, onSubmit, onQuit }: Props) {
  const [index, setIndex] = useState(Math.min(initialIndex, paper.questions.length - 1));
  const [answers, setAnswers] = useState<Record<number, Answer>>(initialAnswers);
  const [confirmed, setConfirmed] = useState<Set<number>>(() => new Set(initialConfirmed));
  const confirmedRef = useRef<number[]>(initialConfirmed);
  const [elapsed, setElapsed] = useState(initialElapsed);
  const [confirming, setConfirming] = useState(false);
  const createdAt = useRef(new Date().toISOString());

  useEffect(() => {
    const timer = window.setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const saveTimer = useRef<number | null>(null);
  const scheduleSave = useCallback(
    (nextIndex: number, nextAnswers: Record<number, Answer>, nextElapsed: number) => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(() => {
        onAutosave({
          seed: paper.seed,
          createdAt: createdAt.current,
          index: nextIndex,
          elapsed: nextElapsed,
          answers: nextAnswers,
          confirmed: confirmedRef.current,
        });
      }, 2500);
    },
    [onAutosave, paper.seed],
  );

  useEffect(() => {
    confirmedRef.current = [...confirmed];
  }, [confirmed]);

  const setAnswer = (no: number, value: Answer) => {
    const next = { ...answers, [no]: value };
    setAnswers(next);
    // 排序题一旦再次调整顺序，就需要重新确认
    setConfirmed((prev) => {
      if (!prev.has(no)) return prev;
      const s = new Set(prev);
      s.delete(no);
      return s;
    });
    scheduleSave(index, next, elapsed);
  };

  const confirmOrder = (no: number) => {
    setConfirmed((prev) => new Set(prev).add(no));
    scheduleSave(index, answers, elapsed);
  };

  const answeredCount = useMemo(
    () => paper.questions.filter((q) => isAnswered(q, answers[q.no], confirmed.has(q.no))).length,
    [paper.questions, answers, confirmed],
  );

  const q = paper.questions[index];
  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const ss = String(elapsed % 60).padStart(2, '0');

  const goto = (i: number) => {
    const clamped = Math.max(0, Math.min(paper.questions.length - 1, i));
    setIndex(clamped);
    scheduleSave(clamped, answers, elapsed);
  };

  const quit = () => {
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    onAutosave({ seed: paper.seed, createdAt: createdAt.current, index, elapsed, answers, confirmed: confirmedRef.current });
    onQuit();
  };

  const total = paper.questions.length;
  const rest = total - answeredCount;
  // 必须全部作答后才能交卷
  const allDone = rest === 0;

  const askSubmit = () => {
    if (!allDone) return;
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    setConfirming(true);
  };

  const doSubmit = () => {
    setConfirming(false);
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    onSubmit(answers, elapsed);
  };

  const goFirstUnanswered = () => {
    const i = paper.questions.findIndex((item) => !isAnswered(item, answers[item.no], confirmed.has(item.no)));
    if (i >= 0) goto(i);
  };

  return (
    <>
      <div className="exam-top">
        <div className="qtxt">
          第 <b>{String(index + 1).padStart(2, '0')}</b> / {paper.questions.length} 题
        </div>
        <div className="tag">{KIND_LABEL[q.kind]}</div>
        <div className="pbar">
          <i style={{ width: `${(answeredCount / paper.questions.length) * 100}%` }} />
        </div>
        <div className="timer">
          {mm}:{ss}
        </div>
        <button
          className="btn btn-ghost btn-sm"
          onClick={askSubmit}
          disabled={!allDone}
          title={allDone ? '交卷' : '还有 ' + rest + ' 题未作答'}
        >
          交卷
          {!allDone && <span className="only-wide"> · 还差 {rest} 题</span>}
        </button>
      </div>

      <div className="nav">
        {paper.questions.map((item, i) => {
          const cls = [];
          if (isAnswered(item, answers[item.no], confirmed.has(item.no))) cls.push('done');
          if (i === index) cls.push('cur');
          return (
            <i key={item.no} className={cls.join(' ')} onClick={() => goto(i)}>
              {i + 1}
            </i>
          );
        })}
      </div>

      <div className="qhead">
        {KIND_LABEL[q.kind]} · 4 分
      </div>

      {q.kind === 'choice' && (
        <ChoiceQuestion
          q={q}
          value={typeof answers[q.no] === 'number' ? (answers[q.no] as number) : null}
          onChange={(v) => setAnswer(q.no, v)}
        />
      )}

      {q.kind === 'match' && (
        <>
          <div className="qstem">把事件与它发生的时间连接起来</div>
          <div className="qhint">点击左侧事件，再点击右侧时间即可连线；再次点击可断开 · 每连对 1 对得 1 分</div>
          <MatchQuestion
            q={q as MatchQ}
            value={(answers[q.no] as Record<string, string>) ?? {}}
            onChange={(v) => setAnswer(q.no, v)}
          />
        </>
      )}

      {q.kind === 'order' && (
        <>
          <div className="qstem">按时间先后顺序排列下列事件</div>
          <div className="qhint">按住任意一行上下拖动（触屏可直接拖）或用 ↑ ↓ 微调 · 每项排对位置得 1 分</div>
          <OrderQuestion
            q={{ initial: q.initial, correct: q.correct }}
            value={(answers[q.no] as string[]) ?? q.initial}
            onChange={(v) => setAnswer(q.no, v)}
            confirmed={confirmed.has(q.no)}
            onConfirm={() => confirmOrder(q.no)}
          />
        </>
      )}

      <div className="exam-foot">
        <button className="btn btn-ghost btn-sm" onClick={() => goto(index - 1)} disabled={index === 0}>
          ← 上一题
        </button>
        <div className="eyebrow">
          已答 {answeredCount} / {paper.questions.length}
          <button className="linkbtn" onClick={quit} style={{ marginLeft: 14 }}>
            保存并退出
          </button>
        </div>
        {index === paper.questions.length - 1 ? (
          allDone ? (
            <button className="btn btn-primary btn-sm" onClick={askSubmit}>
              交卷
            </button>
          ) : (
            <button className="btn btn-primary btn-sm" onClick={goFirstUnanswered}>
              还有 {rest} 题未答 · 去作答
            </button>
          )
        ) : (
          <button className="btn btn-primary btn-sm" onClick={() => goto(index + 1)}>
            下一题 →
          </button>
        )}
      </div>

      <ConfirmDialog
        open={confirming}
        title="确认交卷？"
        message={'共 ' + total + ' 题，全部作答完毕。交卷后不能修改答案，成绩会立即记入历史成绩与错题本。'}
        confirmText="确认交卷"
        cancelText="再检查一遍"
        onConfirm={doSubmit}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}
