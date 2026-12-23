import type { CardDef, CardId, Effect, HeroDef, HeroId, MathFamily, Tier, ZhuyinSymbol } from '../types';

function echo(id: CardId, name: string, symbol: ZhuyinSymbol, cost: number, type: CardDef['type'], description: string, effects: readonly Effect[], basicAttack = false): CardDef {
  return { id, name, hero: 'echoMage', glyph: symbol, cost, type, description, teacherLine: description,
    effects, basicAttack, exhaust: false, rarity: ['bo', 'mo', 'po'].includes(id) ? 'basic' : 'common',
    target: type === 'attack' ? 'enemy' : 'self', cast: { kind: 'zhuyin', symbol } };
}
function math(id: CardId, name: string, glyph: string, cost: number, type: CardDef['type'], description: string, family: MathFamily, tier: Tier, effects: readonly Effect[], exhaust = false): CardDef {
  return { id, name, hero: 'abacusFist', glyph, cost, type, description, teacherLine: description,
    effects, basicAttack: false, exhaust, rarity: tier === 1 ? 'basic' : 'common',
    target: type === 'attack' ? 'enemy' : 'self', cast: { kind: 'math', family, tier } };
}
export const CARDS: Readonly<Record<CardId, CardDef>> = {
  bo: echo('bo', '音波擊', 'ㄅ', 1, 'attack', '打三點。這是基本招。', [{ kind: 'damage', amount: 3 }], true),
  mo: echo('mo', '音波盾', 'ㄇ', 1, 'block', '擋四點。', [{ kind: 'block', amount: 4 }]),
  po: echo('po', '破綻震', 'ㄆ', 2, 'attack', '打五點，加兩回合易傷。', [{ kind: 'damage', amount: 5 }, { kind: 'vulnerable', amount: 2 }]),
  he: echo('he', '弱點標記', 'ㄏ', 1, 'attack', '打兩點，加兩回合易傷。', [{ kind: 'damage', amount: 2 }, { kind: 'vulnerable', amount: 2 }]),
  ge: echo('ge', '響亮一擊', 'ㄍ', 1, 'attack', '打六點。', [{ kind: 'damage', amount: 6 }]),
  ke: echo('ke', '厚實音牆', 'ㄎ', 1, 'block', '擋七點。', [{ kind: 'block', amount: 7 }]),
  te: echo('te', '雙拍連擊', 'ㄊ', 1, 'attack', '打兩次，每次兩點。這是基本招。', [{ kind: 'damage', amount: 2, hits: 2 }], true),
  le: echo('le', '翻譜', 'ㄌ', 1, 'skill', '抽兩張牌。', [{ kind: 'draw', amount: 2 }]),
  ab_m001: math('ab_m001', '摘星擊', '+', 1, 'attack', '打三點，數兩顆星。', 'add10', 1, [{ kind: 'damage', amount: 3 }, { kind: 'stars', amount: 2 }]),
  ab_m002: math('ab_m002', '星光盾', '10', 1, 'block', '擋四點，數兩顆星。', 'make10', 1, [{ kind: 'block', amount: 4 }, { kind: 'stars', amount: 2 }]),
  ab_m003: math('ab_m003', '十星閃', '#', 2, 'attack', '打五點。用一個星座，再打五點。', 'count', 1, [{ kind: 'damage', amount: 5 }, { kind: 'spendConstellation', amount: 5 }]),
  ab_m004: math('ab_m004', '湊十訣', '10', 1, 'skill', '把星星補到十，最多補五顆。這場只用一次。', 'make10', 2, [{ kind: 'fillStars', amount: 5 }], true),
  ab_m005: math('ab_m005', '雙星連閃', '+', 1, 'attack', '打兩次，每次兩點。數兩顆星。', 'add20', 2, [{ kind: 'damage', amount: 2, hits: 2 }, { kind: 'stars', amount: 2 }]),
  ab_m006: math('ab_m006', '大摘星', '5', 1, 'skill', '數五顆星，抽一張牌。', 'make10', 2, [{ kind: 'stars', amount: 5 }, { kind: 'draw', amount: 1 }]),
  ab_m009: math('ab_m009', '看準一指', '>', 1, 'attack', '打兩點，加兩回合易傷，數一顆星。', 'compare', 2, [{ kind: 'damage', amount: 2 }, { kind: 'vulnerable', amount: 2 }, { kind: 'stars', amount: 1 }]),
  ab_m011: math('ab_m011', '數數步', '1', 0, 'skill', '抽一張牌，數一顆星。', 'count', 2, [{ kind: 'draw', amount: 1 }, { kind: 'stars', amount: 1 }]),
};
export const HEROES: Readonly<Record<HeroId, HeroDef>> = {
  echoMage: { id: 'echoMage', name: '留里克', className: '共鳴武者', description: '拼注音出招', maxHp: 40,
    starterDeck: ['bo', 'bo', 'bo', 'bo', 'bo', 'mo', 'mo', 'mo', 'mo', 'po'], relic: 'tuningFork' },
  abacusFist: { id: 'abacusFist', name: '琉', className: '數星人', description: '算一算，數星星', maxHp: 40,
    starterDeck: ['ab_m001', 'ab_m001', 'ab_m001', 'ab_m001', 'ab_m001', 'ab_m002', 'ab_m002', 'ab_m002', 'ab_m002', 'ab_m003'], relic: 'woodBeads' },
};
export const CARD_POOLS: Readonly<Record<HeroId, readonly CardId[]>> = {
  echoMage: ['bo', 'mo', 'po', 'he', 'ge', 'ke', 'te', 'le'],
  abacusFist: ['ab_m001', 'ab_m002', 'ab_m003', 'ab_m004', 'ab_m005', 'ab_m006', 'ab_m009', 'ab_m011'],
};
