import { useState } from 'react';
import { chapters } from '../data/chapters';
import { stats } from '../data/knowledge';
import { buildPool } from '../lib/quiz/pool';
import { planLayout } from '../lib/quiz/paper';
import type { LevelFilter, Scope, Settings } from '../../shared/types';

interface Props {
  settings: Settings;
  historyCount: number;
  mistakeCount: number;
  hasUnfinished: boolean;
  onSettings: (s: Settings) => void;
  onGenerate: () => void;
  onResume: () => void;
  onStudy: () => void;
  onMine: () => void;
}

const SCOPES: { key: Scope; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'jindai', label: '侧重近代' },
  { key: 'xiandai', label: '侧重现代' },
  { key: 'ancient', label: '侧重古代史' },
  { key: 'dynasty', label: '侧重朝代' },
  { key: 'world', label: '侧重世界' },
];

const LEVELS: { key: LevelFilter; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'checked', label: '★ + ✓' },
  { key: 'star', label: '仅 ★' },
];

export default function Start(props: Props) {
  const { settings } = props;
  const [pending, setPending] = useState(false);

  const poolSize = buildPool(settings.level).length;
  const layout = planLayout(poolSize);
  const reduced = layout.match < 5;

  const set = (patch: Partial<Settings>) => props.onSettings({ ...settings, ...patch });

  const generate = () => {
    if (pending) return;
    setPending(true);
    // 让按钮的 loading 状态有一帧渲染机会
    requestAnimationFrame(() => {
      try {
        props.onGenerate();
      } finally {
        setPending(false);
      }
    });
  };

  return (
    <>
      <div className="hero">
        <div className="eyebrow">高中历史 · 合格考</div>
        <h1>
          时间线<em>测验</em>
        </h1>
        <p>
          从远古到当代的中国史，以及从古代文明到当代的世界史。
          <br />
          每次生成一张 25 题、100 分的卷子。
        </p>
        <div className="rule" />
      </div>

      <div className="stats">
        <div className="card stat">
          <b>{stats.total}</b>
          <i>知识点</i>
        </div>
        <div className="card stat">
          <b>{stats.star}</b>
          <i>★ 高频</i>
        </div>
        <div className="card stat">
          <b>{stats.check}</b>
          <i>✓ 次重点</i>
        </div>
        <div className="card stat">
          <b>{chapters.length}</b>
          <i>学习章节</i>
        </div>
      </div>

      <div className="card setting">
        <div className="grp">
          <div className="label">出题范围</div>
          <div className="seg">
            {SCOPES.map((s) => (
              <button key={s.key} className={settings.scope === s.key ? 'on' : ''} onClick={() => set({ scope: s.key })}>
                {s.label}
              </button>
            ))}
          </div>
        </div>
        <div className="grp">
          <div className="label">难度档</div>
          <div className="seg">
            {LEVELS.map((l) => (
              <button key={l.key} className={settings.level === l.key ? 'on' : ''} onClick={() => set({ level: l.key })}>
                {l.label}
                <small>
                  {l.key === 'all' ? stats.total : l.key === 'checked' ? stats.star + stats.check : stats.star}
                </small>
              </button>
            ))}
          </div>
        </div>
      </div>

      <p className="hint" style={{ padding: '12px 2px 0' }}>
        本卷 {layout.choice} 道单选、{layout.match} 道连线、{layout.order} 道排序，共 25 题 × 4 分。
        {reduced && '（该难度下知识点不足以支撑完整配比，连线与排序题相应减少）'}
      </p>

      <div className="actions">
        <button className="btn btn-primary" onClick={generate} disabled={pending}>
          {pending ? '生成中…' : '生成试卷'}
        </button>
        {props.hasUnfinished && (
          <button className="btn btn-ghost" onClick={props.onResume}>
            继续上次答题
          </button>
        )}
      </div>

      <div className="footlinks">
        <button onClick={props.onStudy}>去学习知识点</button>
        <button onClick={props.onMine}>
          错题本
          {props.mistakeCount > 0 && <span className="badge">{props.mistakeCount}</span>}
        </button>
        <button onClick={props.onMine}>历史成绩 · {props.historyCount} 张</button>
      </div>
    </>
  );
}
