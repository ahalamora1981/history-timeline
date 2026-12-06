
import fs from 'node:fs';
import path from 'node:path';
import { generatePaper } from '../src/lib/quiz/paper';
import { byId } from '../src/data/knowledge';

const dir = 'server/data/users';
const usersIndex = JSON.parse(fs.readFileSync('server/data/users.json', 'utf8'));
const nameOf = new Map(usersIndex.users.map((u: any) => [u.id, u.username]));

for (const f of fs.readdirSync(dir)) {
  const d = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  const uname = nameOf.get(d.userId) ?? d.userId;
  const union = new Set<string>();
  const perPaper: number[] = [];
  for (const h of d.history ?? []) {
    const p = generatePaper(h.seed, d.settings ?? { scope: 'all', level: 'checked' });
    let n = 0;
    for (const q of p.questions) {
      const ids = q.kind === 'choice' ? [q.itemId] : q.kind === 'match' ? q.pairs.map((x: any) => x.itemId) : q.correct;
      for (const id of ids) { union.add(id); n += 1; }
    }
    perPaper.push(n);
  }
  const mistakes = (d.mistakes ?? []).map((m: any) => m.itemId);
  const outside = mistakes.filter((id: string) => !union.has(id));
  console.log('=== ' + uname + ' | 成绩 ' + (d.history?.length ?? 0) + ' 次 | 每次卷面条目 ' + JSON.stringify(perPaper) + ' | 错题 ' + mistakes.length + ' 条');
  console.log('    本次试卷出现过的条目 ' + union.size + ' 条；错题里不在任何试卷中的 ' + outside.length + ' 条');
  if (outside.length) console.log('    ' + outside.slice(0, 12).map((id: string) => id + ' ' + (byId(id)?.title ?? '?')).join('\n    '));
}
