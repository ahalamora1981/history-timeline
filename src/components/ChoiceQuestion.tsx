import type { ChoiceQ } from '../lib/quiz/types';

interface Props {
  q: ChoiceQ;
  value: number | null;
  onChange: (v: number) => void;
  disabled?: boolean;
  revealed?: boolean;
}

const LETTERS = ['A', 'B', 'C', 'D'];

export default function ChoiceQuestion({ q, value, onChange, disabled, revealed }: Props) {
  return (
    <>
      <div className="qstem">
        {q.direction === 'timeToEvent' ? (
          <>
            <span className="t">{q.prompt}</span> 发生的历史事件是？
          </>
        ) : (
          <>
            <span>{q.prompt}</span> 发生于何时？
          </>
        )}
      </div>
      <div className="qhint">选出唯一正确的一项</div>
      <div className="opts">
        {q.options.map((opt, i) => {
          const cls = ['opt'];
          if (value === i) cls.push('sel');
          if (revealed) {
            if (i === q.answer) cls.push('correct');
            else if (value === i) cls.push('wrong');
          }
          return (
            <button key={i} className={cls.join(' ')} onClick={() => onChange(i)} disabled={disabled}>
              <span className="k">{LETTERS[i]}</span>
              <span>{opt}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}
