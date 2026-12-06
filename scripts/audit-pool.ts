
import { generatePaper } from '../src/lib/quiz/paper';

function ids(seed: number, level: any) {
  const p = generatePaper(seed, { scope: 'all', level });
  const s = new Set<string>();
  for (const q of p.questions) {
    if (q.kind === 'choice') s.add(q.itemId);
    else if (q.kind === 'match') q.pairs.forEach((x: any) => s.add(x.itemId));
    else q.correct.forEach((i: string) => s.add(i));
  }
  return s;
}

// 题库大小 vs 两张卷的重复度：题库越接近 55，重复越严重
for (const level of ['all', 'checked', 'star'] as const) {
  const base = ids(1, level);
  let sum = 0;
  for (let s = 2; s <= 40; s += 1) sum += [...base].filter((i) => ids(s, level).has(i)).length;
  const cover = new Set<string>();
  for (let s = 1; s <= 100; s += 1) ids(s, level).forEach((i) => cover.add(i));
  console.log(level.padEnd(8), '与首卷平均重复', (sum / 39).toFixed(1), '条 / 55；100 张卷覆盖', cover.size, '条');
}
