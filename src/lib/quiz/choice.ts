import { allItems, blockOf, displayTime, familyOf, labelIsUnique, type BlockId, type KItem } from '../../data/knowledge';
import { shuffle, weightedPick } from '../rng';
import { available, blockPlan, inBlock, overlaps, sameDisplay, weightOf, yearGap, type GenContext } from './pool';
import type { ChoiceQ } from './types';

function tierPool(answer: KItem): KItem[] {
  const fam = familyOf(answer);
  return allItems.filter(
    (it) =>
      it.id !== answer.id &&
      familyOf(it) === fam &&
      !sameDisplay(it, answer) &&
      !(fam === 'range' && overlaps(it, answer)),
  );
}

function collect(answer: KItem, ctx: GenContext, block: BlockId): KItem[] {
  const base = tierPool(answer);
  const sameBlock = base.filter((it) => blockOf(it) === block);
  const tiers: KItem[][] = [
    sameBlock.filter((it) => yearGap(it, answer) <= 2),
    sameBlock.filter((it) => yearGap(it, answer) <= 10),
    sameBlock,
    base.filter((it) => yearGap(it, answer) <= 30),
    base,
  ];
  const picked: KItem[] = [];
  const seenDisplay = new Set<string>([displayTime(answer)]);
  for (const tier of tiers) {
    if (picked.length >= 3) break;
    for (const cand of shuffle(tier, ctx.rng)) {
      if (picked.length >= 3) break;
      if (picked.some((p) => p.id === cand.id)) continue;
      const d = displayTime(cand);
      if (seenDisplay.has(d)) continue;
      if (familyOf(answer) === 'range' && overlaps(cand, answer)) continue;
      seenDisplay.add(d);
      picked.push(cand);
    }
  }
  return picked;
}

export function makeChoice(
  ctx: GenContext,
  level: 'all' | 'checked' | 'star',
  no: number,
  forcedBlock?: BlockId,
): ChoiceQ | null {
  const rng = ctx.rng;
  const direction = rng() < 0.7 ? 'timeToEvent' : 'eventToTime';
  const block: BlockId = forcedBlock ?? blockPlan(rng, 'all');

  let candidates = available(ctx);
  if (candidates.length === 0) return null;

  const scoped = inBlock(candidates, block);
  if (scoped.length >= 4) candidates = scoped;
  if (direction === 'timeToEvent') {
    const unique = candidates.filter(labelIsUnique);
    if (unique.length >= 3) candidates = unique;
  }

  const answer = weightedPick(candidates, (it) => weightOf(it, level, ctx.priority), rng);
  const distractors = collect(answer, ctx, block);
  if (distractors.length < 3) return null;

  const rawOptions =
    direction === 'timeToEvent'
      ? [answer.title, ...distractors.map((d) => d.title)]
      : [displayTime(answer), ...distractors.map((d) => displayTime(d))];

  if (new Set(rawOptions).size !== 4) return null;

  const correctText = rawOptions[0];
  const options = shuffle(rawOptions, rng);
  const answerIndex = options.indexOf(correctText);
  if (answerIndex < 0) return null;

  ctx.used.add(answer.id);

  return {
    kind: 'choice',
    no,
    itemId: answer.id,
    direction,
    prompt: direction === 'timeToEvent' ? displayTime(answer) : answer.title,
    options,
    answer: answerIndex,
  };
}
