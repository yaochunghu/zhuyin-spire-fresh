import { describe, expect, it } from 'vitest';
import { AUDIO, CARDS, CARD_POOLS, CONFUSABLE_PAIRS, COPY, DEFAULT_PREFERENCES, HEROES, MATH_ITEMS, STICKER_ORDER, STICKER_PRAISE, WORDS } from '../../src/content';
import { createRng, randomInt } from '../../src/platform/rng';
import { eligibleMath, eligibleWords, offerRewards } from '../../src/engine/content/pools';
import { createPrompt, isTone, mathChoices, mathSpeech, recordAnswer, tokenBank } from '../../src/engine/content/prompts';
import { setup } from '../engine/helpers';
import type { CardId, CastPreferences, MathItem } from '../../src/types';

function checkMath(item: MathItem): void {
  const [a, b] = item.operands;
  expect(item.tier).toBeGreaterThanOrEqual(1); expect(item.tier).toBeLessThanOrEqual(2);
  expect(item.question).not.toMatch(/□|除|公分|併式|[0-9]\s*[+−-]\s*[？?]\s*=/u);
  expect(item.operands.every(n => n >= 0 && n <= 20 && Number.isInteger(n))).toBe(true);
  if (typeof item.answer === 'number') expect(item.answer >= 0 && item.answer <= 20 && Number.isInteger(item.answer)).toBe(true);
  if (item.op === 'add') {
    expect(item.answer).toBe(a! + b!);
    expect(a! % 10 + b! % 10).toBeLessThanOrEqual(10);
    // add10 permits the exactly-ten composition; teen sums never carry.
    if (item.family === 'add20') expect(a! % 10 + b! % 10).toBeLessThan(10);
  }
  if (item.op === 'sub') { expect(item.answer).toBe(a! - b!); expect(a! % 10).toBeGreaterThanOrEqual(b! % 10); }
  if (item.op === 'make10') { expect(a).toBe(10); expect(item.answer).toBe(10 - b!); }
  if (item.op === 'count') {
    expect(item.answer).toBe(a);
    expect([...item.question].filter(s => s === '⭐' || s === '🍎')).toHaveLength(a!);
    expect(a).toBeGreaterThanOrEqual(item.tier === 1 ? 3 : 11);
    expect(a).toBeLessThanOrEqual(item.tier === 1 ? 10 : 20);
  }
  if (item.op === 'compare') expect(item.answer).toBe(a === b ? '=' : a! > b! ? '>' : '<');
  if (item.family === 'add10') expect([...item.operands, item.answer as number].every(n => n <= 10)).toBe(true);
}

describe('G1 approved 注音 coverage and generated token banks', () => {
  it('reports core eligibility separately from full approved coverage and the named exceptions', () => {
    const report = [];
    for (const symbol of STICKER_ORDER) {
      const core = eligibleWords(symbol), all = eligibleWords(symbol, true);
      const floor = ['ㄅ', 'ㄆ'].includes(symbol) ? 24 : symbol === 'ㄇ' ? 23 : 16;
      expect(core.length).toBeGreaterThanOrEqual(floor);
      expect(all.length).toBeGreaterThanOrEqual(symbol === 'ㄇ' ? 23 : 24);
      expect(new Set(core.map(w => w.spell)).size).toBeGreaterThanOrEqual(['ㄅ', 'ㄆ', 'ㄇ'].includes(symbol) ? 12 : 8);
      expect(new Set(all.map(w => w.spell)).size).toBeGreaterThanOrEqual(12);
      report.push(`${symbol}: core=${core.length}/${new Set(core.map(w => w.spell)).size}, source=${all.length}/${new Set(all.map(w => w.spell)).size}`);
      for (const word of all) {
        expect(word.spell).toMatch(/^(?:˙[ㄅ-ㄩ]+|[ㄅ-ㄩ]+[ˊˇˋ]?)$/u);
        expect(word.spell.replace(/^˙/u, '').startsWith(symbol)).toBe(true);
        expect(word.emoji.length).toBeGreaterThan(0);
        if (word.vocabulary === 'core') expect(AUDIO[word.audioId!]!.text).toBe(word.word);
      }
    }
    console.info(`G1 variants/spellings: ${report.join('; ')}. Core ㄌ=18 and ㄎ=23 are the documented source discrepancies; dictionary/picture sense remains human-reviewed content.`);
  });
  it('generates only confusable distractors, at most two tone distractors, for every word', () => {
    const rng = createRng(531);
    const table = CONFUSABLE_PAIRS.join('');
    for (const word of WORDS) for (const count of [0, 2, 4, 8]) {
      const answer = [...word.spell], bank = tokenBank(answer, count, rng);
      expect(new Set(bank).size).toBe(bank.length);
      for (const token of answer) expect(bank).toContain(token);
      const distractors = bank.filter(s => !answer.includes(s));
      expect(distractors.every(s => table.includes(s))).toBe(true);
      expect(distractors.filter(isTone).length).toBeLessThanOrEqual(2);
      expect(distractors.length).toBeLessThanOrEqual(count);
    }
  });
  it('makes all 208 default word variants reachable through the production provider', () => {
    const run = setup(['bo', 'mo', 'po']).exportSave().game.run;
    run.preferences.adaptive = false;
    const seen = new Set<string>();
    for (const id of CARD_POOLS.echoMage) for (let i = 0; i < 600; i++) {
      const prompt = createPrompt(run, { cardId: id, uid: 'gate' }); seen.add(prompt.contentId);
      expect(prompt.kind).toBe('zhuyin');
      if (prompt.kind === 'zhuyin') expect(prompt.answer.join('')).toBe(prompt.spell);
    }
    expect(WORDS.filter(w => w.vocabulary === 'core').every(w => seen.has(w.id))).toBe(true);
    expect(seen.size).toBe(208);
  });
});

