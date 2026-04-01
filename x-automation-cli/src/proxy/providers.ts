import axios from 'axios';

const PROVIDERS = {
  kiot_proxy: 'https://api.kiotproxy.com/api',
  '2proxy_v1': 'https://2proxy.top/api/v1',
  '2proxy_v2': 'https://2proxy.top/api/v2',
  proxymart: 'https://api.proxymart.net/api',
  zingproxy: 'https://api.zingproxy.com',
  tmproxy: 'https://tmproxy.com/api',
  wwproxy: 'https://wwproxy.com/api/client',
  proxyxoay: 'https://proxyxoay.shop',
  'proxy.vn': 'https://proxy.vn'
} as const;

export type ProviderName = keyof typeof PROVIDERS;

export interface ProviderRotateOptions {
  apiKey: string;
  proxyId?: string;
  packageId?: string;
  sessionId?: string;
}

export async function rotateProviderIp(provider: ProviderName, options: ProviderRotateOptions): Promise<any> {
  const client = axios.create({ baseURL: PROVIDERS[provider], timeout: 30000 });
  const request = getRotateRequest(provider, options);
  const response = await client.request({ method: request.method, url: request.url, params: request.params, data: request.data });
  return normalizeProviderResponse(provider, response.data);
}

export async function fetchProviderProxyList(provider: ProviderName, options: ProviderRotateOptions): Promise<any> {
  const client = axios.create({ baseURL: PROVIDERS[provider], timeout: 30000 });
  const request = getListRequest(provider, options);
  if (!request) return null;
  const response = await client.request({ method: request.method, url: request.url, params: request.params, data: request.data }).catch(() => null);
  return response ? normalizeProviderResponse(provider, response.data) : null;
}

export async function lookupIp(ipCheckUrl: string): Promise<any> {
  const response = await axios.get(ipCheckUrl, { timeout: 30000 });
  return response.data;
}

function getRotateRequest(provider: ProviderName, options: ProviderRotateOptions): { method: 'GET' | 'POST'; url: string; params?: Record<string, unknown>; data?: Record<string, unknown> } {
  switch (provider) {
    case 'tmproxy':
      return { method: 'POST', url: '/proxy/rotate', data: { api_key: options.apiKey, id: options.proxyId } };
    case 'kiot_proxy':
      return { method: 'GET', url: '/changeProxy.php', params: { key: options.apiKey, packageId: options.packageId ?? options.proxyId } };
    case '2proxy_v1':
      return { method: 'GET', url: '/change-ip', params: { apiKey: options.apiKey, id: options.proxyId } };
    case '2proxy_v2':
      return { method: 'POST', url: '/rotate', data: { apiKey: options.apiKey, proxy_id: options.proxyId } };
    case 'proxymart':
      return { method: 'POST', url: '/change-ip', data: { api_key: options.apiKey, proxy_id: options.proxyId } };
    case 'zingproxy':
      return { method: 'POST', url: '/rotate', data: { apiKey: options.apiKey, sessionId: options.sessionId ?? options.proxyId } };
    case 'wwproxy':
      return { method: 'GET', url: '/change-ip', params: { api: options.apiKey, id: options.proxyId } };
    case 'proxyxoay':
      return { method: 'POST', url: '/api/changeIp', data: { key: options.apiKey, proxy_id: options.proxyId } };
    case 'proxy.vn':
      return { method: 'POST', url: '/api/rotate', data: { api_key: options.apiKey, proxy_id: options.proxyId } };
  }
}

function getListRequest(provider: ProviderName, options: ProviderRotateOptions): { method: 'GET' | 'POST'; url: string; params?: Record<string, unknown>; data?: Record<string, unknown> } | null {
  switch (provider) {
    case 'zingproxy':
      return { method: 'GET', url: '/getProxyListZing', params: { apiKey: options.apiKey } };
    case 'tmproxy':
      return { method: 'GET', url: '/proxy/list', params: { api_key: options.apiKey } };
    case '2proxy_v1':
      return { method: 'GET', url: '/proxy-list', params: { apiKey: options.apiKey } };
    case '2proxy_v2':
      return { method: 'GET', url: '/list', params: { apiKey: options.apiKey } };
    case 'kiot_proxy':
      return { method: 'GET', url: '/getProxy.php', params: { key: options.apiKey } };
    case 'wwproxy':
      return { method: 'GET', url: '/list', params: { api: options.apiKey } };
    default:
      return { method: 'GET', url: '/list', params: { apiKey: options.apiKey } };
  }
}

function normalizeProviderResponse(provider: ProviderName, data: any): any {
  const success = data?.success !== undefined ? data.success : data?.status === true || data?.code === 0 || data?.Code === 0;
  const message = data?.message ?? data?.msg ?? data?.description ?? data?.Message;
  const ip = data?.ip ?? data?.currentIp ?? data?.data?.ip ?? data?.proxy?.ip;
  const proxies = data?.proxies ?? data?.data ?? data?.list ?? data?.proxy_list;
  return {
    provider,
    success,
    message,
    ip,
    proxies,
    raw: data
  };
}
