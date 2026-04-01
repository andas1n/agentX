import type { Page } from 'playwright';
import type { Logger } from 'winston';
import type { AppConfig } from '../config';
import { SELECTORS, XPATHS, X_URLS } from '../constants';
import type { AccountRecord } from '../types/jobs';
import { solveCaptchaIfPresent } from '../captcha/solver';

export async function ensureLoggedIn(page: Page, account: AccountRecord, config?: AppConfig, logger?: Logger): Promise<void> {
  if (account.cookie || account.token) {
    await restoreSessionCookies(page, account);
    await page.goto(X_URLS.home, { waitUntil: 'networkidle' });
    if (!page.url().includes('/login')) return;
  }

  await performLogin(page, account, config, logger);
}

async function restoreSessionCookies(page: Page, account: AccountRecord): Promise<void> {
  const context = page.context();
  const cookieEntries = parseCookieString(account.cookie ?? '');
  if (account.token) {
    cookieEntries.push({ name: 'auth_token', value: account.token });
  }
  await context.addCookies(cookieEntries.map((cookie) => ({
    name: cookie.name,
    value: cookie.value,
    domain: '.x.com',
    path: '/',
    httpOnly: false,
    secure: true,
    sameSite: 'Lax' as const
  })));
}

async function performLogin(page: Page, account: AccountRecord, config?: AppConfig, logger?: Logger): Promise<void> {
  if (!account.uid || !account.password) {
    throw new Error(`Account ${account.uid} is missing cookie auth and password fallback`);
  }

  await page.goto(X_URLS.login, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector(SELECTORS.loginTextInput, { timeout: 30000 });
  await page.fill(SELECTORS.loginTextInput, account.uid);
  await page.keyboard.press('Enter');
  if (config && logger) {
    await solveCaptchaIfPresent(page, config, logger).catch(() => false);
  }

  const numeric = page.locator(SELECTORS.loginNumericInput);
  if (await numeric.count()) {
    if (!account.twoFa) throw new Error(`Account ${account.uid} requires numeric challenge input`);
    await numeric.first().fill(account.twoFa);
    await page.keyboard.press('Enter');
  }

  const pinInput = page.locator(`xpath=${XPATHS.pinCodeInput}`);
  if (await pinInput.count()) {
    if (!account.twoFa) throw new Error(`Account ${account.uid} requires 2FA pin`);
    await pinInput.first().fill(account.twoFa);
    await page.keyboard.press('Enter');
  }

  await page.getByLabel(/password/i).fill(account.password);
  await page.keyboard.press('Enter');
  if (config && logger) {
    await solveCaptchaIfPresent(page, config, logger).catch(() => false);
  }
  await page.waitForURL(/x\.com\/(home|i\/flow)/, { timeout: 60000 });
}

function parseCookieString(cookieString: string): Array<{ name: string; value: string }> {
  return cookieString
    .split(';')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const [name, ...rest] = entry.split('=');
      return { name, value: rest.join('=') };
    });
}
