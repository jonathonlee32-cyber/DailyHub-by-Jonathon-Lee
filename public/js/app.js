import { api } from './api.js';
import {
  uid,
  todayStr,
  daysUntil,
  formatCountdown,
  getAreaById,
  getProjectById,
  getTagById,
  getMatchedPlaybooks,
  getMatchedPrompts,
  escapeHtml
} from './store.js';

const state = {
  data: null,
  view: 'dashboard',
  navStack: [],
  dashboardTab: 'tasks', // tasks | deadlines | quickIdea
  search: '',
  filterAreaId: 'all',
  filterStatus: 'active',
  filterTagId: 'all',
  selectedTaskId: null,
  calendarMonth: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  selectedDate: todayStr(),
  themeMode: localStorage.getItem('dailyhub-theme-mode') || 'system', // system | light | dark
  lastBackPressAt: 0
};

const systemColorQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

const VIEW_META = {
  dashboard: { title: '今日工作台', subtitle: 'DDL 倒计时、今日重点与一键启动' },
  calendar: { title: '日历视图', subtitle: '按天纵览科研节点、课程作业与社团活动' },
  projects: { title: '项目与课题', subtitle: '领域 Area → 项目 Project → 里程碑 Milestone' },
  tasks: { title: '全部任务', subtitle: '任务内容 + 完成任务所需的全部入口、经验卡与提示词' },
  papers: { title: '待读论文', subtitle: '网页链接与本地 PDF 一键调用阅读器打开' },
  ideas: { title: '灵感 Idea', subtitle: '随时记录科研与社团灵感，一键转化为任务' },
  playbooks: { title: '经验卡 / 流程', subtitle: '与标签联动：新增或执行任务时自动浮现注意事项' },
  prompts: { title: '提示词库', subtitle: '一等对象：自定义常用 Prompt，与任务联动并一键复制' }
};

// ======================== 基础工具 ========================

function toast(message, isError = false, action = null) {
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = `toast${isError ? ' error' : ''}`;

  if (action && action.label && typeof action.onClick === 'function') {
    const row = document.createElement('div');
    row.className = 'toast-row';
    const span = document.createElement('span');
    span.textContent = message;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'toast-undo-btn';
    btn.textContent = action.label;
    btn.addEventListener('click', () => {
      action.onClick();
      el.remove();
    });
    row.appendChild(span);
    row.appendChild(btn);
    el.appendChild(row);
  } else {
    el.textContent = message;
  }

  container.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, action ? 4500 : 3200);
}

async function persist() {
  try {
    const res = await api.saveData(state.data);
    if (res?.data) state.data = res.data;
  } catch (err) {
    toast(`保存失败：${err.message}`, true);
  }
}

async function openEntry(target, type = 'auto') {
  if (!target) {
    toast('入口路径为空', true);
    return;
  }
  const res = await api.openTarget(target, type);
  if (res.ok) {
    toast(res.message || '已打开入口');
  } else {
    toast(res.message || '打开失败', true);
  }
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast('提示词已复制到剪贴板');
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    toast('提示词已复制到剪贴板');
  }
}

function resourceIcon(type) {
  if (type === 'folder') return '📁';
  if (type === 'pdf') return '📖';
  if (type === 'url') return '🌐';
  return '🔗';
}

function priorityLabel(p) {
  if (p === 'high') return { text: '高优', cls: 'pill-high' };
  if (p === 'medium') return { text: '中优', cls: 'pill-medium' };
  return { text: '低优', cls: 'pill-low' };
}

function statusLabel(s) {
  if (s === 'done') return '已完成';
  if (s === 'in_progress') return '进行中';
  return '待办';
}

function resolveEffectiveTheme() {
  if (state.themeMode === 'system') {
    return systemColorQuery?.matches ? 'dark' : 'light';
  }
  return state.themeMode;
}

function applyTheme() {
  const effective = resolveEffectiveTheme();
  document.documentElement.setAttribute('data-theme', effective);
  localStorage.setItem('dailyhub-theme-mode', state.themeMode);

  const iconEl = document.getElementById('theme-icon');
  const labelEl = document.getElementById('theme-label');
  if (iconEl && labelEl) {
    if (state.themeMode === 'system') {
      iconEl.textContent = '◐';
      labelEl.textContent = '自动';
    } else if (state.themeMode === 'light') {
      iconEl.textContent = '☀️';
      labelEl.textContent = '浅色';
    } else {
      iconEl.textContent = '🌙';
      labelEl.textContent = '深色';
    }
  }
}

function closeMobileSidebar() {
  document.querySelector('.sidebar')?.classList.remove('mobile-open');
  document.getElementById('sidebar-backdrop')?.classList.add('hidden');
}

function toggleMobileSidebar() {
  const sidebar = document.querySelector('.sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  if (!sidebar) return;
  const open = !sidebar.classList.contains('mobile-open');
  sidebar.classList.toggle('mobile-open', open);
  backdrop?.classList.toggle('hidden', !open);
}

function navigateTo(nextView, { resetArea = false, filterAreaId = null } = {}) {
  if (resetArea) state.filterAreaId = 'all';
  if (filterAreaId !== null) state.filterAreaId = filterAreaId;
  if (state.view !== nextView) {
    state.navStack.push(state.view);
    if (state.navStack.length > 30) state.navStack.shift();
    state.view = nextView;
  }
  closeMobileSidebar();
  renderAll();
}

function goBack() {
  const modalOverlay = document.getElementById('modal-overlay');
  if (modalOverlay && !modalOverlay.classList.contains('hidden')) {
    closeModal();
    return true;
  }
  const drawer = document.getElementById('task-drawer');
  if (drawer && !drawer.classList.contains('hidden')) {
    closeTaskDrawer();
    return true;
  }
  const sidebar = document.querySelector('.sidebar');
  if (sidebar && sidebar.classList.contains('mobile-open')) {
    closeMobileSidebar();
    return true;
  }
  if (state.navStack.length > 0) {
    state.view = state.navStack.pop();
    renderAll();
    return true;
  }
  if (state.view !== 'dashboard') {
    state.view = 'dashboard';
    renderAll();
    return true;
  }
  return false;
}

// 提供给 Android MainActivity 原生返回键拦截调用
window.__dailyhubHandleBack = function () {
  if (goBack()) {
    return true;
  }
  const now = Date.now();
  if (now - state.lastBackPressAt < 2000) {
    return false; // 2 秒内二次按返回键，允许退出应用
  }
  state.lastBackPressAt = now;
  toast('再按一次返回键退出 DailyHub');
  return true;
};

// ======================== 渲染主入口 ========================

function renderAll() {
  if (!state.data) return;
  renderSidebarAreas();
  renderSyncBadge();

  document.querySelectorAll('#nav-list .nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === state.view);
  });

  const meta = VIEW_META[state.view] || VIEW_META.dashboard;
  document.getElementById('view-title').textContent = meta.title;
  document.getElementById('view-subtitle').textContent = meta.subtitle;

  const backBtn = document.getElementById('btn-nav-back');
  if (backBtn) {
    backBtn.classList.toggle('hidden', state.view === 'dashboard' && state.navStack.length === 0);
  }

  const container = document.getElementById('main-content');
  if (state.view === 'dashboard') renderDashboard(container);
  else if (state.view === 'calendar') renderCalendar(container);
  else if (state.view === 'projects') renderProjects(container);
  else if (state.view === 'tasks') renderTasks(container);
  else if (state.view === 'papers') renderPapers(container);
  else if (state.view === 'ideas') renderIdeas(container);
  else if (state.view === 'playbooks') renderPlaybooks(container);
  else if (state.view === 'prompts') renderPrompts(container);

  if (state.selectedTaskId) {
    renderTaskDrawer(state.selectedTaskId);
  }
}

function renderSidebarAreas() {
  const list = document.getElementById('sidebar-area-list');
  const activeTasks = state.data.tasks.filter((t) => t.status !== 'done');
  list.innerHTML = state.data.areas
    .map((area) => {
      const count = activeTasks.filter((t) => t.areaId === area.id).length;
      return `
        <button class="area-mini-item" data-jump-area="${escapeHtml(area.id)}">
          <span class="area-mini-left">
            <span class="area-dot" style="background:${escapeHtml(area.color)}"></span>
            <span>${escapeHtml(area.name)}</span>
          </span>
          <span class="area-count">${count}</span>
        </button>
      `;
    })
    .join('');

  list.querySelectorAll('[data-jump-area]').forEach((btn) => {
    btn.addEventListener('click', () => {
      navigateTo('tasks', { filterAreaId: btn.dataset.jumpArea });
    });
  });
}

function renderSyncBadge() {
  const cfg = state.data.meta?.syncConfig || {};
  const label = document.getElementById('sync-status-text');
  label.textContent = cfg.enabled ? '云同步已开启' : '本地优先';
}

// ======================== 视图 1：今日工作台 ========================

function renderDashboard(container) {
  const tasks = state.data.tasks;
  const activeTasks = tasks.filter((t) => t.status !== 'done');
  const upcomingDeadlines = collectUpcomingDeadlines();

  if (state.dashboardTab !== 'tasks' && state.dashboardTab !== 'deadlines') {
    state.dashboardTab = 'tasks';
  }

  const sortedActive = [...activeTasks].sort((a, b) => {
    const da = a.dueDate || '9999-12-31';
    const db = b.dueDate || '9999-12-31';
    return da.localeCompare(db);
  });

  // 今日工作台仅保留「近期任务」与「DDL 倒计时」两个核心板块（其余模块统一在左侧导航栏进入）
  const hubTiles = [
    { key: 'tasks', icon: '📌', label: '近期任务', count: activeTasks.length, hint: '点击查看' },
    { key: 'deadlines', icon: '⏳', label: 'DDL 倒计时', count: upcomingDeadlines.length, hint: '点击查看' }
  ];

  let tabContentHtml = '';
  if (state.dashboardTab === 'tasks') {
    tabContentHtml = `
      <div class="section-header">
        <h2 class="section-title">📌 近期优先任务</h2>
        <div style="display:flex;gap:6px;">
          <button class="btn btn-sm" id="dash-go-tasks">全部任务</button>
          <button class="btn btn-sm btn-primary" id="dash-add-task">+ 新建</button>
        </div>
      </div>
      <div class="task-list">
        ${sortedActive.length ? sortedActive.slice(0, 8).map(renderTaskRowHtml).join('') : '<div class="empty-state">所有任务都已完成，干得漂亮！</div>'}
      </div>
    `;
  } else {
    tabContentHtml = `
      <div class="section-header">
        <h2 class="section-title">⏳ 关键 DDL 倒计时</h2>
        <button class="btn btn-sm" id="dash-go-projects">管理项目</button>
      </div>
      <div class="countdown-strip" style="margin-bottom:0;">
        ${upcomingDeadlines.length
          ? upcomingDeadlines
              .slice(0, 8)
              .map((item) => {
                const cd = formatCountdown(item.date);
                return `
                  <div class="countdown-card" style="border-left-color:${escapeHtml(item.color)}" data-cd-type="${item.type}" data-cd-id="${escapeHtml(item.id)}">
                    <div style="min-width:0;">
                      <div style="font-size:11.5px;color:var(--text-muted);">${escapeHtml(item.subtitle)}</div>
                      <div style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(item.title)}</div>
                      <div style="font-size:11.5px;color:var(--text-secondary);margin-top:2px;">${escapeHtml(item.date)}</div>
                    </div>
                    <div class="countdown-days">
                      <div class="countdown-num ${cd.cls}">${cd.days !== null && cd.days >= 0 ? cd.days : '!'}</div>
                      <div class="countdown-unit">${cd.text}</div>
                    </div>
                  </div>
                `;
              })
              .join('')
          : '<div class="empty-state">暂无近期 DDL</div>'}
      </div>
    `;
  }

  container.innerHTML = `
    <div class="hub-grid">
      ${hubTiles
        .map((tile) => {
          const isActive = state.dashboardTab === tile.key;
          return `
            <button type="button" class="hub-tile ${isActive ? 'active' : ''}" data-hub-key="${tile.key}">
              <div class="hub-tile-top">
                <span class="hub-tile-icon">${tile.icon}</span>
                <span class="hub-tile-count">${tile.count}</span>
              </div>
              <div class="hub-tile-bottom">
                <span class="hub-tile-label">${tile.label}</span>
                <span class="hub-tile-hint">${isActive ? '当前展开' : tile.hint}</span>
              </div>
            </button>
          `;
        })
        .join('')}
    </div>

    <div>${tabContentHtml}</div>
  `;

  bindTaskRowEvents(container);

  container.querySelectorAll('.hub-tile').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.dashboardTab = btn.dataset.hubKey;
      renderAll();
    });
  });

  container.querySelector('#dash-go-tasks')?.addEventListener('click', () => navigateTo('tasks', { resetArea: true }));
  container.querySelector('#dash-go-projects')?.addEventListener('click', () => navigateTo('projects', { resetArea: true }));
  container.querySelector('#dash-add-task')?.addEventListener('click', () => openTaskModal());

  container.querySelectorAll('.countdown-card').forEach((card) => {
    card.addEventListener('click', () => {
      if (card.dataset.cdType === 'task') {
        openTaskDrawer(card.dataset.cdId);
      } else {
        navigateTo('projects', { resetArea: true });
      }
    });
  });
}

