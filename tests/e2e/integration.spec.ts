import { expect, test, type Locator, type Page } from '@playwright/test';
import { layoutProblems } from './layout';
import { mkdir } from 'node:fs/promises';
import { CARDS } from '../../src/content/cards';
import { MAP } from '../../src/content/world';
import { createStreams } from '../../src/platform/rng';
import { SAVE_KEY } from '../../src/platform/storage';
import type { CardDef, GameState, HeroId } from '../../src/types';

test.use({ baseURL: 'http://127.0.0.1:4273' });

const read = (page: Page): Promise<GameState> => page.evaluate(key => JSON.parse(localStorage.getItem(key)!).game, SAVE_KEY);
const score = (c: CardDef) => c.effects.reduce((s, e) => s + e.amount * (e.hits ?? 1) *
  (e.kind === 'damage' ? 1.4 : e.kind === 'vulnerable' ? 2 : e.kind === 'draw' ? 2.5 : e.kind === 'stars' ? .5 : .6), 0) / Math.max(1, c.cost);

// Keyboard runs use only Tab / Shift+Tab / Enter, including target selection and casts.
async function activate(page: Page, control: Locator, keyboard: boolean) {
  if (!keyboard) return control.click();
  for (let i = 0; i < 100; i++) {
    if (await control.evaluate(n => n === document.activeElement)) {
      await page.keyboard.press('Enter'); return;
    }
    await page.keyboard.press('Tab');
  }
  throw new Error(`Keyboard could not reach ${await control.textContent()}`);
}
async function begin(page: Page, hero: HeroId, theme: string, pencil: boolean, keyboard: boolean) {
  await page.goto('/');
  await page.evaluate(({ theme, pencil }) => localStorage.setItem('zhuyin-spire-slice-settings-v1', JSON.stringify({ theme, pencil, sound: false })), { theme, pencil });
  await page.reload();
  await activate(page, page.getByRole('button', { name: hero === 'echoMage' ? '共鳴武者 留里克' : '數星人 琉', exact: true }), keyboard);
  await mkdir('test-results/screenshots/integration', { recursive: true });
  await page.screenshot({ path: `test-results/screenshots/integration/${hero}-${theme}-title.png`, fullPage: true });
  await activate(page, page.getByRole('button', { name: '開始爬塔', exact: true }), keyboard);
  expect((await read(page)).run.hero).toBe(hero);
  // Select a reproducible seed through the documented save format, before any encounter.
  const state = await read(page);
  state.run.seed = 6;
  state.run.rng = createStreams(6);
  await page.evaluate(({ key, save }) => localStorage.setItem(key, save), { key: SAVE_KEY, save: JSON.stringify({ format: 'zhuyin-spire-slice', version: 1, game: state }) });
  await page.reload();
}