describe('G2 slice curriculum and reachable math variants', () => {
  it('has exactly seven supported cells, each at least 16 prompts and eight arithmetic keys', () => {
    const cells = new Set(MATH_ITEMS.map(m => `${m.family}@${m.tier}`));
    expect([...cells].sort()).toEqual(['add10@1', 'add20@2', 'compare@2', 'count@1', 'count@2', 'make10@1', 'make10@2']);
    for (const cell of cells) {
      const items = MATH_ITEMS.filter(m => `${m.family}@${m.tier}` === cell);
      expect(items.length).toBeGreaterThanOrEqual(16); expect(new Set(items.map(m => m.key)).size).toBeGreaterThanOrEqual(8);
    }
    for (const item of MATH_ITEMS) checkMath(item);
    expect(MATH_ITEMS).toHaveLength(725);
  });
  it('provides exactly three equal-width choices with two nearby errors for every item', () => {
    const rng = createRng(735);
    for (const item of MATH_ITEMS) {
      const choices = mathChoices(item, rng);
      expect(choices).toHaveLength(3); expect(new Set(choices).size).toBe(3);
      expect(new Set(choices.map(s => s.length)).size).toBe(1);
      expect(choices.map(s => s.trim())).toContain(String(item.answer));
      expect(choices.join('')).not.toMatch(/because|因為/u);
      if (typeof item.answer === 'number') for (const value of choices.map(s => Number(s.trim()))) {
        expect(Math.abs(value - item.answer)).toBeLessThanOrEqual(2);
        expect(value).toBeGreaterThanOrEqual(0); expect(value).toBeLessThanOrEqual(item.tier === 1 || item.family === 'make10' ? 10 : 20);
      }
      expect(mathSpeech(item)).not.toMatch(/[+>=<⭐🍎]/u);
    }
  });
  it('has zero violations and reaches EVERY eligible variant in 10,000 uniform draws PER card/tier cell', () => {
    const report: string[] = [];
    for (const id of CARD_POOLS.abacusFist) {
      const run = setup(['ab_m001'], 'abacusFist').exportSave().game.run;
      const coveredTiers = new Set<number>();
      for (const [floor, ceiling] of [[1, 2], [1, 1], [2, 2]] as const) {
        run.preferences = { ...structuredClone(DEFAULT_PREFERENCES), adaptive: false, mathFloor: floor, mathCeiling: ceiling };
        const eligible = eligibleMath(id, run.preferences);
        const tier = eligible[0]!.tier;
        if (coveredTiers.has(tier)) continue;
        coveredTiers.add(tier);
        const byId = new Map(eligible.map(item => [item.id, item]));
        const counts = new Map<string, number>();
        for (let i = 0; i < 10_000; i++) {
          const prompt = createPrompt(run, { cardId: id, uid: 'coverage' });
          const item = byId.get(prompt.contentId);
          if (prompt.kind !== 'math' || !item || item.operands.some(n => n < 0 || n > 20)) throw new Error(`Generator violation ${id}/${prompt.contentId}`);
          counts.set(item.id, (counts.get(item.id) ?? 0) + 1);
          expect(prompt.choices).toHaveLength(3);
        }
        expect(counts.size, `${id}@${tier} unreachable variants`).toBe(eligible.length);
        const mean = 10_000 / eligible.length;
        expect(Math.max(...counts.values())).toBeLessThan(mean * 2.2 + 10);
        report.push(`${id}@${tier}=${counts.size}/${eligible.length}`);
      }
    }
    console.info(`G2 10,000 draws per card cell: ${report.join(', ')}`);
  });
  it('recovers a lowered family after six hits in eight without raising above nominal', () => {
    const run = setup(['ab_m011'], 'abacusFist').exportSave().game.run;
    const p = createPrompt(run, { cardId: 'ab_m011', uid: 'adaptive' });
    recordAnswer(run, p, false); recordAnswer(run, p, false);
    expect(eligibleMath('ab_m011', run.preferences, run.history)[0]!.tier).toBe(1);
    for (let i = 0; i < 5; i++) recordAnswer(run, createPrompt(run, { cardId: 'ab_m011', uid: 'adaptive' }), true);
    expect(eligibleMath('ab_m011', run.preferences, run.history)[0]!.tier).toBe(1);
    recordAnswer(run, createPrompt(run, { cardId: 'ab_m011', uid: 'adaptive' }), true);
    expect(eligibleMath('ab_m011', run.preferences, run.history)[0]!.tier).toBe(2);
    expect(eligibleMath('ab_m003', run.preferences, run.history)[0]!.tier).toBe(1);
  });
  it('uses the same eligible cell through the public prompt builder', () => {
    const run = setup(['ab_m001'], 'abacusFist').exportSave().game.run;
    run.preferences.adaptive = false;
    for (const id of CARD_POOLS.abacusFist) for (let i = 0; i < 200; i++) {
      const p = createPrompt(run, { cardId: id, uid: 'gate' });
      expect(p.kind).toBe('math'); expect(eligibleMath(id).some(item => item.id === p.contentId)).toBe(true);
    }
  });
  it('applies parent bands and lowering-only adaptation, falling back within sparse family content', () => {
    const preferences: CastPreferences = { ...structuredClone(DEFAULT_PREFERENCES), mathCeiling: 1 };
    expect(eligibleMath('ab_m004', preferences).every(m => m.tier === 1)).toBe(true);
    // No add20@1 or compare@1 exists; preserve the verified family instead of inventing questions.
    expect(eligibleMath('ab_m005', preferences).every(m => m.tier === 2)).toBe(true);
    expect(eligibleMath('ab_m009', preferences).every(m => m.tier === 2)).toBe(true);
    preferences.mathCeiling = 2;
    const history = { 'math:count@2': { attempts: 2, correct: 0, streak: 0, recent: [false, false] } };
    expect(eligibleMath('ab_m011', preferences, history).every(m => m.tier === 1)).toBe(true);
    preferences.mathFloor = 2;
    expect(eligibleMath('ab_m011', preferences, history).every(m => m.tier === 2)).toBe(true);
    expect(eligibleMath('ab_m001', preferences).every(m => m.tier === 1)).toBe(true);
    // A high parent floor cannot turn a nominal T1 card into a T2 question.
    expect(eligibleMath('ab_m003', preferences).every(m => m.tier === 1)).toBe(true);
    expect(eligibleMath('ab_m002', preferences).every(m => m.tier === 1)).toBe(true);
  });
});

