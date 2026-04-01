import type { Page } from 'playwright';
import type { Logger } from 'winston';
import type { AppConfig } from '../config';
import { SELECTORS, X_URLS } from '../constants';
import type { ChangeSecurityJobPayload } from '../types/jobs';
import { waitFromRange } from './common';

export async function runChangeSecurityModule(
  config: AppConfig,
  logger: Logger,
  page: Page,
  payload: ChangeSecurityJobPayload
): Promise<{ updated: string[] }> {
  const updated: string[] = [];

  if (payload.username) {
    await page.goto(X_URLS.username, { waitUntil: 'domcontentloaded' });
    const usernameInput = page.locator('input').first();
    await usernameInput.fill(payload.username);
    await page.click(SELECTORS.settingsDetailSave).catch(() => undefined);
    updated.push('username');
    await waitFromRange(page, payload.schedule_time_between_actions ?? config.waitRanges.wait_time_between_actions);
  }

  if (payload.email) {
    await page.goto(X_URLS.emailSettings, { waitUntil: 'domcontentloaded' });
    const emailInput = page.getByLabel(/email/i).first();
    if (await emailInput.count()) {
      await emailInput.fill(payload.email);
      if (payload.currentPassword) {
        const passwordInput = page.getByLabel(/password/i).first();
        if (await passwordInput.count()) {
          await passwordInput.fill(payload.currentPassword);
        }
      }
      await page.click(SELECTORS.settingsDetailSave).catch(() => undefined);
      updated.push('email');
      await waitFromRange(page, payload.schedule_time_between_actions ?? config.waitRanges.wait_time_between_actions);
    }
  }

  if (payload.password && payload.currentPassword) {
    await page.goto(X_URLS.passwordSettings, { waitUntil: 'domcontentloaded' });
    const inputs = page.locator('input[type="password"]');
    if (await inputs.count()) {
      await inputs.nth(0).fill(payload.currentPassword);
      if ((await inputs.count()) > 1) await inputs.nth(1).fill(payload.password);
      if ((await inputs.count()) > 2) await inputs.nth(2).fill(payload.password);
      await page.click(SELECTORS.settingsDetailSave).catch(() => undefined);
      updated.push('password');
      await waitFromRange(page, payload.schedule_time_between_actions ?? config.waitRanges.wait_time_between_actions);
    }
  }

  if (payload.logoutAllSessions) {
    await page.goto(X_URLS.sessions, { waitUntil: 'domcontentloaded' });
    const logoutButton = page.getByRole('button', { name: /log out from all devices|log out all/i }).first();
    if (await logoutButton.count()) {
      await logoutButton.click();
      await page.click(SELECTORS.alertDialogConfirm).catch(async () => page.click(SELECTORS.confirmationSheet));
      updated.push('sessions');
    }
  }

  logger.info('Security updated', { updated });
  return { updated };
}
