/** Public, DOM-free contract. Plain JSON only; no engine or UI imports. */
export type HeroId = 'echoMage' | 'abacusFist';
export type ZhuyinSymbol = 'ㄅ' | 'ㄆ' | 'ㄇ' | 'ㄊ' | 'ㄌ' | 'ㄍ' | 'ㄎ' | 'ㄏ';
export type CardId = 'bo' | 'mo' | 'po' | 'he' | 'ge' | 'ke' | 'te' | 'le'
  | 'ab_m001' | 'ab_m002' | 'ab_m003' | 'ab_m004' | 'ab_m005' | 'ab_m006' | 'ab_m009' | 'ab_m011';
export type EnemyId = 'slimeWeak' | 'bat' | 'rock' | 'boss1';
export type NodeId = 'slimePair' | 'swarmFodder' | 'tankFodder' | 'slimeTriple' | 'rest' | 'boss';
export type RelicId = 'tuningFork' | 'woodBeads';
export type Phase = 'title' | 'map' | 'fight' | 'reward' | 'rest' | 'end';
export type CastMode = 'recognize' | 'listen' | 'listenHard';
export type MathFamily = 'add10' | 'make10' | 'count' | 'add20' | 'compare';
export type Tier = 1 | 2;
export type Theme = 'light' | 'dark';
export interface Settings { theme: Theme | 'system'; pencil: boolean; sound: boolean }
export interface CastPreferences {
  modeWeights: Record<CastMode, number>;
  adaptive: boolean;
  mathFloor: Tier;
  mathCeiling: Tier;
  distractorCount: number;
}
export interface LessonProgress { attempts: number; correct: number; streak: number; recent: boolean[] }
export interface Effect {
  kind: 'damage' | 'block' | 'vulnerable' | 'draw' | 'stars' | 'fillStars' | 'spendConstellation';
  amount: number;
  hits?: number;
}
export interface CardDef {
  id: CardId; hero: HeroId; name: string; glyph: string;
  type: 'attack' | 'block' | 'skill'; cost: number;
  rarity: 'basic' | 'common'; target: 'enemy' | 'self';
  description: string; teacherLine: string; basicAttack: boolean; exhaust: boolean;
  effects: readonly Effect[];
  cast: { kind: 'zhuyin'; symbol: ZhuyinSymbol } | { kind: 'math'; family: MathFamily; tier: Tier };
}
export interface HeroDef {
  id: HeroId; name: string; className: string; description: string;
  maxHp: number; starterDeck: readonly CardId[]; relic: RelicId;
}
export interface Intent {
  kind: 'attack' | 'heavy' | 'multi' | 'block';
  /** Per-hit damage or block. UI shows totalDamage, never multiplication. */
  value: number; hits?: number; summon?: EnemyId;
}
export interface EnemyDef {
  id: EnemyId; name: string; maxHp: number;
  role: 'fodder' | 'swarm' | 'tank' | 'boss';
  behavior: string; pattern: readonly Intent[];
  phases: readonly { belowHp: number; enter: Intent; pattern: readonly Intent[] }[];
}
export interface EncounterDef { id: NodeId; name: string; enemies: readonly EnemyId[] }
export interface MapNode { id: NodeId; step: number; kind: 'fight' | 'rest' | 'boss'; name: string }
export type NodeStatus = 'done' | 'current' | 'next' | 'locked' | 'untaken';
export interface RelicDef { id: RelicId; name: string; description: string; firstAttackBonus: number; makeTenDirectDamage: number }
export interface WordPrompt {
  id: string; symbol: ZhuyinSymbol; word: string; emoji: string;
  spell: string; packs: readonly string[]; vocabulary: 'core' | 'broad'; audioId: string | null;
}
export interface MathItem {
  id: string; family: MathFamily; tier: Tier; question: string; answer: number | '>' | '<' | '=';
  operands: readonly number[]; op: 'add' | 'sub' | 'count' | 'make10' | 'compare';
  /** Same arithmetic with another picture/text is a separate variant. */
  key: string; choices?: readonly string[];
}
interface PromptBase {
  id: string; contentId: string; cardUid: string; mode: CastMode;
  question: string; speechText: string; audioId: string | null;
  answer: readonly string[]; correction: string; hintUsed: boolean; retry: boolean;
}
export type CastPrompt = (PromptBase & {
  kind: 'zhuyin'; symbol: ZhuyinSymbol; word: string; emoji: string;
  spell: string; tokens: readonly string[];
}) | (PromptBase & {
  kind: 'math'; family: MathFamily; tier: Tier; operands: readonly number[];
  choices: readonly string[];
});
export interface CastResult {
  promptId: string; correct: boolean; answer: readonly string[];
  correction: string; retryAvailable: boolean;
}
export interface CardInstance { uid: string; cardId: CardId }
export interface EnemyState {
  uid: string; enemyId: EnemyId; hp: number; maxHp: number; block: number;
  vulnerable: number; strength: number; patternIndex: number; phase: number;
  intent: Intent; nextIntent: Intent; totalDamage: number; summonedThisTurn: boolean;
}
export interface CombatState {
  turn: number; energy: number; maxEnergy: number; block: number;
  hand: CardInstance[]; drawPile: CardInstance[]; discardPile: CardInstance[]; exhaustPile: CardInstance[];
  enemies: EnemyState[]; targetUid: string | null;
  pendingCardUid: string | null; firstAttackUsed: boolean; mathRetryUsed: boolean;
  stars: number; constellations: number; nextUid: number;
}
export interface RewardState { cards: CardId[]; boss: boolean }
export interface RngState { algorithm: 'mulberry32-v1'; value: number; draws: number }
export interface RunState {
  schemaVersion: 1; seed: number; hero: HeroId; phase: Phase; step: number;
  hp: number; maxHp: number; deck: CardId[]; relics: RelicId[];
  rng: { combat: RngState; reward: RngState; cast: RngState };
  preferences: CastPreferences; history: Record<string, LessonProgress>;
  encounter: NodeId | null; branchTaken: NodeId | null;
  combat: CombatState | null; prompt: CastPrompt | null; castResult: CastResult | null;
  reward: RewardState | null; keepsake: CardId | null; ending: 'win' | 'faint' | null;
  stickers: string[]; correctCount: number; wrongCount: number; restartedFight: boolean;
}
/** Snapshot is PRE-entry map state, without recursive checkpoint data. */
export interface FightCheckpoint { state: RunState; nodeId: NodeId }
export interface GameState { run: RunState; fightCheckpoint: FightCheckpoint | null }
export interface SaveData { format: 'zhuyin-spire-slice'; version: 1; game: GameState }
export type Command =
  | { type: 'start'; hero: HeroId; seed: number; preferences?: CastPreferences }
  | { type: 'chooseNode'; nodeId: NodeId }
  | { type: 'selectTarget'; enemyUid: string }
  | { type: 'playCard'; cardUid: string; targetUid?: string }
  | { type: 'answerCast'; tokens: readonly string[] }
  | { type: 'hint' } | { type: 'cancelCast' } | { type: 'retryMath' }
  | { type: 'dismissCastResult' } | { type: 'endTurn' }
  | { type: 'chooseReward'; cardId: CardId | null }
  | { type: 'rest' } | { type: 'returnToTitle' };
export type GameEvent =
  | { type: 'screenChanged'; phase: Phase }
  | { type: 'castOpened'; promptId: string }
  | { type: 'castResolved'; result: CastResult }
  | { type: 'damage'; targetUid: string; amount: number }
  | { type: 'heal'; amount: number }
  | { type: 'audio'; audioId: string }
  | { type: 'fightRestarted' }
  | { type: 'invalidCommand'; reason: string };
export interface Transition { state: GameState; events: readonly GameEvent[] }
export interface EngineOptions { seed?: number; hero?: HeroId; save?: SaveData; preferences?: CastPreferences }
/** Engine owns state. Consumers must treat returned objects as read-only. */
export interface Engine {
  getState(): GameState;
  dispatch(command: Command): Transition;
  subscribe(listener: (transition: Transition) => void): () => void;
  exportSave(): SaveData;
  dispose(): void;
}
export type EngineFactory = (options?: EngineOptions) => Engine;
