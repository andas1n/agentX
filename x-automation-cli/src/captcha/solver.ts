import type { Page } from 'playwright';
import type { Logger } from 'winston';
import type { AppConfig } from '../config';
import { CaptchaProviderClient, type CaptchaProviderName } from './providers';

const HCAPTCHA_SELECTORS = {
  challengeContainer: '.challenge-container',
  canvas: '.challenge-container canvas[role="img"]',
  grid: '.challenge-container [class="task-grid"]',
  prompt: '.prompt-text span',
  submitButton: 'div[class*="verify-captcha-submit-button" i]'
} as const;

const TIKTOK_SELECTORS = {
  image: '#captcha-verify-image',
  slider: '#secsdk-captcha-drag-wrapper',
  objects: '[class*="captcha"]>[role="main"] [class*="cap-items-center"] img',
  submitButton: '[class*="captcha-verify-container"] [class="TUXButton-label"]',
  alternativeSubmitButton: 'div[class*="verify-captcha-submit-button" i]'
} as const;

const RECAPTCHA_SELECTORS = {
  iframe: 'iframe[src*="recaptcha"]',
  response: 'textarea[name="g-recaptcha-response"]'
} as const;

const CLOUDFLARE_SELECTORS = {
  challenge: 'iframe[src*="challenges.cloudflare.com"], [name="cf-turnstile-response"]',
  response: 'textarea[name="cf-turnstile-response"], input[name="cf-turnstile-response"]'
} as const;

export async function solveCaptchaIfPresent(page: Page, config: AppConfig, logger: Logger): Promise<boolean> {
  if (!config.captcha.provider || !config.captcha.apiKey) return false;
  const provider = new CaptchaProviderClient(config.captcha.provider as CaptchaProviderName, config.captcha.apiKey);

  if (await page.locator(HCAPTCHA_SELECTORS.challengeContainer).count()) {
    return solveHCaptcha(page, config, logger, provider);
  }
  if (await page.locator(TIKTOK_SELECTORS.image).count() || await page.locator(TIKTOK_SELECTORS.slider).count()) {
    return solveTikTokCaptcha(page, config, logger, provider);
  }
  if (await page.locator(RECAPTCHA_SELECTORS.iframe).count() || await page.locator(RECAPTCHA_SELECTORS.response).count()) {
    return solveRecaptcha(page, config, logger, provider);
  }
  if (await page.locator(CLOUDFLARE_SELECTORS.challenge).count()) {
    return solveCloudflare(page, config, logger, provider);
  }

  return false;
}

