export const api = {
  async loadData() {
    const res = await fetch('/api/data');
    if (!res.ok) throw new Error('无法读取本地数据');
    return res.json();
  },

  async saveData(data) {
    const res = await fetch('/api/data', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error('保存数据失败');
    return res.json();
  },

  async resetData() {
    const res = await fetch('/api/data/reset', { method: 'POST' });
    if (!res.ok) throw new Error('重置数据失败');
    return res.json();
  },

  async openTarget(target, type = 'auto') {
    const res = await fetch('/api/open', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target, type })
    });
    return res.json();
  },

  async getSyncStatus() {
    const res = await fetch('/api/sync/status');
    return res.json();
  },

  async updateSyncConfig(config) {
    const res = await fetch('/api/sync/config', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(config)
    });
    return res.json();
  },

  async pushSync() {
    const res = await fetch('/api/sync/push', { method: 'POST' });
    return res.json();
  },

  async pullSync() {
    const res = await fetch('/api/sync/pull', { method: 'POST' });
    return res.json();
  }
};
