import { expect, test } from '@playwright/test';
import { TEASER_FORMS } from './config';

// Netlify itself is not here: these check what the page sends to it and how it handles the answer.
test.use({ baseURL: TEASER_FORMS });

test('without Supabase, a signup is posted to Netlify Forms', async ({ page }) => {
  const sent: Record<string, string>[] = [];
  let status = 500;
  await page.route('**/__forms.html', (route) => {
    sent.push(Object.fromEntries(new URLSearchParams(route.request().postData() ?? '')));
    return route.fulfill({ status, body: '' });
  });
  await page.goto('/');
  await page.getByText("I'm a brand").click();
  await page.getByLabel('Email').fill('Forms@Test.dev');
  const submit = page.getByRole('button', { name: 'Request an invitation' });
  await submit.click();
  await expect(page.getByText('We could not save that. Please try again.')).toBeVisible();
  status = 200;
  await submit.click();
  await expect(page.getByText("You're on the list.")).toBeVisible();
  expect(sent[1]).toEqual({ 'form-name': 'waitlist', email: 'forms@test.dev', role: 'brand', source: 'teaser', website: '' });

  // Netlify drops any field the static file does not declare
  const html = await (await page.request.get('/__forms.html')).text();
  expect(html).toContain('data-netlify="true"');
  for (const name of Object.keys(sent[1]!)) expect(html).toContain(`name="${name}"`);

  await page.goto('/');
  await page.getByLabel('Email').fill('bot@test.dev');
  await page.locator('input[name=website]').fill('https://spam.test', { force: true });
  await submit.click();
  await expect(page.getByText("You're on the list.")).toBeVisible();
  expect(sent).toHaveLength(2);
});

test('without Supabase, everything except the teaser is closed', async ({ request }) => {
  expect((await request.get('/')).status()).toBe(200);
  for (const path of ['/icon.svg', '/favicon.ico', '/apple-icon.png', '/site.webmanifest', '/icon-192.png', '/icon-512.png']) {
    expect((await request.get(path)).status(), path).toBe(200);
  }
  for (const path of ['/login', '/admin', '/auth/callback', '/creators', '/b', '/api/jobs/release', '/api/webhooks/stripe']) {
    expect((await request.get(path)).status(), path).toBe(404);
  }
});
