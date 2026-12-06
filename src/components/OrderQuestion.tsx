import { useRef, useState } from 'react';
import { byId } from '../data/knowledge';

interface Props {
  q: { initial: string[]; correct: string[] };
  value: string[];
  onChange: (v: string[]) => void;
  disabled?: boolean;
  confirmed?: boolean;
  onConfirm?: () => void;
}

export default function OrderQuestion({ value, onChange, disabled, confirmed, onConfirm }: Props) {
  const listRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ index: number; startY: number; pointerId: number; active: boolean; el: HTMLElement } | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [offset, setOffset] = useState(0);

  const move = (from: number, to: number) => {
    if (to < 0 || to >= value.length || from === to) return;
    const next = [...value];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>, index: number) => {
    if (disabled) return;
    if ((e.target as HTMLElement).closest('button')) return;
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    drag.current = { index, startY: e.clientY, pointerId: e.pointerId, active: false, el };
    setDragIndex(index);
    setOffset(0);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    if (!d.active) {
      if (Math.abs(e.clientY - d.startY) < 4) return;
      d.active = true;
    }
    const list = listRef.current;
    if (!list) return;
    const children = Array.from(list.children) as HTMLElement[];
    const rects = children.map((c) => c.getBoundingClientRect());
    const gap = 10;
    let to = d.index;
    for (let i = 0; i < rects.length; i += 1) {
      if (i === d.index) continue;
      const r = rects[i];
      if (i < d.index && e.clientY < r.top + r.height / 2) {
        to = i;
        break;
      }
      if (i > d.index && e.clientY > r.top + r.height / 2) {
        to = i;
      }
    }
    if (to !== d.index) {
      const crossed = rects[to];
      const from = d.index;
      d.startY += (to > from ? 1 : -1) * (crossed.height + gap);
      d.index = to;
      setDragIndex(to);
      move(from, to);
    }
    setOffset(e.clientY - d.startY);
  };

  const endDrag = () => {
    drag.current = null;
    setDragIndex(null);
    setOffset(0);
  };

  return (
    <div className="order" ref={listRef}>
      {value.map((id, i) => {
        const item = byId.get(id);
        const dragging = dragIndex === i;
        return (
          <div
            key={id}
            className={`oitem${dragging ? ' dragging' : ''}`}
            style={dragging ? { transform: `translateY(${offset}px)` } : undefined}
            onPointerDown={(e) => onPointerDown(e, i)}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
          >
            <span className="grip">⠿</span>
            <span className="idx">{String(i + 1).padStart(2, '0')}</span>
            <span className="txt">{item?.title}</span>
            <span className="mv">
              <button type="button" onClick={() => move(i, i - 1)} disabled={i === 0 || disabled} aria-label="上移">
                ▲
              </button>
              <button
                type="button"
                onClick={() => move(i, i + 1)}
                disabled={i === value.length - 1 || disabled}
                aria-label="下移"
              >
                ▼
              </button>
            </span>
          </div>
        );
      })}

      <div className="ofoot">
        {confirmed ? (
          <div className="oconfirmed">
            <span className="dot-conf" />
            已确认本题顺序
            <i>继续调整后需要重新确认</i>
          </div>
        ) : (
          <>
            <span className="ofoot-hint">调整好顺序后点这里确认，未确认的排序题不计入已答</span>
            <button className="btn btn-confirm btn-sm" onClick={onConfirm} disabled={disabled}>
              确认本题顺序
            </button>
          </>
        )}
      </div>
    </div>
  );
}
