import { byId, displayTime } from '../data/knowledge';
import { chapterOfItem } from '../data/chapters';
import type { GradeResult, Paper } from '../lib/quiz/types';

interface Props {
  paper: Paper;
  result: GradeResult;
  duration: number;
  saveState: 'saving' | 'saved' | 'error';
  onRetrySave: () => void;
  onAgain: () => void;
  onOnlyMistakes: () => void;
  onHome: () => void;
  onOpenItem: (itemId: string) => void;
}

const LETTERS = ['A', 'B', 'C', 'D'];

function fmtDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const LEVEL_MARK = { star: <span className="star">★</span>, check: <span className="chk">✓</span>, none: null };

export default function Result({ paper, result, duration, saveState, onRetrySave, onAgain, onOnlyMistakes, onHome, onOpenItem }: Props) {
  const pct = (v: number, max: number) => (max ? (v / max) * 100 : 0);

  return (
    <>
      <div className="eyebrow" style={{ marginTop: 32 }}>
        本次成绩
      </div>

      <div className="card result-head">
        <div>
          <div className="score-big">
            {result.total}
            <span>/100</span>
          </div>
          <div className="score-meta">
            用时 {fmtDuration(duration)} · {paper.questions.length} 题
            {saveState === 'saving' && ' · 保存中…'}
            {saveState === 'saved' && ' · 已保存'}
          </div>
          {saveState === 'error' && (
            <div style={{ marginTop: 10 }}>
              <span style={{ color: 'var(--red)', fontSize: 13 }}>成绩未保存：</span>
              <button className="btn btn-ghost btn-sm" style={{ marginLeft: 8 }} onClick={onRetrySave}>
                重试
              </button>
            </div>
          )}
        </div>
        <div className="brk">
          <div className="brk-row">
            <span className="nm">单选题</span>
            <span className="bar">
              <i
                className={pct(result.breakdown.choice, result.counts.choice[1] * 4) < 60 ? 'low' : ''}
                style={{ width: `${pct(result.breakdown.choice, Math.max(1, result.counts.choice[1] * 4))}%` }}
              />
            </span>
            <span className="vl">
              {result.breakdown.choice}/{result.counts.choice[1] * 4}
            </span>
          </div>
          <div className="brk-row">
            <span className="nm">连连看</span>
            <span className="bar">
              <i
                className={pct(result.breakdown.match, result.counts.match[1] * 4) < 60 ? 'low' : ''}
                style={{ width: `${pct(result.breakdown.match, Math.max(1, result.counts.match[1] * 4))}%` }}
              />
            </span>
            <span className="vl">
              {result.breakdown.match}/{result.counts.match[1] * 4}
            </span>
          </div>
          <div className="brk-row">
            <span className="nm">时序排序</span>
            <span className="bar">
              <i
                className={pct(result.breakdown.order, result.counts.order[1] * 4) < 60 ? 'low' : ''}
                style={{ width: `${pct(result.breakdown.order, Math.max(1, result.counts.order[1] * 4))}%` }}
              />
            </span>
            <span className="vl">
              {result.breakdown.order}/{result.counts.order[1] * 4}
            </span>
          </div>
        </div>
      </div>

      <div className="actions" style={{ marginTop: 20 }}>
        <button className="btn btn-primary btn-sm" onClick={onAgain}>
          再来一张
        </button>
        {result.wrongItemIds.length > 0 && (
          <button className="btn btn-ghost btn-sm" onClick={onOnlyMistakes}>
            只练错题（{result.wrongItemIds.length}）
          </button>
        )}
        <button className="btn btn-ghost btn-sm" onClick={onHome}>
          回首页
        </button>
      </div>

      <div className="rlist">
        {result.questions.map((r) => {
          const q = r.question;
          const mark = r.correct ? 'ok' : r.got > 0 ? 'half' : 'bad';
          const firstItem =
            q.kind === 'choice' ? q.itemId : q.kind === 'match' ? q.pairs[0].itemId : q.correct[0];
          const meta = byId.get(firstItem);

          return (
            <div className="card rq" key={q.no}>
              <span className={`mark ${mark}`} />
              <span className="no">{String(q.no).padStart(2, '0')}</span>
              <div className="body">
                {q.kind === 'choice' && (
                  <>
                    <div className="stem">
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
                    <div className="ans">
                      <span>
                        你的答案{' '}
                        <b className={r.correct ? 'ok' : 'bad'}>
                          {typeof r.answer === 'number' ? `${LETTERS[r.answer]} ${q.options[r.answer]}` : '未作答'}
                        </b>
                      </span>
                      <span>
                        正确答案{' '}
                        <b className="ok">
                          {LETTERS[q.answer]} {q.options[q.answer]}
                        </b>
                      </span>
                    </div>
                  </>
                )}

                {q.kind === 'match' && (
                  <>
                    <div className="stem">连连看 · 事件与时间配对（4 对）</div>
                    <div className="ans">
                      <span>
                        你的答案 <b className={r.correct ? 'ok' : 'bad'}>{(r.answer && Object.keys(r.answer).length) || 0} / 4 对</b>
                      </span>
                      <span>
                        得 <b className="ok">{r.got}</b> 分
                      </span>
                    </div>
                    <div className="note">
                      {q.pairs.map((p) => {
                        const ok = r.detail?.[p.itemId] === 'ok';
                        const item = byId.get(p.itemId);
                        return (
                          <div key={p.itemId}>
                            {ok ? <span className="chk">✓</span> : <span className="star">✗</span>}{' '}
                            <em>{p.time}</em> — {p.event}
                            {item && LEVEL_MARK[item.level]}
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}

                {q.kind === 'order' && (
                  <>
                    <div className="stem">时序排序 · {q.correct.map((id) => byId.get(id)?.title).join(' / ')}</div>
                    <div className="ans">
                      <span>
                        你的答案 <b className={r.correct ? 'ok' : 'bad'}>{r.got} / 4 位置正确</b>
                      </span>
                      <span>
                        得 <b className="ok">{r.got}</b> 分
                      </span>
                    </div>
                    <div className="note">
                      正确顺序 ·{' '}
                      <em>
                        {q.correct
                          .map((id) => {
                            const it = byId.get(id);
                            return it ? `${it.title} ${it.start[0] < 0 ? '前' + -it.start[0] : it.start[0]}` : id;
                          })
                          .join(' → ')}
                      </em>
                    </div>
                  </>
                )}

                {meta && (
                  <div className="note">
                    {LEVEL_MARK[meta.level]} 年表原文 · <em>{displayTime(meta)}：{meta.title}</em>{' '}
                    <button
                      className="btn btn-ghost btn-sm"
                      style={{ marginLeft: 8, padding: '2px 10px', fontSize: 12 }}
                      onClick={() => onOpenItem(firstItem)}
                    >
                      查看年表
                    </button>
                    <span className="mono" style={{ fontSize: 11, marginLeft: 6, opacity: 0.6 }}>
                      {chapterOfItem(firstItem)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
