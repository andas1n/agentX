import type { AppConfig } from '../config';
import type { AppDatabase } from '../db/db';
import { fetchProviderProxyList, lookupIp, rotateProviderIp, type ProviderName } from './providers';

export class ProxyManager {
  constructor(private readonly config: AppConfig, private readonly db: AppDatabase) {}

  async rotateIfConfigured(threadId?: string): Promise<{ before: any; after: any; rotation: any; proxies?: any } | null> {
    if (!this.config.proxy.provider || !this.config.proxy.apiKey) return null;
    const before = await lookupIp(this.config.proxy.ipCheckUrl);
    const rotation = await rotateProviderIp(this.config.proxy.provider as ProviderName, {
      apiKey: this.config.proxy.apiKey,
      proxyId: this.config.proxy.proxyId,
      packageId: this.config.proxy.packageId,
      sessionId: this.config.proxy.sessionId
    });
    const after = await lookupIp(this.config.proxy.ipCheckUrl);
    const proxies = await fetchProviderProxyList(this.config.proxy.provider as ProviderName, {
      apiKey: this.config.proxy.apiKey,
      proxyId: this.config.proxy.proxyId,
      packageId: this.config.proxy.packageId,
      sessionId: this.config.proxy.sessionId
    });
    this.db.logProxy(this.config.proxy.provider, JSON.stringify(rotation));
    this.db.recordIpChange(before?.ip ?? null, after?.ip ?? 'unknown', this.config.proxy.provider, before?.ip === after?.ip, 1);
    if (threadId) {
      this.db.upsertSession(threadId, 'Active');
    }
    if (rotation && rotation.success === false) {
      throw new Error(rotation.message ?? `Proxy rotation failed for ${this.config.proxy.provider}`);
    }
    return { before, after, rotation, proxies };
  }
}
