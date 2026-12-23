import { generatePaper } from '../src/lib/quiz/paper';
import { allItems, displayTime } from '../src/data/knowledge';

const byId = new Map(allItems.map((i) => [i.id, i]));
let problems: string[] = [];

for (let seed = 1; seed <= 40; seed++) {
  const paper = generatePaper(seed * 7919, { scope: 'all', level: 'all' });
  if (paper.questions.length !== 25) problems.push(seed + ': 题数 ' + paper.questions.length);

  const seen = new Set<string>();
  const addId = (id: string) => {
    if (seen.has(id)) problems.push(seed + ': 重复事件 ' + id);
    seen.add(id);
  };

  let no = 0;
  for (const q of paper.questions) {
    no++;
    if (q.no !== no) problems.push(seed + ': 题号错 ' + q.no);
    if (q.kind === 'choice') {
      addId(q.itemId);
      if (new Set(q.options).size !== 4) problems.push(seed + '/Q' + q.no + ': 选项重复');
      const item = byId.get(q.itemId)!;
      const expected = q.direction === 'timeToEvent' ? item.title : displayTime(item);
      if (q.options[q.answer] !== expected) problems.push(seed + '/Q' + q.no + ': 答案文本不符');
    } else if (q.kind === 'match') {
      if (q.pairs.length !== 4) problems.push(seed + '/Q' + q.no + ': 配对数');
      const times = q.pairs.map((p) => p.time);
      if (new Set(times).size !== 4) problems.push(seed + '/Q' + q.no + ': 时间重复');
      if (new Set(q.left).size !== 4 || new Set(q.right).size !== 4) problems.push(seed + '/Q' + q.no + ': 列重复');
      if (q.left.every((id, i) => id === q.right[i])) problems.push(seed + '/Q' + q.no + ': 右栏未打乱');
      for (const p of q.pairs) addId(p.itemId);
    } else {
      if (q.correct.length !== 4) problems.push(seed + '/Q' + q.no + ': 排序项数');
      const keys = q.correct.map((id) => byId.get(id)!.start[0]);
      if (new Set(keys).size !== 4) problems.push(seed + '/Q' + q.no + ': 排序年份重复 ' + keys.join(','));
      const sorted = [...keys].sort((a, b) => a - b);
      if (keys.join() !== sorted.join()) problems.push(seed + '/Q' + q.no + ': 正确顺序未按年份');
      if (q.initial.every((id, i) => id === q.correct[i])) problems.push(seed + '/Q' + q.no + ': 初始即正确');
      for (const id of q.correct) addId(id);
    }
  }
}

// 范围/难度组合
for (const scope of ['all', 'jindai', 'xiandai', 'ancient', 'dynasty', 'world'] as const) {
  for (const level of ['all', 'checked', 'star'] as const) {
    for (let seed = 1; seed <= 5; seed++) {
      const paper = generatePaper(seed * 104729, { scope, level });
      if (paper.questions.length !== 25) problems.push(`${scope}/${level}#${seed}: 题数 ${paper.questions.length}`);
    }
  }
}

console.log(problems.length ? '问题 ' + problems.length + ' 条：\n' + problems.slice(0, 20).join('\n') : '全部通过 ✅');
