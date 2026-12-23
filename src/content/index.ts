import words from './words.json';
import math from './math.json';
import audio from './audio.json';
import type { MathItem, WordPrompt } from '../types';
export { CARDS, HEROES, CARD_POOLS } from './cards';
export { ENEMIES, ENCOUNTERS, MAP, RELICS, RULES } from './world';
export { COPY, STICKER_ORDER, STICKER_PRAISE, CONFUSABLE_PAIRS, DEFAULT_PREFERENCES } from './copy';
// JSON is reused content; the boundary assertions are covered by the foundation gates.
export const WORDS = words as readonly WordPrompt[];
export const MATH_ITEMS = math as readonly MathItem[];
export interface AudioEntry { file: string; text: string; kind: 'teacher' | 'sfx' }
export const AUDIO: Readonly<Record<string, AudioEntry>> = audio as Record<string, AudioEntry>;
