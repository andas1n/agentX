import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import type { JobPayload } from './types/jobs';

const rangeSchema = z.tuple([z.number().nonnegative(), z.number().nonnegative()]);

export const configSchema = z.object({
  paths: z.object({
    dataDir: z.string().min(1),
    chromeExecutablePath: z.string().min(1),
    logsDir: z.string().min(1),
    exportDir: z.string().min(1),
    profilesDir: z.string().min(1).default('./profiles')
  }),
  queue: z.object({
    pollIntervalMs: z.number().int().positive().default(15000),
    maxWorkers: z.number().int().positive().default(2),
    maxAttempts: z.number().int().positive().default(3)
  }),
  proxy: z.object({
    provider: z.enum(['kiot_proxy', '2proxy_v1', '2proxy_v2', 'proxymart', 'zingproxy', 'tmproxy', 'wwproxy', 'proxyxoay', 'proxy.vn']).optional(),
    apiKey: z.string().optional(),
    proxyId: z.string().optional(),
    packageId: z.string().optional(),
    sessionId: z.string().optional(),
    ipCheckUrl: z.string().url().default('https://api.ip.sb/geoip/')
  }).default({ ipCheckUrl: 'https://api.ip.sb/geoip/' }),
  waitRanges: z.object({
    wait_time_between_actions: rangeSchema.default([20, 25]),
    wait_time_between_messages: rangeSchema.default([20, 25]),
    switch_account_time: z.number().nonnegative().default(20)
  }),
  ai: z.object({
    apiKey: z.string().optional(),
    model: z.string().default('gpt-4.1-mini')
  }).default({ model: 'gpt-4.1-mini' }),
  captcha: z.object({
    provider: z.enum(['omocaptcha', 'anticaptcha', '2captcha', 'achicaptcha', 'capsolver']).optional(),
    apiKey: z.string().optional(),
    pollIntervalMs: z.number().int().positive().default(1000),
    maxAttempts: z.number().int().positive().default(30),
    defaultWebsiteKey: z.string().optional()
  }).default({ pollIntervalMs: 1000, maxAttempts: 30 }),
  accounts: z.array(z.object({
    uid: z.string().min(1),
    password: z.string().optional(),
    twoFa: z.string().optional(),
    cookie: z.string().optional(),
    token: z.string().optional(),
    email: z.string().optional(),
    proxy: z.string().optional(),
    userAgent: z.string().optional(),
    categoryId: z.number().optional(),
    profileAssign: z.string().optional(),
    profileId: z.string().optional(),
    screenName: z.string().optional(),
    status: z.string().optional(),
    uuid: z.string().optional()
  })).default([]),
  jobs: z.array(z.custom<JobPayload>()).default([])
});

export type AppConfig = z.infer<typeof configSchema>;

export function loadConfig(configPath?: string): AppConfig {
  const resolvedPath = configPath ? path.resolve(configPath) : path.resolve(process.cwd(), 'config.json');
  const raw = fs.readFileSync(resolvedPath, 'utf8');
  const parsed = configSchema.parse(JSON.parse(raw));
  ensureDir(parsed.paths.dataDir);
  ensureDir(parsed.paths.logsDir);
  ensureDir(parsed.paths.exportDir);
  ensureDir(parsed.paths.profilesDir);
  return parsed;
}

export function ensureDir(target: string): void {
  fs.mkdirSync(target, { recursive: true });
}
