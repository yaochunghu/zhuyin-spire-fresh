import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync } from 'node:fs';
import { AUDIO, CARDS, CARD_POOLS, COPY, HEROES, MATH_ITEMS, STICKER_ORDER, WORDS } from '../../src/content';
import { ROLE_TABLE } from '../../src/theme';

describe('foundation content (engine draw and reward gates follow in task A)', () => {
  it('contains both complete rosters with shipped starter counts and costs', () => {
    for (const hero of ['echoMage', 'abacusFist'] as const) {
      expect(CARD_POOLS[hero]).toHaveLength(8); expect(HEROES[hero].starterDeck).toHaveLength(10);
      for (const id of CARD_POOLS[hero]) expect(CARDS[id].hero).toBe(hero);
    }
    expect(CARDS.po.cost).toBe(2); expect(CARDS.ab_m003.cost).toBe(2); expect(CARDS.ab_m011.cost).toBe(0);
    expect(CARD_POOLS.abacusFist).toContain('ab_m009');
  });
  it('has the approved core spelling coverage and local clips for every word', () => {
    for (const symbol of STICKER_ORDER) {
      const words = WORDS.filter(w => w.symbol === symbol);
      const core = words.filter(w => w.vocabulary === 'core');
      expect(core.length).toBeGreaterThanOrEqual(symbol === 'ㄇ' ? 23 : ['ㄅ', 'ㄆ'].includes(symbol) ? 24 : 16);
      expect(words.length).toBeGreaterThanOrEqual(symbol === 'ㄇ' ? 23 : 24);
      expect(new Set(words.map(w => w.spell)).size).toBeGreaterThanOrEqual(12);
      for (const word of words) {
        expect(word.spell.replace(/^˙/, '').startsWith(symbol)).toBe(true);
        expect(word.spell).toMatch(/^[˙]?[ㄅ-ㄩ]+[ˊˇˋ]?$/u);
        if (word.vocabulary === 'core') expect(word.audioId).not.toBeNull();
        if (word.audioId) expect(AUDIO[word.audioId]!.text).toBe(word.word);
      }
    }
  });
  it('has auditable coverage for each math card cell and no carry or borrow', () => {
    for (const card of Object.values(CARDS)) {
      if (card.cast.kind !== 'math') continue;
      const { family, tier } = card.cast;
      const items = MATH_ITEMS.filter(m => m.family === family && m.tier === tier);
      expect(items.length).toBeGreaterThanOrEqual(16);
      expect(new Set(items.map(m => m.key)).size).toBeGreaterThanOrEqual(8);
      for (const item of items) {
        expect(item.question).not.toMatch(/□|除|公分|併式/u);
        for (const operand of item.operands) expect(operand).toBeLessThanOrEqual(20);
        const [a, b] = item.operands;
        if (typeof item.answer === 'number') { expect(item.answer).toBeGreaterThanOrEqual(0); expect(item.answer).toBeLessThanOrEqual(20); }
        if (item.op === 'add') { expect(item.answer).toBe(a! + b!); expect(a! % 10 + b! % 10).toBeLessThanOrEqual(10); }
        if (item.op === 'sub') { expect(item.answer).toBe(a! - b!); expect(a! % 10).toBeGreaterThanOrEqual(b! % 10); }
        if (family === 'add20' && item.op === 'add') expect(a! % 10 + b! % 10).toBeLessThan(10);
        if (item.op === 'compare') expect(item.answer).toBe(a === b ? '=' : a! > b! ? '>' : '<');
      }
    }
  });
  it('ships only manifested audio and no external media URL', () => {
    const paths = Object.values(AUDIO).map(entry => entry.file);
    for (const path of paths) { expect(path).not.toMatch(/https?:|^\//); expect(existsSync(`public/${path}`)).toBe(true); }
    const files = readdirSync('public/audio', { recursive: true }).filter(p => String(p).endsWith('.mp3'));
    expect(new Set(paths).size).toBe(files.length);
  });
  it('keeps child copy and all role values in their designated data', () => {
    const copy = [Object.values(COPY), Object.values(CARDS).map(c => [c.name, c.description, c.teacherLine])];
    expect(JSON.stringify(copy)).not.toMatch(/死|失敗|%|Run over|[a-z]{2,}/u);
    expect(ROLE_TABLE.meta.revision).toBe(3);
    for (const role of ROLE_TABLE.roles) { expect(role.light).toMatch(/^#[0-9a-f]{6}$/i); expect(role.dark).toMatch(/^#[0-9a-f]{6}$/i); }
  });
});
