import { expect, test } from '@playwright/test';
test('foundation shell loads with labelled controls', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '注音之塔' })).toBeVisible();
  await page.getByRole('button', { name: '開始爬塔・共鳴武者' }).click();
  await expect(page.getByRole('status')).toHaveText('一起往塔裡走。');
});