function collectUpcomingDeadlines() {
  const items = [];
  for (const p of state.data.projects) {
    const area = getAreaById(state.data, p.areaId);
    if (p.abstractDeadline) {
      items.push({
        type: 'project',
        id: p.id,
        title: `${p.shortName} · 摘要/节点截止`,
        subtitle: p.targetVenue || area.name,
        date: p.abstractDeadline,
        color: area.color
      });
    }
    if (p.fullDeadline) {
      items.push({
        type: 'project',
        id: p.id,
        title: `${p.shortName} · 最终截止`,
        subtitle: p.targetVenue || area.name,
        date: p.fullDeadline,
        color: area.color
      });
    }
  }
  for (const t of state.data.tasks) {
    if (t.status !== 'done' && t.dueDate && t.priority === 'high') {
      const area = getAreaById(state.data, t.areaId);
      items.push({
        type: 'task',
        id: t.id,
        title: t.title,
        subtitle: `高优任务 · ${area.name}`,
        date: t.dueDate,
        color: area.color
      });
    }
  }
  return items.sort((a, b) => a.date.localeCompare(b.date));
}

// ======================== 视图 2：日历视图 ========================

function renderCalendar(container) {
  const year = state.calendarMonth.getFullYear();
  const month = state.calendarMonth.getMonth();
  const firstDay = new Date(year, month, 1);
  const startWeekday = (firstDay.getDay() + 6) % 7; // 周一为一周起点
  const startDate = new Date(year, month, 1 - startWeekday);

  // 构建日期 -> 事件映射
  const eventsByDate = {};
  const pushEvent = (dateStr, ev) => {
    if (!dateStr) return;
    if (!eventsByDate[dateStr]) eventsByDate[dateStr] = [];
    eventsByDate[dateStr].push(ev);
  };

  for (const t of state.data.tasks) {
    if (t.dueDate) {
      const area = getAreaById(state.data, t.areaId);
      pushEvent(t.dueDate, {
        kind: 'task',
        id: t.id,
        title: t.title,
        color: area.color,
        done: t.status === 'done',
        time: t.dueTime || ''
      });
    }
  }
  for (const p of state.data.projects) {
    const area = getAreaById(state.data, p.areaId);
    if (p.abstractDeadline) {
      pushEvent(p.abstractDeadline, {
        kind: 'deadline',
        id: p.id,
        title: `[DDL] ${p.shortName} 摘要/节点`,
        color: '#dc2626'
      });
    }
    if (p.fullDeadline) {
      pushEvent(p.fullDeadline, {
        kind: 'deadline',
        id: p.id,
        title: `[DDL] ${p.shortName} 截止`,
        color: area.color
      });
    }
  }

  const cells = [];
  const today = todayStr();
  for (let i = 0; i < 42; i++) {
    const d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
    const dStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const isOther = d.getMonth() !== month;
    const isToday = dStr === today;
    const isSelected = dStr === state.selectedDate;
    const evs = eventsByDate[dStr] || [];

    cells.push(`
      <div class="calendar-cell ${isOther ? 'other-month' : ''} ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''}" data-cal-date="${dStr}">
        <div class="calendar-day-num">
          <span>${d.getDate()}</span>
          ${evs.length ? `<span style="font-size:10px;color:var(--text-muted);">${evs.length}</span>` : ''}
        </div>
        ${evs
          .slice(0, 3)
          .map(
            (ev) => `
          <div class="calendar-event-pill" style="background:${escapeHtml(ev.color)};${ev.done ? 'opacity:0.45;text-decoration:line-through;' : ''}">
            ${escapeHtml(ev.title)}
          </div>
        `
          )
          .join('')}
        ${evs.length > 3 ? `<div style="font-size:10.5px;color:var(--text-muted);">+${evs.length - 3} 更多</div>` : ''}
      </div>
    `);
  }

  const dayEvents = eventsByDate[state.selectedDate] || [];
  const dayTasks = state.data.tasks.filter((t) => t.dueDate === state.selectedDate);

  container.innerHTML = `
    <div class="calendar-layout">
      <div class="card">
        <div class="calendar-header">
          <div style="display:flex;align-items:center;gap:10px;">
            <h2 style="margin:0;font-size:16px;">${year} 年 ${month + 1} 月</h2>
            <button class="btn btn-sm" id="cal-today">今天</button>
          </div>
          <div style="display:flex;gap:6px;">
            <button class="btn btn-sm" id="cal-prev">← 上月</button>
            <button class="btn btn-sm" id="cal-next">下月 →</button>
          </div>
        </div>
        <div class="calendar-grid">
          ${['周一', '周二', '周三', '周四', '周五', '周六', '周日'].map((w) => `<div class="calendar-weekday">${w}</div>`).join('')}
          ${cells.join('')}
        </div>
      </div>

      <div class="card">
        <div class="section-header">
          <h2 class="section-title">📆 ${escapeHtml(state.selectedDate)}</h2>
          <button class="btn btn-primary btn-sm" id="cal-add-task">+ 当日任务</button>
        </div>

        ${dayEvents.filter((e) => e.kind === 'deadline').length
          ? `<div style="margin-bottom:12px;">
              <div class="drawer-section-title">项目 / 会议 DDL</div>
              ${dayEvents
                .filter((e) => e.kind === 'deadline')
                .map(
                  (e) => `<div style="padding:8px 10px;border-radius:8px;background:var(--danger-soft);color:var(--danger);font-size:12.5px;font-weight:600;margin-bottom:6px;">${escapeHtml(e.title)}</div>`
                )
                .join('')}
            </div>`
          : ''}

        <div class="drawer-section-title">当日任务 (${dayTasks.length})</div>
        <div class="task-list">
          ${dayTasks.length ? dayTasks.map(renderTaskRowHtml).join('') : '<div class="empty-state" style="padding:20px;">当天暂无安排的任务</div>'}
        </div>
      </div>
    </div>
  `;

  bindTaskRowEvents(container);

  container.querySelector('#cal-prev')?.addEventListener('click', () => {
    state.calendarMonth = new Date(year, month - 1, 1);
    renderAll();
  });
  container.querySelector('#cal-next')?.addEventListener('click', () => {
    state.calendarMonth = new Date(year, month + 1, 1);
    renderAll();
  });
  container.querySelector('#cal-today')?.addEventListener('click', () => {
    const now = new Date();
    state.calendarMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    state.selectedDate = todayStr();
    renderAll();
  });
  container.querySelector('#cal-add-task')?.addEventListener('click', () => {
    openTaskModal(null, { dueDate: state.selectedDate });
  });
  container.querySelectorAll('[data-cal-date]').forEach((cell) => {
    cell.addEventListener('click', () => {
      state.selectedDate = cell.dataset.calDate;
      renderAll();
    });
  });
}

// ======================== 视图 3：项目与课题 ========================

