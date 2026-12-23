import { describe, expect, it } from 'vitest';
import { createEngine } from '../../src/engine';
import { simulateRun } from '../../src/engine/simulation';
import { send } from './helpers';

// AC2: real starter decks, normal HP and production commands; no browser or fixtures.
describe('both production endings are reachable for each hero', () => {
  it.each(['echoMage', 'abacusFist'] as const)('%s completes all four fights and can faint', hero => {
    const victory = simulateRun(6, hero, 'fast', true);
    expect(victory.ending).toBe('win');
    const run = JSON.parse(victory.final);
    expect(run.step).toBe(5);
    expect(run.hp).toBeGreaterThan(0);
    expect(run.deck.length).toBeGreaterThanOrEqual(10);

    const engine = createEngine();
    send(engine, { type: 'start', hero, seed: 6 });
    send(engine, { type: 'chooseNode', nodeId: 'slimePair' });
    for (let i = 0; engine.getState().run.phase === 'fight' && i < 20; i++) send(engine, { type: 'endTurn' });
    expect(engine.getState().run).toMatchObject({ hero, phase: 'end', ending: 'faint', hp: 0, step: 5 });
    expect(createEngine({ save: engine.exportSave() }).getState().run.phase).toBe('title');
  });
});
