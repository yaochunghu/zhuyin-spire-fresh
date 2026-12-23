import { CARDS, DEFAULT_PREFERENCES, HEROES, MAP, RULES, STICKER_ORDER } from '../content';
import { createStreams } from '../platform/rng';
import type { Command, EngineFactory, GameEvent, GameState, RunState, Transition } from '../types';
import { applyCard, endCombatTurn, enterFight, refreshTargets, spendCard } from './combat';
import { offerRewards } from './content/pools';
import { createPrompt, recordAnswer } from './content/prompts';

function newRun(seed: number, hero: RunState['hero'], preferences = DEFAULT_PREFERENCES as RunState['preferences']): RunState {
  const def = HEROES[hero];
  return { schemaVersion: 1, seed: seed >>> 0, hero, phase: 'title', step: 0, hp: def.maxHp, maxHp: def.maxHp,
    deck: [...def.starterDeck], relics: [def.relic], rng: createStreams(seed), preferences: structuredClone(preferences),
    history: {}, encounter: null, branchTaken: null, combat: null, prompt: null, castResult: null,
    reward: null, keepsake: null, ending: null, stickers: [], correctCount: 0, wrongCount: 0, restartedFight: false };
}
function requireRule(condition: unknown, reason: string): asserts condition { if (!condition) throw new Error(reason); }
function freeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value); for (const child of Object.values(value)) freeze(child);
  }
  return value;
}
function finishFight(state: GameState): void {
  const run = state.run;
  if (run.hp === 0) {
    run.phase = 'end'; run.step = 5; run.ending = 'faint'; run.prompt = null; run.castResult = null;
    run.combat = null; state.fightCheckpoint = null;
  } else if (run.combat && run.combat.enemies.every(e => e.hp === 0)) {
    run.phase = 'reward'; run.reward = { cards: offerRewards(run.hero, run.deck, run.rng.reward), boss: run.step === 4 };
    run.combat = null; run.prompt = null; run.castResult = null; state.fightCheckpoint = null;
  }
}
function act(state: GameState, command: Command, events: GameEvent[], defaults: RunState['preferences']): void {
  const run = state.run, c = run.combat;
  switch (command.type) {
    case 'start':
      state.run = newRun(command.seed, command.hero, command.preferences ?? defaults); state.run.phase = 'map'; state.fightCheckpoint = null;
      return;
    case 'returnToTitle': state.run = newRun(run.seed, run.hero, defaults); state.fightCheckpoint = null; return;
    case 'chooseNode': {
      requireRule(run.phase === 'map', 'Nodes require map phase');
      const node = MAP.find(n => n.id === command.nodeId && n.step === run.step);
      requireRule(node, 'Node is not on the current step');
      if (node.step === 1) run.branchTaken = node.id;
      if (node.kind === 'rest') { run.encounter = node.id; run.phase = 'rest'; state.fightCheckpoint = null; return; }
      state.fightCheckpoint = { state: structuredClone(run), nodeId: node.id };
      enterFight(run, node.id); return;
    }
    case 'chooseReward': {
      requireRule(run.phase === 'reward' && run.reward, 'No reward is open');
      requireRule(command.cardId === null || run.reward.cards.includes(command.cardId), 'Card is not offered');
      if (run.reward.boss) { run.keepsake = command.cardId; run.ending = 'win'; run.phase = 'end'; run.step = 5; }
      else { if (command.cardId) run.deck.push(command.cardId); run.step++; run.phase = 'map'; }
      run.reward = null; run.encounter = null; run.restartedFight = false; return;
    }
    case 'rest': {
      requireRule(run.phase === 'rest', 'Rest requires rest phase');
      const amount = Math.min(run.maxHp - run.hp, Math.max(1, Math.floor(run.maxHp * RULES.restHealFraction)));
      run.hp += amount; run.step++; run.phase = 'map'; run.encounter = null; events.push({ type: 'heal', amount }); return;
    }
  }
  requireRule(run.phase === 'fight' && c, 'Command requires a fight');
  switch (command.type) {
    case 'selectTarget':
      requireRule(!run.prompt && !run.castResult, 'Finish the pending cast before targeting');
      requireRule(c.enemies.some(e => e.uid === command.enemyUid && e.hp > 0), 'Target must be living');
      c.targetUid = command.enemyUid; return;
    case 'playCard': {
      requireRule(!run.prompt && !run.castResult && !c.pendingCardUid, 'A cast is already pending');
      const card = c.hand.find(card => card.uid === command.cardUid);
      requireRule(card && CARDS[card.cardId].cost <= c.energy, 'Card is absent or unaffordable');
      if (command.targetUid !== undefined) {
        requireRule(c.enemies.some(e => e.uid === command.targetUid && e.hp > 0), 'Target must be living');
        c.targetUid = command.targetUid;
      }
      refreshTargets(c); requireRule(c.targetUid, 'No living target');
      c.pendingCardUid = card.uid; run.prompt = createPrompt(run, card);
      events.push({ type: 'castOpened', promptId: run.prompt.id });
      if (run.prompt.audioId) events.push({ type: 'audio', audioId: run.prompt.audioId });
      return;
    }
    case 'hint':
      requireRule(run.prompt && !run.castResult, 'No cast to hint');
      requireRule(!run.history[`hint:${run.step}`], 'The fight hint was already used');
      run.history[`hint:${run.step}`] = { attempts: 1, correct: 0, streak: 0, recent: [] };
      run.prompt.hintUsed = true; return;
    case 'cancelCast':
      requireRule(run.prompt && !run.castResult && !run.prompt.retry, 'Cannot cancel a resolved cast or retry');
      run.prompt = null; c.pendingCardUid = null; return;
    case 'answerCast': {
      const prompt = run.prompt;
      requireRule(prompt && c.pendingCardUid && !run.castResult, 'No unanswered cast');
      const correct = prompt.answer.length === command.tokens.length && prompt.answer.every((s, i) => s === command.tokens[i]);
      const retryAvailable = !correct && prompt.kind === 'math' && !prompt.retry && !prompt.hintUsed && !c.mathRetryUsed;
      // The first eligible miss reserves the fight's sole retry, even if declined.
      if (retryAvailable) c.mathRetryUsed = true;
      const instance = prompt.retry
        ? [...c.discardPile, ...c.exhaustPile].find(card => card.uid === c.pendingCardUid)
        : spendCard(run, c.pendingCardUid);
      requireRule(instance, 'Missing pending card');
      const def = CARDS[instance.cardId];
      if (prompt.retry) {
        c.discardPile = c.discardPile.filter(card => card.uid !== instance.uid);
        c.exhaustPile = c.exhaustPile.filter(card => card.uid !== instance.uid);
      }
      if (correct) applyCard(run, def, events);
      (correct && def.exhaust ? c.exhaustPile : c.discardPile).push(instance);
      recordAnswer(run, prompt, correct);
      if (correct) {
        run.correctCount++;
        const sticker = prompt.kind === 'zhuyin' ? prompt.symbol : prompt.answer[0]!.trim();
        if (!run.stickers.includes(sticker)) run.stickers.push(sticker);
        run.stickers.sort((a, b) => run.hero === 'echoMage'
          ? STICKER_ORDER.indexOf(a as typeof STICKER_ORDER[number]) - STICKER_ORDER.indexOf(b as typeof STICKER_ORDER[number])
          : a.localeCompare(b, 'zh-TW', { numeric: true }));
      } else run.wrongCount++;
      run.castResult = { promptId: prompt.id, correct, answer: [...prompt.answer], correction: prompt.correction, retryAvailable };
      // Retain only the prompt needed by retryMath. UI gives castResult precedence.
      if (!retryAvailable) { run.prompt = null; c.pendingCardUid = null; }
      events.push({ type: 'castResolved', result: structuredClone(run.castResult) });
      return;
    }
    case 'retryMath':
      requireRule(run.castResult?.retryAvailable && run.prompt?.kind === 'math' && !run.prompt.retry, 'No math retry available');
      run.prompt.retry = true; run.prompt.hintUsed = false; run.castResult = null;
      events.push({ type: 'castOpened', promptId: run.prompt.id }); return;
    case 'dismissCastResult':
      requireRule(run.castResult, 'No cast result to dismiss');
      run.castResult = null; run.prompt = null; c.pendingCardUid = null; finishFight(state); return;
    case 'endTurn':
      requireRule(!run.prompt && !run.castResult && !c.pendingCardUid, 'Finish the cast and correction before ending the turn');
      endCombatTurn(run, events); finishFight(state); return;
  }
}
export const createEngine: EngineFactory = (options = {}) => {
  const preferences = structuredClone(options.preferences ?? DEFAULT_PREFERENCES);
  let state: GameState = { run: newRun(options.seed ?? 1, options.hero ?? 'echoMage', preferences), fightCheckpoint: null };
  let restartEvent = false;
  if (options.save) {
    const saved = structuredClone(options.save.game);
    if (saved.run.phase === 'fight' && saved.fightCheckpoint) {
      state = { run: structuredClone(saved.fightCheckpoint.state), fightCheckpoint: saved.fightCheckpoint };
      enterFight(state.run, state.fightCheckpoint!.nodeId); state.run.restartedFight = true; restartEvent = true;
    } else if (['map', 'reward', 'rest'].includes(saved.run.phase)) state = saved;
  }
  freeze(state);
  const listeners = new Set<(t: Transition) => void>();
  let disposed = false;
  return {
    getState: () => state,
    exportSave: () => ({ format: 'zhuyin-spire-slice', version: 1, game: structuredClone(state) }),
    subscribe(listener) { if (!disposed) listeners.add(listener); return () => { listeners.delete(listener); }; },
    dispose() { disposed = true; listeners.clear(); },
    dispatch(command) {
      const events: GameEvent[] = [];
      const before = state;
      if (disposed) events.push({ type: 'invalidCommand', reason: 'Engine is disposed' });
      else {
        // Copy the writable branches. Checkpoints and definitions are immutable and can be shared.
        const draft: GameState = { fightCheckpoint: state.fightCheckpoint, run: {
          ...state.run, rng: structuredClone(state.run.rng), history: { ...state.run.history },
          deck: [...state.run.deck], stickers: [...state.run.stickers],
          combat: state.run.combat ? structuredClone(state.run.combat) : null,
          prompt: state.run.prompt ? structuredClone(state.run.prompt) : null,
        } };
        try { act(draft, command, events, preferences); state = freeze(draft); }
        catch (error) { events.length = 0; events.push({ type: 'invalidCommand', reason: error instanceof Error ? error.message : 'Invalid command' }); }
      }
      if (state.run.phase !== before.run.phase) events.push({ type: 'screenChanged', phase: state.run.phase });
      if (restartEvent) { events.unshift({ type: 'fightRestarted' }); restartEvent = false; }
      const transition = freeze({ state, events });
      for (const listener of [...listeners]) listener(transition);
      return transition;
    },
  };
};