function renderProjects(container) {
  const q = state.search.trim().toLowerCase();
  const filtered = state.data.projects.filter((p) => {
    if (state.filterAreaId !== 'all' && p.areaId !== state.filterAreaId) return false;
    if (q) {
      const hay = `${p.shortName} ${p.title} ${p.targetVenue} ${p.description}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  container.innerHTML = `
    <div class="section-header">
      <div class="filter-bar" style="margin-bottom:0;">
        <button class="chip ${state.filterAreaId === 'all' ? 'active' : ''}" data-area-filter="all">全部领域</button>
        ${state.data.areas
          .map(
            (a) => `<button class="chip ${state.filterAreaId === a.id ? 'active' : ''}" data-area-filter="${escapeHtml(a.id)}">${escapeHtml(a.icon)} ${escapeHtml(a.name)}</button>`
          )
          .join('')}
      </div>
      <div style="display:flex;gap:6px;flex-shrink:0;">
        <button class="btn btn-sm" id="btn-proj-manage-areas">管理领域</button>
        <button class="btn btn-primary btn-sm" id="btn-new-project">+ 新建项目 / 课题</button>
      </div>
    </div>

    <div class="grid-2">
      ${filtered.length
        ? filtered
            .map((p) => {
              const area = getAreaById(state.data, p.areaId);
              const milestones = p.milestones || [];
              const doneMs = milestones.filter((m) => m.done).length;
              const pct = milestones.length ? Math.round((doneMs / milestones.length) * 100) : 0;
              const projTasks = state.data.tasks.filter((t) => t.projectId === p.id);
              const absCd = p.abstractDeadline ? formatCountdown(p.abstractDeadline) : null;
              const fullCd = p.fullDeadline ? formatCountdown(p.fullDeadline) : null;

              return `
                <div class="project-card">
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
                    <div>
                      <span class="pill" style="background:${escapeHtml(area.color)}18;color:${escapeHtml(area.color)};margin-bottom:6px;">${escapeHtml(area.icon)} ${escapeHtml(area.name)}</span>
                      <div class="project-short">${escapeHtml(p.shortName)}</div>
                      <div class="project-long">${escapeHtml(p.title)}</div>
                    </div>
                    <div style="display:flex;gap:4px;flex-shrink:0;">
                      <button class="btn btn-ghost btn-sm" data-edit-proj="${escapeHtml(p.id)}">编辑</button>
                      <button class="btn btn-danger btn-sm" data-del-proj="${escapeHtml(p.id)}">删除</button>
                    </div>
                  </div>

                  ${p.description ? `<div style="font-size:12.5px;color:var(--text-secondary);">${escapeHtml(p.description)}</div>` : ''}

                  <div style="display:flex;flex-wrap:wrap;gap:6px;">
                    ${p.targetVenue ? `<span class="pill">🎯 ${escapeHtml(p.targetVenue)}</span>` : ''}
                    ${absCd ? `<span class="pill">摘要/节点：${escapeHtml(p.abstractDeadline)} (${absCd.text})</span>` : ''}
                    ${fullCd ? `<span class="pill">截止：${escapeHtml(p.fullDeadline)} (${fullCd.text})</span>` : ''}
                    <span class="pill">关联任务 ${projTasks.length}</span>
                  </div>

                  <div class="resource-inline-bar" style="margin-top:0;">
                    ${p.folderPath ? `<button class="resource-btn" data-open-target="${escapeHtml(p.folderPath)}" data-open-type="folder">📁 打开本地目录</button>` : ''}
                    ${p.venueUrl ? `<button class="resource-btn" data-open-target="${escapeHtml(p.venueUrl)}" data-open-type="url">🌐 打开官网/链接</button>` : ''}
                    <button class="resource-btn" data-add-task-for-proj="${escapeHtml(p.id)}">+ 给此项目建任务</button>
                  </div>

                  <div>
                    <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-secondary);margin-bottom:4px;">
                      <span>里程碑进度</span>
                      <span>${doneMs}/${milestones.length} (${pct}%)</span>
                    </div>
                    <div class="progress-bar"><div class="progress-fill" style="width:${pct}%;background:${escapeHtml(area.color)}"></div></div>
                    <div class="milestone-list">
                      ${milestones
                        .map(
                          (m) => `
                        <label class="milestone-item" style="cursor:pointer;">
                          <span style="display:flex;align-items:center;gap:8px;">
                            <input type="checkbox" ${m.done ? 'checked' : ''} data-toggle-ms="${escapeHtml(p.id)}::${escapeHtml(m.id)}" />
                            <span style="${m.done ? 'text-decoration:line-through;color:var(--text-muted);' : ''}">${escapeHtml(m.title)}</span>
                          </span>
                          <span style="font-size:11px;color:var(--text-muted);">${escapeHtml(m.dueDate || '')}</span>
                        </label>
                      `
                        )
                        .join('')}
                    </div>
                    <form class="add-ms-form" data-ms-proj="${escapeHtml(p.id)}" style="display:flex;gap:6px;margin-top:8px;">
                      <input class="form-input" name="title" placeholder="新增里程碑..." style="padding:5px 9px;font-size:12px;" required />
                      <input class="form-input" name="dueDate" type="date" style="padding:5px 8px;font-size:12px;width:130px;" />
                      <button type="submit" class="btn btn-sm">添加</button>
                    </form>
                  </div>
                </div>
              `;
            })
            .join('')
        : '<div class="empty-state">当前条件下暂无项目</div>'}
    </div>
  `;

  container.querySelectorAll('[data-area-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.filterAreaId = btn.dataset.areaFilter;
      renderAll();
    });
  });

  container.querySelector('#btn-proj-manage-areas')?.addEventListener('click', () => openManageAreasModal());
  container.querySelector('#btn-new-project')?.addEventListener('click', () => openProjectModal());

  container.querySelectorAll('[data-edit-proj]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = getProjectById(state.data, btn.dataset.editProj);
      if (p) openProjectModal(p);
    });
  });

  container.querySelectorAll('[data-del-proj]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = getProjectById(state.data, btn.dataset.delProj);
      openConfirmModal(
        '删除项目 / 课题',
        `确认删除「${p?.shortName || '该项目'}」吗？关联的任务不会被删除，仅解除项目绑定。`,
        async () => {
          state.data.projects = state.data.projects.filter((x) => x.id !== btn.dataset.delProj);
          state.data.tasks.forEach((t) => {
            if (t.projectId === btn.dataset.delProj) t.projectId = '';
          });
          await persist();
          toast('项目已删除');
          renderAll();
        }
      );
    });
  });

  container.querySelectorAll('[data-open-target]').forEach((btn) => {
    btn.addEventListener('click', () => openEntry(btn.dataset.openTarget, btn.dataset.openType));
  });

  container.querySelectorAll('[data-add-task-for-proj]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = getProjectById(state.data, btn.dataset.addTaskForProj);
      openTaskModal(null, { areaId: p?.areaId, projectId: p?.id });
    });
  });

  container.querySelectorAll('[data-toggle-ms]').forEach((cb) => {
    cb.addEventListener('change', async () => {
      const [projId, msId] = cb.dataset.toggleMs.split('::');
      const p = getProjectById(state.data, projId);
      const m = p?.milestones?.find((x) => x.id === msId);
      if (m) {
        m.done = cb.checked;
        await persist();
        renderAll();
      }
    });
  });

  container.querySelectorAll('.add-ms-form').forEach((form) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const p = getProjectById(state.data, form.dataset.msProj);
      if (!p) return;
      const fd = new FormData(form);
      p.milestones = p.milestones || [];
      p.milestones.push({
        id: uid('ms'),
        title: String(fd.get('title')).trim(),
        dueDate: String(fd.get('dueDate') || ''),
        done: false
      });
      await persist();
      renderAll();
    });
  });
}

// ======================== 视图 4：全部任务 ========================

function renderTasks(container) {
  const q = state.search.trim().toLowerCase();
  const filtered = state.data.tasks.filter((t) => {
    if (state.filterAreaId !== 'all' && t.areaId !== state.filterAreaId) return false;
    if (state.filterStatus === 'active' && t.status === 'done') return false;
    if (state.filterStatus === 'done' && t.status !== 'done') return false;
    if (state.filterTagId !== 'all' && !(t.tags || []).includes(state.filterTagId)) return false;
    if (q) {
      const hay = `${t.title} ${t.notes || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  filtered.sort((a, b) => (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31'));

  container.innerHTML = `
    <div class="section-header">
      <div class="filter-bar" style="margin-bottom:0;">
        <button class="chip ${state.filterStatus === 'active' ? 'active' : ''}" data-st-filter="active">进行中 / 待办</button>
        <button class="chip ${state.filterStatus === 'all' ? 'active' : ''}" data-st-filter="all">全部状态</button>
        <button class="chip ${state.filterStatus === 'done' ? 'active' : ''}" data-st-filter="done">已完成</button>
      </div>
      <button class="btn btn-primary btn-sm" id="tasks-add-btn">+ 新建任务</button>
    </div>

    <div class="filter-bar">
      <button class="chip ${state.filterAreaId === 'all' ? 'active' : ''}" data-area-filter="all">全部领域</button>
      ${state.data.areas
        .map(
          (a) => `<button class="chip ${state.filterAreaId === a.id ? 'active' : ''}" data-area-filter="${escapeHtml(a.id)}">${escapeHtml(a.icon)} ${escapeHtml(a.name)}</button>`
        )
        .join('')}
    </div>

    <div class="filter-bar">
      <span style="font-size:12px;color:var(--text-muted);">标签筛选：</span>
      <button class="chip ${state.filterTagId === 'all' ? 'active' : ''}" data-tag-filter="all">全部标签</button>
      ${state.data.tags
        .map(
          (tag) => `<button class="chip ${state.filterTagId === tag.id ? 'active' : ''}" data-tag-filter="${escapeHtml(tag.id)}">#${escapeHtml(tag.name)}</button>`
        )
        .join('')}
    </div>

    <div class="task-list">
      ${filtered.length ? filtered.map(renderTaskRowHtml).join('') : '<div class="empty-state">当前筛选条件下暂无任务</div>'}
    </div>
  `;

  bindTaskRowEvents(container);

  container.querySelector('#tasks-add-btn')?.addEventListener('click', () => openTaskModal());
  container.querySelectorAll('[data-st-filter]').forEach((b) => {
    b.addEventListener('click', () => {
      state.filterStatus = b.dataset.stFilter;
      renderAll();
    });
  });
  container.querySelectorAll('[data-area-filter]').forEach((b) => {
    b.addEventListener('click', () => {
      state.filterAreaId = b.dataset.areaFilter;
      renderAll();
    });
  });
  container.querySelectorAll('[data-tag-filter]').forEach((b) => {
    b.addEventListener('click', () => {
      state.filterTagId = b.dataset.tagFilter;
      renderAll();
    });
  });
}

function renderTaskRowHtml(t) {
  const area = getAreaById(state.data, t.areaId);
  const proj = getProjectById(state.data, t.projectId);
  const prio = priorityLabel(t.priority);
  const cd = t.dueDate ? formatCountdown(t.dueDate) : null;
  const subDone = (t.subtasks || []).filter((s) => s.done).length;
  const subTotal = (t.subtasks || []).length;
  const matchedPbs = getMatchedPlaybooks(state.data, t.tags);

  return `
    <div class="task-row ${t.status === 'done' ? 'done' : ''}" data-task-id="${escapeHtml(t.id)}">
      <input type="checkbox" class="task-check" ${t.status === 'done' ? 'checked' : ''} data-toggle-task="${escapeHtml(t.id)}" />
      <div class="task-main">
        <div class="task-title-line">
          <span class="task-title">${escapeHtml(t.title)}</span>
          <span class="pill ${prio.cls}">${prio.text}</span>
          ${matchedPbs.length ? `<span class="pill" style="background:var(--warning-soft);color:var(--warning);">📋 含 ${matchedPbs.length} 张经验卡</span>` : ''}
        </div>
        <div class="task-meta">
          <span style="color:${escapeHtml(area.color)};font-weight:600;">${escapeHtml(area.icon)} ${escapeHtml(area.name)}</span>
          ${proj ? `<span>· ${escapeHtml(proj.shortName)}</span>` : ''}
          ${t.dueDate ? `<span class="${cd?.cls || ''}">· 截止 ${escapeHtml(t.dueDate)} ${escapeHtml(t.dueTime || '')} (${cd?.text || ''})</span>` : ''}
          ${subTotal ? `<span>· 子任务 ${subDone}/${subTotal}</span>` : ''}
          ${(t.tags || [])
            .map((tid) => getTagById(state.data, tid))
            .filter(Boolean)
            .map((tag) => `<span class="pill">#${escapeHtml(tag.name)}</span>`)
            .join('')}
        </div>
        ${(t.resources || []).length
          ? `<div class="resource-inline-bar">
              ${t.resources
                .map(
                  (r) =>
                    `<button class="resource-btn" data-inline-open="${escapeHtml(r.target)}" data-inline-type="${escapeHtml(r.type)}">${resourceIcon(r.type)} ${escapeHtml(r.label)}</button>`
                )
                .join('')}
            </div>`
          : ''}
      </div>
    </div>
  `;
}

function bindTaskRowEvents(container) {
  container.querySelectorAll('[data-toggle-task]').forEach((cb) => {
    cb.addEventListener('click', (e) => e.stopPropagation());
    cb.addEventListener('change', async () => {
      const task = state.data.tasks.find((t) => t.id === cb.dataset.toggleTask);
      if (!task) return;
      const row = cb.closest('.task-row');
      const willMoveOut =
        cb.checked && (state.view === 'dashboard' || (state.view === 'tasks' && state.filterStatus === 'active'));

      if (willMoveOut && row) {
        cb.disabled = true;
        row.classList.add('completing');
        await new Promise((r) => setTimeout(r, 260));
        row.classList.add('completing-leave');
        await new Promise((r) => setTimeout(r, 300));
        task.status = 'done';
        await persist();
        renderAll();
        toast('已完成任务，已移至「已完成」', false, {
          label: '撤销',
          onClick: async () => {
            task.status = 'todo';
            await persist();
            renderAll();
            toast('已恢复为待办任务');
          }
        });
      } else {
        task.status = cb.checked ? 'done' : 'todo';
        await persist();
        renderAll();
      }
    });
  });

  container.querySelectorAll('[data-inline-open]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openEntry(btn.dataset.inlineOpen, btn.dataset.inlineType);
    });
  });

  container.querySelectorAll('.task-row').forEach((row) => {
    row.addEventListener('click', () => {
      openTaskDrawer(row.dataset.taskId);
    });
  });
}

// ======================== 视图 5：待读论文 ========================

function renderPapers(container) {
  const q = state.search.trim().toLowerCase();
  const papers = state.data.papers.filter((p) => {
    if (!q) return true;
    return `${p.shortName} ${p.title} ${p.venue} ${p.note}`.toLowerCase().includes(q);
  });

  const statusText = { unread: '待读', reading: '精读中', done: '已读' };

  container.innerHTML = `
    <div class="section-header">
      <h2 class="section-title">📄 论文阅读清单（支持网页与本地 PDF 一键打开）</h2>
      <button class="btn btn-primary btn-sm" id="btn-add-paper">+ 添加论文</button>
    </div>

    <div class="grid-2">
      ${papers.length
        ? papers
            .map((p) => {
              const proj = getProjectById(state.data, p.projectId);
              return `
                <div class="card" style="display:flex;flex-direction:column;gap:10px;">
                  <div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;">
                    <div>
                      <div style="font-weight:700;font-size:15px;">${escapeHtml(p.shortName)}</div>
                      <div style="font-size:12.5px;color:var(--text-secondary);">${escapeHtml(p.title)}</div>
                    </div>
                    <select class="form-select" style="width:auto;padding:4px 8px;font-size:12px;" data-paper-status="${escapeHtml(p.id)}">
                      ${['unread', 'reading', 'done']
                        .map((st) => `<option value="${st}" ${p.status === st ? 'selected' : ''}>${statusText[st]}</option>`)
                        .join('')}
                    </select>
                  </div>

                  <div style="display:flex;flex-wrap:wrap;gap:6px;">
                    ${p.venue ? `<span class="pill">🏛️ ${escapeHtml(p.venue)}</span>` : ''}
                    ${proj ? `<span class="pill">🧭 ${escapeHtml(proj.shortName)}</span>` : ''}
                  </div>

                  ${p.note ? `<div style="font-size:12.5px;color:var(--text-secondary);background:var(--bg-subtle);padding:8px 10px;border-radius:8px;">${escapeHtml(p.note)}</div>` : ''}

                  <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-top:auto;">
                    <div style="display:flex;gap:6px;flex-wrap:wrap;">
                      ${p.localPdfPath ? `<button class="btn btn-primary btn-sm" data-open-target="${escapeHtml(p.localPdfPath)}" data-open-type="pdf">📖 打开本地 PDF</button>` : ''}
                      ${p.url ? `<button class="btn btn-sm" data-open-target="${escapeHtml(p.url)}" data-open-type="url">🌐 打开网页</button>` : ''}
                    </div>
                    <div style="display:flex;gap:4px;">
                      <button class="btn btn-ghost btn-sm" data-edit-paper="${escapeHtml(p.id)}">编辑</button>
                      <button class="btn btn-ghost btn-sm" data-del-paper="${escapeHtml(p.id)}">删除</button>
                    </div>
                  </div>
                </div>
              `;
            })
            .join('')
        : '<div class="empty-state">暂无待读论文</div>'}
    </div>
  `;

  container.querySelector('#btn-add-paper')?.addEventListener('click', () => openPaperModal());
  container.querySelectorAll('[data-open-target]').forEach((b) => {
    b.addEventListener('click', () => openEntry(b.dataset.openTarget, b.dataset.openType));
  });
  container.querySelectorAll('[data-paper-status]').forEach((sel) => {
    sel.addEventListener('change', async () => {
      const paper = state.data.papers.find((p) => p.id === sel.dataset.paperStatus);
      if (paper) {
        paper.status = sel.value;
        await persist();
        toast('论文阅读状态已更新');
      }
    });
  });
  container.querySelectorAll('[data-edit-paper]').forEach((b) => {
    b.addEventListener('click', () => {
      const p = state.data.papers.find((x) => x.id === b.dataset.editPaper);
      if (p) openPaperModal(p);
    });
  });
  container.querySelectorAll('[data-del-paper]').forEach((b) => {
    b.addEventListener('click', async () => {
      if (!confirm('确认删除这篇论文记录吗？')) return;
      state.data.papers = state.data.papers.filter((x) => x.id !== b.dataset.delPaper);
      await persist();
      renderAll();
    });
  });
}

// ======================== 视图 6：灵感 Idea ========================

function renderIdeas(container) {
  const q = state.search.trim().toLowerCase();
  const ideas = state.data.ideas.filter((i) => !q || `${i.title} ${i.content}`.toLowerCase().includes(q));

  container.innerHTML = `
    <div class="section-header">
      <h2 class="section-title">💡 临时灵感 Idea 池</h2>
      <button class="btn btn-primary btn-sm" id="btn-add-idea">+ 记录 Idea</button>
    </div>

    <div class="grid-2">
      ${ideas.length
        ? ideas
            .map((idea) => {
              const area = getAreaById(state.data, idea.areaId);
              return `
                <div class="card" style="display:flex;flex-direction:column;gap:8px;">
                  <div style="display:flex;justify-content:space-between;align-items:center;">
                    <span class="pill" style="background:${escapeHtml(area.color)}18;color:${escapeHtml(area.color)};">${escapeHtml(area.icon)} ${escapeHtml(area.name)}</span>
                    <span style="font-size:11.5px;color:var(--text-muted);">${escapeHtml((idea.createdAt || '').slice(0, 10))}</span>
                  </div>
                  <div style="font-weight:700;font-size:15px;">${escapeHtml(idea.title)}</div>
                  <div style="font-size:13px;color:var(--text-secondary);white-space:pre-wrap;">${escapeHtml(idea.content)}</div>
                  <div style="display:flex;justify-content:space-between;margin-top:auto;padding-top:8px;">
                    <button class="btn btn-sm" data-convert-idea="${escapeHtml(idea.id)}">⚡ 转化为任务</button>
                    <button class="btn btn-ghost btn-sm" data-del-idea="${escapeHtml(idea.id)}">删除</button>
                  </div>
                </div>
              `;
            })
            .join('')
        : '<div class="empty-state">还没有记录 Idea，有灵感时随时记下来吧！</div>'}
    </div>
  `;

  container.querySelector('#btn-add-idea')?.addEventListener('click', () => openIdeaModal());
  container.querySelectorAll('[data-convert-idea]').forEach((b) => {
    b.addEventListener('click', () => {
      const idea = state.data.ideas.find((x) => x.id === b.dataset.convertIdea);
      if (idea) {
        openTaskModal(null, {
          title: idea.title,
          notes: idea.content,
          areaId: idea.areaId,
          tags: idea.tags || []
        });
      }
    });
  });
  container.querySelectorAll('[data-del-idea]').forEach((b) => {
    b.addEventListener('click', async () => {
      if (!confirm('确认删除这条 Idea 吗？')) return;
      state.data.ideas = state.data.ideas.filter((x) => x.id !== b.dataset.delIdea);
      await persist();
      renderAll();
    });
  });
}

// ======================== 视图 7：经验卡 Playbook ========================

function renderPlaybooks(container) {
  const q = state.search.trim().toLowerCase();
  const list = state.data.playbooks.filter(
    (pb) => !q || `${pb.title} ${pb.summary} ${(pb.checklist || []).join(' ')}`.toLowerCase().includes(q)
  );

  container.innerHTML = `
    <div class="section-header">
      <h2 class="section-title">📋 经验卡 / 流程卡（与标签自动联动）</h2>
      <button class="btn btn-primary btn-sm" id="btn-add-pb">+ 新建经验卡</button>
    </div>

    <div class="grid-2">
      ${list.length
        ? list
            .map((pb) => {
              const tags = (pb.tagIds || []).map((id) => getTagById(state.data, id)).filter(Boolean);
              return `
                <div class="card" style="display:flex;flex-direction:column;gap:10px;">
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                    <div style="font-weight:700;font-size:15px;">${escapeHtml(pb.title)}</div>
                    <div style="display:flex;gap:4px;">
                      <button class="btn btn-ghost btn-sm" data-edit-pb="${escapeHtml(pb.id)}">编辑</button>
                      <button class="btn btn-ghost btn-sm" data-del-pb="${escapeHtml(pb.id)}">删除</button>
                    </div>
                  </div>
                  <div style="display:flex;flex-wrap:wrap;gap:6px;">
                    ${tags.map((t) => `<span class="pill" style="background:var(--warning-soft);color:var(--warning);">#${escapeHtml(t.name)}</span>`).join('')}
                  </div>
                  ${pb.summary ? `<div style="font-size:12.5px;color:var(--text-secondary);">${escapeHtml(pb.summary)}</div>` : ''}
                  <ul style="margin:0;padding-left:18px;font-size:13px;color:var(--text-primary);">
                    ${(pb.checklist || []).map((item) => `<li style="margin-bottom:4px;">${escapeHtml(item)}</li>`).join('')}
                  </ul>
                </div>
              `;
            })
            .join('')
        : '<div class="empty-state">暂无经验卡</div>'}
    </div>
  `;

  container.querySelector('#btn-add-pb')?.addEventListener('click', () => openPlaybookModal());
  container.querySelectorAll('[data-edit-pb]').forEach((b) => {
    b.addEventListener('click', () => {
      const pb = state.data.playbooks.find((x) => x.id === b.dataset.editPb);
      if (pb) openPlaybookModal(pb);
    });
  });
  container.querySelectorAll('[data-del-pb]').forEach((b) => {
    b.addEventListener('click', async () => {
      if (!confirm('确认删除这张经验卡吗？')) return;
      state.data.playbooks = state.data.playbooks.filter((x) => x.id !== b.dataset.delPb);
      await persist();
      renderAll();
    });
  });
}

// ======================== 视图 8：提示词库 Prompt ========================

function renderPrompts(container) {
  const q = state.search.trim().toLowerCase();
  const list = state.data.prompts.filter(
    (p) => !q || `${p.title} ${p.category} ${p.content}`.toLowerCase().includes(q)
  );

  container.innerHTML = `
    <div class="section-header">
      <h2 class="section-title">✨ 提示词库 Prompt（独立一等对象，支持任务联动）</h2>
      <button class="btn btn-primary btn-sm" id="btn-add-prompt">+ 新建提示词</button>
    </div>

    <div class="grid-2">
      ${list.length
        ? list
            .map((p) => {
              const tags = (p.tagIds || []).map((id) => getTagById(state.data, id)).filter(Boolean);
              return `
                <div class="card" style="display:flex;flex-direction:column;gap:8px;">
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                    <div>
                      <span class="pill" style="background:var(--accent-soft);color:var(--accent);margin-bottom:4px;">${escapeHtml(p.category || '通用')}</span>
                      <div style="font-weight:700;font-size:15px;">${escapeHtml(p.title)}</div>
                    </div>
                    <div style="display:flex;gap:4px;">
                      <button class="btn btn-primary btn-sm" data-copy-prompt="${escapeHtml(p.id)}">复制</button>
                      <button class="btn btn-ghost btn-sm" data-edit-prompt="${escapeHtml(p.id)}">编辑</button>
                      <button class="btn btn-ghost btn-sm" data-del-prompt="${escapeHtml(p.id)}">删除</button>
                    </div>
                  </div>
                  <div style="display:flex;flex-wrap:wrap;gap:6px;">
                    ${tags.map((t) => `<span class="pill">#${escapeHtml(t.name)}</span>`).join('')}
                  </div>
                  <pre class="prompt-pre">${escapeHtml(p.content)}</pre>
                </div>
              `;
            })
            .join('')
        : '<div class="empty-state">暂无提示词</div>'}
    </div>
  `;

  container.querySelector('#btn-add-prompt')?.addEventListener('click', () => openPromptModal());
  container.querySelectorAll('[data-copy-prompt]').forEach((b) => {
    b.addEventListener('click', () => {
      const p = state.data.prompts.find((x) => x.id === b.dataset.copyPrompt);
      if (p) copyText(p.content);
    });
  });
  container.querySelectorAll('[data-edit-prompt]').forEach((b) => {
    b.addEventListener('click', () => {
      const p = state.data.prompts.find((x) => x.id === b.dataset.editPrompt);
      if (p) openPromptModal(p);
    });
  });
  container.querySelectorAll('[data-del-prompt]').forEach((b) => {
    b.addEventListener('click', async () => {
      if (!confirm('确认删除这条提示词吗？')) return;
      state.data.prompts = state.data.prompts.filter((x) => x.id !== b.dataset.delPrompt);
      await persist();
      renderAll();
    });
  });
}

// ======================== 右侧任务详情抽屉 ========================

function openTaskDrawer(taskId) {
  state.selectedTaskId = taskId;
  document.getElementById('task-drawer').classList.remove('hidden');
  renderTaskDrawer(taskId);
}

function closeTaskDrawer() {
  state.selectedTaskId = null;
  document.getElementById('task-drawer').classList.add('hidden');
}

function renderTaskDrawer(taskId) {
  const task = state.data.tasks.find((t) => t.id === taskId);
  if (!task) {
    closeTaskDrawer();
    return;
  }

  const area = getAreaById(state.data, task.areaId);
  const proj = getProjectById(state.data, task.projectId);
  const cd = task.dueDate ? formatCountdown(task.dueDate) : null;
  const playbooks = getMatchedPlaybooks(state.data, task.tags);
  const prompts = getMatchedPrompts(state.data, task.promptIds, task.tags);

  const body = document.getElementById('drawer-body');
  body.innerHTML = `
    <div>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <span class="pill" style="background:${escapeHtml(area.color)}18;color:${escapeHtml(area.color)};">${escapeHtml(area.icon)} ${escapeHtml(area.name)}</span>
        ${proj ? `<span class="pill">🧭 ${escapeHtml(proj.shortName)}</span>` : ''}
        <span class="pill">${statusLabel(task.status)}</span>
      </div>
      <h2 style="margin:0;font-size:17px;line-height:1.4;">${escapeHtml(task.title)}</h2>
      ${task.dueDate ? `<div style="margin-top:6px;font-size:12.5px;" class="${cd.cls}">⏰ 截止：${escapeHtml(task.dueDate)} ${escapeHtml(task.dueTime || '')}（${cd.text}）</div>` : ''}
      ${task.notes ? `<div style="margin-top:10px;font-size:13px;color:var(--text-secondary);background:var(--bg-subtle);padding:10px 12px;border-radius:8px;white-space:pre-wrap;">${escapeHtml(task.notes)}</div>` : ''}
    </div>

    <!-- 一键工作入口 -->
    <div>
      <div class="drawer-section-title">🚀 完成任务所需入口（一键直达）</div>
      ${(task.resources || []).length
        ? `<div style="display:flex;flex-direction:column;gap:6px;">
            ${task.resources
              .map(
                (r) => `
              <button class="btn" style="justify-content:space-between;text-align:left;" data-drawer-open="${escapeHtml(r.target)}" data-drawer-type="${escapeHtml(r.type)}">
                <span>${resourceIcon(r.type)} ${escapeHtml(r.label)}</span>
                <span style="font-size:11px;color:var(--text-muted);max-width:190px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(r.target)}</span>
              </button>
            `
              )
              .join('')}
          </div>`
        : '<div style="font-size:12.5px;color:var(--text-muted);">暂未挂载本地目录、PDF 或网页链接（点击右上角“编辑”可添加）</div>'}
    </div>

    <!-- 子任务 -->
    <div>
      <div class="drawer-section-title">✅ 子任务 (${(task.subtasks || []).filter((s) => s.done).length}/${(task.subtasks || []).length})</div>
      <div style="display:flex;flex-direction:column;gap:6px;">
        ${(task.subtasks || [])
          .map(
            (s) => `
          <label style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:6px;background:var(--bg-subtle);cursor:pointer;font-size:13px;">
            <input type="checkbox" ${s.done ? 'checked' : ''} data-toggle-sub="${escapeHtml(s.id)}" />
            <span style="${s.done ? 'text-decoration:line-through;color:var(--text-muted);' : ''}">${escapeHtml(s.title)}</span>
          </label>
        `
          )
          .join('')}
      </div>
      <form id="drawer-add-sub-form" style="display:flex;gap:6px;margin-top:8px;">
        <input class="form-input" name="title" placeholder="添加子任务，回车确认..." style="padding:6px 10px;font-size:12.5px;" required />
        <button type="submit" class="btn btn-sm">添加</button>
      </form>
    </div>

    <!-- 自动联动的经验卡 -->
    <div>
      <div class="drawer-section-title">📋 关联经验卡 / 注意事项（按标签自动匹配）</div>
      ${playbooks.length
        ? playbooks
            .map(
              (pb) => `
          <div class="playbook-box" style="margin-bottom:10px;">
            <div class="playbook-box-title">⚠️ ${escapeHtml(pb.title)}</div>
            <div style="font-size:12px;color:var(--text-secondary);">${escapeHtml(pb.summary || '')}</div>
            <ul>
              ${(pb.checklist || []).map((c) => `<li>${escapeHtml(c)}</li>`).join('')}
            </ul>
          </div>
        `
            )
            .join('')
        : '<div style="font-size:12.5px;color:var(--text-muted);">该任务标签暂无关联的经验卡。</div>'}
    </div>

    <!-- 关联提示词 -->
    <div>
      <div class="drawer-section-title">✨ 关联提示词 Prompt（点击一键复制）</div>
      ${prompts.length
        ? prompts
            .map(
              (pr) => `
          <div class="prompt-box" style="margin-bottom:10px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <strong style="font-size:13px;">${escapeHtml(pr.title)}</strong>
              <button class="btn btn-primary btn-sm" data-drawer-copy="${escapeHtml(pr.id)}">复制</button>
            </div>
            <pre class="prompt-pre">${escapeHtml(pr.content)}</pre>
          </div>
        `
            )
            .join('')
        : '<div style="font-size:12.5px;color:var(--text-muted);">暂无关联提示词，可在编辑任务时绑定。</div>'}
    </div>

    <div style="display:flex;justify-content:space-between;padding-top:10px;border-top:1px solid var(--border);">
      <button class="btn btn-sm" id="drawer-toggle-done">${task.status === 'done' ? '重新打开任务' : '标记为已完成'}</button>
      <button class="btn btn-danger btn-sm" id="drawer-delete-task">删除任务</button>
    </div>
  `;

  body.querySelectorAll('[data-drawer-open]').forEach((b) => {
    b.addEventListener('click', () => openEntry(b.dataset.drawerOpen, b.dataset.drawerType));
  });

  body.querySelectorAll('[data-toggle-sub]').forEach((cb) => {
    cb.addEventListener('change', async () => {
      const sub = (task.subtasks || []).find((s) => s.id === cb.dataset.toggleSub);
      if (sub) {
        sub.done = cb.checked;
        await persist();
        renderAll();
      }
    });
  });

  body.querySelector('#drawer-add-sub-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    task.subtasks = task.subtasks || [];
    task.subtasks.push({ id: uid('sub'), title: String(fd.get('title')).trim(), done: false });
    await persist();
    renderAll();
  });

  body.querySelectorAll('[data-drawer-copy]').forEach((b) => {
    b.addEventListener('click', () => {
      const pr = state.data.prompts.find((x) => x.id === b.dataset.drawerCopy);
      if (pr) copyText(pr.content);
    });
  });

  body.querySelector('#drawer-toggle-done')?.addEventListener('click', async () => {
    task.status = task.status === 'done' ? 'todo' : 'done';
    await persist();
    renderAll();
  });

  body.querySelector('#drawer-delete-task')?.addEventListener('click', async () => {
    if (!confirm('确认删除该任务吗？')) return;
    state.data.tasks = state.data.tasks.filter((x) => x.id !== task.id);
    closeTaskDrawer();
    await persist();
    toast('任务已删除');
    renderAll();
  });
}

// ======================== 弹窗系统 ========================

function openModal(title, html) {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = html;
  document.getElementById('modal-overlay').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('modal-overlay').classList.add('hidden');
}

function openConfirmModal(title, message, onConfirm) {
  openModal(
    title,
    `
    <div style="font-size:13.5px;color:var(--text-secondary);line-height:1.6;">${escapeHtml(message)}</div>
    <div class="form-actions">
      <button type="button" class="btn" id="btn-confirm-cancel">取消</button>
      <button type="button" class="btn btn-danger" id="btn-confirm-ok">确认删除</button>
    </div>
  `
  );
  document.getElementById('btn-confirm-cancel')?.addEventListener('click', closeModal);
  document.getElementById('btn-confirm-ok')?.addEventListener('click', async () => {
    closeModal();
    await onConfirm();
  });
}

function openAreaModal(existing = null) {
  const a = existing || { name: '', icon: '📌', color: '#2563eb', description: '' };
  const presetColors = ['#2563eb', '#0d9488', '#7c3aed', '#d97706', '#e11d48', '#475569', '#059669', '#db2777'];
  openModal(
    existing ? '编辑领域 Area' : '新建领域 Area',
    `
    <form id="area-form">
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">领域名称 *</label>
          <input class="form-input" name="name" value="${escapeHtml(a.name)}" placeholder="例如：竞赛与项目 / 社团活动" required />
        </div>
        <div class="form-group">
          <label class="form-label">图标（Emoji）</label>
          <input class="form-input" name="icon" value="${escapeHtml(a.icon || '📌')}" maxlength="4" />
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">代表色</label>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <input type="color" id="area-color-input" name="color" value="${escapeHtml(a.color || '#2563eb')}" style="width:40px;height:32px;border:1px solid var(--border);border-radius:6px;padding:2px;cursor:pointer;" />
          ${presetColors
            .map(
              (c) =>
                `<button type="button" data-preset-color="${c}" style="width:24px;height:24px;border-radius:50%;border:2px solid var(--border);background:${c};cursor:pointer;"></button>`
            )
            .join('')}
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">简介（可选）</label>
        <input class="form-input" name="description" value="${escapeHtml(a.description || '')}" placeholder="简要说明该领域包含的事务" />
      </div>

      <div class="form-actions">
        <button type="button" class="btn" id="btn-cancel-modal">取消</button>
        <button type="submit" class="btn btn-primary">${existing ? '保存修改' : '创建领域'}</button>
      </div>
    </form>
  `
  );

  document.querySelectorAll('[data-preset-color]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById('area-color-input').value = btn.dataset.presetColor;
    });
  });
  document.getElementById('btn-cancel-modal')?.addEventListener('click', closeModal);
  document.getElementById('area-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = {
      name: String(fd.get('name')).trim(),
      icon: String(fd.get('icon') || '📌').trim() || '📌',
      color: String(fd.get('color') || '#2563eb'),
      description: String(fd.get('description') || '').trim()
    };
    if (existing) {
      Object.assign(existing, payload);
    } else {
      state.data.areas.push({ id: uid('area'), ...payload });
    }
    await persist();
    closeModal();
    toast(existing ? '领域已更新' : '领域已创建');
    renderAll();
  });
}

function openManageAreasModal() {
  openModal(
    '管理领域 Area',
    `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
      <span style="font-size:12.5px;color:var(--text-secondary);">共 ${state.data.areas.length} 个领域（删除领域不会删除已有任务或项目）</span>
      <button type="button" class="btn btn-primary btn-sm" id="btn-modal-add-area">+ 新建领域</button>
    </div>
    <div style="display:flex;flex-direction:column;gap:8px;">
      ${state.data.areas.length
        ? state.data.areas
            .map((a) => {
              const projCount = state.data.projects.filter((p) => p.areaId === a.id).length;
              const taskCount = state.data.tasks.filter((t) => t.areaId === a.id).length;
              return `
                <div class="area-manage-row">
                  <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                    <span class="area-dot" style="background:${escapeHtml(a.color)};width:10px;height:10px;"></span>
                    <div style="min-width:0;">
                      <div style="font-weight:600;font-size:13.5px;">${escapeHtml(a.icon)} ${escapeHtml(a.name)}</div>
                      <div style="font-size:11.5px;color:var(--text-muted);">项目 ${projCount} · 任务 ${taskCount}</div>
                    </div>
                  </div>
                  <div style="display:flex;gap:6px;flex-shrink:0;">
                    <button type="button" class="btn btn-sm" data-manage-edit-area="${escapeHtml(a.id)}">编辑</button>
                    <button type="button" class="btn btn-danger btn-sm" data-manage-del-area="${escapeHtml(a.id)}">删除</button>
                  </div>
                </div>
              `;
            })
            .join('')
        : '<div class="empty-state">暂无领域，点击右上角新建</div>'}
    </div>
  `
  );

  document.getElementById('btn-modal-add-area')?.addEventListener('click', () => openAreaModal());
  document.querySelectorAll('[data-manage-edit-area]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const area = state.data.areas.find((x) => x.id === btn.dataset.manageEditArea);
      if (area) openAreaModal(area);
    });
  });
  document.querySelectorAll('[data-manage-del-area]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const areaId = btn.dataset.manageDelArea;
      const area = state.data.areas.find((x) => x.id === areaId);
      openConfirmModal(
        '删除领域 Area',
        `确认删除领域「${area?.name || ''}」吗？该领域下的项目和任务将被保留并归入“未分类”。`,
        async () => {
          state.data.areas = state.data.areas.filter((x) => x.id !== areaId);
          state.data.projects.forEach((p) => {
            if (p.areaId === areaId) p.areaId = '';
          });
          state.data.tasks.forEach((t) => {
            if (t.areaId === areaId) t.areaId = '';
          });
          if (state.filterAreaId === areaId) state.filterAreaId = 'all';
          await persist();
          toast('领域已删除');
          renderAll();
        }
      );
    });
  });
}

