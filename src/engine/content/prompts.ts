import { CARDS, CONFUSABLE_PAIRS } from '../../content';
import { random, randomInt, shuffled } from '../../platform/rng';
import type { CardInstance, CastMode, CastPrompt, LessonProgress, MathItem, RngState, RunState } from '../../types';
import { drawMath, eligibleWords, lessonKey } from './pools';

export const isTone = (s: string): boolean => 'ˊˇˋ˙'.includes(s);
export function tokenBank(answer: readonly string[], count: number, rng: RngState): string[] {
  const nearby = CONFUSABLE_PAIRS.filter(pair => [...pair].some(s => answer.includes(s))).flatMap(pair => [...pair]);
  const candidates = [...shuffled(rng, nearby), ...shuffled(rng, CONFUSABLE_PAIRS.flatMap(p => [...p]))];
  const wrong: string[] = [];
  for (const token of candidates) {
    if (wrong.length >= count) break;
    if (answer.includes(token) || wrong.includes(token) || (isTone(token) && wrong.filter(isTone).length >= 2)) continue;
    wrong.push(token);
  }
  return shuffled(rng, [...answer, ...wrong]).sort((a, b) => Number(isTone(a)) - Number(isTone(b)));
}
export const mathChoice = (n: number): string => String(n).padStart(2, '\u2007');
export function mathChoices(item: MathItem, rng: RngState): string[] {
  if (typeof item.answer === 'string') return shuffled(rng, ['>', '<', '=']);
  const ceiling = item.family === 'add10' || item.family === 'make10' || item.tier === 1 ? 10 : 20;
  const n = item.answer;
  const numbers = n === 0 ? [0, 1, 2] : n === ceiling ? [n, n - 1, n - 2] : [n, n - 1, n + 1];
  return shuffled(rng, numbers.map(mathChoice));
}
/** Picture repetitions become a countable spoken cue; punctuation has an explicit reading. */
export function mathSpeech(item: MathItem): string {
  const [a, b] = item.operands;
  switch (item.op) {
    case 'add': return `${a} 加 ${b} 等於多少？`;
    case 'sub': return `${a} 減 ${b} 等於多少？`;
    case 'compare': return `${a} 和 ${b} 比大小，大於、小於、還是等於？`;
    case 'count': return `一起數一數，有幾個？`;
    case 'make10': return item.question.replace(/⭐+/gu, '這些星星').replace(/🍎+/gu, '這些蘋果');
  }
}
const emptyProgress = (): LessonProgress => ({ attempts: 0, correct: 0, streak: 0, recent: [] });
/** Counts encode shuffled bags in the existing JSON history, avoiding process-local queues. */
function balancedPick<T>(items: readonly T[], key: (item: T) => string, run: RunState): T {
  const least = Math.min(...items.map(item => run.history[`pool:${key(item)}`]?.attempts ?? 0));
  const available = items.filter(item => (run.history[`pool:${key(item)}`]?.attempts ?? 0) === least);
  const selected = available[randomInt(run.rng.cast, available.length)]!;
  const progress = structuredClone(run.history[`pool:${key(selected)}`] ?? emptyProgress());
  run.history[`pool:${key(selected)}`] = progress; progress.attempts++;
  return selected;
}
export function createPrompt(run: RunState, card: CardInstance): CastPrompt {
  const cast = CARDS[card.cardId].cast;
  const rng = run.rng.cast;
  const id = `cast-${run.step}-${run.combat!.nextUid++}`;
  const base = { id, cardUid: card.uid, hintUsed: false, retry: false };
  if (cast.kind === 'math') {
    const item = drawMath(card.cardId, rng, run.preferences, run.history);
    const answer = [typeof item.answer === 'number' ? mathChoice(item.answer) : item.answer];
    return { ...base, kind: 'math', contentId: item.id, mode: 'recognize', family: item.family, tier: item.tier,
      question: item.question, speechText: mathSpeech(item), audioId: null, answer,
      correction: `答案是 ${{ '>': '大於', '<': '小於', '=': '等於' }[String(item.answer)] ?? answer[0]!.trim()}`, operands: [...item.operands], choices: mathChoices(item, rng) };
  }
  let words = eligibleWords(cast.symbol);
  const recent = run.history[lessonKey(card.cardId)]?.recent ?? [];
  const struggling = run.preferences.adaptive && recent.slice(-5).filter(x => !x).length >= 2;
  if (struggling) {
    const easier = words.filter(w => [...w.spell].length <= 3);
    if (easier.length >= 2) words = easier;
  }
  const spells = [...new Set(words.map(w => w.spell))];
  const spell = balancedPick(spells, s => `spell:${cast.symbol}:${s}`, run);
  const word = balancedPick(words.filter(w => w.spell === spell), w => `word:${w.id}`, run);
  const weights = { ...run.preferences.modeWeights };
  if (struggling) { weights.listen *= 0.65; weights.listenHard *= 0.25; }
  const roll = random(rng) * (weights.recognize + weights.listen + weights.listenHard);
  const mode: CastMode = roll < weights.recognize ? 'recognize' : roll < weights.recognize + weights.listen ? 'listen' : 'listenHard';
  const answer = [...word.spell];
  return { ...base, kind: 'zhuyin', contentId: word.id, mode, symbol: cast.symbol, word: word.word,
    emoji: word.emoji, spell: word.spell, question: word.word, speechText: word.word, audioId: word.audioId,
    answer, correction: `一起念：${word.spell}`, tokens: tokenBank(answer, run.preferences.distractorCount, rng) };
}
function updateProgress(run: RunState, key: string, correct: boolean): LessonProgress {
  const progress = structuredClone(run.history[key] ?? emptyProgress());
  run.history[key] = progress; progress.attempts++; progress.correct += Number(correct);
  progress.streak = correct ? progress.streak + 1 : 0;
  progress.recent = [...progress.recent, correct].slice(-8);
  return progress;
}
export function recordAnswer(run: RunState, prompt: CastPrompt, correct: boolean): void {
  const key = prompt.kind === 'zhuyin' ? `zhuyin:${prompt.symbol}` : `math:${prompt.family}@${prompt.tier}`;
  updateProgress(run, key, correct);
  if (prompt.kind !== 'math' || !run.preferences.adaptive) return;
  const progress = updateProgress(run, `math:${prompt.family}`, correct);
  const lowered = `lowered:math:${prompt.family}`;
  if (!correct && progress.recent.slice(-5).filter(hit => !hit).length >= 2) {
    run.history[lowered] ??= emptyProgress();
  } else if (correct && progress.recent.slice(-8).filter(Boolean).length >= 6) delete run.history[lowered];
}
