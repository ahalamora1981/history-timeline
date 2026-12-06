import type { Answer, GradeResult, Paper, Question, QuestionResult } from './types';

const POINTS = 4;

function gradeChoice(q: Extract<Question, { kind: 'choice' }>, ans: Answer): { got: number; correct: boolean } {
  const picked = typeof ans === 'number' ? ans : -1;
  const correct = picked === q.answer;
  return { got: correct ? POINTS : 0, correct };
}

function gradeMatch(
  q: Extract<Question, { kind: 'match' }>,
  ans: Answer,
): { got: number; correct: boolean; detail: Record<string, string> } {
  const map = (ans && typeof ans === 'object' && !Array.isArray(ans) ? ans : {}) as Record<string, string>;
  let hits = 0;
  const detail: Record<string, string> = {};
  for (const pair of q.pairs) {
    if (map[pair.itemId] === pair.itemId) {
      hits += 1;
      detail[pair.itemId] = 'ok';
    } else {
      detail[pair.itemId] = 'bad';
    }
  }
  return { got: hits, correct: hits === q.pairs.length, detail };
}

function gradeOrder(
  q: Extract<Question, { kind: 'order' }>,
  ans: Answer,
): { got: number; correct: boolean; detail: Record<string, string> } {
  const arr = Array.isArray(ans) ? (ans as string[]) : [];
  let hits = 0;
  const detail: Record<string, string> = {};
  q.correct.forEach((id, idx) => {
    const ok = arr[idx] === id;
    if (ok) hits += 1;
    detail[id] = ok ? 'ok' : 'bad';
  });
  return { got: hits, correct: hits === q.correct.length, detail };
}

export function gradePaper(paper: Paper, answers: Record<number, Answer>): GradeResult {
  const results: QuestionResult[] = paper.questions.map((q) => {
    const ans = answers[q.no] ?? null;
    if (q.kind === 'choice') {
      const g = gradeChoice(q, ans);
      return { question: q, got: g.got, max: POINTS, correct: g.correct, answer: ans };
    }
    if (q.kind === 'match') {
      const g = gradeMatch(q, ans);
      return { question: q, got: g.got, max: POINTS, correct: g.correct, answer: ans, detail: g.detail };
    }
    const g = gradeOrder(q, ans);
    return { question: q, got: g.got, max: POINTS, correct: g.correct, answer: ans, detail: g.detail };
  });

  const breakdown = { choice: 0, match: 0, order: 0 };
  const counts = { choice: [0, 0], match: [0, 0], order: [0, 0] } as GradeResult['counts'];
  const wrongItemIds: GradeResult['wrongItemIds'] = [];

  for (const r of results) {
    const kind = r.question.kind;
    breakdown[kind] += r.got;
    if (kind === 'choice') {
      counts.choice[0] += r.correct ? 1 : 0;
      counts.choice[1] += 1;
    } else if (kind === 'match') {
      counts.match[0] += r.correct ? 1 : 0;
      counts.match[1] += 1;
    } else {
      counts.order[0] += r.correct ? 1 : 0;
      counts.order[1] += 1;
    }
    if (!r.correct) {
      if (r.question.kind === 'choice') {
        wrongItemIds.push({ itemId: r.question.itemId, kind: 'choice' });
      } else if (r.question.kind === 'match') {
        for (const p of r.question.pairs) {
          if (r.detail?.[p.itemId] !== 'ok') wrongItemIds.push({ itemId: p.itemId, kind: 'match' });
        }
      } else {
        for (const id of r.question.correct) {
          if (r.detail?.[id] !== 'ok') wrongItemIds.push({ itemId: id, kind: 'order' });
        }
      }
    }
  }

  const total = results.reduce((acc, r) => acc + r.got, 0);
  return { total, questions: results, breakdown, counts, wrongItemIds };
}
