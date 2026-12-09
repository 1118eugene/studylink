import { expect, test } from '@playwright/test';

test('StudyLink home page loads', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/StudyLink/i);
});

test('Download app opens the browser install prompt directly when available', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    const installEvent = new Event('beforeinstallprompt', { cancelable: true }) as Event & {
      prompt: () => Promise<void>;
      userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
    };
    installEvent.prompt = async () => {
      window.sessionStorage.setItem('install-prompt-opened', 'true');
    };
    installEvent.userChoice = Promise.resolve({ outcome: 'accepted', platform: 'test' });
    window.dispatchEvent(installEvent);
  });

  await page.getByRole('link', { name: 'Download app' }).first().click();

  await expect(page).toHaveURL('/');
  await expect.poll(() => page.evaluate(() => window.sessionStorage.getItem('install-prompt-opened'))).toBe('true');
});

test('Download app provides a short install fallback when the browser has no prompt', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Download app' }).first().click();

  await expect(page).toHaveURL(/\/install$/);
  await expect(page.getByRole('heading', { name: 'Install StudyLink' })).toBeVisible();
  await expect(page.getByText(/Install StudyLink from this page/)).toHaveCount(0);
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

test('signup keeps email registration available with or without Google sign-in', async ({ page }) => {
  await page.goto('/signup');

  await expect(page.getByRole('heading', { name: 'Join StudyLink' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Create account' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Email' })).toBeVisible();
});

test('student dashboard shows personalized study cards without narrow-screen overflow', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.setItem('user', JSON.stringify({
      id: 21,
      email: 'student@example.test',
      name: 'Test Student',
      role: 'student',
      university: 'Test University',
    }));
    localStorage.setItem('token', 'playwright-student-token');
  });

  await page.route('**/api/**', (route) => {
    const pathname = new URL(route.request().url()).pathname;
    const now = new Date().toISOString();
    const responses: Record<string, unknown> = {
      '/api/courses': { courses: [{ id: 21, code: 'APT3065', title: 'Project Studio', category: 'Applied Technology', isEnrolled: true }] },
      '/api/groups': { groups: [] },
      '/api/sessions': { sessions: [] },
      '/api/resources': { resources: [{ id: 4, title: 'Project planning guide', type: 'Guide', courseCode: 'APT3065', sourceNote: 'Course team', downloads: 0 }] },
      '/api/my/resources': { resources: [] },
      '/api/notifications': { notifications: [] },
      '/api/health': { status: 'ok', database: 'test' },
      '/api/profile': { user: { name: 'Test Student', university: 'Test University', role: 'student', program: 'Computing' } },
      '/api/ai/status': { provider: { actor: 'external-ai-provider', actorType: 'external', mode: 'disabled', connected: false, lastSeenAt: null, statusCheckedAt: now, responseSource: 'Disabled', externalRequestsTracked: false, promptPrivacy: 'Provider disabled.' } },
      '/api/analytics/learning': {
        periodDays: 30,
        totalViews: 0,
        activeDays: 0,
        uniqueMaterials: 0,
        daily: [],
        topMaterials: [],
      },
    };
    return route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify(responses[pathname] || {}),
    });
  });

  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: 'Welcome back, Test Student' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Your learning activity' })).toBeVisible();
  await expect(page.locator('.dashboard-learning-chart')).toBeVisible();
  await expect(page.getByText(/Illustrative preview/)).toBeVisible();
  await expect(page.locator('.dashboard-learning-metrics')).toContainText('0');
  const studentChartPath = await page.locator('.dashboard-learning-line').getAttribute('d');
  expect(studentChartPath).toMatch(/^M 42 184(?:\s|$)/);
  await expect(page.locator('.study-dashboard-stats .study-dashboard-stat')).toHaveCount(3);
  await expect(page.locator('.study-dashboard-course-card')).toBeVisible();
  await expect(page.locator('.dashboard-resource-accordion')).not.toHaveAttribute('open', '');
  await expect(page.getByRole('heading', { name: 'Recently shared resources' })).toBeVisible();
  await page.locator('.dashboard-resource-accordion > summary').click();
  await expect(page.locator('.dashboard-resource-accordion')).toHaveAttribute('open', '');
  await expect(page.getByRole('link', { name: 'Project planning guide' })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  const pageWidth = await page.evaluate(() => ({
    client: document.documentElement.clientWidth,
    scroll: document.documentElement.scrollWidth,
  }));
  expect(pageWidth.scroll).toBeLessThanOrEqual(pageWidth.client + 1);
});

test('administrator dashboard summarizes review status and opens the evidence checklist', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.setItem('user', JSON.stringify({
      id: 1,
      email: 'supervisor@example.test',
      name: 'Test Supervisor',
      role: 'admin',
      university: 'Test University',
    }));
    localStorage.setItem('token', 'playwright-supervisor-token');
  });

  await page.route('**/api/**', (route) => {
    const pathname = new URL(route.request().url()).pathname;
    const timestamp = new Date().toISOString();
    const provider = {
      actor: 'external-ai-provider',
      actorType: 'external service',
      mode: 'disabled',
      connected: false,
      lastSeenAt: null,
      statusCheckedAt: timestamp,
      responseSource: 'No external provider',
      externalRequestsTracked: false,
      promptPrivacy: 'Provider disabled.',
      curatedLinks: 0,
      flaggedLinks: 0,
    };
    const responseByPath: Record<string, unknown> = {
      '/api/courses': { courses: [] },
      '/api/groups': { groups: [] },
      '/api/sessions': { sessions: [] },
      '/api/resources': { resources: [] },
      '/api/my/resources': { resources: [] },
      '/api/notifications': { notifications: [] },
      '/api/health': { status: 'ok', database: 'test' },
      '/api/profile': { user: { name: 'Test Supervisor', university: 'Test University', role: 'admin' } },
      '/api/ai/status': { provider },
      '/api/analytics/learning': {
        periodDays: 30,
        totalViews: 0,
        activeDays: 0,
        uniqueMaterials: 0,
        activeLearners: 0,
        daily: [],
        topMaterials: [],
      },
      '/api/admin/users': { users: [] },
      '/api/admin/reports': { reports: [] },
      '/api/admin/audit': { events: [] },
      '/api/admin/ai-provider': { provider },
    };
    return route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify(responseByPath[pathname] || {}),
    });
  });

  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: 'Admin dashboard' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Student material activity' })).toBeVisible();
  await expect(page.locator('.dashboard-learning-chart')).toBeVisible();
  await expect(page.getByText(/Illustrative preview/)).toBeVisible();
  await expect(page.locator('.dashboard-learning-metrics')).toContainText('0');
  const adminChartPath = await page.locator('.dashboard-learning-line').getAttribute('d');
  expect(adminChartPath).toMatch(/^M 42 184(?:\s|$)/);
  await expect(page.locator('.dashboard-stats-grid .dashboard-stat-detail')).toHaveCount(3);
  await expect(page.getByRole('heading', { name: 'Project review snapshot' })).toBeVisible();
  const healthAccordion = page.locator('.dashboard-accordion').filter({ hasText: 'Application and data health' }).first();
  await expect(healthAccordion.locator('summary')).toBeVisible();
  await expect(healthAccordion).not.toHaveAttribute('open', '');
  await healthAccordion.locator('summary').click();
  await expect(healthAccordion).toHaveAttribute('open', '');
  await page.getByRole('button', { name: 'Open review checklist' }).click();
  await expect(page.locator('#dashboard-requirements')).toHaveAttribute('open', '');
  await expect(page.getByRole('heading', { name: 'Functional requirements (FR1–FR14)' })).toBeVisible();
});
