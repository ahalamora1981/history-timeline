import { useMemo, useState } from 'react';
import ConfirmDialog from '../components/ConfirmDialog';
import { byId, displayTime } from '../data/knowledge';
import type { UserData } from '../../shared/types';

interface Props {
  data: UserData;
  username: string;
  onReviewItem: (itemId: string) => void;
  onOnlyMistakes: () => void;
  onClear: () => void;
  onRemoveMistake: (itemId: string) => void;
}

function fmt(iso: string): string {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function dur(sec: number): string {
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
}

export default function Mine({ data, username, onReviewItem, onOnlyMistakes, onClear, onRemoveMistake }: Props) {
  const history = data.history;
  const mistakes = [...data.mistakes].sort((a, b) => b.times - a.times);

  const summary = useMemo(() => {
    const count = history.length;
    const avg = count ? Math.round(history.reduce((s, h) => s + h.score, 0) / count) : 0;
    const best = count ? Math.max(...history.map((h) => h.score)) : 0;
    return { count, avg, best };
  }, [history]);

  const spark = useMemo(() => {
    const pts = history.slice(0, 10).reverse();
    if (pts.length < 2) return null;
    const w = 520;
    const h = 70;
    const step = w / (pts.length - 1);
    return pts.map((p, i) => ({
      x: 10 + i * (step - 20 / Math.max(1, pts.length - 1)),
      y: h - 8 - (p.score / 100) * (h - 20),
      score: p.score,
    }));
  }, [history]);

  const [confirming, setConfirming] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const clear = () => {
    setConfirming(false);
    onClear();
  };

  return (
    <div className="mine">
      <div>
        <div className="eyebrow">我的</div>
        <h2 style={{ marginTop: 8 }}>{username} 的数据与记录</h2>
      </div>

      <div className="card sum">
        <div>
          <b>{summary.count}</b>
          <i>做题张数</i>
        </div>
        <div>
          <b>{summary.avg}</b>
          <i>平均分</i>
        </div>
        <div>
          <b>{summary.best}</b>
          <i>最高分</i>
        </div>
        <div>
          <b>{mistakes.length}</b>
          <i>错题条数</i>
        </div>
      </div>

      <div className="card">
        <div className="sec-head">
          <h3>历史成绩</h3>
          <span>最近 {Math.min(5, history.length)} 次</span>
        </div>

        {spark && (
          <div className="spark">
            <svg viewBox="0 0 520 70" width="100%" height="70" preserveAspectRatio="none">
              <polyline
                points={spark.map((p) => `${p.x},${p.y}`).join(' ')}
                fill="none"
                stroke="var(--red)"
                strokeWidth="1.6"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {spark.map((p, i) => (
                <circle key={i} cx={p.x} cy={p.y} r="3" fill="var(--red)" />
              ))}
            </svg>
          </div>
        )}

        {history.slice(0, 5).map((h) => (
          <div className="hrow" key={h.id}>
            <span className="dt">{fmt(h.date)}</span>
            <span className={`sc${h.score < 60 ? ' low' : ''}`}>{h.score}</span>
            <span className="mc">
              {h.counts.choice[0]}/{h.counts.choice[1]} · {h.counts.match[0]}/{h.counts.match[1]} ·{' '}
              {h.counts.order[0]}/{h.counts.order[1]}
            </span>
            <span className="mc">用时 {dur(h.duration)}</span>
          </div>
        ))}
        {history.length === 0 && <div className="center-note">还没有成绩，先去做一张卷子吧</div>}
      </div>

      <div className="card">
        <div className="sec-head">
          <h3>错题本</h3>
          <span>按错误次数排序 · 共 {mistakes.length} 条</span>
        </div>

        <p className="hint" style={{ paddingTop: 0, paddingBottom: 10 }}>
          错题本跨试卷累计：同一知识点每错一次计数 +1；已经掌握的点「移除」即可删掉。
        </p>
        {(showAll ? mistakes : mistakes.slice(0, 8)).map((m) => {
          const item = byId.get(m.itemId);
          if (!item) return null;
          return (
            <div className="mrow" key={m.itemId}>
              <span className="nm">
                {item.title}
                {item.level === 'star' && <span className="star">★</span>}
                {item.level === 'check' && <span className="chk">✓</span>}
              </span>
              <span className="tmm">{displayTime(item)}</span>
              <span className="when">最近 {fmt(m.lastAt)}</span>
              <span className="cnt">错 {m.times} 次</span>
              <button className="go" onClick={() => onReviewItem(m.itemId)}>
                去复习
              </button>
              <button className="go rm" onClick={() => onRemoveMistake(m.itemId)} title="从错题本移除">
                移除
              </button>
            </div>
          );
        })}
        {mistakes.length > 8 && (
          <div className="databar" style={{ paddingTop: 12, paddingBottom: 4 }}>
            <button className="btn btn-ghost btn-sm" onClick={() => setShowAll((v) => !v)}>
              {showAll ? '收起' : '展开全部 ' + mistakes.length + ' 条'}
            </button>
          </div>
        )}
        {mistakes.length === 0 && <div className="center-note">还没有错题，保持住</div>}

        <div className="databar" style={{ paddingTop: 16 }}>
          <button className="btn btn-primary btn-sm" onClick={onOnlyMistakes} disabled={mistakes.length === 0}>
            只练错题 · 一张卷
          </button>
        </div>
      </div>

      <div className="card">
        <div className="sec-head">
          <h3>数据管理</h3>
          <span>已同步到服务器</span>
        </div>
        <p className="hint">
          成绩与错题保存在服务器上，换设备或换浏览器登录同一账号即可看到。若清空或删除账号，数据不会自动备份。
        </p>
        <div className="databar">
          <button className="btn btn-ghost btn-sm" style={{ color: 'var(--red)' }} onClick={() => setConfirming(true)}>
            清空我的数据
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={confirming}
        title="清空全部数据？"
        message={'成绩 ' + history.length + ' 条、错题 ' + mistakes.length + ' 条都会被删除，账号与密码保留。此操作不可恢复。'}
        confirmText="确认清空"
        cancelText="取消"
        danger
        onConfirm={clear}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}
