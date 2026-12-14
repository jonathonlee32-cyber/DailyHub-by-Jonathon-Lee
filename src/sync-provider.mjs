/**
 * 云端同步抽象层（CloudSyncProvider）
 *
 * DailyHub 默认遵循 Local-First（本地优先）原则，所有读写直接落盘到本地 JSON。
 * 本模块预留标准化云端同步协议，后续可无缝接入：
 * - 自建 REST / WebDAV 后端
 * - Supabase / Cloudflare Workers + KV / D1
 * - GitHub Gist / Private Repo 同步
 */

export class CloudSyncService {
  constructor(storageEngine) {
    this.storage = storageEngine;
  }

  getStatus() {
    const data = this.storage.read();
    const cfg = data.meta?.syncConfig || {};
    return {
      mode: 'local-first',
      enabled: Boolean(cfg.enabled),
      provider: cfg.provider || 'none',
      endpoint: cfg.endpoint || '',
      hasApiKey: Boolean(cfg.apiKey),
      autoSync: Boolean(cfg.autoSync),
      localUpdatedAt: data.meta?.updatedAt || null,
      lastSyncAt: data.meta?.lastSyncAt || null,
      supportedProviders: [
        { id: 'none', name: '仅本地运行（默认）' },
        { id: 'custom-rest', name: '自定义 REST 云端接口（预留标准协议）' },
        { id: 'supabase', name: 'Supabase（预留扩展）' },
        { id: 'cloudflare-kv', name: 'Cloudflare Workers（预留扩展）' }
      ]
    };
  }

  updateConfig(newConfig) {
    const data = this.storage.read();
    const prev = data.meta?.syncConfig || {};
    data.meta = {
      ...(data.meta || {}),
      syncConfig: {
        enabled: Boolean(newConfig.enabled),
        provider: newConfig.provider || prev.provider || 'none',
        endpoint: String(newConfig.endpoint ?? prev.endpoint ?? '').trim(),
        apiKey: newConfig.apiKey !== undefined ? String(newConfig.apiKey).trim() : (prev.apiKey || ''),
        autoSync: Boolean(newConfig.autoSync)
      }
    };
    this.storage.write(data);
    return this.getStatus();
  }

  /**
   * 推送本地快照到云端（标准 REST 预留协议：PUT {endpoint}）
   */
  async push() {
    const data = this.storage.read();
    const cfg = data.meta?.syncConfig || {};
    if (!cfg.enabled || cfg.provider === 'none' || !cfg.endpoint) {
      return {
        ok: false,
        code: 'SYNC_NOT_CONFIGURED',
        message: '云端同步尚未启用或未填写 Endpoint。当前数据已安全保存在本地。'
      };
    }

    const headers = { 'Content-Type': 'application/json' };
    if (cfg.apiKey) {
      headers['Authorization'] = `Bearer ${cfg.apiKey}`;
    }

    const res = await fetch(cfg.endpoint, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        schemaVersion: data.meta?.schemaVersion || '0.0.1',
        pushedAt: new Date().toISOString(),
        payload: data
      })
    });

    if (!res.ok) {
      return {
        ok: false,
        code: 'REMOTE_ERROR',
        message: `云端推送失败（HTTP ${res.status}）。`
      };
    }

    data.meta.lastSyncAt = new Date().toISOString();
    this.storage.write(data);
    return {
      ok: true,
      lastSyncAt: data.meta.lastSyncAt,
      message: '已成功推送本地数据快照至云端。'
    };
  }

  /**
   * 从云端拉取快照（标准 REST 预留协议：GET {endpoint}）
   */
  async pull() {
    const data = this.storage.read();
    const cfg = data.meta?.syncConfig || {};
    if (!cfg.enabled || cfg.provider === 'none' || !cfg.endpoint) {
      return {
        ok: false,
        code: 'SYNC_NOT_CONFIGURED',
        message: '云端同步尚未启用或未填写 Endpoint。'
      };
    }

    const headers = {};
    if (cfg.apiKey) {
      headers['Authorization'] = `Bearer ${cfg.apiKey}`;
    }

    const res = await fetch(cfg.endpoint, { method: 'GET', headers });
    if (!res.ok) {
      return {
        ok: false,
        code: 'REMOTE_ERROR',
        message: `云端拉取失败（HTTP ${res.status}）。`
      };
    }

    const remote = await res.json();
    const payload = remote.payload || remote;
    if (!payload || !Array.isArray(payload.areas) || !Array.isArray(payload.tasks)) {
      return {
        ok: false,
        code: 'INVALID_REMOTE_PAYLOAD',
        message: '云端返回的数据格式不符合 DailyHub 协议。'
      };
    }

    payload.meta = {
      ...(payload.meta || {}),
      syncConfig: cfg,
      lastSyncAt: new Date().toISOString()
    };
    const saved = this.storage.write(payload);
    return {
      ok: true,
      data: saved,
      lastSyncAt: saved.meta.lastSyncAt,
      message: '已从云端拉取最新数据并更新本地存储。'
    };
  }
}
