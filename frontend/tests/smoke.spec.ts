import { test, expect } from '@playwright/test';

// Smoke tests: pages that load without signing in or a running API.

test('sign-in page shows the brand and the sign-in form', async ({ page }) => {
  await page.goto('/login');
  await expect(page).toHaveTitle(/GameAkashic AI/);
  await expect(page.getByRole('heading', { name: /GameAkashic/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
});

test('sign-in page switches to sign-up', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('link', { name: 'Sign Up' }).click();
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
});

for (const [path, heading] of [
  ['/privacy', 'Privacy Policy'],
  ['/terms', 'Terms of Service'],
  ['/data-deletion', 'Delete your data'],
] as const) {
  test(`legal page ${path} loads`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
  });
}
