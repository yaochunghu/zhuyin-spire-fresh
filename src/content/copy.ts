export const COPY = {
  title: '注音之塔', start: '開始爬塔', continue: '繼續爬塔', again: '再玩一次',
  win: '好棒！', faint: '休息一下', stickers: '今天的音', praise: '你認得了 ',
  noStickers: '下次再一起認注音', adult: '給大人看', rest: '休息', restAction: '回復生命',
  untaken: '沒走', done: '走過了', current: '在這裡', next: '往這裡走', locked: '還沒到',
  endTurn: '結束回合', energy: '能量', hp: '生命', block: '護盾', vulnerable: '易傷',
  stars: '星星', constellations: '星座', retry: '再算一次', skipReward: '先不要',
  reward: '選一張牌', listen: '聽老師說', replay: '再聽一次', submit: '出招', cancel: '先不要',
  hint: '提示', correct: '拼對了！', mathCorrect: '算對了！', wrong: '一起看看答案',
  answer: '答案是', back: '返回', close: '關閉', settings: '設定',
  theme: '外觀', system: '跟隨裝置', light: '淺色', dark: '深色', pencil: '鉛筆線', sound: '聲音', on: '開', off: '關',
  reset: '清除這次記錄', readAloud: '請大人讀給我聽：',
  fightRestarted: '這場重新開始，一起再試試。',
  foundation: '塔門準備好了。',
} as const;
export const STICKER_ORDER = ['ㄅ', 'ㄆ', 'ㄇ', 'ㄊ', 'ㄌ', 'ㄍ', 'ㄎ', 'ㄏ'] as const;
export const STICKER_PRAISE = {
  ㄅ: '你認得了 ㄅ', ㄆ: '你認得了 ㄆ', ㄇ: '你認得了 ㄇ', ㄊ: '你認得了 ㄊ',
  ㄌ: '你認得了 ㄌ', ㄍ: '你認得了 ㄍ', ㄎ: '你認得了 ㄎ', ㄏ: '你認得了 ㄏ',
} as const;
export const CONFUSABLE_PAIRS = ['ㄅㄆ', 'ㄉㄊ', 'ㄍㄎ', 'ㄋㄌ', 'ㄓㄗ', 'ㄔㄘ', 'ㄕㄙ', 'ㄣㄥ', 'ㄢㄤ', 'ㄛㄜ', 'ㄟㄝ', 'ㄧㄩ', 'ˊˇ'] as const;
export const DEFAULT_PREFERENCES = {
  modeWeights: { recognize: 70, listen: 25, listenHard: 5 }, adaptive: true,
  mathFloor: 1, mathCeiling: 2, distractorCount: 4,
} as const;
