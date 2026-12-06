import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { byId, displayTime } from '../data/knowledge';
import type { MatchQ } from '../lib/quiz/types';

interface Props {
  q: MatchQ;
  value: Record<string, string>;
  onChange: (v: Record<string, string>) => void;
  disabled?: boolean;
}

export default function MatchQuestion({ q, value, onChange, disabled }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  const measure = useCallback(() => {
    const box = boxRef.current;
    if (!box) return;
    const r = box.getBoundingClientRect();
    setSize({ w: r.width, h: r.height });
  }, []);

  useLayoutEffect(() => {
    measure();
    const box = boxRef.current;
    if (!box) return;
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [measure, value]);

  useEffect(() => {
    measure();
  }, [measure, value]);

  const toggleLeft = (id: string) => {
    if (disabled) return;
    if (value[id]) {
      const next = { ...value };
      delete next[id];
      onChange(next);
      setSelected(null);
      return;
    }
    setSelected((prev) => (prev === id ? null : id));
  };

  const clickRight = (rightId: string) => {
    if (disabled) return;
    if (!selected) {
      const owner = Object.entries(value).find(([, v]) => v === rightId);
      if (owner) {
        const next = { ...value };
        delete next[owner[0]];
        onChange(next);
      }
      return;
    }
    const next: Record<string, string> = { ...value };
    for (const [k, v] of Object.entries(next)) {
      if (v === rightId) delete next[k];
    }
    next[selected] = rightId;
    onChange(next);
    setSelected(null);
  };

  const box = boxRef.current;
  const paths: { d: string; key: string }[] = [];
  if (box && size.w > 0) {
    const base = box.getBoundingClientRect();
    for (const [leftId, rightId] of Object.entries(value)) {
      const lel = box.querySelector<HTMLElement>(`[data-side="left"][data-id="${leftId}"]`);
      const rel = box.querySelector<HTMLElement>(`[data-side="right"][data-id="${rightId}"]`);
      if (!lel || !rel) continue;
      const lr = lel.getBoundingClientRect();
      const rr = rel.getBoundingClientRect();
      const x1 = lr.right - base.left;
      const y1 = lr.top - base.top + lr.height / 2;
      const x2 = rr.left - base.left;
      const y2 = rr.top - base.top + rr.height / 2;
      const mx = (x1 + x2) / 2;
      paths.push({ key: leftId, d: `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}` });
    }
  }

  return (
    <div className="match" ref={boxRef}>
      <svg ref={svgRef} viewBox={`0 0 ${size.w} ${size.h}`} preserveAspectRatio="none">
        {paths.map((p) => (
          <path key={p.key} d={p.d} fill="none" stroke="var(--wire)" strokeWidth="2" strokeLinecap="round" opacity="0.85" />
        ))}
      </svg>

      <div className="mcol mleft">
        {q.left.map((id) => {
          const pair = q.pairs.find((p) => p.itemId === id)!;
          const cls = ['mitem'];
          if (value[id]) cls.push('linked');
          if (selected === id) cls.push('sel');
          return (
            <button
              key={id}
              type="button"
              data-side="left"
              data-id={id}
              className={cls.join(' ')}
              onClick={() => toggleLeft(id)}
              disabled={disabled}
            >
              {pair.event}
              <span className="dot" />
            </button>
          );
        })}
      </div>
      <div />
      <div className="mcol mright">
        {q.right.map((id) => {
          const item = byId.get(id);
          const linkedBy = Object.entries(value).find(([, v]) => v === id);
          const cls = ['mitem'];
          if (linkedBy) cls.push('linked');
          return (
            <button
              key={id}
              type="button"
              data-side="right"
              data-id={id}
              className={cls.join(' ')}
              onClick={() => clickRight(id)}
              disabled={disabled}
            >
              <span className="dot" />
              <span className="mono">{item ? displayTime(item) : ''}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
