import { CARDS, ENCOUNTERS, ENEMIES, RELICS, RULES } from '../content';
import { shuffled } from '../platform/rng';
import type { CardDef, CombatState, EnemyId, EnemyState, GameEvent, Intent, NodeId, RunState } from '../types';

function spawn(combat: CombatState, enemyId: EnemyId, summoned = false): EnemyState {
  const def = ENEMIES[enemyId];
  const intent = structuredClone(def.pattern[0]!);
  return { uid: `e${combat.nextUid++}`, enemyId, hp: def.maxHp, maxHp: def.maxHp, block: 0,
    vulnerable: 0, strength: 0, phase: 0, patternIndex: 0, intent,
    nextIntent: structuredClone(def.pattern[1 % def.pattern.length]!),
    totalDamage: intentDamage(intent), summonedThisTurn: summoned };
}
export const intentDamage = (intent: Intent): number => intent.kind === 'block' ? 0 : intent.value * (intent.hits ?? 1);
export function drawCards(run: RunState, count: number): void {
  const c = run.combat!;
  for (let i = 0; i < count && c.hand.length < RULES.maxHandSize; i++) {
    if (!c.drawPile.length) { c.drawPile = shuffled(run.rng.combat, c.discardPile); c.discardPile = []; }
    const card = c.drawPile.pop();
    if (!card) break;
    c.hand.push(card);
  }
}
export function enterFight(run: RunState, nodeId: NodeId): void {
  const encounter = ENCOUNTERS[nodeId];
  if (!encounter) throw new Error('Missing encounter');
  run.phase = 'fight'; run.encounter = nodeId; run.prompt = null; run.castResult = null; run.reward = null; run.restartedFight = false;
  const c: CombatState = { turn: 1, energy: RULES.energy, maxEnergy: RULES.energy, block: 0,
    hand: [], drawPile: [], discardPile: [], exhaustPile: [], enemies: [], targetUid: null,
    pendingCardUid: null, firstAttackUsed: false, mathRetryUsed: false, stars: 0, constellations: 0, nextUid: 1 };
  c.drawPile = shuffled(run.rng.combat, run.deck.map(cardId => ({ cardId, uid: `c${c.nextUid++}` })));
  c.enemies = encounter.enemies.map(id => spawn(c, id));
  c.targetUid = c.enemies[0]!.uid;
  run.combat = c;
  drawCards(run, RULES.drawPerTurn);
}
export function livingTarget(c: CombatState, preferred = c.targetUid): EnemyState | undefined {
  return c.enemies.find(e => e.uid === preferred && e.hp > 0) ?? c.enemies.find(e => e.hp > 0);
}
export function refreshTargets(c: CombatState): void {
  if (c.enemies.some(e => e.uid === c.targetUid && e.hp > 0)) return;
  const start = c.enemies.findIndex(e => e.uid === c.targetUid);
  for (let offset = 1; offset <= c.enemies.length; offset++) {
    const enemy = c.enemies[(Math.max(-1, start) + offset) % c.enemies.length]!;
    if (enemy.hp > 0) { c.targetUid = enemy.uid; return; }
  }
  c.targetUid = null;
}
/** Current intent is a promise: crossing half HP updates only its preview. */
export function refreshPreview(enemy: EnemyState): void {
  const def = ENEMIES[enemy.enemyId];
  const phase = def.phases[0];
  const pattern = enemy.phase === 2 && phase ? phase.pattern : def.pattern;
  enemy.nextIntent = structuredClone(phase && enemy.phase === 0 && enemy.hp > 0 && enemy.hp <= phase.belowHp
    ? phase.enter : enemy.phase === 1 && phase ? phase.pattern[0]! : pattern[(enemy.patternIndex + 1) % pattern.length]!);
  enemy.totalDamage = intentDamage(enemy.intent);
}
function hit(run: RunState, enemy: EnemyState | undefined, amount: number, direct: boolean, events: GameEvent[]): void {
  if (!enemy || enemy.hp === 0) return;
  const c = run.combat!;
  let damage = amount;
  if (!direct) {
    if (!c.firstAttackUsed) {
      damage += run.relics.reduce((sum, id) => sum + RELICS[id].firstAttackBonus, 0);
      c.firstAttackUsed = true;
    }
    damage = Math.floor(damage * (enemy.vulnerable > 0 ? RULES.vulnerableMultiplier : 1));
    const absorbed = Math.min(enemy.block, damage);
    enemy.block -= absorbed; damage -= absorbed;
  }
  const dealt = Math.min(enemy.hp, damage);
  enemy.hp -= dealt;
  events.push({ type: 'damage', targetUid: enemy.uid, amount: dealt });
  refreshPreview(enemy);
}
export function addStars(run: RunState, amount: number, preferred: string | null, events: GameEvent[]): void {
  if (run.hero !== 'abacusFist') return;
  const c = run.combat!;
  c.stars += amount;
  while (c.stars >= RULES.starsPerConstellation) {
    c.stars -= RULES.starsPerConstellation;
    c.constellations = Math.min(RULES.maxConstellations, c.constellations + 1);
    const direct = run.relics.reduce((sum, id) => sum + RELICS[id].makeTenDirectDamage, 0);
    if (direct) hit(run, livingTarget(c, preferred), direct, true, events);
  }
}
export function applyCard(run: RunState, card: CardDef, events: GameEvent[]): void {
  const c = run.combat!;
  // Keep attack hits on the cast's original target, even after it leaves the row.
  const targetUid = c.targetUid;
  const target = c.enemies.find(e => e.uid === targetUid && e.hp > 0);
  for (const effect of card.effects) {
    switch (effect.kind) {
      case 'damage': for (let i = 0; i < (effect.hits ?? 1); i++) hit(run, target, effect.amount, false, events); break;
      case 'block': c.block += effect.amount; break;
      case 'vulnerable': if (target && target.hp > 0) target.vulnerable = Math.min(9, target.vulnerable + effect.amount); break;
      case 'draw': drawCards(run, effect.amount); break;
      case 'stars': addStars(run, effect.amount, targetUid, events); break;
      case 'fillStars': addStars(run, Math.min(effect.amount, RULES.starsPerConstellation - c.stars), targetUid, events); break;
      case 'spendConstellation':
        if (c.constellations > 0 && target) { c.constellations--; hit(run, target, effect.amount, false, events); }
        break;
    }
  }
  refreshTargets(c);
}
function advance(enemy: EnemyState): void {
  const phase = ENEMIES[enemy.enemyId].phases[0];
  if (phase && enemy.phase === 0 && enemy.hp <= phase.belowHp) {
    enemy.phase = 1; enemy.patternIndex = 0; enemy.intent = structuredClone(phase.enter);
  } else if (phase && enemy.phase === 1) {
    enemy.phase = 2; enemy.patternIndex = 0; enemy.intent = structuredClone(phase.pattern[0]!);
  } else {
    const pattern = phase && enemy.phase === 2 ? phase.pattern : ENEMIES[enemy.enemyId].pattern;
    enemy.patternIndex++; enemy.intent = structuredClone(pattern[enemy.patternIndex % pattern.length]!);
  }
  refreshPreview(enemy);
}
export function endCombatTurn(run: RunState, events: GameEvent[]): void {
  const c = run.combat!;
  c.discardPile.push(...c.hand); c.hand = [];
  const actors = c.enemies.filter(e => e.hp > 0);
  for (const enemy of actors) {
    const intent = enemy.intent;
    enemy.block = 0;
    if (intent.kind === 'block') {
      enemy.block = intent.value;
      // The guardian summons once, on the first summon step; dead slots stay occupied.
      if (intent.summon && enemy.phase === 2 && enemy.patternIndex === 1 && c.enemies.length < RULES.maxEnemies) {
        c.enemies.push(spawn(c, intent.summon, true));
      }
    } else {
      for (let i = 0; i < (intent.hits ?? 1) && run.hp > 0; i++) {
        const absorbed = Math.min(c.block, intent.value);
        c.block -= absorbed;
        const damage = Math.min(run.hp, intent.value - absorbed);
        run.hp -= damage;
        events.push({ type: 'damage', targetUid: 'hero', amount: damage });
      }
    }
    advance(enemy);
    if (!run.hp) return;
  }
  for (const enemy of c.enemies) { enemy.summonedThisTurn = false; enemy.vulnerable = Math.max(0, enemy.vulnerable - 1); }
  c.turn++; c.energy = c.maxEnergy; c.block = 0; c.firstAttackUsed = false;
  drawCards(run, RULES.drawPerTurn);
  refreshTargets(c);
}
/** Card leaves the hand before draw effects, and enters its pile after the effects. */
export function spendCard(run: RunState, uid: string): { uid: string; cardId: keyof typeof CARDS } {
  const c = run.combat!;
  const index = c.hand.findIndex(card => card.uid === uid);
  const card = c.hand.splice(index, 1)[0]!;
  c.energy -= CARDS[card.cardId].cost;
  return card;
}
