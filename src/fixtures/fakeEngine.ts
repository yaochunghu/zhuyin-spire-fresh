import { createFixture, createPromptFixture } from './game';
import type { Engine, EngineFactory, GameEvent, GameState, Transition } from '../types';

/** Limited navigation harness. Does not simulate combat or claim acceptance coverage. */
export const createFakeEngine: EngineFactory = (options = {}): Engine => {
  let state: GameState = options.save ? structuredClone(options.save.game) : createFixture('title', options.hero, options.seed);
  const listeners = new Set<(transition: Transition) => void>();
  return {
    getState: () => state,
    dispatch(command) {
      const events: GameEvent[] = [];
      switch (command.type) {
        case 'start': state = createFixture('map', command.hero, command.seed); break;
        case 'returnToTitle': state = createFixture('title', state.run.hero, state.run.seed); break;
        case 'chooseNode': {
          state = createFixture(command.nodeId === 'rest' ? 'rest' : 'fight', state.run.hero, state.run.seed);
          break;
        }
        case 'playCard': {
          if (!state.run.combat) break;
          state.run.prompt = { ...createPromptFixture(state.run.hero), cardUid: command.cardUid };
          state.run.combat.pendingCardUid = command.cardUid;
          events.push({ type: 'castOpened', promptId: state.run.prompt.id });
          break;
        }
        case 'cancelCast': state.run.prompt = null; if (state.run.combat) state.run.combat.pendingCardUid = null; break;
        default: events.push({ type: 'invalidCommand', reason: 'Foundation fixture does not implement this command' });
      }
      const transition = { state, events };
      for (const listener of listeners) listener(transition);
      return transition;
    },
    subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    exportSave: () => ({ format: 'zhuyin-spire-slice', version: 1, game: structuredClone(state) }),
    dispose() { listeners.clear(); },
  };
};
