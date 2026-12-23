import { expect, test } from '@playwright/test';
for (const theme of ['light','dark'] as const) {
  test(`${theme}: keyboard navigation and local requests`, async ({ page }) => {
    const errors: string[] = [], external: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if(m.type()==='error') errors.push(m.text()); });
    page.on('request', r => { if(new URL(r.url()).origin !== 'http://127.0.0.1:4173') external.push(r.url()); });
    await page.emulateMedia({colorScheme:theme}); await page.goto('/');
    await expect(page.getByRole('heading',{name:'注音之塔'})).toBeVisible();
    await page.getByRole('button',{name:'開始爬塔'}).focus(); await page.keyboard.press('Enter');
    await expect(page.getByRole('heading',{name:'往塔頂出發'})).toBeVisible();
    await page.getByRole('button',{name:/史萊姆雙人組/}).focus(); await page.keyboard.press('Enter');
    await expect(page.getByRole('button',{name:/音波擊/}).first()).toBeVisible();
    await page.getByRole('button',{name:/音波擊/}).first().click();
    await expect(page.getByRole('dialog',{name:'出招'})).toBeVisible();
    await page.screenshot({path:`test-results/${theme}-battle.png`,fullPage:true});
    expect(errors).toEqual([]); expect(external).toEqual([]);
  });
}
test('fixture screens for both heroes fit phone viewport', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  for(const hero of ['echoMage','abacusFist']) for(const phase of ['title','map','fight','reward','rest','end']) {
    await page.goto(`/tests/e2e/harness.html?hero=${hero}&phase=${phase}`);
    await expect(page.locator('main')).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  }
  await page.goto('/tests/e2e/harness.html?hero=abacusFist&phase=fight&prompt=1');
  await expect(page.getByRole('dialog',{name:'出招'})).toBeVisible();
  await expect(page.getByRole('button',{name:'5',exact:true})).toBeVisible();
  await page.screenshot({path:'test-results/phone-math.png',fullPage:true});
});
