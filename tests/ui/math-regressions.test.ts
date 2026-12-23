// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mountApp } from '../../src/ui/app';
import { createEngine } from '../../src/engine';
import { createFixture, createPromptFixture } from '../fixtures/game';
import type { Engine, GameState } from '../../src/types';

let dispose: (() => void) | undefined;
let spoken: string[];
beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '<div id="app"></div>';
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.stubGlobal('cancelAnimationFrame', () => {});
  spoken = [];
  vi.stubGlobal('speechSynthesis', {
    getVoices: () => [{ localService: true, lang: 'zh-TW' }],
    cancel() {}, speak: (utterance: SpeechSynthesisUtterance) => spoken.push(utterance.text),
  });
  vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(public text: string) {} });
});
afterEach(() => { dispose?.(); dispose = undefined; vi.unstubAllGlobals(); });
const root = () => document.querySelector<HTMLElement>('#app')!;
const click = (text: string) => {
  const button = [...root().querySelectorAll('button')].find(node => (node.getAttribute('aria-label') ?? node.textContent)?.trim() === text);
  expect(button, text).toBeDefined(); button!.click();
};
const hidden = (correction: string) => {
  expect(root().textContent).not.toContain('一起看看答案');
  expect(root().textContent).not.toContain(correction);
  expect(root().querySelector('.correction')).toBeNull();
  expect(document.querySelector('[role=status]')!.textContent).not.toContain(correction);
};
function open() {
  const engine = createEngine();
  engine.dispatch({ type: 'start', hero: 'abacusFist', seed: 6 });
  engine.dispatch({ type: 'chooseNode', nodeId: 'slimePair' });
  dispose = mountApp(root(), engine);
  engine.dispatch({ type: 'playCard', cardUid: engine.getState().run.combat!.hand[0]!.uid });
  const prompt = engine.getState().run.prompt!;
  if (prompt.kind !== 'math') throw new Error('Expected math');
  return { engine, prompt, wrong: prompt.choices.find(choice => choice !== prompt.answer[0])!.trim() };
}

for (const audio of ['voice', 'muted', 'no voice'])
  it(`retry decline and use preserve answer secrecy (${audio})`, () => {
    if (audio === 'muted') localStorage.setItem('zhuyin-spire-slice-settings-v1', JSON.stringify({ sound: false }));
    if (audio === 'no voice') vi.stubGlobal('speechSynthesis', { getVoices: () => [], cancel() {} });
    const { engine, prompt, wrong } = open();
    click(wrong);
    hidden(prompt.correction);
    expect(document.activeElement?.getAttribute('aria-label')).toBe('再算一次');
    expect(document.querySelector('[role=status]')!.textContent).toBe('再數數看');
    if (audio === 'voice') expect(spoken.at(-1)).toBe('再數數看');
    expect(spoken).not.toContain(prompt.correction);
    const before = engine.exportSave();
    click('繼續');
    expect(engine.exportSave()).toEqual(before);
    expect(root().querySelector('.correction')!.textContent).toBe(prompt.correction);
    expect(root().textContent).toContain('一起看看答案');
    expect(root().querySelector('.retry')).toBeNull();
    expect(document.activeElement?.textContent).toBe('繼續');
    expect(document.querySelector('[role=status]')!.textContent).toBe(prompt.correction);
    if (audio === 'voice') expect(spoken.at(-1)).toBe(prompt.correction);
    else expect(root().querySelector('.notice')!.textContent).toBe(`請大人讀給我聽：${prompt.correction}`);
    click('繼續');
    expect(root().querySelector('[role=dialog]')).toBeNull();
    dispose!();

    const next = open();
    click(next.wrong); hidden(next.prompt.correction);
    click('再算一次');
    expect(next.engine.getState().run.prompt).toMatchObject({ id: next.prompt.id, retry: true });
    hidden(next.prompt.correction);
    click(next.wrong);
    expect(next.engine.getState().run.castResult!.retryAvailable).toBe(false);
    expect(root().querySelector('.correction')!.textContent).toBe(next.prompt.correction);
    expect(root().textContent).toContain('一起看看答案');
    expect(document.querySelector('[role=status]')!.textContent).toBe(next.prompt.correction);
    if (audio === 'voice') expect(spoken.at(-1)).toBe(next.prompt.correction);
    else expect(root().querySelector('.notice')!.textContent).toBe(`請大人讀給我聽：${next.prompt.correction}`);
  });

function mountSnapshot(state: GameState) {
  const engine = { getState: () => state, subscribe: () => () => {}, dispose() {} } as unknown as Engine;
  dispose = mountApp(root(), engine);
}
it('a restored retry offer starts hidden, even after the previous mount revealed it', () => {
  const { engine, wrong, prompt } = open();
  click(wrong);
  const snapshot = structuredClone(engine.getState());
  click('繼續');
  dispose!();
  mountSnapshot(snapshot);
  hidden(prompt.correction);
  expect(spoken.at(-1)).toBe('再數數看');
  expect(document.querySelector('[role=status]')!.textContent).toBe('再數數看');
  expect(document.activeElement?.getAttribute('aria-label')).toBe('再算一次');
});
it('groups only 11–20 identical leading icons and preserves the exact question and label', () => {
  for (const question of ['⭐'.repeat(11) + ' 有幾個？', '🍎'.repeat(15) + ' 有幾個？', '⭐️'.repeat(20) + ' 有幾個？', '⭐'.repeat(8) + ' 有幾個？', '⭐'.repeat(21) + ' 有幾個？', '⭐⭐🍎🍎 有幾個？', '5 + 3 = ？']) {
    const state = createFixture('fight', 'abacusFist');
    state.run.prompt = { ...createPromptFixture('abacusFist'), question };
    mountSnapshot(state);
    const rendered = root().querySelector('.question')!;
    expect(rendered.textContent).toBe(question);
    const grouped = question.startsWith('🍎') || question.startsWith('⭐️') || question === '⭐'.repeat(11) + ' 有幾個？';
    if (grouped) {
      expect(rendered.getAttribute('aria-label')).toBe(question);
      expect(rendered.querySelectorAll('.count-icon')).toHaveLength(question.startsWith('🍎') ? 15 : question.startsWith('⭐️') ? 20 : 11);
      expect(rendered.querySelector('.count-text')!.textContent).toBe(' 有幾個？');
    } else expect(rendered.querySelector('.count-icons')).toBeNull();
    dispose!(); dispose = undefined;
  }
});
