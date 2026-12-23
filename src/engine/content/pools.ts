import { CARDS, CARD_POOLS, MATH_ITEMS, WORDS } from '../../content';
import { randomInt, shuffled } from '../../platform/rng';
import type { CardId, CastPreferences, HeroId, LessonProgress, MathItem, RngState, Tier, ZhuyinSymbol } from '../../types';

const cells = new Map<string, readonly MathItem[]>();
for (const item of MATH_ITEMS) {
  const key = `${item.family}@${item.tier}`;
  cells.set(key, [...(cells.get(key) ?? []), item]);
}
export function lessonKey(cardId: CardId, tier?: Tier): string {
  const cast = CARDS[cardId].cast;
  return cast.kind === 'zhuyin' ? `zhuyin:${cast.symbol}` : `math:${cast.family}@${tier ?? cast.tier}`;
}
export function eligibleWords(symbol: ZhuyinSymbol, broad = false) {
  return WORDS.filter(w => w.symbol === symbol && (broad || w.vocabulary === 'core'));
}
/** A band never unlocks content absent from this slice. Prefer the closest supported lower cell. */
export function eligibleMath(cardId: CardId, preferences?: CastPreferences, history: Record<string, LessonProgress> = {}): readonly MathItem[] {
  const cast = CARDS[cardId].cast;
  if (cast.kind !== 'math') return [];
  let requested = cast.tier;
  if (preferences) {
    const familyProgress = history[`math:${cast.family}`];
    const recent = history[lessonKey(cardId)]?.recent ?? [];
    const lowered = !!history[`lowered:math:${cast.family}`] || (!familyProgress && recent.slice(-5).filter(x => !x).length >= 2);
    const drop = preferences.adaptive && lowered ? 1 : 0;
    requested = Math.min(cast.tier, Math.max(preferences.mathFloor, Math.min(cast.tier - drop, preferences.mathCeiling))) as Tier;
  }
  const supported = [...cells.keys()].filter(k => k.startsWith(`${cast.family}@`)).map(k => Number(k.split('@')[1]) as Tier);
  const tier = supported.filter(t => t <= requested).sort((a, b) => b - a)[0] ?? Math.min(...supported) as Tier;
  return cells.get(`${cast.family}@${tier}`) ?? [];
}
export function drawMath(cardId: CardId, rng: RngState, preferences?: CastPreferences, history?: Record<string, LessonProgress>): MathItem {
  const items = eligibleMath(cardId, preferences, history);
  if (!items.length) throw new Error(`No math cell for ${cardId}`);
  return items[randomInt(rng, items.length)]!;
}
export function offerRewards(hero: HeroId, deck: readonly CardId[], rng: RngState): CardId[] {
  const owned = CARD_POOLS[hero].filter(id => deck.includes(id));
  const unseen = CARD_POOLS[hero].filter(id => !deck.includes(id));
  if (owned.length < (unseen.length ? 2 : 3)) throw new Error('Reward requires the starter design coverage');
  const fresh = unseen.length ? [unseen[randomInt(rng, unseen.length)]!] : [];
  return shuffled(rng, [...shuffled(rng, owned).slice(0, 3 - fresh.length), ...fresh]);
}