describe('G3 child copy and G4 engine audio prerequisites', () => {
  it('keeps approved copy, card teacher lines and authored prompts free of forbidden copy', () => {
    const text = [Object.values(COPY), Object.values(STICKER_PRAISE), Object.values(CARDS).map(c => [c.name, c.description, c.teacherLine]),
      WORDS.map(w => [w.word, w.spell]), MATH_ITEMS.map(m => m.question)].flat(4).join(' ');
    expect(text).not.toMatch(/死|失敗|Run over|%|百分|一年級|二年級|[a-z]{2,}/u);
    for (const c of Object.values(CARDS)) { expect(c.teacherLine).toBe(c.description); expect(c.teacherLine.length).toBeLessThanOrEqual(32); }
    expect(Object.keys(STICKER_PRAISE)).toEqual([...STICKER_ORDER]);
  });
  it('every engine cast has a mapped clip or readable speech/fallback and correction', () => {
    for (const hero of ['echoMage', 'abacusFist'] as const) {
      const run = setup([...HEROES[hero].starterDeck], hero).exportSave().game.run;
      for (const id of CARD_POOLS[hero]) for (let i = 0; i < 100; i++) {
        const p = createPrompt(run, { cardId: id, uid: 'audio' });
        expect(p.speechText.length).toBeGreaterThan(0); expect(p.correction.length).toBeGreaterThan(0);
        if (p.audioId !== null) expect(AUDIO[p.audioId]).toBeDefined();
        else expect(COPY.readAloud).toBe('請大人讀給我聽：');
      }
    }
    // Playback overlap, mute, speech language and visible failure handling are UI/browser gates.
  });
});

describe('G5 seeded reward teaching load', () => {
  it.each(['echoMage', 'abacusFist'] as const)('checks 1,000 seeded offers including expanding %s decks', hero => {
    for (let seed = 0; seed < 1000; seed++) {
      const rng = createRng(seed), deck: CardId[] = [...HEROES[hero].starterDeck];
      for (let reward = 0; reward < 4; reward++) {
        const offer = offerRewards(hero, deck, rng);
        expect(offer).toHaveLength(3); expect(new Set(offer).size).toBe(3);
        expect(offer.every(id => CARD_POOLS[hero].includes(id))).toBe(true);
        expect(offer.filter(id => !deck.includes(id)).length).toBeLessThanOrEqual(1);
        if (hero === 'echoMage') {
          const known = new Set(deck.map(id => CARDS[id].glyph));
          expect(offer.filter(id => !known.has(CARDS[id].glyph)).length).toBeLessThanOrEqual(1);
        }
        if (randomInt(rng, 4) > 0) deck.push(offer[randomInt(rng, 3)]!);
      }
    }
  });
  it('offers three owned designs once every design is known', () => {
    for (const hero of ['echoMage', 'abacusFist'] as const) {
      expect(offerRewards(hero, CARD_POOLS[hero], createRng(4))).toHaveLength(3);
    }
  });
});
