import { expect, test } from '@playwright/test';

test('StudyLink home page loads', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/StudyLink/i);
});
