import type { Page } from 'playwright';
import type { Logger } from 'winston';
import type { AppConfig } from '../config';
import { PROFILE_LINK_QUERY, SELECTORS, X_URLS } from '../constants';
import type { ChangeInfoJobPayload } from '../types/jobs';
import { waitFromRange } from './common';

export async function runChangeInfoModule(
  config: AppConfig,
  logger: Logger,
  page: Page,
  payload: ChangeInfoJobPayload
): Promise<{ updated: string[] }> {
  const updated: string[] = [];
  await page.goto('https://x.com/home', { waitUntil: 'networkidle' });
  await page.click(PROFILE_LINK_QUERY);
  await page.getByRole('button', { name: /edit profile/i }).click();

  if (payload.name) {
    await page.getByLabel(/name/i).fill(payload.name);
    updated.push('name');
  }
  if (payload.bio) {
    await page.getByLabel(/bio/i).fill(payload.bio);
    updated.push('bio');
  }
  if (payload.location) {
    await page.getByLabel(/location/i).fill(payload.location);
    updated.push('location');
  }
  if (payload.website) {
    await page.getByLabel(/website/i).fill(payload.website);
    updated.push('website');
  }
  if (payload.avatarPath) {
    await page.setInputFiles('input[type="file"]', payload.avatarPath);
    updated.push('avatar');
  }
  if (payload.coverPath) {
    const inputs = page.locator('input[type="file"]');
    if (await inputs.count()) {
      await inputs.nth(Math.min(1, (await inputs.count()) - 1)).setInputFiles(payload.coverPath);
      updated.push('cover');
    }
  }
  if (payload.birthday) {
    await page.selectOption(SELECTORS.birthMonth, { label: payload.birthday.month });
    await page.selectOption(SELECTORS.birthDay, { label: payload.birthday.day });
    await page.selectOption(SELECTORS.birthYear, { label: payload.birthday.year });
    if (payload.birthday.visibilityYear) {
      await page.selectOption(SELECTORS.birthYearVisibility, { label: payload.birthday.visibilityYear });
    }
    if (payload.birthday.visibilityDayMonth) {
      await page.selectOption(SELECTORS.birthDayMonthVisibility, { label: payload.birthday.visibilityDayMonth });
    }
    updated.push('birthday');
  }
  if (payload.language) {
    await page.goto(X_URLS.language, { waitUntil: 'domcontentloaded' });
    const radio = page.getByLabel(new RegExp(payload.language, 'i')).first();
    if (await radio.count()) {
      await radio.click();
      await page.click(SELECTORS.settingsDetailSave).catch(() => undefined);
      updated.push('language');
    }
    await page.goto('https://x.com/home', { waitUntil: 'networkidle' });
  }

  if (updated.length) {
    await page.click(SELECTORS.profileSaveButton).catch(async () => page.click(SELECTORS.settingsDetailSave));
    logger.info('Profile updated', { updated });
    await waitFromRange(page, config.waitRanges.wait_time_between_actions);
  }

  if (payload.deleteAfterChange) {
    if (payload.avatarPath) {
      await page.setInputFiles('input[type="file"]', []);
    }
    if (payload.coverPath) {
      const inputs = page.locator('input[type="file"]');
      if (await inputs.count()) {
        await inputs.nth(Math.min(1, (await inputs.count()) - 1)).setInputFiles([]);
      }
    }
  }

  return { updated };
}
