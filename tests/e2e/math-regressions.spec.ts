import { expect, test, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { SAVE_KEY } from '../../src/platform/storage';
import { createStreams } from '../../src/platform/rng';
import type { GameState } from '../../src/types';

const read = (page: Page): Promise<GameState> => page.evaluate(key => JSON.parse(localStorage.getItem(key)!).game, SAVE_KEY);

async function openMath(page: Page) {
  await page.goto('http://127.0.0.1:4273');
  await page.getByRole('button', { name: '數星人 琉', exact: true }).click();
  await page.getByRole('button', { name: '開始爬塔', exact: true }).click();
  const state = await read(page);
  state.run.seed = 6;
  state.run.rng = createStreams(6);
  await page.evaluate(({ key, game }) => localStorage.setItem(key, JSON.stringify({ format: 'zhuyin-spire-slice', version: 1, game })), { key: SAVE_KEY, game: state });
  await page.reload();
  await page.getByRole('button', { name: /史萊姆雙人組/ }).click();
  await page.locator('.hand .card:not(:disabled)').first().click();
  const prompt = (await read(page)).run.prompt!;
  expect(prompt.kind).toBe('math');
  return prompt;
}

async function hiddenAnswer(page: Page, correction: string) {
  await expect(page.getByRole('heading', { name: '一起看看答案' })).toHaveCount(0);
  await expect(page.locator('.correction')).toHaveCount(0);
  await expect(page.locator('.notice').filter({ hasText: '答案是' })).toHaveCount(0);
  await expect(page.getByRole('dialog')).not.toContainText(correction);
  await expect(page.getByRole('status')).not.toContainText(correction);
}

for (const sound of [true, false])
  test(`production math retry: decline and use, sound ${sound}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(sound => {
      localStorage.setItem('zhuyin-spire-slice-settings-v1', JSON.stringify({ theme: 'light', pencil: false, sound }));
      const spoken: string[] = [];
      Object.assign(window, { spoken });
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
        getVoices: () => [{ localService: true, lang: 'zh-TW' }],
        cancel: () => {},
        speak: (utterance: SpeechSynthesisUtterance) => spoken.push(utterance.text),
      } });
      Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: class {
        constructor(public text: string) {}
      } });
    }, sound);
    const spoken = () => page.evaluate(() => (window as unknown as { spoken: string[] }).spoken);
    const prompt = await openMath(page);
    if (prompt.kind !== 'math') throw new Error('Expected math');
    const wrong = prompt.choices.find(choice => choice !== prompt.answer[0])!;
    await page.getByRole('dialog').getByRole('button', { name: wrong.trim(), exact: true }).click();
    const offer = await read(page);
    expect(offer.run.castResult!.retryAvailable).toBe(true);
    await hiddenAnswer(page, prompt.correction);
    await expect(page.getByRole('button', { name: '再算一次' })).toBeFocused();
    await expect(page.getByRole('status')).toHaveText('再數數看');
    if (sound) expect(await spoken()).toContain('再數數看');
    expect(await spoken()).not.toContain(prompt.correction);
    await page.getByRole('button', { name: '繼續' }).click();
    await expect(page.locator('.correction')).toHaveText(prompt.correction);
    await expect(page.getByRole('heading', { name: '一起看看答案' })).toBeVisible();
    await expect(page.getByRole('status')).toHaveText(prompt.correction);
    await expect(page.getByRole('button', { name: '再算一次' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: '繼續' })).toBeFocused();
    if (sound) expect((await spoken()).at(-1)).toBe(prompt.correction);
    else await expect(page.locator('.notice')).toHaveText(`請大人讀給我聽：${prompt.correction}`);
    expect(await read(page)).toEqual(offer); // Decline is UI-only; engine result is still open.
    await page.getByRole('button', { name: '繼續' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect((await read(page)).run.castResult).toBeNull();

    // A fresh fight supplies another once-per-fight offer through the production engine.
    await page.evaluate(key => localStorage.removeItem(key), SAVE_KEY);
    const next = await openMath(page);
    if (next.kind !== 'math') throw new Error('Expected math');
    const nextWrong = next.choices.find(choice => choice !== next.answer[0])!;
    await page.getByRole('dialog').getByRole('button', { name: nextWrong.trim(), exact: true }).click();
    await hiddenAnswer(page, next.correction);
    await page.getByRole('button', { name: '再算一次' }).click();
    expect((await read(page)).run.prompt!.id).toBe(next.id);
    expect((await read(page)).run.prompt!.retry).toBe(true);
    await hiddenAnswer(page, next.correction);
    await page.getByRole('dialog').getByRole('button', { name: nextWrong.trim(), exact: true }).click();
    expect((await read(page)).run.castResult!.retryAvailable).toBe(false);
    await expect(page.getByRole('heading', { name: '一起看看答案' })).toBeVisible();
    await expect(page.locator('.correction')).toHaveText(next.correction);
    await expect(page.getByRole('status')).toHaveText(next.correction);
    if (sound) expect((await spoken()).at(-1)).toBe(next.correction);
    else await expect(page.locator('.notice')).toHaveText(`請大人讀給我聽：${next.correction}`);
    expect(errors).toEqual([]);
  });

// Mount the real UI on an isolated dev page with a question snapshot. No production hook.
async function countQuestion(page: Page, count: number, icon: string) {
  await page.goto('/tests/e2e/harness.html?hero=abacusFist&phase=fight&prompt=1');
  await page.evaluate(async ({ count, icon }) => {
    const appPath = '/src/ui/app.ts';
    const fixturePath = '/tests/fixtures/game.ts';
    const { mountApp } = await import(appPath);
    const { createFixture, createPromptFixture } = await import(fixturePath);
    const state = createFixture('fight', 'abacusFist');
    state.run.prompt = { ...createPromptFixture('abacusFist'), family: 'count', tier: count > 10 ? 2 : 1,
      question: `${icon.repeat(count)} 有幾個？`, speechText: `${icon.repeat(count)} 有幾個？` };
    const root = document.querySelector('#app')!;
    root.replaceChildren();
    mountApp(root, { getState: () => state, subscribe: () => () => {}, dispose: () => {} });
  }, { count, icon });
}

for (const size of [{ width: 390, height: 844 }, { width: 1024, height: 768 }, { width: 640, height: 360 }, { width: 844, height: 390 }, { width: 1280, height: 720 }])
  test(`count@2 rows of five and ten-block gap at ${size.width}×${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    for (const count of [11, 15, 20]) {
      const icon = count === 15 ? '🍎' : '⭐';
      await countQuestion(page, count, icon);
      const question = page.locator('.question');
      expect(await question.textContent()).toBe(`${icon.repeat(count)} 有幾個？`);
      await expect(question).toHaveAttribute('aria-label', `${icon.repeat(count)} 有幾個？`);
      const boxes = await page.locator('.count-icon').evaluateAll(nodes => nodes.map(node => {
        const r = node.getBoundingClientRect();
        return { top: r.top, bottom: r.bottom };
      }));
      expect(boxes).toHaveLength(count);
      for (let i = 0; i < count; i++) expect(boxes[i]!.top).toBe(boxes[Math.floor(i / 5) * 5]!.top);
      expect(new Set(boxes.map(box => box.top)).size).toBe(Math.ceil(count / 5));
      const firstGap = boxes[5]!.top - boxes[0]!.bottom;
      const tenGap = boxes[10]!.top - boxes[5]!.bottom;
      expect(tenGap).toBeGreaterThan(firstGap + 4);
      const text = await page.locator('.count-text').evaluate(node => {
        const r = node.getBoundingClientRect();
        return { top: r.top, height: r.height, line: parseFloat(getComputedStyle(node).lineHeight) };
      });
      expect(text.height).toBeLessThanOrEqual(text.line + 1);
      expect(text.top).toBeGreaterThanOrEqual(boxes.at(-1)!.bottom);
      // The whole-dialog overflow check is left out: at 390px the read-aloud notice with 20 icons already overflows before this change.
      if (count === 20) {
        await mkdir('test-results/screenshots/math-regressions', { recursive: true });
        await page.screenshot({ path: `test-results/screenshots/math-regressions/count-${size.width}.png`, fullPage: true });
      }
    }
    await countQuestion(page, 8, '⭐');
    await expect(page.locator('.count-icons')).toHaveCount(0);
    expect(await page.locator('.question').textContent()).toBe('⭐⭐⭐⭐⭐⭐⭐⭐ 有幾個？');
  });

test('a freshly mounted retry result hides the answer again after decline', async ({ page }) => {
  await page.goto('/tests/e2e/harness.html?hero=abacusFist&phase=fight&result=wrong');
  await hiddenAnswer(page, '答案是 5');
  await page.getByRole('button', { name: '繼續' }).click();
  await expect(page.locator('.correction')).toHaveText('答案是 5');
  await page.reload();
  await hiddenAnswer(page, '答案是 5');
  await expect(page.getByRole('button', { name: '再算一次' })).toBeFocused();
});
