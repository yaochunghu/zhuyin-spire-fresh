import { describe, expect, it } from 'vitest';
import { createEngine } from '../../src/engine';
import { decodeSave, encodeSave } from '../../src/platform/save';
import { DEFAULT_PREFERENCES } from '../../src/content';
import type { CastPreferences } from '../../src/types';
import { simulateRun } from '../../src/engine/simulation';
import { open, resolve, send, setup } from './helpers';

describe('engine interface and persistence', () => {
  it('starts at title, normalizes seeds, clones preferences, and emits exactly once', () => {
    const preferences: CastPreferences = structuredClone(DEFAULT_PREFERENCES);
    const e = createEngine({ preferences });
    expect(e.getState().run.phase).toBe('title');
    const transitions: unknown[] = [];
    const unsubscribe = e.subscribe(t => transitions.push(t));
    expect(transitions).toHaveLength(0);
    const result = send(e, { type: 'start', hero: 'abacusFist', seed: -1 });
    expect(result.state.run.seed).toBe(0xffffffff);
    expect(result.state.run.hp).toBe(40);
    expect(transitions).toEqual([result]);
    preferences.mathCeiling = 1;
    expect(e.getState().run.preferences.mathCeiling).toBe(2);
    unsubscribe(); send(e, { type: 'chooseNode', nodeId: 'slimePair' });
    expect(transitions).toHaveLength(1);
  });
  it('rejects invalid commands atomically, preserving state identity and all RNG streams', () => {
    const e = setup(); const initial = e.getState();
    for (const action of [{ type: 'chooseNode', nodeId: 'boss' }, { type: 'playCard', cardUid: 'absent' },
      { type: 'answerCast', tokens: [] }, { type: 'retryMath' }, { type: 'rest' }] as const) {
      const result = e.dispatch(action);
      expect(result.state).toBe(initial); expect(result.events[0]!.type).toBe('invalidCommand');
    }
    expect(Object.isFrozen(initial.run.combat!.hand)).toBe(true);
    const save = e.exportSave(); save.game.run.hp = 1;
    expect(e.getState().run.hp).toBe(40);
  });
  it('preserves every stable checkpoint exactly and returns finished saves to title', () => {
    const e = setup(['ge'], 'echoMage', 4);
    // Use stable map/rest/reward states with the real save validator.
    for (const phase of ['map', 'rest', 'reward'] as const) {
      const save = e.exportSave(); save.game.fightCheckpoint = null;
      Object.assign(save.game.run, { phase, combat: null, prompt: null,
        reward: phase === 'reward' ? { cards: ['bo', 'mo', 'ge'], boss: false } : null });
      const decoded = decodeSave(encodeSave(save.game)); expect(decoded).not.toBeNull();
      expect(createEngine({ save: decoded! }).getState()).toEqual(save.game);
    }
    const finished = e.exportSave(); Object.assign(finished.game.run, { phase: 'end', ending: 'win' });
    expect(createEngine({ save: finished }).getState().run.phase).toBe('title');
  });
  it.each(['echoMage', 'abacusFist'] as const)('rewinds the complete mid-fight checkpoint for %s', hero => {
    const e = setup(hero === 'echoMage' ? ['bo', 'mo', 'po'] : ['ab_m001', 'ab_m002', 'ab_m003'], hero);
    const entry = e.exportSave(); open(e); resolve(e, false);
    const reloaded = createEngine({ save: decodeSave(encodeSave(e.getState()))! });
    const expected = entry.game; expected.run.restartedFight = true;
    expect(reloaded.getState()).toEqual(expected);
    const card = reloaded.getState().run.combat!.hand[0]!;
    const result = send(reloaded, { type: 'playCard', cardUid: card.uid });
    expect(result.events.some(e => e.type === 'fightRestarted')).toBe(true);
    const reference = createEngine({ save: entry }); open(reference);
    expect(reloaded.getState().run.prompt).toEqual(reference.getState().run.prompt);
  });
  it('caps rest healing, emits the real amount, and cannot rest twice', () => {
    const e = setup(['bo']); const save = e.exportSave();
    Object.assign(save.game.run, { phase: 'map', combat: null, step: 3, hp: 36 }); save.game.fightCheckpoint = null;
    const rest = createEngine({ save }); send(rest, { type: 'chooseNode', nodeId: 'rest' });
    const result = send(rest, { type: 'rest' });
    expect(result.events).toContainEqual({ type: 'heal', amount: 4 });
    expect(result.state.run.step).toBe(4); expect(result.state.run.hp).toBe(40);
    expect(rest.dispatch({ type: 'rest' }).events[0]!.type).toBe('invalidCommand');
  });
  it('records the fork, disallows the other branch and future steps', () => {
    const save = createEngine().exportSave(); Object.assign(save.game.run, { phase: 'map', step: 1 });
    const e = createEngine({ save });
    expect(e.dispatch({ type: 'chooseNode', nodeId: 'boss' }).events[0]!.type).toBe('invalidCommand');
    send(e, { type: 'chooseNode', nodeId: 'tankFodder' });
    expect(e.getState().run.branchTaken).toBe('tankFodder');
    expect(e.getState().run.combat!.enemies.map(e => e.enemyId)).toEqual(['rock', 'slimeWeak']);
    expect(e.getState().fightCheckpoint!.state.phase).toBe('map');
  });
  it('supports skip and boss keepsakes without adding to the deck', () => {
    for (const boss of [false, true]) for (const skip of [false, true]) {
      const save = createEngine().exportSave();
      Object.assign(save.game.run, { phase: 'reward', step: boss ? 4 : 0, reward: { boss, cards: ['bo', 'mo', 'ge'] } });
      const e = createEngine({ save }); const count = save.game.run.deck.length;
      send(e, { type: 'chooseReward', cardId: skip ? null : 'ge' });
      expect(e.getState().run.deck.length).toBe(count + (!boss && !skip ? 1 : 0));
      expect(e.getState().run.phase).toBe(boss ? 'end' : 'map');
      expect(e.getState().run.keepsake).toBe(boss && !skip ? 'ge' : null);
      if (boss) expect(e.getState().run.step).toBe(5);
    }
  });
  it('reaches the gentle ending by passing and cannot resume it', () => {
    const e = setup();
    for (let n = 0; e.getState().run.phase !== 'end' && n < 20; n++) send(e, { type: 'endTurn' });
    expect(e.getState().run.ending).toBe('faint'); expect(e.getState().run.hp).toBe(0);
    send(e, { type: 'returnToTitle' }); expect(e.getState().run.ending).toBeNull();
  });
  it('replays both complete heroes with independent checkpoint reconstruction', () => {
    for (const hero of ['echoMage', 'abacusFist'] as const) {
      const a = simulateRun(6, hero, 'fast'), b = simulateRun(6, hero, 'fast', true);
      expect(a).toEqual(b); expect(a.ending).toBe('win');
    }
  });
  it('dispose unsubscribes and prevents later mutations', () => {
    const e = setup(); let calls = 0; e.subscribe(() => calls++); e.dispose();
    const state = e.getState(); e.dispatch({ type: 'endTurn' });
    expect(calls).toBe(0); expect(e.getState()).toBe(state);
  });
});