function openTaskModal(existingTask = null, defaults = {}) {
  const t = existingTask || {
    title: defaults.title || '',
    areaId: defaults.areaId || state.data.areas[0]?.id || '',
    projectId: defaults.projectId || '',
    status: 'todo',
    priority: 'medium',
    dueDate: defaults.dueDate || todayStr(),
    dueTime: '',
    tags: defaults.tags || [],
    promptIds: [],
    notes: defaults.notes || '',
    resources: []
  };

  const resList = JSON.parse(JSON.stringify(t.resources || []));

  openModal(
    existingTask ? '编辑任务' : '新建任务',
    `
    <form id="task-form">
      <div class="form-group">
        <label class="form-label">任务标题 *</label>
        <input class="form-input" name="title" value="${escapeHtml(t.title)}" placeholder="例如：整理开源鸿蒙俱乐部报销发票 / 复现论文实验" required />
      </div>

      <div class="form-row">
        <div class="form-group">
          <label class="form-label">所属领域 Area</label>
          <select class="form-select" name="areaId">
            ${state.data.areas.map((a) => `<option value="${escapeHtml(a.id)}" ${t.areaId === a.id ? 'selected' : ''}>${escapeHtml(a.icon)} ${escapeHtml(a.name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">所属项目 / 课题 Project</label>
          <select class="form-select" name="projectId">
            <option value="">（不绑定项目）</option>
            ${state.data.projects.map((p) => `<option value="${escapeHtml(p.id)}" ${t.projectId === p.id ? 'selected' : ''}>${escapeHtml(p.shortName)}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="form-row">
        <div class="form-group">
          <label class="form-label">截止日期</label>
          <input class="form-input" type="date" name="dueDate" value="${escapeHtml(t.dueDate || '')}" />
        </div>
        <div class="form-group">
          <label class="form-label">截止时间（可选）</label>
          <input class="form-input" type="time" name="dueTime" value="${escapeHtml(t.dueTime || '')}" />
        </div>
      </div>

      <div class="form-row">
        <div class="form-group">
          <label class="form-label">优先级</label>
          <select class="form-select" name="priority">
            <option value="high" ${t.priority === 'high' ? 'selected' : ''}>高优先级</option>
            <option value="medium" ${t.priority === 'medium' ? 'selected' : ''}>中优先级</option>
            <option value="low" ${t.priority === 'low' ? 'selected' : ''}>低优先级</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">状态</label>
          <select class="form-select" name="status">
            <option value="todo" ${t.status === 'todo' ? 'selected' : ''}>待办</option>
            <option value="in_progress" ${t.status === 'in_progress' ? 'selected' : ''}>进行中</option>
            <option value="done" ${t.status === 'done' ? 'selected' : ''}>已完成</option>
          </select>
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">标签（选中后自动显示关联的经验卡注意事项！）</label>
        <div class="tag-selector" id="task-tag-selector">
          ${state.data.tags
            .map(
              (tag) => `
            <label class="tag-option">
              <input type="checkbox" name="tags" value="${escapeHtml(tag.id)}" ${(t.tags || []).includes(tag.id) ? 'checked' : ''} />
              <span>#${escapeHtml(tag.name)}</span>
            </label>
          `
            )
            .join('')}
        </div>
      </div>

      <!-- 实时联动经验卡提示区 -->
      <div id="live-playbook-preview" style="margin-bottom:14px;"></div>

      <div class="form-group">
        <label class="form-label">工作入口（网页链接 / 本地 PDF / 本地文件夹，支持一键打开）</label>
        <div id="resource-editor-list" style="display:flex;flex-direction:column;gap:6px;margin-bottom:8px;"></div>
        <button type="button" class="btn btn-sm" id="btn-add-res-row">+ 添加工作入口</button>
      </div>

      <div class="form-group">
        <label class="form-label">关联提示词 Prompt（可选）</label>
        <div class="tag-selector">
          ${state.data.prompts
            .map(
              (pr) => `
            <label class="tag-option">
              <input type="checkbox" name="promptIds" value="${escapeHtml(pr.id)}" ${(t.promptIds || []).includes(pr.id) ? 'checked' : ''} />
              <span>✨ ${escapeHtml(pr.title)}</span>
            </label>
          `
            )
            .join('')}
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">任务备注</label>
        <textarea class="form-textarea" name="notes" placeholder="补充关键细节...">${escapeHtml(t.notes || '')}</textarea>
      </div>

      <div class="form-actions">
        <button type="button" class="btn" id="btn-cancel-modal">取消</button>
        <button type="submit" class="btn btn-primary">${existingTask ? '保存修改' : '创建任务'}</button>
      </div>
    </form>
  `
  );

  const modalBody = document.getElementById('modal-body');

  function updateLivePlaybooks() {
    const selectedTags = [...modalBody.querySelectorAll('input[name="tags"]:checked')].map((el) => el.value);
    const pbs = getMatchedPlaybooks(state.data, selectedTags);
    const box = modalBody.querySelector('#live-playbook-preview');
    if (!pbs.length) {
      box.innerHTML = '';
      return;
    }
    box.innerHTML = pbs
      .map(
        (pb) => `
      <div class="playbook-box" style="margin-bottom:8px;">
        <div class="playbook-box-title">📋 已自动匹配经验卡：${escapeHtml(pb.title)}</div>
        <ul>${(pb.checklist || []).map((c) => `<li>${escapeHtml(c)}</li>`).join('')}</ul>
      </div>
    `
      )
      .join('');
  }

  function renderResRows() {
    const listEl = modalBody.querySelector('#resource-editor-list');
    const canPick = api.isNativeDesktop();
    listEl.innerHTML = resList
      .map(
        (r, idx) => `
      <div style="display:grid;grid-template-columns:100px 120px 1fr ${canPick && r.type !== 'url' ? '56px ' : ''}32px;gap:6px;align-items:center;">
        <select class="form-select" data-res-type="${idx}" style="padding:6px 8px;font-size:12px;">
          <option value="folder" ${r.type === 'folder' ? 'selected' : ''}>📁 文件夹</option>
          <option value="pdf" ${r.type === 'pdf' ? 'selected' : ''}>📖 本地PDF</option>
          <option value="url" ${r.type === 'url' ? 'selected' : ''}>🌐 网页链接</option>
          <option value="file" ${r.type === 'file' ? 'selected' : ''}>📄 本地文件</option>
        </select>
        <input class="form-input" data-res-label="${idx}" value="${escapeHtml(r.label)}" placeholder="入口名称" style="padding:6px 8px;font-size:12px;" />
        <input class="form-input" data-res-target="${idx}" value="${escapeHtml(r.target)}" placeholder="D:\\路径 或 https://..." style="padding:6px 8px;font-size:12px;" />
        ${canPick && r.type !== 'url' ? `<button type="button" class="btn btn-sm" data-res-pick="${idx}" style="padding:5px 6px;">选择</button>` : ''}
        <button type="button" class="icon-close" data-res-del="${idx}">✕</button>
      </div>
    `
      )
      .join('');

    listEl.querySelectorAll('[data-res-type]').forEach((el) => {
      el.addEventListener('change', () => {
        resList[Number(el.dataset.resType)].type = el.value;
        renderResRows();
      });
    });
    listEl.querySelectorAll('[data-res-label]').forEach((el) => {
      el.addEventListener('input', () => (resList[Number(el.dataset.resLabel)].label = el.value));
    });
    listEl.querySelectorAll('[data-res-target]').forEach((el) => {
      el.addEventListener('input', () => (resList[Number(el.dataset.resTarget)].target = el.value));
    });
    listEl.querySelectorAll('[data-res-pick]').forEach((el) => {
      el.addEventListener('click', async () => {
        const idx = Number(el.dataset.resPick);
        const picked = await api.pickPath(resList[idx].type);
        if (picked) {
          resList[idx].target = picked;
          if (!resList[idx].label) {
            const parts = picked.split(/[\\/]/);
            resList[idx].label = parts[parts.length - 1] || picked;
          }
          renderResRows();
        }
      });
    });
    listEl.querySelectorAll('[data-res-del]').forEach((el) => {
      el.addEventListener('click', () => {
        resList.splice(Number(el.dataset.resDel), 1);
        renderResRows();
      });
    });
  }

  renderResRows();
  updateLivePlaybooks();

  modalBody.querySelectorAll('input[name="tags"]').forEach((cb) => cb.addEventListener('change', updateLivePlaybooks));
  modalBody.querySelector('#btn-add-res-row')?.addEventListener('click', () => {
    resList.push({ id: uid('res'), type: 'folder', label: '', target: '' });
    renderResRows();
  });
  modalBody.querySelector('#btn-cancel-modal')?.addEventListener('click', closeModal);

  modalBody.querySelector('#task-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const cleanedRes = resList
      .filter((r) => r.target.trim())
      .map((r) => ({
        id: r.id || uid('res'),
        type: r.type,
        label: r.label.trim() || r.target.trim(),
        target: r.target.trim()
      }));

    const payload = {
      title: String(fd.get('title')).trim(),
      areaId: String(fd.get('areaId')),
      projectId: String(fd.get('projectId') || ''),
      dueDate: String(fd.get('dueDate') || ''),
      dueTime: String(fd.get('dueTime') || ''),
      priority: String(fd.get('priority')),
      status: String(fd.get('status')),
      tags: fd.getAll('tags').map(String),
      promptIds: fd.getAll('promptIds').map(String),
      notes: String(fd.get('notes') || '').trim(),
      resources: cleanedRes
    };

    if (existingTask) {
      Object.assign(existingTask, payload);
    } else {
      const created = { id: uid('task'), ...payload, subtasks: [] };
      state.data.tasks.unshift(created);
      state.selectedTaskId = created.id;
    }

    await persist();
    closeModal();
    toast(existingTask ? '任务已更新' : '任务已创建');
    renderAll();
  });
}

function openProjectModal(existing = null) {
  const p = existing || {
    areaId: state.data.areas[0]?.id || '',
    shortName: '',
    title: '',
    targetVenue: '',
    venueUrl: '',
    abstractDeadline: '',
    fullDeadline: '',
    folderPath: '',
    description: ''
  };

  openModal(
    existing ? '编辑项目 / 课题' : '新建项目 / 课题',
    `
    <form id="proj-form">
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">所属领域 Area</label>
          <select class="form-select" name="areaId">
            ${state.data.areas.map((a) => `<option value="${escapeHtml(a.id)}" ${p.areaId === a.id ? 'selected' : ''}>${escapeHtml(a.icon)} ${escapeHtml(a.name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">简称（Short Name）*</label>
          <input class="form-input" name="shortName" value="${escapeHtml(p.shortName)}" placeholder="例如：EdgeVLM-Lite / 交响乐团新年音乐会" required />
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">完整标题（Long Title）*</label>
        <input class="form-input" name="title" value="${escapeHtml(p.title)}" placeholder="论文完整标题或项目全称" required />
      </div>

      <div class="form-row">
        <div class="form-group">
          <label class="form-label">目标会议 / 活动地点</label>
          <input class="form-input" name="targetVenue" value="${escapeHtml(p.targetVenue || '')}" placeholder="例如：AAAI 2027 / 翔安校区报告厅" />
        </div>
        <div class="form-group">
          <label class="form-label">会议官网 / 链接</label>
          <input class="form-input" name="venueUrl" value="${escapeHtml(p.venueUrl || '')}" placeholder="https://..." />
        </div>
      </div>

      <div class="form-row">
        <div class="form-group">
          <label class="form-label">摘要截止 / 中期节点</label>
          <input class="form-input" type="date" name="abstractDeadline" value="${escapeHtml(p.abstractDeadline || '')}" />
        </div>
        <div class="form-group">
          <label class="form-label">最终截止日期</label>
          <input class="form-input" type="date" name="fullDeadline" value="${escapeHtml(p.fullDeadline || '')}" />
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">本地项目文件夹路径（一键打开）</label>
        <div class="input-with-picker">
          <input class="form-input" id="proj-folder-input" name="folderPath" value="${escapeHtml(p.folderPath || '')}" placeholder="例如：D:\\Research\\EdgeVLM-Lite" />
          ${api.isNativeDesktop() ? '<button type="button" class="btn btn-sm" id="btn-pick-proj-folder">📂 选择</button>' : ''}
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">项目说明</label>
        <textarea class="form-textarea" name="description">${escapeHtml(p.description || '')}</textarea>
      </div>

      <div class="form-actions">
        <button type="button" class="btn" id="btn-cancel-modal">取消</button>
        <button type="submit" class="btn btn-primary">保存</button>
      </div>
    </form>
  `
  );

  document.getElementById('btn-cancel-modal')?.addEventListener('click', closeModal);
  document.getElementById('btn-pick-proj-folder')?.addEventListener('click', async () => {
    const picked = await api.pickPath('folder');
    if (picked) document.getElementById('proj-folder-input').value = picked;
  });
  document.getElementById('proj-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = {
      areaId: String(fd.get('areaId')),
      shortName: String(fd.get('shortName')).trim(),
      title: String(fd.get('title')).trim(),
      targetVenue: String(fd.get('targetVenue') || '').trim(),
      venueUrl: String(fd.get('venueUrl') || '').trim(),
      abstractDeadline: String(fd.get('abstractDeadline') || ''),
      fullDeadline: String(fd.get('fullDeadline') || ''),
      folderPath: String(fd.get('folderPath') || '').trim(),
      description: String(fd.get('description') || '').trim()
    };
    if (existing) {
      Object.assign(existing, payload);
    } else {
      state.data.projects.unshift({ id: uid('proj'), type: 'general', status: 'in_progress', milestones: [], ...payload });
    }
    await persist();
    closeModal();
    toast('项目已保存');
    renderAll();
  });
}

function openPaperModal(existing = null) {
  const p = existing || {
    shortName: '',
    title: '',
    venue: '',
    projectId: '',
    url: '',
    localPdfPath: '',
    note: '',
    status: 'unread'
  };

  openModal(
    existing ? '编辑论文' : '添加待读论文',
    `
    <form id="paper-form">
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">论文简称 *</label>
          <input class="form-input" name="shortName" value="${escapeHtml(p.shortName)}" placeholder="例如：MobileVLM-V2" required />
        </div>
        <div class="form-group">
          <label class="form-label">会议 / 期刊 / 年份</label>
          <input class="form-input" name="venue" value="${escapeHtml(p.venue || '')}" placeholder="例如：CVPR 2025 / arXiv 2026" />
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">论文完整标题 *</label>
        <input class="form-input" name="title" value="${escapeHtml(p.title)}" required />
      </div>

      <div class="form-group">
        <label class="form-label">关联课题</label>
        <select class="form-select" name="projectId">
          <option value="">（不关联）</option>
          ${state.data.projects.map((pr) => `<option value="${escapeHtml(pr.id)}" ${p.projectId === pr.id ? 'selected' : ''}>${escapeHtml(pr.shortName)}</option>`).join('')}
        </select>
      </div>

      <div class="form-group">
        <label class="form-label">论文网页链接（arXiv / OpenReview / 官网）</label>
        <input class="form-input" name="url" value="${escapeHtml(p.url || '')}" placeholder="https://arxiv.org/abs/..." />
      </div>

      <div class="form-group">
        <label class="form-label">本地 PDF 文件路径（点击直接调用系统 PDF 阅读器打开）</label>
        <div class="input-with-picker">
          <input class="form-input" id="paper-pdf-input" name="localPdfPath" value="${escapeHtml(p.localPdfPath || '')}" placeholder="例如：D:\\Research\\Papers\\paper.pdf" />
          ${api.isNativeDesktop() ? '<button type="button" class="btn btn-sm" id="btn-pick-paper-pdf">📄 选择</button>' : ''}
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">阅读笔记 / 关注点</label>
        <textarea class="form-textarea" name="note">${escapeHtml(p.note || '')}</textarea>
      </div>

      <div class="form-actions">
        <button type="button" class="btn" id="btn-cancel-modal">取消</button>
        <button type="submit" class="btn btn-primary">保存论文</button>
      </div>
    </form>
  `
  );

  document.getElementById('btn-cancel-modal')?.addEventListener('click', closeModal);
  document.getElementById('btn-pick-paper-pdf')?.addEventListener('click', async () => {
    const picked = await api.pickPath('pdf');
    if (picked) document.getElementById('paper-pdf-input').value = picked;
  });
  document.getElementById('paper-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = {
      shortName: String(fd.get('shortName')).trim(),
      title: String(fd.get('title')).trim(),
      venue: String(fd.get('venue') || '').trim(),
      projectId: String(fd.get('projectId') || ''),
      url: String(fd.get('url') || '').trim(),
      localPdfPath: String(fd.get('localPdfPath') || '').trim(),
      note: String(fd.get('note') || '').trim()
    };
    if (existing) Object.assign(existing, payload);
    else state.data.papers.unshift({ id: uid('paper'), status: 'unread', priority: 'medium', tags: ['tag-paper-read'], ...payload });
    await persist();
    closeModal();
    toast('论文已保存');
    renderAll();
  });
}

function openIdeaModal() {
  openModal(
    '记录临时 Idea',
    `
    <form id="idea-form">
      <div class="form-group">
        <label class="form-label">Idea 标题 *</label>
        <input class="form-input" name="title" required placeholder="一句话概括你的灵感" />
      </div>
      <div class="form-group">
        <label class="form-label">所属领域</label>
        <select class="form-select" name="areaId">
          ${state.data.areas.map((a) => `<option value="${escapeHtml(a.id)}">${escapeHtml(a.icon)} ${escapeHtml(a.name)}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">详细内容</label>
        <textarea class="form-textarea" name="content" placeholder="记录细节、参考来源或后续验证思路..."></textarea>
      </div>
      <div class="form-actions">
        <button type="button" class="btn" id="btn-cancel-modal">取消</button>
        <button type="submit" class="btn btn-primary">保存 Idea</button>
      </div>
    </form>
  `
  );
  document.getElementById('btn-cancel-modal')?.addEventListener('click', closeModal);
  document.getElementById('idea-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    state.data.ideas.unshift({
      id: uid('idea'),
      title: String(fd.get('title')).trim(),
      areaId: String(fd.get('areaId')),
      content: String(fd.get('content') || '').trim(),
      tags: [],
      createdAt: new Date().toISOString(),
      convertedTaskId: null
    });
    await persist();
    closeModal();
    toast('Idea 已记录');
    renderAll();
  });
}

function openPlaybookModal(existing = null) {
  const pb = existing || { title: '', summary: '', tagIds: [], checklist: [] };
  openModal(
    existing ? '编辑经验卡 / 流程卡' : '新建经验卡 / 流程卡',
    `
    <form id="pb-form">
      <div class="form-group">
        <label class="form-label">经验卡标题 *</label>
        <input class="form-input" name="title" value="${escapeHtml(pb.title)}" placeholder="例如：财务报销必带材料清单" required />
      </div>
      <div class="form-group">
        <label class="form-label">简要说明</label>
        <input class="form-input" name="summary" value="${escapeHtml(pb.summary || '')}" placeholder="适用场景说明" />
      </div>
      <div class="form-group">
        <label class="form-label">关联标签（新增/查看包含这些标签的任务时会自动显示本经验卡）</label>
        <div class="tag-selector">
          ${state.data.tags
            .map(
              (tag) => `
            <label class="tag-option">
              <input type="checkbox" name="tagIds" value="${escapeHtml(tag.id)}" ${(pb.tagIds || []).includes(tag.id) ? 'checked' : ''} />
              <span>#${escapeHtml(tag.name)}</span>
            </label>
          `
            )
            .join('')}
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">注意事项清单（每行一条）*</label>
        <textarea class="form-textarea" name="checklist" style="min-height:130px;" required placeholder="每行输入一条检查项...">${escapeHtml((pb.checklist || []).join('\n'))}</textarea>
      </div>
      <div class="form-actions">
        <button type="button" class="btn" id="btn-cancel-modal">取消</button>
        <button type="submit" class="btn btn-primary">保存经验卡</button>
      </div>
    </form>
  `
  );
  document.getElementById('btn-cancel-modal')?.addEventListener('click', closeModal);
  document.getElementById('pb-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const lines = String(fd.get('checklist'))
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const payload = {
      title: String(fd.get('title')).trim(),
      summary: String(fd.get('summary') || '').trim(),
      tagIds: fd.getAll('tagIds').map(String),
      checklist: lines,
      updatedAt: new Date().toISOString()
    };
    if (existing) Object.assign(existing, payload);
    else state.data.playbooks.unshift({ id: uid('pb'), ...payload });
    await persist();
    closeModal();
    toast('经验卡已保存');
    renderAll();
  });
}

function openPromptModal(existing = null) {
  const pr = existing || { title: '', category: '科研与论文', tagIds: [], content: '' };
  openModal(
    existing ? '编辑提示词' : '新建提示词 Prompt',
    `
    <form id="prompt-form">
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">提示词标题 *</label>
          <input class="form-input" name="title" value="${escapeHtml(pr.title)}" required />
        </div>
        <div class="form-group">
          <label class="form-label">分类</label>
          <input class="form-input" name="category" value="${escapeHtml(pr.category || '')}" placeholder="科研与论文 / 学生工作 / 编程" />
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">关联标签（与任务联动自动展示）</label>
        <div class="tag-selector">
          ${state.data.tags
            .map(
              (tag) => `
            <label class="tag-option">
              <input type="checkbox" name="tagIds" value="${escapeHtml(tag.id)}" ${(pr.tagIds || []).includes(tag.id) ? 'checked' : ''} />
              <span>#${escapeHtml(tag.name)}</span>
            </label>
          `
            )
            .join('')}
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">提示词正文 *</label>
        <textarea class="form-textarea" name="content" style="min-height:160px;" required>${escapeHtml(pr.content)}</textarea>
      </div>
      <div class="form-actions">
        <button type="button" class="btn" id="btn-cancel-modal">取消</button>
        <button type="submit" class="btn btn-primary">保存提示词</button>
      </div>
    </form>
  `
  );
  document.getElementById('btn-cancel-modal')?.addEventListener('click', closeModal);
  document.getElementById('prompt-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = {
      title: String(fd.get('title')).trim(),
      category: String(fd.get('category') || '通用').trim(),
      tagIds: fd.getAll('tagIds').map(String),
      content: String(fd.get('content')).trim()
    };
    if (existing) Object.assign(existing, payload);
    else state.data.prompts.unshift({ id: uid('prompt'), ...payload });
    await persist();
    closeModal();
    toast('提示词已保存');
    renderAll();
  });
}

async function openSyncModal() {
  const [status, info] = await Promise.all([api.getSyncStatus(), api.getAppInfo().catch(() => ({}))]);
  const runtimeLabel = api.isNativeDesktop() ? 'Tauri 2.0 独立应用（原生窗口）' : '本地 Web 服务模式';
  openModal(
    '本地存储与云端同步设置（预留接口）',
    `
    <div style="margin-bottom:14px;padding:12px;border-radius:10px;background:var(--bg-subtle);font-size:12.5px;">
      <div><strong>当前模式：</strong>${escapeHtml(runtimeLabel)} · Local-First</div>
      <div style="margin-top:4px;color:var(--text-secondary);word-break:break-all;">数据文件：<code>${escapeHtml(info.dataFile || 'data/dailyhub.json')}</code></div>
      <div style="margin-top:4px;color:var(--text-secondary);">最近本地更新：${escapeHtml(status.localUpdatedAt || '-')} · 最近云同步：${escapeHtml(status.lastSyncAt || '尚未同步')}</div>
    </div>

    <form id="sync-config-form">
      <div class="form-group">
        <label class="tag-option" style="display:inline-flex;">
          <input type="checkbox" name="enabled" ${status.enabled ? 'checked' : ''} />
          <span>启用云端同步（预留标准 REST 协议）</span>
        </label>
      </div>
      <div class="form-group">
        <label class="form-label">同步提供方</label>
        <select class="form-select" name="provider">
          ${(status.supportedProviders || [])
            .map((sp) => `<option value="${escapeHtml(sp.id)}" ${status.provider === sp.id ? 'selected' : ''}>${escapeHtml(sp.name)}</option>`)
            .join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">云端同步 Endpoint URL（支持 PUT 推送 / GET 拉取 JSON）</label>
        <input class="form-input" name="endpoint" value="${escapeHtml(status.endpoint || '')}" placeholder="例如：https://your-api.example.com/dailyhub/snapshot" />
      </div>
      <div class="form-group">
        <label class="form-label">Bearer Token / API Key（可选）</label>
        <input class="form-input" type="password" name="apiKey" placeholder="${status.hasApiKey ? '已保存（留空保持不变）' : '输入访问密钥'}" />
      </div>

      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;">
        <button type="submit" class="btn btn-primary btn-sm">保存同步配置</button>
        <button type="button" class="btn btn-sm" id="btn-sync-push">↑ 推送到云端</button>
        <button type="button" class="btn btn-sm" id="btn-sync-pull">↓ 从云端拉取</button>
      </div>
    </form>

    <div style="margin-top:18px;padding-top:14px;border-top:1px solid var(--border);display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;">
      <div style="display:flex;gap:8px;">
        <button type="button" class="btn btn-sm" id="btn-export-json">导出本地 JSON 备份</button>
        <label class="btn btn-sm" style="cursor:pointer;">
          导入 JSON 备份
          <input type="file" id="input-import-json" accept="application/json" style="display:none;" />
        </label>
      </div>
      <button type="button" class="btn btn-danger btn-sm" id="btn-reset-seed">重置为示例数据</button>
    </div>
  `
  );

  document.getElementById('sync-config-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = {
      enabled: fd.get('enabled') === 'on',
      provider: String(fd.get('provider')),
      endpoint: String(fd.get('endpoint') || '')
    };
    const key = String(fd.get('apiKey') || '');
    if (key) payload.apiKey = key;
    await api.updateSyncConfig(payload);
    state.data = await api.loadData();
    toast('云端同步配置已保存');
    renderSyncBadge();
  });

  document.getElementById('btn-sync-push')?.addEventListener('click', async () => {
    const res = await api.pushSync();
    toast(res.message, !res.ok);
  });

  document.getElementById('btn-sync-pull')?.addEventListener('click', async () => {
    const res = await api.pullSync();
    if (res.ok && res.data) {
      state.data = res.data;
      renderAll();
    }
    toast(res.message, !res.ok);
  });

  document.getElementById('btn-export-json')?.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state.data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `dailyhub-backup-${todayStr()}.json`;
    a.click();
    toast('已导出本地 JSON 备份');
  });

  document.getElementById('input-import-json')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!Array.isArray(parsed.tasks) || !Array.isArray(parsed.areas)) {
        throw new Error('JSON 格式不正确');
      }
      state.data = parsed;
      await persist();
      closeModal();
      toast('已成功导入备份数据');
      renderAll();
    } catch (err) {
      toast(`导入失败：${err.message}`, true);
    }
  });

  document.getElementById('btn-reset-seed')?.addEventListener('click', async () => {
    if (!confirm('确认重置为厦门大学默认示例数据吗？当前本地数据将被覆盖。')) return;
    const res = await api.resetData();
    state.data = res.data;
    closeModal();
    toast('已重置为示例数据');
    renderAll();
  });
}

