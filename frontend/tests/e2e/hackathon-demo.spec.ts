import { expect, test } from '@playwright/test';

test('Hackathon End-to-End Demo: 400 guests -> optimize -> simulate 6 RSVPs -> apply -> export', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByText('Beautiful Weddings.')).toBeVisible();

  await page.getByRole('button', { name: /^Start Planning$/i }).click();
  await expect(page.getByText('Good Afternoon, Event Planner.')).toBeVisible();
  await expect(page.getByRole('paragraph').filter({ hasText: /^400$/ })).toBeVisible();

  // Generate seating plan
  await page.getByRole('button', { name: /Generate Seating Plan/i }).click();

  // Navigate to RSVP management & simulate 6 confirmations
  await page.getByRole('link', { name: 'RSVP Management' }).click();
  await page.getByRole('button', { name: /Simulate Last-Minute RSVP/i }).click();
  await expect(page.getByText('Reoptimization Proposal Ready', { exact: true })).toBeVisible();

  // Accept & apply proposal
  await page.getByRole('button', { name: /Accept & Apply Plan/i }).click();
  await expect(page.getByText('400').first()).toBeVisible();

  // Navigate to Reports and verify export controls
  await page.getByRole('link', { name: 'Reports' }).click();
  await expect(page.getByRole('button', { name: /Export Seating CSV/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /Seating PDF/i })).toBeVisible();
});
