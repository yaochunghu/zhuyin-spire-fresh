import { createEngine } from '../../src/engine';
import { MAP } from '../../src/content';
import type { CardId, Command, Engine, HeroId } from '../../src/types';
export function send(engine: Engine, command: Command) {
  const result = engine.dispatch(command);
  if (result.events.some(e => e.type === 'invalidCommand')) throw new Error(JSON.stringify(result.events));
  return result;
}
export function setup(deck: CardId[] = ['bo'], hero: HeroId = 'echoMage', step = 0, hp = 40) {
  const save = createEngine({ hero, seed: 42 }).exportSave();
  Object.assign(save.game.run, { phase: 'map', step, deck, hp });
  const engine = createEngine({ save });
  send(engine, { type: 'chooseNode', nodeId: MAP.find(n => n.step === step)!.id });
  return engine;
}
export function open(engine: Engine, index = 0, targetUid?: string) {
  const card = engine.getState().run.combat!.hand[index]!;
  send(engine, { type: 'playCard', cardUid: card.uid, ...(targetUid ? { targetUid } : {}) });
  return engine.getState().run.prompt!;
}
export function resolve(engine: Engine, correct = true) {
  const prompt = engine.getState().run.prompt!;
  send(engine, { type: 'answerCast', tokens: correct ? prompt.answer : [] });
  return engine.getState().run.castResult!;
}
export function cast(engine: Engine, correct = true, index = 0) {
  open(engine, index); resolve(engine, correct); send(engine, { type: 'dismissCastResult' });
}