// ======================== 初始化事件绑定 ========================

async function init() {
  applyTheme();
  if (systemColorQuery) {
    systemColorQuery.addEventListener('change', () => {
      if (state.themeMode === 'system') {
        applyTheme();
      }
    });
  }

  document.getElementById('btn-mobile-menu')?.addEventListener('click', toggleMobileSidebar);
  document.getElementById('sidebar-backdrop')?.addEventListener('click', closeMobileSidebar);
  document.getElementById('btn-nav-back')?.addEventListener('click', () => goBack());

  document.querySelectorAll('#nav-list .nav-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      navigateTo(btn.dataset.view, { resetArea: true });
    });
  });

  document.getElementById('btn-quick-task')?.addEventListener('click', () => {
    closeMobileSidebar();
    openTaskModal();
  });
  document.getElementById('btn-add-area')?.addEventListener('click', () => {
    closeMobileSidebar();
    openAreaModal();
  });
  document.getElementById('btn-manage-areas')?.addEventListener('click', () => {
    closeMobileSidebar();
    openManageAreasModal();
  });
  document.getElementById('btn-sync-modal')?.addEventListener('click', () => {
    closeMobileSidebar();
    openSyncModal();
  });
  document.getElementById('btn-theme-toggle')?.addEventListener('click', () => {
    const order = ['system', 'light', 'dark'];
    const idx = order.indexOf(state.themeMode);
    state.themeMode = order[(idx + 1) % order.length];
    applyTheme();
    const names = { system: '跟随系统主题', light: '已切换为浅色模式', dark: '已切换为深色模式' };
    toast(names[state.themeMode]);
  });

  document.getElementById('global-search')?.addEventListener('input', (e) => {
    state.search = e.target.value;
    renderAll();
  });

  document.getElementById('btn-close-drawer')?.addEventListener('click', closeTaskDrawer);
  document.getElementById('btn-edit-drawer-task')?.addEventListener('click', () => {
    const task = state.data.tasks.find((t) => t.id === state.selectedTaskId);
    if (task) openTaskModal(task);
  });

  document.getElementById('btn-close-modal')?.addEventListener('click', closeModal);
  document.getElementById('modal-overlay')?.addEventListener('click', (e) => {
    if (e.target.id === 'modal-overlay') closeModal();
  });

  try {
    state.data = await api.loadData();
    renderAll();
  } catch (err) {
    toast(`加载数据失败：${err.message}`, true);
  }
}

init();