for (const hero of ['echoMage', 'abacusFist'] as const) for (const theme of ['light', 'dark']) {
  test(`REAL ${hero} ${theme}: title to boss win, resume, cast rules, replay seed and local keyboard controls`, async ({ page }) => {
    test.setTimeout(120000);
    page.setDefaultTimeout(5000);
    const keyboard = theme === 'dark';
    const errors: string[] = [], external: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('request', r => { if (new URL(r.url()).origin !== 'http://127.0.0.1:4273') external.push(r.url()); });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1024, height: 768 });
    await begin(page, hero, theme, theme === 'light', keyboard);
    await mkdir('test-results/screenshots/integration', { recursive: true });
    const seen = new Set<string>();
    let fights = 0, rewards = 0, rests = 0, ten = false, bank = false, misses = 0, restarted = false;
    for (let action = 0; action < 1500; action++) {
      if (await page.getByRole('heading', { name: '好棒！', exact: true }).count()) break;
      const state = await read(page), r = state.run, c = r.combat;
      const scene = `${r.phase}-${r.step}${r.castResult ? '-result' : r.prompt ? '-cast' : ''}`;
      if (!seen.has(scene)) {
        seen.add(scene);
        await page.screenshot({ path: `test-results/screenshots/integration/${hero}-${theme}-${scene}.png`, fullPage: true });
        for (const size of [{width:390,height:844}, {width:640,height:360}, {width:844,height:390}, {width:1280,height:720}]) {
          await page.setViewportSize(size);
          expect(await layoutProblems(page, true), `${scene} ${size.width}`).toEqual([]);
          if (size.width === 390) await page.screenshot({ path: `test-results/screenshots/integration/${hero}-${theme}-${scene}-phone.png`, fullPage: true });
        }
        await page.setViewportSize({width:1024,height:768});
      }
      if (['map', 'reward', 'rest'].includes(r.phase) && !seen.has(`reload-${scene}`)) {
        seen.add(`reload-${scene}`);
        await page.reload();
        expect(await read(page)).toEqual(state);
      }
      if (r.phase === 'map') {
        const node = MAP.filter(n => n.step === r.step)[0]!;
        if (node.kind !== 'rest') fights++;
        await activate(page, page.locator(`[data-focus-key="node-${node.id}"]`), keyboard);
      } else if (r.phase === 'reward') {
        rewards++;
        const id = [...r.reward!.cards].sort((a,b) => score(CARDS[b]) - score(CARDS[a]))[0]!;
        await activate(page, page.locator('.reward-cards .card').filter({ hasText: CARDS[id].name }).first(), keyboard);
      } else if (r.phase === 'rest') {
        rests++;
        await activate(page, page.getByRole('button', { name: /^回復/ }), keyboard);
      } else if (r.phase === 'fight' && c) {
        if (hero === 'abacusFist') {
          await expect(page.locator('.ten-frame span')).toHaveCount(10);
          await expect(page.locator('.ten-frame span', { hasText: '★' })).toHaveCount(c.stars);
          await expect(page.locator('.stars strong')).toHaveText(`星星 ${c.stars} / 10　・　星座 ${c.constellations}`);
          ten = true;
          if (!bank && c.constellations > 0) {
            bank = true;
            await page.screenshot({ path: `test-results/screenshots/integration/${hero}-${theme}-constellation.png`, fullPage: true });
          }
        }
        if (r.castResult) {
          if (!r.castResult.correct) {
            if (r.castResult.retryAvailable) {
              await expect(page.getByText('一起看看答案', { exact: true })).toHaveCount(0);
              await expect(page.locator('.correction')).toHaveCount(0);
              await expect(page.locator('.notice').filter({ hasText: '答案是' })).toHaveCount(0);
              await expect(page.getByRole('dialog')).not.toContainText(r.castResult.correction);
            } else await expect(page.locator('.correction')).toHaveText(r.castResult.correction);
            await expect(page.getByRole('button', { name: '再算一次', exact: true })).toHaveCount(r.castResult.retryAvailable ? 1 : 0);
          }
          if (r.castResult.retryAvailable) await expect(page.getByRole('button', {name:'再算一次',exact:true})).toBeFocused();
          await activate(page, page.getByRole('button', { name: r.castResult.retryAvailable ? '再算一次' : '繼續', exact: true }), keyboard);
        } else if (r.prompt) {
          if (!restarted) {
            const opening = state.fightCheckpoint!;
            await page.reload();
            await expect(page.getByText('這場重新開始，一起再試試。')).toBeVisible();
            const resumed = await read(page);
            expect(resumed.run.combat!.turn).toBe(1);
            expect(resumed.run.hp).toBe(opening.state.hp);
            restarted = true; continue;
          }
          const p = r.prompt;
          await expect(page.getByRole('button', {name:'先不要',exact:true})).toHaveCount(0);
          if (!p.retry && !p.hintUsed && r.step === 0 && misses >= (hero === 'abacusFist' ? 2 : 1)) {
            if (!r.history[`hint:${r.step}`]) {
              await activate(page, page.getByRole('button', {name:'提示',exact:true}), keyboard);
              continue;
            }
            await expect(page.getByRole('button', {name:'提示',exact:true})).toHaveCount(0);
          }
          const wrong = !p.retry && misses < (hero === 'abacusFist' ? 2 : 1) && r.step === 0;
          if (p.kind === 'math') {
            const choice = wrong ? p.choices.find(x => x !== p.answer[0])! : p.answer[0]!;
            await activate(page, page.getByRole('dialog', { name: '出招' }).getByRole('button', { name: choice.trim(), exact: true }), keyboard);
          } else {
            if (!wrong) for (const token of p.answer) {
              const label = 'ˊˇˋ˙'.includes(token) ? '聲調' : /^[ㄅ-ㄙ]$/u.test(token) ? '聲母' : '韻母';
              await activate(page, page.getByRole('button', { name: `${label} ${token}`, exact: true }), keyboard);
            }
            await activate(page, page.getByRole('button', { name: '出招', exact: true }), keyboard);
          }
          if (wrong) {
            misses++;
            const after = (await read(page)).run;
            expect(after.combat!.energy).toBe(c.energy);
            expect(after.combat!.hand.some(x => x.uid === p.cardUid)).toBe(false);
            expect(after.castResult!.correct).toBe(false);
          }
        } else {
          const target = c.enemies.filter(e => e.hp > 0).sort((a,b) => a.hp + a.block - b.hp - b.block)[0]!;
          const incoming = c.enemies.filter(e => e.hp > 0).reduce((s,e) => s + e.totalDamage, 0);
          const available = c.hand.filter(i => CARDS[i.cardId].cost <= c.energy).sort((a,b) => {
            const value = (id: typeof a.cardId) => score(CARDS[id]) + (CARDS[id].type === 'block' && incoming > c.block ? 3 : 0) + (CARDS[id].type === 'attack' && target.hp <= 5 ? 4 : 0);
            return value(b.cardId) - value(a.cardId);
          });
          if (available.length) {
            if (c.targetUid !== target.uid) await activate(page, page.locator(`[data-focus-key="enemy-${target.uid}"]`), keyboard);
            const card = available[0]!;
            await activate(page, page.locator(`[data-focus-key="card-${card.uid}"]`), keyboard);
            const opened = (await read(page)).run;
            expect(opened.prompt!.cardUid).toBe(card.uid);
            expect(opened.combat!.energy).toBe(c.energy - CARDS[card.cardId].cost);
            expect(opened.combat!.hand.some(x => x.uid === card.uid)).toBe(false);
          } else {
            await activate(page, page.getByRole('button', { name: '結束回合', exact: true }), keyboard);
            if (await page.getByRole('heading', { name: '休息一下', exact: true }).count()) throw new Error(`Unexpected faint at step ${r.step}`);
            expect((await read(page)).run.hp).toBe(Math.max(0, r.hp - Math.max(0, incoming - c.block)));
          }
        }
      } else throw new Error(`Unexpected phase ${r.phase}`);
    }
    await expect(page.getByRole('heading', { name: '好棒！', exact: true })).toBeVisible();
    expect([fights, rewards, rests]).toEqual([4,4,1]);
    if (hero === 'abacusFist') expect(ten && bank).toBe(true);
    await page.screenshot({ path: `test-results/screenshots/integration/${hero}-${theme}-win.png`, fullPage: true });
    await expect(page.getByRole('heading', { name: '今天的音', exact: true })).toBeVisible();
    expect(await page.evaluate(() => 'uiTest' in window)).toBe(false);
    await activate(page, page.getByRole('button', { name: '再玩一次', exact: true }), keyboard);
    expect((await read(page)).run.seed).not.toBe(6);
    expect(errors).toEqual([]); expect(external).toEqual([]);
  });
}
for (const hero of ['echoMage', 'abacusFist'] as const) test(`REAL ${hero}: gentle faint and end reload returns to title`, async ({ page }) => {
  await begin(page, hero, 'dark', false, false);
  await page.getByRole('button', { name: /史萊姆雙人組/ }).click();
  for (let turn = 0; turn < 30 && await page.locator('.end-turn').count(); turn++) await page.locator('.end-turn').click();
  await expect(page.getByRole('heading', { name: '休息一下', exact: true })).toBeVisible();
  await expect(page.getByText('下次再一起認注音')).toBeVisible();
  await page.screenshot({ path: `test-results/screenshots/integration/${hero}-faint.png`, fullPage: true });
  await page.reload();
  await expect(page.getByRole('button', { name: '開始爬塔', exact: true })).toBeVisible();
});

