/** Synthetic policies are deliberately separate from game RNG and production entry points. */
import { CARDS, CONFUSABLE_PAIRS, ENEMIES, MAP } from '../content';
import { createRng, random, randomInt } from '../platform/rng';
import { decodeSave, encodeSave } from '../platform/save';
import type { CardDef, CastPrompt, Command, Engine, HeroId, RngState } from '../types';
import { createEngine } from './index';

export const PERSONAS = {
  steady: { zh: 0.8, t1: 0.92, t2: 0.85, retry: 0.55, hint: 0.06, stop: 0.12 },
  struggling: { zh: 0.7, t1: 0.6, t2: 0.6, retry: 0.4, hint: 0.2, stop: 0.22 },
  confusable: { zh: 0.8, t1: 0.92, t2: 0.85, retry: 0.55, hint: 0.06, stop: 0.12 },
  mistap: { zh: 0.8, t1: 0.92, t2: 0.85, retry: 0.55, hint: 0.06, stop: 0.12 },
  fast: { zh: 0.9, t1: 0.97, t2: 0.97, retry: 0.8, hint: 0.02, stop: 0.05 },
} as const;
export type Persona = keyof typeof PERSONAS;
const assert = (condition: unknown, message: string): void => { if (!condition) throw new Error(message); };
function command(engine: Engine, action: Command): void {
  const result = engine.dispatch(action);
  const invalid = result.events.find(e => e.type === 'invalidCommand');
  assert(!invalid, `Simulation command ${action.type}: ${JSON.stringify(invalid)}`);
}
function invariants(engine: Engine): void {
  const run = engine.getState().run, c = run.combat;
  assert(run.hp >= 0 && run.hp <= run.maxHp, 'HP invariant');
  if (run.phase === 'fight') assert(c, 'Missing combat');
  if (!c) return;
  assert(c.energy >= 0 && c.energy <= c.maxEnergy && c.block >= 0, 'Energy/block invariant');
  assert(c.stars >= 0 && c.stars <= 9 && c.constellations >= 0 && c.constellations <= 9, 'Ten-frame invariant');
  assert(c.hand.length <= 10 && c.enemies.length <= 3, 'Board bounds invariant');
  const cards = [...c.hand, ...c.drawPile, ...c.discardPile, ...c.exhaustPile];
  assert(cards.length === run.deck.length && new Set(cards.map(card => card.uid)).size === cards.length, 'Card conservation invariant');
  if (run.prompt && !run.castResult) {
    assert(c.pendingCardUid === run.prompt.cardUid && !c.hand.some(card => card.uid === c.pendingCardUid)
      && c.discardPile.some(card => card.uid === c.pendingCardUid), 'Prompt card must already be spent');
  }
  assert(c.enemies.every(e => e.hp >= 0 && e.hp <= e.maxHp && e.block >= 0 && e.totalDamage === (e.intent.kind === 'block' ? 0 : e.intent.value * (e.intent.hits ?? 1))), 'Enemy invariant');
}
function score(card: CardDef): number {
  return card.effects.reduce((sum, effect) => sum + effect.amount * (effect.hits ?? 1) *
    (effect.kind === 'damage' ? 1.4 : effect.kind === 'vulnerable' ? 2 : effect.kind === 'draw' ? 2.5 : effect.kind === 'stars' ? 0.5 : 0.6), 0) / Math.max(1, card.cost);
}
function wrongTokens(engine: Engine, persona: Persona, rng: RngState): string[] {
  const p = engine.getState().run.prompt!;
  if (p.kind === 'math') return [p.choices.filter(choice => choice !== p.answer[0])[randomInt(rng, 2)]!];
  const answer = [...p.answer];
  if (persona === 'confusable') {
    for (let i = 0; i < answer.length; i++) {
      const partner = CONFUSABLE_PAIRS.flatMap(pair => pair.includes(answer[i]!) ? [...pair] : [])
        .find(token => token !== answer[i] && p.tokens.includes(token));
      if (partner) { answer[i] = partner; return answer; }
    }
  }
  if (persona === 'mistap' && answer.length > 1) return answer.slice(0, -1);
  const tone = answer.findIndex(s => 'ˊˇˋ˙'.includes(s));
  if (tone >= 0) answer[tone] = answer[tone] === 'ˊ' ? 'ˇ' : 'ˊ';
  else answer.push('ˋ');
  return answer;
}
function probability(prompt: CastPrompt, persona: Persona): number {
  const policy = PERSONAS[persona];
  const nominal = prompt.retry ? policy.retry : prompt.kind === 'zhuyin' ? policy.zh : prompt.tier === 1 ? policy.t1 : policy.t2;
  const adjustment = prompt.retry ? 0 : prompt.kind === 'zhuyin'
    ? ({ ㄅ: 0.02, ㄇ: 0.02, ㄆ: -0.04, ㄊ: -0.04, ㄌ: -0.03, ㄍ: 0, ㄎ: 0, ㄏ: 0 })[prompt.symbol]
    : ({ count: 0.04, make10: 0.03, compare: 0.03, add10: 0.02, add20: 0 })[prompt.family];
  return Math.max(0.05, Math.min(0.98, nominal + adjustment));
}
function responseTime(persona: Persona, rng: RngState): number {
  const weights = persona === 'fast' ? [0.62, 0.3, 0.07, 0.01] : persona === 'struggling' ? [0.08, 0.28, 0.4, 0.24] : [0.18, 0.52, 0.24, 0.06];
  const ranges = [[800, 4999], [5000, 14999], [15000, 29999], [30000, 90000]] as const;
  let roll = random(rng), index = 0;
  while (index < 3 && roll >= weights[index]!) roll -= weights[index++]!;
  const [lo, hi] = ranges[index]!;
  return lo + randomInt(rng, hi - lo + 1);
}
export function simulateRun(seed: number, hero: HeroId, persona: Persona, resume = false, onSnapshot?: (snapshot: string) => void) {
  let engine = createEngine({ seed, hero });
  const policy = PERSONAS[persona], rng = createRng(seed ^ 0x53a9c1e7), timeRng = createRng(seed ^ 0x1f93279a);
  command(engine, { type: 'start', seed, hero });
  let commands = 0, casts = 0, turns = 0, fights = 0, rests = 0, rewards = 0, branch = '', streak = 0, maxWrongStreak = 0;
  let lastTurn = 0, playedThisTurn = 0, responseMs = 0;
  const checkpoints = new Set<string>();
  const record = () => onSnapshot?.(JSON.stringify(engine.getState()));
  while (engine.getState().run.phase !== 'end' && commands++ < 2500) {
    invariants(engine); record();
    const run = engine.getState().run;
    if (['map', 'reward', 'rest'].includes(run.phase)) {
      const key = `${run.phase}:${run.step}`;
      if (resume && !checkpoints.has(key)) {
        const saved = decodeSave(encodeSave(engine.getState()));
        assert(saved, 'Stable checkpoint failed validation');
        engine.dispose(); engine = createEngine({ save: saved! });
        assert(JSON.stringify(engine.getState().run) === JSON.stringify(run), 'Stable checkpoint changed');
      }
      checkpoints.add(key);
    }
    if (run.phase === 'map') {
      const choices = MAP.filter(n => n.step === run.step);
      const node = choices[randomInt(rng, choices.length)]!;
      command(engine, { type: 'chooseNode', nodeId: node.id });
      if (node.kind !== 'rest') fights++;
      if (choices.length > 1) branch = node.id;
      lastTurn = 0; playedThisTurn = 0;
    } else if (run.phase === 'rest') {
      command(engine, { type: 'rest' }); rests++;
    } else if (run.phase === 'reward') {
      const sorted = [...run.reward!.cards].sort((a, b) => score(CARDS[b]) - score(CARDS[a]));
      command(engine, { type: 'chooseReward', cardId: random(rng) < 0.06 ? null : sorted[0]! }); rewards++;
    } else if (run.phase === 'fight') {
      const c = run.combat!;
      if (c.turn !== lastTurn) { turns++; playedThisTurn = 0; lastTurn = c.turn; }
      if (run.castResult) {
        if (run.castResult.retryAvailable) command(engine, { type: 'retryMath' });
        else command(engine, { type: 'dismissCastResult' });
      } else if (run.prompt) {
        let prompt = run.prompt;
        let correct = random(rng) < probability(prompt, persona);
        if (!correct && !prompt.retry && !run.history[`hint:${run.step}`] && random(rng) < policy.hint) {
          command(engine, { type: 'hint' }); prompt = engine.getState().run.prompt!; correct = true;
        }
        if (persona === 'confusable' && prompt.kind === 'zhuyin' && correct && !prompt.hintUsed && !prompt.retry && random(rng) < 0.25) {
          const bank = prompt.tokens;
          if (prompt.answer.some(token => CONFUSABLE_PAIRS.some(pair => pair.includes(token) && [...pair].some(other => other !== token && bank.includes(other))))) correct = false;
        }
        // The reference's extra mistaps use the 注音 keyboard (or a numeric pad).
        // Slice math is single-choice, so that extra error does not apply.
        if (persona === 'mistap' && random(rng) < 0.08 && prompt.kind === 'zhuyin') correct = false;
        responseMs += responseTime(persona, timeRng);
        command(engine, { type: 'answerCast', tokens: correct ? prompt.answer : wrongTokens(engine, persona, rng) });
        casts++; streak = correct ? 0 : streak + 1; maxWrongStreak = Math.max(maxWrongStreak, streak);
      } else {
        const affordable = c.hand.filter(card => CARDS[card.cardId].cost <= c.energy);
        if (!affordable.length || (playedThisTurn > 0 && random(rng) < policy.stop)) {
          // Displayed totals must equal actual unblocked HP loss, including sequential multi-hits.
          const incoming = c.enemies.filter(e => e.hp > 0).reduce((sum, e) => sum + e.totalDamage, 0);
          const expectedHp = Math.max(0, run.hp - Math.max(0, incoming - c.block));
          command(engine, { type: 'endTurn' });
          assert(engine.getState().run.hp === expectedHp, 'Intent resolution mismatch');
        } else {
          const target = [...c.enemies].filter(e => e.hp > 0).sort((a, b) => a.hp + a.block - b.hp - b.block)[0]!;
          const incoming = c.enemies.filter(e => e.hp > 0).reduce((sum, e) => sum + e.totalDamage, 0);
          affordable.sort((a, b) => {
            const value = (id: typeof a.cardId) => score(CARDS[id]) +
              (CARDS[id].type === 'block' && incoming > c.block ? 3 : 0) +
              (CARDS[id].type === 'attack' && target.hp <= 5 ? 4 : 0);
            return value(b.cardId) - value(a.cardId);
          });
          command(engine, { type: 'playCard', cardUid: affordable[0]!.uid, targetUid: target.uid }); playedThisTurn++;
        }
      }
    } else throw new Error(`Unexpected phase ${run.phase}`);
  }
  invariants(engine); record();
  const final = engine.getState().run;
  assert(final.phase === 'end' && final.ending, `Softlock ${hero}/${persona}/${seed}`);
  if (final.ending === 'win') assert(fights === 4 && rests === 1 && rewards === 4 && final.step === 5, 'Winning run shape');
  engine.dispose();
  return { ending: final.ending, commands, casts, turns, responseMs, maxWrongStreak, branch, final: JSON.stringify(final) };
}
export function runSimulation(seeds = 200): string {
  for (const enemy of Object.values(ENEMIES)) {
    assert(enemy.pattern.some(i => i.kind !== 'block' && i.value > 0), 'Enemy has no damaging move');
    for (const phase of enemy.phases) assert(phase.pattern.some(i => i.kind !== 'block' && i.value > 0), 'Enemy phase cannot finish');
  }
  const rows: string[] = [`Synthetic simulation; ${seeds} seeds × 5 personas × both heroes.`,
    'Each run replays with JSON save/load at every stable checkpoint; complete state traces must agree.',
    'Minutes estimate cast response time only; synthetic results are not a balance acceptance band.',
    'hero\tpersona\tn\twin %\tmean turns\tmean casts\tmedian minutes\tmax wrong streak\tfork swarm/tank'];
  for (const hero of ['echoMage', 'abacusFist'] as const) for (const persona of Object.keys(PERSONAS) as Persona[]) {
    const results = Array.from({ length: seeds }, (_, seed) => {
      const snapshots: string[] = [];
      const original = simulateRun(seed, hero, persona, false, snapshot => snapshots.push(snapshot));
      let index = 0;
      const resumed = simulateRun(seed, hero, persona, true, snapshot => {
        assert(snapshots[index++] === snapshot, `Replay state mismatch ${hero}/${persona}/${seed} action ${index}`);
      });
      assert(index === snapshots.length && original.final === resumed.final, `Replay mismatch ${hero}/${persona}/${seed}`);
      return original;
    });
    const mean = (key: 'turns' | 'casts') => (results.reduce((sum, r) => sum + r[key], 0) / seeds).toFixed(1);
    const times = results.map(r => r.responseMs).sort((a, b) => a - b);
    const medianMinutes = ((times[Math.floor((seeds - 1) / 2)]! + times[Math.floor(seeds / 2)]!) / 120000).toFixed(2);
    rows.push(`${hero}\t${persona}\t${seeds}\t${(100 * results.filter(r => r.ending === 'win').length / seeds).toFixed(1)}\t${mean('turns')}\t${mean('casts')}\t${medianMinutes}\t${Math.max(...results.map(r => r.maxWrongStreak))}\t${results.filter(r => r.branch === 'swarmFodder').length}/${results.filter(r => r.branch === 'tankFodder').length}`);
  }
  return rows.join('\n');
}
