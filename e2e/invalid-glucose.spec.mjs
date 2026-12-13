import { expect, test } from '@playwright/test';

/**
 * A cleared glucose field used to keep the last plan - and the fixed summary
 * bar - on screen, built from a value the user had already removed.
 */
test.use({ viewport: { width: 390, height: 844 } });

test('clearing glucose removes the plan and the sticky summary', async ({ page }) => {
  await page.goto('/app.html');
  await expect(page.locator('.verdict')).toBeVisible();
  await expect(page.locator('#mobileBar')).toBeVisible();

  await page.locator('#glucose').fill('');

  await expect(page.locator('#glucose')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#glucoseError')).toBeVisible();
  await expect(page.locator('#results')).toContainText('No plan yet');
  await expect(page.locator('.verdict')).toHaveCount(0);
  await expect(page.locator('#mobileBar')).toBeHidden();

  await page.locator('#glucose').fill('140');

  await expect(page.locator('#glucose')).not.toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#glucoseError')).toBeHidden();
  await expect(page.locator('.verdict')).toBeVisible();
  await expect(page.locator('#mobileBar')).toBeVisible();
});
