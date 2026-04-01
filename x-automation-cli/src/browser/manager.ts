import { chromium, type BrowserContext, type Page } from 'playwright';
import type { AppConfig } from '../config';
import type { AppDatabase } from '../db/db';
import type { AccountRecord } from '../types/jobs';
import { installHumanSimulation } from './humanize';

export interface BrowserSession {
  context: BrowserContext;
  page: Page;
  profilePath: string;
  close: () => Promise<void>;
}

export async function launchAccountSession(config: AppConfig, db: AppDatabase, account: AccountRecord): Promise<BrowserSession> {
  const proxy = parseProxy(account.proxy);
  const profile = db.ensureChromeProfile(account.uid, config.paths.profilesDir);
  const launchOptions: Parameters<typeof chromium.launchPersistentContext>[1] = {
    executablePath: config.paths.chromeExecutablePath,
    headless: false,
    proxy,
    userAgent: account.userAgent,
    viewport: { width: 1400, height: 960 }
  };

  const context = await chromium.launchPersistentContext(profile.profilePath, launchOptions);
  const page = context.pages()[0] ?? await context.newPage();
  await installHumanSimulation(page);

  return {
    context,
    page,
    profilePath: profile.profilePath,
    close: async () => {
      await context.close();
    }
  };
}

function parseProxy(proxy?: string): { server: string; username?: string; password?: string } | undefined {
  if (!proxy) return undefined;
  const parsed = new URL(proxy.includes('://') ? proxy : `http://${proxy}`);
  return {
    server: `${parsed.protocol}//${parsed.hostname}:${parsed.port}`,
    username: parsed.username || undefined,
    password: parsed.password || undefined
  };
}
