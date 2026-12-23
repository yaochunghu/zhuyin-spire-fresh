/** UI development fixtures, deliberately independent of the real combat engine. */
import { CARDS, DEFAULT_PREFERENCES, ENCOUNTERS, ENEMIES, HEROES, MAP, WORDS, MATH_ITEMS } from '../../src/content';
import { createStreams } from '../../src/platform/rng';
import type { CastPrompt, GameState, HeroId, Phase } from '../../src/types';

export function createFixture(phase: Phase = 'title', hero: HeroId = 'echoMage', seed = 1): GameState {
  const definition = HEROES[hero];
  const state: GameState = { fightCheckpoint: null, run: {
    schemaVersion: 1, seed, hero, phase, step: phase === 'rest' ? 3 : 0, hp: 32, maxHp: definition.maxHp,
    deck: [...definition.starterDeck], relics: [definition.relic], rng: createStreams(seed),
    preferences: structuredClone(DEFAULT_PREFERENCES), history: {}, encounter: null, branchTaken: null,
    combat: null, prompt: null, castResult: null, reward: null, keepsake: null, ending: null,
    stickers: [], correctCount: 0, wrongCount: 0, restartedFight: false,
  } };
  if (phase === 'fight') {
    const checkpoint = createFixture('map', hero, seed).run;
    state.fightCheckpoint = { state: checkpoint, nodeId: 'slimePair' };
    state.run.encounter = 'slimePair';
    state.run.combat = {
      turn: 1, energy: 3, maxEnergy: 3, block: 0,
      hand: state.run.deck.slice(0, 5).map((cardId, i) => ({ cardId, uid: `c${i}` })),
      drawPile: state.run.deck.slice(5).map((cardId, i) => ({ cardId, uid: `c${i + 5}` })),
      discardPile: [], exhaustPile: [],
      enemies: ENCOUNTERS.slimePair!.enemies.map((enemyId, i) => {
        const enemy = ENEMIES[enemyId];
        return { uid: `e${i}`, enemyId, hp: enemy.maxHp, maxHp: enemy.maxHp, block: 0,
          vulnerable: 0, strength: 0, patternIndex: 0, phase: 0, intent: structuredClone(enemy.pattern[0]!),
          nextIntent: structuredClone(enemy.pattern[1]!), totalDamage: 3, summonedThisTurn: false };
      }),
      targetUid: 'e0', pendingCardUid: null, firstAttackUsed: false, mathRetryUsed: false,
      stars: 6, constellations: 1, nextUid: 10,
    };
  }
  if (phase === 'reward') state.run.reward = { cards: hero === 'echoMage' ? ['bo', 'mo', 'ge'] : ['ab_m001', 'ab_m002', 'ab_m006'], boss: false };
  if (phase === 'end') {
    state.run.ending = 'win'; state.run.step = 5;
    state.run.stickers = hero === 'echoMage' ? ['ㄅ', 'ㄆ', 'ㄇ'] : ['3', '5', '10'];
    state.run.correctCount = 8; state.run.wrongCount = 2;
    state.run.keepsake = hero === 'echoMage' ? 'ge' : 'ab_m006';
  }
  return state;
}
export function createPromptFixture(hero: HeroId = 'echoMage'): CastPrompt {
  const common = { id: 'fixture-cast', cardUid: 'c0', mode: 'listen' as const,
    hintUsed: false, retry: false };
  if (hero === 'echoMage') {
    const word = WORDS.find(w => w.word === '爸爸')!;
    return { ...common, kind: 'zhuyin', symbol: word.symbol, contentId: word.id,
      word: word.word, emoji: word.emoji, spell: word.spell, question: word.word, speechText: word.word,
      audioId: word.audioId, answer: [...word.spell], correction: `一起念：${word.spell}`,
      tokens: ['ㄅ', 'ㄆ', 'ㄚ', 'ㄛ', 'ˋ', 'ˊ'] };
  }
  const item = MATH_ITEMS.find(m => m.family === 'add10' && m.answer === 5)!;
  return { ...common, kind: 'math', mode: 'recognize', contentId: item.id, family: item.family,
    tier: item.tier, operands: item.operands, question: item.question, speechText: item.question,
    audioId: null, answer: [' 5'], correction: '答案是 5', choices: [' 4', ' 5', ' 6'] };
}
export const UI_FIXTURES = {
  title: () => createFixture('title'), map: () => createFixture('map'), fight: () => createFixture('fight'),
  reward: () => createFixture('reward'), rest: () => createFixture('rest'),
  win: () => createFixture('end'),
  faint: () => {
    const state = createFixture('end'); state.run.ending = 'faint'; state.run.hp = 0; return state;
  },
};
export function fixtureCardLabel(state: GameState, index: number): string {
  const card = state.run.combat?.hand[index];
  return card ? CARDS[card.cardId].name : MAP[0]!.name;
}
