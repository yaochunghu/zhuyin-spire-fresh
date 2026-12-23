import { describe, expect, it } from 'vitest';
import { CARDS, ENEMIES } from '../../src/content';
import { addStars, applyCard, drawCards, endCombatTurn, refreshPreview } from '../../src/engine/combat';
import type { GameEvent, RunState } from '../../src/types';
import { cast, open, resolve, send, setup } from './helpers';
function run(hero: 'echoMage' | 'abacusFist' = 'echoMage', step = 0): RunState {
  return setup(hero === 'echoMage' ? ['bo'] : ['ab_m001'], hero, step).exportSave().game.run;
}
describe('shipped combat rules', () => {
  it('tuning fork adds one before rounding 易傷 and only to the first living hit', () => {
    const r = run(); const c = r.combat!, enemy = c.enemies[0]!;
    enemy.vulnerable = 2; enemy.block = 2;
    applyCard(r, CARDS.te, []);
    // First hit floor((2+1)*1.5)=4 (2 blocked), second floor(2*1.5)=3.
    expect(enemy.hp).toBe(5); expect(enemy.block).toBe(0); expect(c.firstAttackUsed).toBe(true);
    applyCard(r, CARDS.bo, []); expect(enemy.hp).toBe(1);
  });
  it('a fizzle does not use the fork and successful attacks do', () => {
    const e = setup(['bo', 'bo']); open(e); resolve(e, false); send(e, { type: 'dismissCastResult' });
    expect(e.getState().run.combat!.firstAttackUsed).toBe(false);
    cast(e); expect(e.getState().run.combat!.enemies[0]!.hp).toBe(6);
  });
  it('applies damage then vulnerability and caps duration at nine', () => {
    const r = run(); const enemy = r.combat!.enemies[0]!;
    applyCard(r, CARDS.po, []); expect(enemy.hp).toBe(4); expect(enemy.vulnerable).toBe(2);
    enemy.vulnerable = 8; enemy.hp = 100; applyCard(r, CARDS.he, []);
    expect(enemy.vulnerable).toBe(9);
  });
  it('resolves sequential multi-hits against block, expires player block, ticks 易傷 and refills', () => {
    const r = run('echoMage', 1), c = r.combat!;
    c.block = 5; c.energy = 0; c.enemies[0]!.vulnerable = 2;
    endCombatTurn(r, []); // bat four, slime three: two unblocked.
    expect(r.hp).toBe(38); expect(c.block).toBe(0); expect(c.energy).toBe(3); expect(c.turn).toBe(2);
    expect(c.enemies[0]!.vulnerable).toBe(1);
    expect(c.enemies[0]!.intent).toEqual({ kind: 'multi', value: 2, hits: 3 });
  });
  it('enemy shields survive the player turn and expire on that enemy next action', () => {
    const r = run('echoMage', 1), c = r.combat!;
    Object.assign(c.enemies[0]!, { enemyId: 'rock', intent: { kind: 'block', value: 7 }, nextIntent: { kind: 'attack', value: 4 } });
    endCombatTurn(r, []); expect(c.enemies[0]!.block).toBe(7);
    applyCard(r, CARDS.bo, []); expect(c.enemies[0]!.block).toBe(3);
    endCombatTurn(r, []); expect(c.enemies[0]!.block).toBe(0);
  });
  it('draw caps at ten, recycles discard only, and keeps card UIDs unique', () => {
    const r = run(), c = r.combat!;
    c.drawPile = Array.from({ length: 12 }, (_, i) => ({ uid: `test${i}`, cardId: 'bo' as const }));
    drawCards(r, 20); expect(c.hand).toHaveLength(10); expect(c.drawPile).toHaveLength(3);
    c.discardPile = c.hand.splice(0); c.drawPile = []; drawCards(r, 5);
    expect(c.hand).toHaveLength(5); expect(c.discardPile).toHaveLength(0); expect(c.drawPile).toHaveLength(5);
    expect(new Set([...c.hand, ...c.drawPile].map(c => c.uid)).size).toBe(10);
  });
  it('does not recycle the resolving draw card into its own effect', () => {
    const e = setup(['le']); cast(e);
    expect(e.getState().run.combat!.hand).toHaveLength(0);
    expect(e.getState().run.combat!.discardPile).toHaveLength(1);
  });
  it('every content card executes listed effects without mutating its definition', () => {
    for (const card of Object.values(CARDS)) {
      const r = run(card.hero), before = JSON.stringify(card);
      r.combat!.constellations = 1; applyCard(r, card, []);
      expect(JSON.stringify(card)).toBe(before); expect(r.combat!.energy).toBe(3);
    }
  });
});
describe('guardian phase and intent promises', () => {
  it('keeps current attack after half HP, then shield, heavy, summon, multi, attack', () => {
    const r = run('echoMage', 4), c = r.combat!, boss = c.enemies[0]!;
    r.hp = 1000;
    boss.hp = 21; refreshPreview(boss);
    expect(boss.intent).toEqual({ kind: 'attack', value: 6 });
    expect(boss.nextIntent).toEqual({ kind: 'block', value: 8 });
    const sequence = [ENEMIES.boss1.pattern[0]!, ENEMIES.boss1.phases[0]!.enter, ...ENEMIES.boss1.phases[0]!.pattern];
    for (const expected of sequence) {
      expect(boss.intent).toEqual(expected);
      const hp = r.hp, count = c.enemies.length;
      const damage = c.enemies.filter(e => e.hp > 0).reduce((sum, e) => sum + e.totalDamage, 0);
      endCombatTurn(r, []);
      expect(hp - r.hp).toBe(damage);
      if (expected.summon) { expect(c.enemies.length).toBe(count + 1); expect(c.enemies[1]!.patternIndex).toBe(0); }
    }
    expect(boss.phase).toBe(2);
    for (let i = 0; i < 10; i++) endCombatTurn(r, []);
    expect(c.enemies).toHaveLength(2); // one summon per guardian
  });
  it('does not summon into a full row, including occupied defeated slots', () => {
    const r = run('echoMage', 4), c = r.combat!, boss = c.enemies[0]!;
    const dead = structuredClone(boss); dead.hp = 0;
    c.enemies.push({ ...dead, uid: 'dead1' }, { ...dead, uid: 'dead2' });
    Object.assign(boss, { phase: 2, patternIndex: 1, intent: { kind: 'block', value: 6, summon: 'slimeWeak' } });
    endCombatTurn(r, []); expect(c.enemies).toHaveLength(3);
  });
});
describe('琉 ten-frame, constellations, and 小星盤', () => {
  it('wraps stars, banks one constellation, caps at nine, and bypasses block and 易傷', () => {
    const r = run('abacusFist'), c = r.combat!, enemy = c.enemies[1]!;
    c.stars = 9; c.constellations = 9; enemy.block = 8; enemy.vulnerable = 2;
    addStars(r, 12, enemy.uid, []);
    expect(c.stars).toBe(1); expect(c.constellations).toBe(9); expect(enemy.hp).toBe(6); expect(enemy.block).toBe(8);
  });
  it('fill adds at most five, reaches ten without overshooting, and triggers the relic', () => {
    for (const stars of [0, 4, 7, 9]) {
      const r = run('abacusFist'), c = r.combat!; c.stars = stars;
      applyCard(r, CARDS.ab_m004, []);
      expect(c.stars).toBe((stars + Math.min(5, 10 - stars)) % 10);
      expect(c.constellations).toBe(stars >= 5 ? 1 : 0);
      expect(c.enemies[0]!.hp).toBe(stars >= 5 ? 8 : 10);
    }
  });
  it('ten-star flash spends exactly one constellation for a second normal five-point hit', () => {
    const r = run('abacusFist'), c = r.combat!, enemy = c.enemies[0]!;
    c.constellations = 3; enemy.hp = 30; enemy.block = 6; enemy.vulnerable = 2;
    applyCard(r, CARDS.ab_m003, []);
    expect(enemy.hp).toBe(22); expect(c.constellations).toBe(2); // 7 + 7 minus six block
  });
  it('spends the flash constellation even when the opening hit defeats its target', () => {
    const r = run('abacusFist'); r.combat!.constellations = 1; r.combat!.enemies[0]!.hp = 4;
    applyCard(r, CARDS.ab_m003, []);
    expect(r.combat!.constellations).toBe(0);
    expect(r.combat!.enemies[1]!.hp).toBe(10);
  });
  it('the relic falls back to a living enemy after the selected enemy is defeated', () => {
    const r = run('abacusFist'), c = r.combat!; c.stars = 8; c.enemies[0]!.hp = 3;
    applyCard(r, CARDS.ab_m001, []);
    expect(c.enemies[0]!.hp).toBe(0); expect(c.enemies[1]!.hp).toBe(8); expect(c.targetUid).toBe(c.enemies[1]!.uid);
  });
  it('success exhausts 湊十訣 but a fizzle discards it', () => {
    for (const correct of [true, false]) {
      const e = setup(['ab_m004'], 'abacusFist'); open(e);
      if (!correct) send(e, { type: 'hint' });
      resolve(e, correct); send(e, { type: 'dismissCastResult' });
      expect(e.getState().run.combat!.exhaustPile.length).toBe(correct ? 1 : 0);
      expect(e.getState().run.combat!.discardPile.length).toBe(correct ? 0 : 1);
    }
  });
  it('preserves target between prompt and resolution', () => {
    const e = setup(['ab_m001'], 'abacusFist'); const uid = e.getState().run.combat!.enemies[1]!.uid;
    open(e, 0, uid); resolve(e);
    const enemies = e.getState().run.combat!.enemies;
    expect(enemies[0]!.hp).toBe(10); expect(enemies[1]!.hp).toBe(7);
  });
  it('produces damage events with actual capped HP loss', () => {
    const r = run(), enemy = r.combat!.enemies[0]!; enemy.hp = 1;
    const events: GameEvent[] = []; applyCard(r, CARDS.ge, events);
    expect(events).toEqual([{ type: 'damage', targetUid: enemy.uid, amount: 1 }]);
  });
});