for (const hero of ['echoMage', 'abacusFist'] as const) test(`REAL ${hero}: unanswered prompt stays open through Escape and settings`, async ({ page }) => {
  await begin(page, hero, 'light', true, false);
  await page.getByRole('button', { name: /史萊姆雙人組/ }).click();
  const initial = await read(page), card = initial.run.combat!.hand[0]!;
  await page.locator(`[data-focus-key="card-${card.uid}"]`).click();
  const opened = await read(page), dialog = page.getByRole('dialog', { name: '出招', exact: true });
  expect(opened.run.combat!.energy).toBe(initial.run.combat!.energy - CARDS[card.cardId].cost);
  expect(opened.run.combat!.hand).toHaveLength(initial.run.combat!.hand.length - 1);
  await expect(dialog.getByRole('button', { name: '先不要', exact: true })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  expect(await read(page)).toEqual(opened);
  await dialog.getByRole('button', { name: '設定', exact: true }).click();
  await expect(page.getByRole('dialog', { name: '設定', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: '設定', exact: true })).toHaveCount(0);
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: '設定', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  expect(await read(page)).toEqual(opened);
  await page.reload();
  await expect(page.getByText('這場重新開始，一起再試試。')).toBeVisible();
  expect((await read(page)).run.combat).toEqual(initial.run.combat);
});
