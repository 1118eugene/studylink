import { expect, test } from '@playwright/test';

test('StudyLink home page loads', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/StudyLink/i);
});

test('course resources lead through the outline and lesson before external resources', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.setItem('user', JSON.stringify({
      id: 1,
      email: 'student@example.test',
      name: 'Test Student',
      role: 'student',
    }));
    localStorage.setItem('token', 'playwright-test-token');
  });

  await page.route('**/api/**', (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname.endsWith('/courses/APT3060')) {
      return route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({
          course: {
            id: 'APT3060',
            code: 'APT3060',
            title: 'Mobile Programming',
            description: 'Learn mobile application development.',
            topics: ['Android architecture basics', 'State management'],
            objectives: ['Build stable mobile flows'],
            resources: [{
              id: 'course-note',
              title: 'Mobile programming notes',
              type: 'Note',
              description: 'Supplemental course notes.',
              audience: 'All enrolled students',
              url: 'https://example.test/mobile-programming-notes',
            }],
          },
        }),
      });
    }

    return route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ links: [] }),
    });
  });

  await page.goto('/courses/APT3060');
  await page.getByRole('button', { name: 'Course content' }).click();
  await page.getByRole('button', { name: 'Open course outline' }).first().click();

  await expect(page.getByRole('navigation', { name: 'APT3060 course outline' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Choose a topic from the outline' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Continue to external resources' })).toHaveCount(0);

  await page.getByRole('button', { name: /Android architecture basics/ }).click();
  await expect(page.getByRole('heading', { name: 'Android architecture basics' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Key ideas' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Apply what you learned' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Check your understanding' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Continue to external resources' }))
    .toHaveAttribute('href', 'https://example.test/mobile-programming-notes');

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('heading', { name: 'Android architecture basics' })).toBeVisible();
  const pageWidth = await page.evaluate(() => ({
    client: document.documentElement.clientWidth,
    scroll: document.documentElement.scrollWidth,
  }));
  expect(pageWidth.scroll).toBeLessThanOrEqual(pageWidth.client + 1);
});
