import type { Logger } from 'winston';
import type { AppConfig } from '../config';
import { SELECTORS } from '../constants';
import type { DmJobPayload } from '../types/jobs';
import { openProfileIntent, waitFromRange } from './common';

export async function runDmModule(config: AppConfig, logger: Logger, page: import('playwright').Page, payload: DmJobPayload): Promise<{ sent: number }> {
  let sent = 0;
  for (const profileId of payload.profileIds) {
    for (const message of payload.messages) {
      await openProfileIntent(page, profileId);
      await page.waitForSelector(SELECTORS.dmFromProfile, { timeout: 30000 });
      await page.click(SELECTORS.dmFromProfile);
      await page.waitForSelector(SELECTORS.dmComposerTextArea, { timeout: 30000 });
      await page.click(SELECTORS.dmComposerTextInput).catch(() => undefined);
      await page.fill(SELECTORS.dmComposerTextArea, message);
      await page.click(SELECTORS.dmComposerSend);
      sent += 1;
      logger.info('DM sent', { profileId });
      await waitFromRange(page, config.waitRanges.wait_time_between_messages);
    }
  }
  return { sent };
}
