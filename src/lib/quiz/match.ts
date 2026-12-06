import type { BlockId, KItem } from '../../data/knowledge';
import { displayTime, familyOf } from '../../data/knowledge';
import { sample, shuffle, weightedPick } from '../rng';
import { available, inBlock, overlaps, sameDisplay, weightOf, yearGap, type GenContext } from './pool';
import type { MatchQ } from './types';

export function makeMatch(
  ctx: GenContext,
  level: 'all' | 'checked' | 'star',
  no: number,
  block: BlockId,
): MatchQ | null {
  const rng = ctx.rng;
  const avail = available(ctx);
  const scoped = inBlock(avail, block);
  const startPool = scoped.length >= 4 ? scoped : avail;
  if (startPool.length < 4) return null;

  const anchor = weightedPick(startPool, (it) => weightOf(it, level, ctx.priority), rng);
  const fam = familyOf(anchor);

  const compatible = (it: KItem): boolean =>
    it.id !== anchor.id &&
    familyOf(it) === fam &&
    !sameDisplay(it, anchor) &&
    !(fam === 'range' && overlaps(it, anchor));

  const sameFamily = startPool.filter(compatible);
  const near = sameFamily.filter((it) => yearGap(it, anchor) <= 20);
  const wide = sameFamily.filter((it) => yearGap(it, anchor) <= 60);
  const globalSame = avail.filter(compatible);

  const candidatesFor = (list: KItem[]): KItem[] => list;
  let chosen: KItem[] = [];

  for (const pool of [candidatesFor(near), candidatesFor(wide), candidatesFor(sameFamily), candidatesFor(globalSame)]) {
    if (pool.length < 3) continue;
    const rest = sample(pool, 3, rng);
    const four = [anchor, ...rest];
    const displays = new Set(four.map((it) => displayTime(it)));
    if (displays.size !== 4) continue;
    // 4 项之间不能有时间区间交集（否则右栏出现两个都说得通的项）
    let bad = false;
    for (let i = 0; i < four.length; i += 1) {
      for (let j = i + 1; j < four.length; j += 1) {
        if (overlaps(four[i], four[j])) bad = true;
      }
    }
    if (bad) continue;
    chosen = shuffle(four, rng);
    break;
  }

  if (chosen.length !== 4) return null;

  const pairs = chosen.map((it) => ({
    itemId: it.id,
    event: it.title,
    time: displayTime(it),
  }));

  const left = shuffle(pairs.map((p) => p.itemId), rng);
  let right = shuffle(pairs.map((p) => p.itemId), rng);
  for (let t = 0; t < 10 && right.every((id, i) => id === left[i]); t += 1) {
    right = shuffle(right, rng);
  }
  if (right.every((id, i) => id === left[i])) {
    right = [right[1], right[0], right[2], right[3]];
  }

  for (const p of pairs) ctx.used.add(p.itemId);

  return { kind: 'match', no, pairs, left, right };
}
