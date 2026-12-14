export function uid(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function daysUntil(dateStr) {
  if (!dateStr) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return null;
  const target = new Date(y, m - 1, d);
  return Math.round((target - today) / (1000 * 60 * 60 * 24));
}

export function formatCountdown(dateStr) {
  const diff = daysUntil(dateStr);
  if (diff === null) return { text: '无日期', cls: 'safe-text', days: null };
  if (diff < 0) return { text: `已逾期 ${Math.abs(diff)} 天`, cls: 'urgent-text', days: diff };
  if (diff === 0) return { text: '今天截止', cls: 'urgent-text', days: 0 };
  if (diff <= 3) return { text: `剩 ${diff} 天`, cls: 'urgent-text', days: diff };
  if (diff <= 10) return { text: `剩 ${diff} 天`, cls: 'warn-text', days: diff };
  return { text: `剩 ${diff} 天`, cls: 'safe-text', days: diff };
}

export function getAreaById(data, areaId) {
  return (data.areas || []).find((a) => a.id === areaId) || { id: '', name: '未分类', icon: '📌', color: '#64748b' };
}

export function getProjectById(data, projectId) {
  return (data.projects || []).find((p) => p.id === projectId) || null;
}

export function getTagById(data, tagId) {
  return (data.tags || []).find((t) => t.id === tagId) || null;
}

/**
 * 根据选中的标签列表，自动匹配关联的经验卡 / 流程卡（Playbook）
 */
export function getMatchedPlaybooks(data, tagIds = []) {
  if (!tagIds || tagIds.length === 0) return [];
  const set = new Set(tagIds);
  return (data.playbooks || []).filter((pb) => (pb.tagIds || []).some((id) => set.has(id)));
}

/**
 * 根据任务的直接绑定 promptIds 以及标签匹配，聚合相关提示词（Prompt）
 */
export function getMatchedPrompts(data, promptIds = [], tagIds = []) {
  const directSet = new Set(promptIds || []);
  const tagSet = new Set(tagIds || []);
  return (data.prompts || []).filter(
    (p) => directSet.has(p.id) || (p.tagIds || []).some((id) => tagSet.has(id))
  );
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
