import { endYearOf, sortKeyOf, yearOf, type BlockId, type KItem } from '../../data/knowledge';
import { shuffle, weightedPick } from '../rng';
import { available, inBlock, weightOf, yearGap, type GenContext } from './pool';
import type { OrderQ } from './types';

const span = (it: KItem): [number, number] => [yearOf(it), endYearOf(it)];

const intersect = (a: KItem, b: KItem): boolean => {
  const [a1, a2] = span(a);
  const [b1, b2] = span(b);
  return a1 <= b2 && b1 <= a2;
};

export function makeOrder(
  ctx: GenContext,
  level: 'all' | 'checked' | 'star',
  no: number,
  block: BlockId,
): OrderQ | null {
  const rng = ctx.rng;
  const avail = available(ctx);
  const scoped = inBlock(avail, block);
  const startPool = scoped.length >= 4 ? scoped : avail;
  if (startPool.length < 4) return null;

  const anchor = weightedPick(startPool, (it) => weightOf(it, level, ctx.priority), rng);

  const build = (list: KItem[]): KItem[] | null => {
    const shortlist = list.filter(
      (it) => it.id !== anchor.id && !intersect(it, anchor) && Math.abs(yearOf(it) - yearOf(anchor)) > 0,
    );
    if (shortlist.length < 3) return null;
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const rest: KItem[] = [];
      const shuffled = shuffle(shortlist, rng);
      for (const cand of shuffled) {
        if (rest.length >= 3) break;
        if (rest.some((r) => intersect(r, cand))) continue;
        rest.push(cand);
      }
      if (rest.length === 3) return [anchor, ...rest];
    }
    return null;
  };

  const near = startPool.filter((it) => yearGap(it, anchor) <= 30);
  const medium = startPool.filter((it) => yearGap(it, anchor) <= 80);
  const four = build(near) ?? build(medium) ?? build(startPool) ?? build(avail);
  if (!four) return null;

  const correct = [...four].sort((a, b) => sortKeyOf(a) - sortKeyOf(b)).map((it) => it.id);
  let initial = shuffle(correct, rng);
  for (let i = 0; i < 8 && initial.every((id, idx) => id === correct[idx]); i += 1) {
    initial = shuffle(correct, rng);
  }
  if (initial.every((id, idx) => id === correct[idx])) {
    initial = [...correct.slice(1), correct[0]];
  }

  for (const id of correct) ctx.used.add(id);

  return { kind: 'order', no, initial, correct };
}
