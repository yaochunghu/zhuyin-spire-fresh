import type { EncounterDef, EnemyDef, EnemyId, MapNode, NodeId, RelicDef, RelicId } from '../types';
export const ENEMIES: Readonly<Record<EnemyId, EnemyDef>> = {
  slimeWeak: { id: 'slimeWeak', name: '軟軟史萊姆', maxHp: 10, role: 'fodder', behavior: '小血量、輕攻擊；雙怪時先清它',
    pattern: [{ kind: 'attack', value: 3 }, { kind: 'attack', value: 3 }, { kind: 'multi', value: 2, hits: 2 }], phases: [] },
  bat: { id: 'bat', name: '小蝙蝠', maxHp: 12, role: 'swarm', behavior: '連擊很多下，先看總共打幾點',
    pattern: [{ kind: 'multi', value: 2, hits: 2 }, { kind: 'multi', value: 2, hits: 3 }, { kind: 'attack', value: 4 }, { kind: 'multi', value: 2, hits: 2 }], phases: [] },
  rock: { id: 'rock', name: '小石怪', maxHp: 17, role: 'tank', behavior: '先盾再打；要打穿護盾',
    pattern: [{ kind: 'block', value: 7 }, { kind: 'attack', value: 4 }, { kind: 'block', value: 6 }, { kind: 'attack', value: 5 }], phases: [] },
  boss1: { id: 'boss1', name: '塔守護獸', maxHp: 42, role: 'boss', behavior: '血量過半後先舉盾，下一手重擊，再叫史萊姆',
    pattern: [{ kind: 'attack', value: 6 }, { kind: 'block', value: 8 }, { kind: 'multi', value: 3, hits: 2 }],
    phases: [{ belowHp: 21, enter: { kind: 'block', value: 8 }, pattern: [
      { kind: 'heavy', value: 10 }, { kind: 'block', value: 6, summon: 'slimeWeak' }, { kind: 'multi', value: 2, hits: 3 }, { kind: 'attack', value: 7 },
    ] }] },
};
export const ENCOUNTERS: Readonly<Partial<Record<NodeId, EncounterDef>>> = {
  slimePair: { id: 'slimePair', name: '史萊姆雙人組', enemies: ['slimeWeak', 'slimeWeak'] },
  swarmFodder: { id: 'swarmFodder', name: '蝠與黏液', enemies: ['bat', 'slimeWeak'] },
  tankFodder: { id: 'tankFodder', name: '石怪小隊', enemies: ['rock', 'slimeWeak'] },
  slimeTriple: { id: 'slimeTriple', name: '史萊姆小隊', enemies: ['slimeWeak', 'slimeWeak', 'slimeWeak'] },
  boss: { id: 'boss', name: '塔守護獸', enemies: ['boss1'] },
};
export const MAP: readonly MapNode[] = [
  { id: 'slimePair', name: '史萊姆雙人組', step: 0, kind: 'fight' },
  { id: 'swarmFodder', name: '蝠與黏液', step: 1, kind: 'fight' },
  { id: 'tankFodder', name: '石怪小隊', step: 1, kind: 'fight' },
  { id: 'slimeTriple', name: '史萊姆小隊', step: 2, kind: 'fight' },
  { id: 'rest', name: '營火', step: 3, kind: 'rest' },
  { id: 'boss', name: '塔守護獸', step: 4, kind: 'boss' },
];
export const RELICS: Readonly<Record<RelicId, RelicDef>> = {
  tuningFork: { id: 'tuningFork', name: '初心音叉', description: '每回合第一次攻擊命中時，追加一點傷害。', firstAttackBonus: 1, makeTenDirectDamage: 0 },
  woodBeads: { id: 'woodBeads', name: '小星盤', description: '每次湊十時，對這張牌的目標直接打兩點。', firstAttackBonus: 0, makeTenDirectDamage: 2 },
};
export const RULES = { energy: 3, drawPerTurn: 5, restHealFraction: 0.4, vulnerableMultiplier: 1.5,
  maxEnemies: 3, maxHandSize: 10, maxConstellations: 9, starsPerConstellation: 10, maxStars: 9, rewardSize: 3, maxUnseenRewards: 1 } as const;