describe('cast lifecycle AC5', () => {
  it('spends at prompt opening and cannot dismiss an unanswered prompt', () => {
    const e = setup(['po']); const initial = e.getState();
    const prompt = open(e); const pending = e.getState();
    expect(pending.run.combat!.energy).toBe(1);
    expect(pending.run.combat!.hand).toHaveLength(0);
    expect(pending.run.combat!.discardPile).toEqual(initial.run.combat!.hand);
    expect(pending.run.combat!.enemies).toEqual(initial.run.combat!.enemies);
    for (const command of [
      { type: 'dismissCastResult' }, { type: 'endTurn' }, { type: 'retryMath' },
      { type: 'playCard', cardUid: prompt.cardUid },
      { type: 'selectTarget', enemyUid: pending.run.combat!.enemies[1]!.uid },
    ] as const) {
      expect(e.dispatch(command).events[0]!.type).toBe('invalidCommand');
      expect(e.getState()).toBe(pending);
    }
    const saved = decodeSave(encodeSave(pending))!;
    expect(saved.game).toEqual(pending);
    const resumed = createEngine({ save: saved });
    expect(resumed.getState().run.combat).toEqual(initial.run.combat);
    expect(resumed.getState().run.restartedFight).toBe(true);
    open(resumed);
    expect(resumed.getState().run.prompt).toEqual(prompt);
    expect(resumed.getState().run.combat).toEqual(pending.run.combat);
  });
  it('requires the full ordered syllable including tone and spends exactly once on wrong', () => {
    const e = setup(['po']); const prompt = open(e);
    const result = send(e, { type: 'answerCast', tokens: prompt.answer.slice(0, 1) });
    expect(result.state.run.castResult).toMatchObject({ correct: false, answer: prompt.answer, retryAvailable: false });
    expect(result.state.run.combat!.energy).toBe(1); expect(result.state.run.combat!.discardPile).toHaveLength(1);
    expect(result.state.run.combat!.enemies[0]!.hp).toBe(10);
    expect(e.dispatch({ type: 'retryMath' }).events[0]!.type).toBe('invalidCommand');
    expect(e.dispatch({ type: 'answerCast', tokens: prompt.answer }).events[0]!.type).toBe('invalidCommand');
    expect(e.dispatch({ type: 'endTurn' }).events[0]!.type).toBe('invalidCommand');
    send(e, { type: 'dismissCastResult' }); expect(e.getState().run.combat!.energy).toBe(1);
  });
  it('offers one math retry on the same question, charges once and applies the card once', () => {
    const e = setup(['ab_m001'], 'abacusFist'); const prompt = open(e); resolve(e, false);
    expect(e.getState().run.castResult!.retryAvailable).toBe(true);
    expect(e.getState().run.combat!.energy).toBe(2);
    send(e, { type: 'retryMath' }); expect(e.getState().run.prompt).toMatchObject({ contentId: prompt.contentId, retry: true });
    resolve(e); send(e, { type: 'dismissCastResult' });
    expect(e.getState().run.combat!.energy).toBe(2); expect(e.getState().run.combat!.stars).toBe(2);
    expect(e.getState().run.combat!.discardPile).toHaveLength(1);
    send(e, { type: 'endTurn' }); open(e); resolve(e, false);
    expect(e.getState().run.castResult!.retryAvailable).toBe(false);
  });
  it('a hinted wrong answer leaves the retry unused, and the hint is once per fight', () => {
    const e = setup(['ab_m001'], 'abacusFist'); open(e); send(e, { type: 'hint' }); resolve(e, false);
    expect(e.getState().run.castResult!.retryAvailable).toBe(false);
    expect(e.getState().run.combat!.mathRetryUsed).toBe(false);
    send(e, { type: 'dismissCastResult' }); send(e, { type: 'endTurn' }); open(e);
    expect(e.dispatch({ type: 'hint' }).events[0]!.type).toBe('invalidCommand');
    resolve(e, false); expect(e.getState().run.castResult!.retryAvailable).toBe(true);
  });
  it('a draw effect on retry does not redraw the pending card or duplicate its UID', () => {
    const e = setup(['ab_m006'], 'abacusFist'); open(e); resolve(e, false);
    send(e, { type: 'retryMath' }); resolve(e); send(e, { type: 'dismissCastResult' });
    expect(e.getState().run.combat!.hand).toHaveLength(0);
    expect(e.getState().run.combat!.discardPile).toHaveLength(1);
    expect(e.getState().run.combat!.stars).toBe(5);
    expect(e.getState().run.combat!.energy).toBe(2);
  });
  it('retry failure fizzles without another Energy payment', () => {
    const e = setup(['ab_m001'], 'abacusFist'); open(e); resolve(e, false); send(e, { type: 'retryMath' }); resolve(e, false);
    expect(e.getState().run.castResult!.retryAvailable).toBe(false);
    expect(e.getState().run.combat!.energy).toBe(2); expect(e.getState().run.combat!.stars).toBe(0);
    expect(e.getState().run.combat!.discardPile).toHaveLength(1);
  });
  it('declining the first math retry cannot offer another retry later in the fight', () => {
    const e = setup(['ab_m001'], 'abacusFist'); open(e); resolve(e, false);
    expect(e.getState().run.combat!.mathRetryUsed).toBe(true);
    send(e, { type: 'dismissCastResult' }); send(e, { type: 'endTurn' });
    open(e); resolve(e, false);
    expect(e.getState().run.castResult!.retryAvailable).toBe(false);
  });
  it('successful final hit defers rewards until feedback is dismissed', () => {
    const e = setup(['ge', 'ge', 'ge', 'bo', 'mo']);
    for (let n = 0; n < 20; n++) {
      const c = e.getState().run.combat!;
      const index = c.hand.findIndex(card => card.cardId === 'ge');
      if (index < 0 || c.energy === 0) { send(e, { type: 'endTurn' }); continue; }
      open(e, index); resolve(e);
      if (e.getState().run.combat!.enemies.every(enemy => enemy.hp === 0)) break;
      send(e, { type: 'dismissCastResult' });
    }
    expect(e.getState().run.phase).toBe('fight'); expect(e.getState().run.castResult!.correct).toBe(true);
    send(e, { type: 'dismissCastResult' }); expect(e.getState().run.phase).toBe('reward');
    expect(e.getState().run.reward!.cards).toHaveLength(3);
  });
});
