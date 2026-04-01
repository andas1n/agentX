import type { Logger } from 'winston';
import type { AppConfig } from '../config';
import type { AppDatabase } from '../db/db';
import { launchAccountSession } from '../browser/manager';
import { ensureLoggedIn } from '../modules/login';
import type { JobPayload } from '../types/jobs';
import { prepareAuthenticatedFetch } from '../modules/common';
import { runDmModule } from '../modules/dm';
import { runSeedingModule } from '../modules/seeding';
import { runInteractionModule } from '../modules/interaction';
import { runScanModule } from '../modules/scan';
import { runCommunityModule } from '../modules/community';
import { runChangeInfoModule } from '../modules/changeInfo';
import { runChangeSecurityModule } from '../modules/changeSecurity';
import { AiContentService } from '../ai/content';
import { ProxyManager } from '../proxy/manager';

export async function runJobWorker(
  config: AppConfig,
  db: AppDatabase,
  logger: Logger,
  jobId: string,
  payload: JobPayload
): Promise<unknown> {
  const account = db.getAccount(payload.accountUid);
  if (!account) throw new Error(`Unknown account: ${payload.accountUid}`);

  const session = await launchAccountSession(config, db, account);
  const ai = new AiContentService(config);
  const proxyManager = new ProxyManager(config, db);
  try {
    await proxyManager.rotateIfConfigured().catch(() => null);
    await ensureLoggedIn(session.page, account, config, logger);
    await prepareAuthenticatedFetch(session.page, account.token);

    switch (payload.module) {
      case 'dm':
        return runDmModule(config, logger, session.page, payload);
      case 'seeding':
        return runSeedingModule(config, logger, session.page, payload, ai, account.uid);
      case 'interaction':
        return runInteractionModule(config, logger, session.page, payload, ai);
      case 'scan':
        return runScanModule(config, logger, session.page, payload, db, jobId);
      case 'community':
        return runCommunityModule(config, logger, session.page, payload, ai);
      case 'change-info':
        return runChangeInfoModule(config, logger, session.page, payload);
      case 'change-security':
        return runChangeSecurityModule(config, logger, session.page, payload);
      default:
        throw new Error(`Unsupported module: ${(payload as JobPayload).module}`);
    }
  } finally {
    await session.close();
  }
}
