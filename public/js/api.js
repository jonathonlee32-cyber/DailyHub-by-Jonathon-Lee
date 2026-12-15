const isTauri = () => Boolean(window.__TAURI__?.core?.invoke);

async function tauriInvoke(cmd, args = {}) {
  return window.__TAURI__.core.invoke(cmd, args);
}

export const api = {
  isNativeDesktop() {
    return isTauri();
  },

  async getAppInfo() {
    if (isTauri()) {
      return tauriInvoke('app_info');
    }
    const res = await fetch('/api/health');
    return res.json();
  },

  async loadData() {
    if (isTauri()) {
      return tauriInvoke('load_data');
    }
    const res = await fetch('/api/data');
    if (!res.ok) throw new Error('无法读取本地数据');
    return res.json();
  },

  async saveData(data) {
    if (isTauri()) {
      return tauriInvoke('save_data', { data });
    }
    const res = await fetch('/api/data', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error('保存数据失败');
    return res.json();
  },

  async resetData() {
    if (isTauri()) {
      return tauriInvoke('reset_data');
    }
    const res = await fetch('/api/data/reset', { method: 'POST' });
    if (!res.ok) throw new Error('重置数据失败');
    return res.json();
  },

  async openTarget(target, type = 'auto') {
    if (isTauri()) {
      return tauriInvoke('open_target', { target, entryType: type });
    }
    const res = await fetch('/api/open', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target, type })
    });
    return res.json();
  },

  /**
   * 调用 Tauri 2.0 系统原生文件/文件夹选择对话框
   * mode: 'folder' | 'pdf' | 'file'
   */
  async pickPath(mode = 'file') {
    if (!isTauri() || !window.__TAURI__?.dialog?.open) {
      return null;
    }
    const options =
      mode === 'folder'
        ? { directory: true, multiple: false, title: '选择本地文件夹' }
        : mode === 'pdf'
          ? {
              directory: false,
              multiple: false,
              title: '选择本地 PDF 文件',
              filters: [{ name: 'PDF 文档', extensions: ['pdf'] }]
            }
          : { directory: false, multiple: false, title: '选择本地文件' };

    const selected = await window.__TAURI__.dialog.open(options);
    return typeof selected === 'string' ? selected : null;
  },

  async getSyncStatus() {
    if (isTauri()) {
      return tauriInvoke('sync_status');
    }
    const res = await fetch('/api/sync/status');
    return res.json();
  },

  async updateSyncConfig(config) {
    if (isTauri()) {
      return tauriInvoke('sync_config', { config });
    }
    const res = await fetch('/api/sync/config', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(config)
    });
    return res.json();
  },

  async pushSync() {
    if (isTauri()) {
      return tauriInvoke('sync_push');
    }
    const res = await fetch('/api/sync/push', { method: 'POST' });
    return res.json();
  },

  async pullSync() {
    if (isTauri()) {
      return tauriInvoke('sync_pull');
    }
    const res = await fetch('/api/sync/pull', { method: 'POST' });
    return res.json();
  }
};
