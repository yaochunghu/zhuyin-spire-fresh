import { CARDS, ENEMIES, MAP, RELICS } from '../content';
import type { GameState, SaveData } from '../types';
import { SAVE_KEY } from './storage';
import type { StoragePort } from './storage';

type Check = (value: unknown) => boolean;
const obj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const text: Check = x => typeof x === 'string';
const bool: Check = x => typeof x === 'boolean';
const natural: Check = x => typeof x === 'number' && Number.isSafeInteger(x) && x >= 0;
const uint: Check = x => natural(x) && (x as number) <= 0xffffffff;
const oneOf = (values: readonly unknown[]): Check => x => values.includes(x);
const nullable = (check: Check): Check => x => x === null || check(x);
const array = (check: Check): Check => x => Array.isArray(x) && x.every(check);
const shape = (fields: Record<string, Check>): Check => x => obj(x) && Object.entries(fields).every(([k, check]) => check(x[k]));
const dictionary = (check: Check): Check => x => obj(x) && Object.values(x).every(check);
const cardId = oneOf(Object.keys(CARDS));
const enemyId = oneOf(Object.keys(ENEMIES));
const nodeId = oneOf(MAP.map(n => n.id));
const tier = oneOf([1, 2]);
const family = oneOf(['add10', 'make10', 'count', 'add20', 'compare']);
const mode = oneOf(['recognize', 'listen', 'listenHard']);
const rng = shape({ algorithm: oneOf(['mulberry32-v1']), value: uint, draws: natural });
const preferences: Check = x => shape({ modeWeights: shape({ recognize: natural, listen: natural, listenHard: natural }), adaptive: bool,
  mathFloor: tier, mathCeiling: tier, distractorCount: natural })(x)
  && obj(x) && (x.mathFloor as number) <= (x.mathCeiling as number)
  && obj(x.modeWeights) && Object.values(x.modeWeights).reduce<number>((sum, n) => sum + (n as number), 0) > 0;
const intent = shape({ kind: oneOf(['attack', 'heavy', 'multi', 'block']), value: natural });
const validIntent: Check = x => intent(x) && obj(x)
  && (x.hits === undefined || (natural(x.hits) && (x.hits as number) > 0))
  && (x.kind !== 'multi' || (natural(x.hits) && (x.hits as number) > 0))
  && (x.summon === undefined || enemyId(x.summon));
const card = shape({ uid: text, cardId });
const enemy: Check = x => shape({ uid: text, enemyId, hp: natural, maxHp: natural, block: natural,
  vulnerable: natural, strength: natural, patternIndex: natural, phase: natural,
  intent: validIntent, nextIntent: validIntent, totalDamage: natural, summonedThisTurn: bool })(x)
  && obj(x) && (x.hp as number) <= (x.maxHp as number);
const combat = shape({ turn: natural, energy: natural, maxEnergy: natural, block: natural,
  hand: array(card), drawPile: array(card), discardPile: array(card), exhaustPile: array(card),
  enemies: array(enemy), targetUid: nullable(text), pendingCardUid: nullable(text),
  firstAttackUsed: bool, mathRetryUsed: bool, stars: x => natural(x) && (x as number) < 10,
  constellations: x => natural(x) && (x as number) <= 9, nextUid: natural });
const promptBase = shape({ id: text, contentId: text, cardUid: text, mode,
  question: text, speechText: text, audioId: nullable(text), answer: array(text), correction: text, hintUsed: bool, retry: bool });
const prompt: Check = x => promptBase(x) && obj(x) && (x.kind === 'zhuyin'
  ? shape({ symbol: oneOf(['ㄅ', 'ㄆ', 'ㄇ', 'ㄊ', 'ㄌ', 'ㄍ', 'ㄎ', 'ㄏ']), word: text, emoji: text, spell: text, tokens: array(text) })(x)
  : x.kind === 'math' && shape({ family, tier, operands: array(natural), choices: a => array(text)(a) && (a as unknown[]).length === 3 })(x));
const castResult = shape({ promptId: text, correct: bool, answer: array(text), correction: text, retryAvailable: bool });
const runShape = shape({
  schemaVersion: oneOf([1]), seed: uint, hero: oneOf(['echoMage', 'abacusFist']),
  phase: oneOf(['title', 'map', 'fight', 'reward', 'rest', 'end']), step: x => natural(x) && (x as number) <= 5,
  hp: natural, maxHp: natural, deck: array(cardId), relics: array(oneOf(Object.keys(RELICS))),
  rng: shape({ combat: rng, reward: rng, cast: rng }), preferences,
  history: dictionary(shape({ attempts: natural, correct: natural, streak: natural, recent: array(bool) })),
  encounter: nullable(nodeId), branchTaken: nullable(oneOf(['swarmFodder', 'tankFodder'])),
  combat: nullable(combat), prompt: nullable(prompt), castResult: nullable(castResult),
  reward: nullable(shape({ cards: a => array(cardId)(a) && (a as unknown[]).length === 3, boss: bool })),
  keepsake: nullable(cardId), ending: nullable(oneOf(['win', 'faint'])), stickers: array(text),
  correctCount: natural, wrongCount: natural, restartedFight: bool,
});
const validRun: Check = x => runShape(x) && obj(x) && (x.hp as number) <= (x.maxHp as number)
  && (x.maxHp as number) > 0
  && (x.phase !== 'fight' || (x.combat !== null && x.encounter !== null))
  && (x.phase !== 'reward' || x.reward !== null)
  && (x.phase !== 'end' || x.ending !== null)
  && (x.prompt === null || x.phase === 'fight');
export function isSaveData(value: unknown): value is SaveData {
  if (!shape({ format: oneOf(['zhuyin-spire-slice']), version: oneOf([1]),
    game: shape({ run: validRun, fightCheckpoint: nullable(shape({ state: validRun, nodeId })) }) })(value)) return false;
  const save = value as SaveData;
  if (save.game.run.phase === 'fight' && !save.game.fightCheckpoint) return false;
  if (save.game.fightCheckpoint && save.game.fightCheckpoint.state.phase !== 'map') return false;
  return true;
}
export function encodeSave(game: GameState): string {
  const save: SaveData = { format: 'zhuyin-spire-slice', version: 1, game };
  if (!isSaveData(save)) throw new TypeError('Invalid game save');
  return JSON.stringify(save);
}
export function decodeSave(textValue: string): SaveData | null {
  try { const value: unknown = JSON.parse(textValue); return isSaveData(value) ? value : null; } catch { return null; }
}
/** Does not restart fights: the engine constructor owns deterministic re-entry. */
export function loadSave(storage: StoragePort | null): SaveData | null {
  try {
    const value = storage?.getItem(SAVE_KEY);
    const save = value ? decodeSave(value) : null;
    return save?.game.run.phase === 'end' || save?.game.run.phase === 'title' ? null : save;
  } catch { return null; }
}
export function persistSave(storage: StoragePort | null, game: GameState): boolean {
  if (!storage) return false;
  try {
    if (game.run.phase === 'end' || game.run.phase === 'title') storage.removeItem(SAVE_KEY);
    else storage.setItem(SAVE_KEY, encodeSave(game));
    return true;
  } catch { return false; }
}