async function solveHCaptcha(page: Page, config: AppConfig, logger: Logger, provider: CaptchaProviderClient): Promise<boolean> {
  const prompt = await page.locator(HCAPTCHA_SELECTORS.prompt).first().textContent().catch(() => null);

  if (await page.locator(HCAPTCHA_SELECTORS.canvas).count()) {
    const image = await page.locator(HCAPTCHA_SELECTORS.canvas).first().screenshot({ type: 'png' });
    const taskId = await provider.createTask({
      type: 'HCaptchaImageTask',
      websiteURL: page.url(),
      body: image.toString('base64'),
      comment: prompt ?? undefined
    });
    logger.info('Created hcaptcha canvas task', { taskId });
    const solved = await pollResult(provider, taskId, config);
    await clickCoords(page, solved.solution?.coords ?? []);
    await submitCaptcha(page, provider, taskId, [HCAPTCHA_SELECTORS.submitButton]);
    return true;
  }

  if (await page.locator(HCAPTCHA_SELECTORS.grid).count()) {
    const images = await page.locator(`${HCAPTCHA_SELECTORS.grid} [class="task"] [class="task-image"] [class="image"]`).evaluateAll((els) =>
      els.map((el) => {
        const style = window.getComputedStyle(el as HTMLElement);
        const match = style.backgroundImage.match(/url\(["']?(.*?)["']?\)/);
        return match?.[1] ?? '';
      })
    );
    const taskId = await provider.createTask({
      type: 'HCaptchaTaskProxyless',
      websiteURL: page.url(),
      images,
      comment: prompt ?? undefined
    });
    logger.info('Created hcaptcha grid task', { taskId });
    const solved = await pollResult(provider, taskId, config);
    await clickGrid(page, solved.solution?.box ?? []);
    await submitCaptcha(page, provider, taskId, [HCAPTCHA_SELECTORS.submitButton]);
    return true;
  }

  return false;
}

async function solveTikTokCaptcha(page: Page, config: AppConfig, logger: Logger, provider: CaptchaProviderClient): Promise<boolean> {
  if (await page.locator(TIKTOK_SELECTORS.slider).count()) {
    const image = await page.locator(TIKTOK_SELECTORS.image).first().screenshot({ type: 'png' }).catch(() => Buffer.from(''));
    const taskId = await provider.createTask({
      type: 'TiktokSliderWebTask',
      websiteURL: page.url(),
      body: image.toString('base64') || undefined
    });
    logger.info('Created tiktok slider task', { taskId });
    const solved = await pollResult(provider, taskId, config);
    const endX = solved.solution?.coords?.[0]?.x ?? 260;
    await dragSlider(page, endX);
    await submitCaptcha(page, provider, taskId, [TIKTOK_SELECTORS.submitButton, TIKTOK_SELECTORS.alternativeSubmitButton]);
    return true;
  }

  if (await page.locator(TIKTOK_SELECTORS.objects).count()) {
    const images = await page.locator(TIKTOK_SELECTORS.objects).evaluateAll((els) =>
      els.map((el) => (el as HTMLImageElement).src).filter(Boolean)
    );
    const taskId = await provider.createTask({
      type: 'TiktokSelectObjectWebTask',
      websiteURL: page.url(),
      images
    });
    logger.info('Created tiktok object task', { taskId });
    const solved = await pollResult(provider, taskId, config);
    await clickGrid(page, solved.solution?.box ?? [], TIKTOK_SELECTORS.objects);
    await submitCaptcha(page, provider, taskId, [TIKTOK_SELECTORS.submitButton, TIKTOK_SELECTORS.alternativeSubmitButton]);
    return true;
  }

  return false;
}

async function solveRecaptcha(page: Page, config: AppConfig, logger: Logger, provider: CaptchaProviderClient): Promise<boolean> {
  const websiteKey = await extractWebsiteKey(page, 'recaptcha') ?? config.captcha.defaultWebsiteKey;
  if (!websiteKey) return false;
  const taskId = await provider.createTask({
    type: 'RecaptchaV2TaskProxyless',
    websiteURL: page.url(),
    websiteKey
  });
  logger.info('Created recaptcha task', { taskId });
  const solved = await pollResult(provider, taskId, config);
  const token = solved.solution?.gRecaptchaResponse ?? solved.solution?.token;
  if (!token) throw new Error('Missing recaptcha token');
  await injectToken(page, RECAPTCHA_SELECTORS.response, token);
  await provider.reportTask([taskId]);
  return true;
}

async function solveCloudflare(page: Page, config: AppConfig, logger: Logger, provider: CaptchaProviderClient): Promise<boolean> {
  const websiteKey = await extractWebsiteKey(page, 'turnstile') ?? config.captcha.defaultWebsiteKey;
  if (!websiteKey) return false;
  const taskId = await provider.createTask({
    type: 'cloudflareChallenge',
    websiteURL: page.url(),
    websiteKey
  });
  logger.info('Created cloudflare task', { taskId });
  const solved = await pollResult(provider, taskId, config);
  const token = solved.solution?.token ?? solved.solution?.gRecaptchaResponse;
  if (!token) throw new Error('Missing cloudflare token');
  await injectToken(page, CLOUDFLARE_SELECTORS.response, token);
  await provider.reportTask([taskId]);
  return true;
}

async function extractWebsiteKey(page: Page, mode: 'recaptcha' | 'turnstile'): Promise<string | null> {
  return page.evaluate((kind) => {
    const attrs = ['data-sitekey', 'sitekey'];
    const selectors = kind === 'recaptcha'
      ? ['[data-sitekey]', 'iframe[src*="recaptcha"]']
      : ['[data-sitekey]', 'iframe[src*="turnstile"]', '[name="cf-turnstile-response"]'];
    for (const selector of selectors) {
      for (const el of Array.from(document.querySelectorAll(selector))) {
        for (const attr of attrs) {
          const value = el.getAttribute?.(attr);
          if (value) return value;
        }
        const src = (el as HTMLIFrameElement).src;
        if (src) {
          const match = src.match(/[?&]k=([^&]+)/) || src.match(/[?&]sitekey=([^&]+)/);
          if (match?.[1]) return decodeURIComponent(match[1]);
        }
      }
    }
    return null;
  }, mode);
}

async function injectToken(page: Page, selector: string, token: string): Promise<void> {
  await page.evaluate(({ targetSelector, value }) => {
    const field = document.querySelector(targetSelector) as HTMLTextAreaElement | HTMLInputElement | null;
    if (!field) return;
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.dispatchEvent(new Event('change', { bubbles: true }));
  }, { targetSelector: selector, value: token });
}

async function pollResult(provider: CaptchaProviderClient, taskId: string, config: AppConfig) {
  for (let attempt = 0; attempt < config.captcha.maxAttempts; attempt += 1) {
    const result = await provider.getTaskResult(taskId);
    if (result.raw?.status === 'ready' || result.solution) {
      return result;
    }
    if (result.raw?.status === 'fail' || result.raw?.errorId) {
      throw new Error(result.raw?.errorDescription ?? 'Captcha solve failed');
    }
    await new Promise((resolve) => setTimeout(resolve, config.captcha.pollIntervalMs));
  }
  throw new Error('Captcha solve timed out');
}

async function clickCoords(page: Page, coords: Array<{ x: number; y: number }>): Promise<void> {
  for (const coord of coords) {
    await page.mouse.click(coord.x, coord.y);
  }
}

async function clickGrid(page: Page, boxes: number[], selector = '.challenge-container [class="task-grid"] [class="task"]'): Promise<void> {
  const cells = page.locator(selector);
  for (const box of boxes) {
    const index = Math.max(0, box - 1);
    if (await cells.nth(index).count()) {
      await cells.nth(index).click();
    }
  }
}

async function dragSlider(page: Page, endX: number): Promise<void> {
  const slider = page.locator(TIKTOK_SELECTORS.slider).first();
  const box = await slider.boundingBox();
  if (!box) throw new Error('Unable to find captcha slider');
  const startX = box.x + box.width / 2;
  const startY = box.y + box.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(box.x + Math.max(10, Math.min(endX, box.width + 20)), startY, { steps: 12 });
  await page.mouse.up();
}

async function submitCaptcha(page: Page, provider: CaptchaProviderClient, taskId: string, selectors: string[]): Promise<void> {
  for (const selector of selectors) {
    if (await page.locator(selector).count()) {
      await page.locator(selector).first().click().catch(() => undefined);
    }
  }
  await provider.reportTask([taskId]);
}
