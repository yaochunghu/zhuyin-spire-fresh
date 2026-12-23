import { describe, expect, it } from 'vitest';
import { CARDS, ENCOUNTERS, ENEMIES, HEROES, RELICS, RULES } from '../../src/content';
import { applyCard } from '../../src/engine/combat';
import { createEngine } from '../../src/engine';
import { decodeSave, encodeSave } from '../../src/platform/save';
import { setup, open, resolve, send } from './helpers';
import type { CardId } from '../../src/types';

// Values independently checked against the reference's resolved base cards.
// Target starts at HP 30, Block 2, 易傷 2; stars 8 and one constellation.
const outcomes: [CardId, number, number, number, number, number, number][] = [
  // card, target HP, hero block, stars, constellations, vulnerability, drawn
  ['bo',26,0,8,1,2,0], ['mo',30,4,8,1,2,0], ['po',23,0,8,1,4,0],
  ['he',28,0,8,1,4,0], ['ge',22,0,8,1,2,0], ['ke',30,7,8,1,2,0],
  ['te',25,0,8,1,2,0], ['le',30,0,8,1,2,2],
  ['ab_m001',26,0,0,2,2,0], ['ab_m002',28,4,0,2,2,0],
  ['ab_m003',18,0,8,0,2,0], ['ab_m004',28,0,0,2,2,0],
  ['ab_m005',24,0,0,2,2,0], ['ab_m006',28,0,3,2,2,1],
  ['ab_m009',29,0,9,1,4,0], ['ab_m011',30,0,9,1,2,1],
];
describe('audited base-card outcomes', () => {
  it.each(outcomes)('%s preserves ordered effects and approved numbers', (id,hp,block,stars,constellations,vulnerable,drawn) => {
    const run = setup([id], CARDS[id].hero).exportSave().game.run;
    const c = run.combat!, enemy = c.enemies[0]!;
    Object.assign(enemy, { hp: 30, maxHp: 30, block: 2, vulnerable: 2 });
    Object.assign(c, { hand: [], drawPile: [{uid:'draw1',cardId:'bo'}, {uid:'draw2',cardId:'mo'}], stars:8, constellations:1 });
    applyCard(run, CARDS[id], []);
    expect({hp:enemy.hp,block:c.block,stars:c.stars,constellations:c.constellations,vulnerable:enemy.vulnerable,drawn:c.hand.length})
      .toEqual({hp,block,stars,constellations,vulnerable,drawn});
  });
  it('preserves the encounter, starter, relic, healing and enemy HP configuration', () => {
    expect(Object.values(ENCOUNTERS).map(e=>e.enemies)).toEqual([
      ['slimeWeak','slimeWeak'], ['bat','slimeWeak'], ['rock','slimeWeak'],
      ['slimeWeak','slimeWeak','slimeWeak'], ['boss1'],
    ]);
    expect(Object.values(ENEMIES).map(e=>e.maxHp)).toEqual([10,12,17,42]);
    expect(HEROES.echoMage.starterDeck).toEqual([...Array(5).fill('bo'),...Array(4).fill('mo'),'po']);
    expect(HEROES.abacusFist.starterDeck).toEqual([...Array(5).fill('ab_m001'),...Array(4).fill('ab_m002'),'ab_m003']);
    expect(RELICS.tuningFork.firstAttackBonus).toBe(1);
    expect(RELICS.woodBeads.makeTenDirectDamage).toBe(2);
    expect(RULES.restHealFraction).toBe(0.4);
  });
});

describe('resume during pending feedback and retry', () => {
  it.each(['echoMage','abacusFist'] as const)('%s rewinds prompts, hints, feedback, learning and RNG together', hero => {
    const e = setup(hero==='echoMage'?['bo']:['ab_m001'],hero);
    const entry = e.exportSave().game;
    const expected = structuredClone(entry); expected.run.restartedFight = true;
    const check = () => {
      const saved = decodeSave(encodeSave(e.getState())); expect(saved).not.toBeNull();
      expect(createEngine({save:saved!}).getState()).toEqual(expected);
    };
    open(e); check(); resolve(e,false); check();
    if(hero==='abacusFist') { send(e,{type:'retryMath'}); check(); send(e,{type:'hint'}); check(); resolve(e); check(); }
    send(e,{type:'dismissCastResult'}); check();
  });
});
