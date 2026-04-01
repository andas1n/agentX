import fs from 'node:fs';
import path from 'node:path';
import type { Logger } from 'winston';
import type { Page } from 'playwright';
import type { AppConfig } from '../config';
import { X_URLS } from '../constants';

export function randomBetween(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

export async function waitFromRange(page: Page, range: [number, number]): Promise<void> {
  await page.waitForTimeout(Math.round(randomBetween(range[0] * 1000, range[1] * 1000)));
}

export async function prepareAuthenticatedFetch(page: Page, token?: string): Promise<void> {
  if (!token) return;
  await page.evaluate((authToken) => {
    document.cookie = `auth_token=${authToken}`;
  }, token);
}

export async function fetchWithAccountAuth<T>(page: Page, url: string, body: unknown, method: 'POST' | 'GET' = 'POST'): Promise<T> {
  return page.evaluate(async ({ targetUrl, payload, targetMethod }) => {
    const ct0 = document.cookie.split('; ').find((entry) => entry.startsWith('ct0='))?.split('=')[1] ?? '';
    const authToken = document.cookie.split('; ').find((entry) => entry.startsWith('auth_token='))?.split('=')[1];
    if (authToken) {
      document.cookie = `auth_token=${authToken}`;
    }
    const response = await fetch(targetUrl, {
      method: targetMethod,
      credentials: 'include',
      headers: {
        'content-type': 'application/json',
        'x-csrf-token': ct0
      },
      body: targetMethod === 'POST' ? JSON.stringify(payload) : undefined
    });
    return response.json();
  }, { targetUrl: url, payload: body, targetMethod: method });
}

export function buildTweetUrl(screenName: string | undefined, tweetId: string): string {
  return `https://x.com/${screenName ?? 'i'}/status/${tweetId}`;
}

export function resolveExportPath(config: AppConfig, fileName: string): string {
  return path.join(config.paths.exportDir, fileName);
}

export async function maybeReadTextFile(filePath?: string): Promise<string | undefined> {
  if (!filePath) return undefined;
  return fs.readFileSync(filePath, 'utf8');
}

export function logStep(logger: Logger, message: string, extra?: Record<string, unknown>): void {
  logger.info(message, extra ?? {});
}

export async function openProfileIntent(page: Page, profileId: string): Promise<void> {
  await page.goto(`${X_URLS.profileIntent}${profileId}`, { waitUntil: 'domcontentloaded' });
}
