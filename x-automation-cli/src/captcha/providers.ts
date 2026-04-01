import axios from 'axios';

const PROVIDER_BASE_URLS = {
  omocaptcha: 'https://api.omocaptcha.com/v2',
  anticaptcha: 'https://anticaptcha.top/api',
  '2captcha': 'https://api.2captcha.com',
  achicaptcha: 'https://api.achicaptcha.com',
  capsolver: 'https://api.capsolver.com'
} as const;

export type CaptchaProviderName = keyof typeof PROVIDER_BASE_URLS;

export interface CaptchaTaskRequest {
  type: string;
  websiteURL: string;
  websiteKey?: string;
  body?: string;
  comment?: string;
  images?: string[];
  image?: string;
  enterprisePayload?: Record<string, unknown>;
  action?: string;
  data?: string;
}

export interface CaptchaTaskResult {
  taskId: string;
  solution?: {
    token?: string;
    gRecaptchaResponse?: string;
    coords?: Array<{ x: number; y: number }>;
    box?: number[];
  };
  raw: any;
}

export class CaptchaProviderClient {
  constructor(private readonly provider: CaptchaProviderName, private readonly apiKey: string) {}

  async createTask(task: CaptchaTaskRequest): Promise<string> {
    const response = await axios.post(`${PROVIDER_BASE_URLS[this.provider]}/createTask`, buildCreatePayload(this.provider, this.apiKey, task), { timeout: 30000 });
    const taskId = normalizeTaskId(response.data)?.toString();
    if (!taskId) {
      throw new Error(response.data?.errorDescription ?? 'Captcha createTask failed');
    }
    return taskId;
  }

  async getTaskResult(taskId: string): Promise<CaptchaTaskResult> {
    const response = await axios.post(`${PROVIDER_BASE_URLS[this.provider]}/getTaskResult`, buildResultPayload(this.provider, this.apiKey, taskId), { timeout: 30000 });
    const normalized = normalizeResultPayload(response.data);
    return {
      taskId,
      solution: normalized.solution,
      raw: normalized.raw
    };
  }

  async reportTask(taskIds: string[]): Promise<void> {
    await axios.post(`${PROVIDER_BASE_URLS[this.provider]}/reportTask`, buildReportPayload(this.provider, this.apiKey, taskIds), { timeout: 30000 }).catch(() => undefined);
  }
}

function buildCreatePayload(provider: CaptchaProviderName, apiKey: string, task: CaptchaTaskRequest): Record<string, unknown> {
  if (provider === '2captcha') {
    return {
      clientKey: apiKey,
      task: {
        type: task.type,
        websiteURL: task.websiteURL,
        websiteKey: task.websiteKey,
        body: task.body ?? task.image,
        comment: task.comment,
        imgInstructions: task.images?.[0],
        enterprisePayload: task.enterprisePayload,
        action: task.action,
        data: task.data
      }
    };
  }
  if (provider === 'capsolver') {
    return {
      clientKey: apiKey,
      task: {
        type: task.type,
        websiteURL: task.websiteURL,
        websiteKey: task.websiteKey,
        body: task.body ?? task.image,
        images: task.images,
        enterprisePayload: task.enterprisePayload,
        pageAction: task.action,
        metadata: task.data ? { data: task.data } : undefined
      }
    };
  }
  if (provider === 'anticaptcha' || provider === 'achicaptcha') {
    return {
      clientKey: apiKey,
      task: {
        type: task.type,
        websiteURL: task.websiteURL,
        websiteKey: task.websiteKey,
        body: task.body ?? task.image,
        images: task.images,
        comment: task.comment,
        enterprisePayload: task.enterprisePayload,
        action: task.action,
        data: task.data
      }
    };
  }
  return { clientKey: apiKey, task };
}

function buildResultPayload(provider: CaptchaProviderName, apiKey: string, taskId: string): Record<string, unknown> {
  if (provider === '2captcha') {
    return { clientKey: apiKey, taskId };
  }
  return { clientKey: apiKey, taskId };
}

function buildReportPayload(provider: CaptchaProviderName, apiKey: string, taskIds: string[]): Record<string, unknown> {
  if (provider === '2captcha') {
    return { clientKey: apiKey, taskIds };
  }
  return { clientKey: apiKey, taskIds };
}

function normalizeTaskId(data: any): string | number | undefined {
  return data?.taskId ?? data?.task_id ?? data?.request;
}

function normalizeResultPayload(data: any): { solution: CaptchaTaskResult['solution']; raw: any } {
  const solution = data?.solution ?? data?.request ?? data?.data ?? {};
  if (typeof solution === 'string') {
    return {
      solution: {
        token: solution,
        gRecaptchaResponse: solution
      },
      raw: { ...data, status: data?.status ?? 'ready' }
    };
  }
  return {
    solution: {
      token: solution?.token ?? solution?.gRecaptchaResponse,
      gRecaptchaResponse: solution?.gRecaptchaResponse ?? solution?.token,
      coords: solution?.coords,
      box: solution?.box
    },
    raw: {
      ...data,
      status: data?.status ?? (solution ? 'ready' : undefined)
    }
  };
}
