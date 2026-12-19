/** MoneyMap Pages */

import { state } from '../state.js';
import { t, catName, getLanguage } from '../translations.js';
import {
  formatMoney, formatDate, today, percent, CATEGORIES, getCategory,
  CHART_COLORS, startOfWeek, startOfYear, escapeHTML
} from '../utils.js';
import { showModal, showToast, showConfirm, emptyState } from '../components/ui.js';
import { generateInsights } from '../services/insights.js';
import { exportCSV, exportPDF, getReportData, exportAllData } from '../services/reports.js';
import * as router from '../router.js';

let chartInstances = {};

function destroyCharts() {
  Object.values(chartInstances).forEach(c => { try { c.destroy(); } catch {} });
  chartInstances = {};
}

function refreshIcons(container) {
  if (window.lucide) lucide.createIcons({ nodes: container ? [container] : undefined });
}

/* ========== DASHBOARD ========== */
export function renderDashboard(container) {
  destroyCharts();
  const balance = state.getBalance();
  const income = state.getMonthlyIncome();
  const expenses = state.getMonthlyExpenses();
  const savings = state.getTotalSavings();
  const recent = state.getTransactions().slice(0, 5);
  const budgets = state.getBudgets();
  const goals = state.getSavings().slice(0, 3);
  const insights = generateInsights().slice(0, 3);

  container.innerHTML = `
    <div class="page">
      <div class="stat-cards">
        <div class="stat-card balance">
          <div class="stat-card-label"><i data-lucide="wallet"></i> ${t('total_balance')}</div>
          <div class="stat-card-value">${formatMoney(balance)}</div>
        </div>
        <div class="stat-card income">
          <div class="stat-card-label"><i data-lucide="trending-up"></i> ${t('total_income')}</div>
          <div class="stat-card-value text-success">${formatMoney(income)}</div>
          <div class="stat-card-change up">${t('this_month')}</div>
        </div>
        <div class="stat-card expense">
          <div class="stat-card-label"><i data-lucide="trending-down"></i> ${t('total_expenses')}</div>
          <div class="stat-card-value text-danger">${formatMoney(expenses)}</div>
          <div class="stat-card-change down">${t('this_month')}</div>
        </div>
        <div class="stat-card savings">
          <div class="stat-card-label"><i data-lucide="piggy-bank"></i> ${t('total_savings')}</div>
          <div class="stat-card-value" style="color:var(--info)">${formatMoney(savings)}</div>
        </div>
      </div>

      <div class="grid-2 mb-4">
        <div class="card">
          <div class="section-title"><i data-lucide="bar-chart-3"></i> ${t('income_vs_expenses')}</div>
          <div class="chart-container"><canvas id="chart-income-expense"></canvas></div>
        </div>
        <div class="card">
          <div class="section-title"><i data-lucide="pie-chart"></i> ${t('by_category')}</div>
          <div class="chart-container"><canvas id="chart-categories"></canvas></div>
        </div>
      </div>

      <div class="grid-2 mb-4">
        <div class="card">
          <div class="section-title">
            <i data-lucide="list"></i> ${t('recent_transactions')}
            <button class="btn btn-ghost btn-sm" style="margin-left:auto" data-nav="transactions">${t('view_all')}</button>
          </div>
          <div class="tx-list" id="dash-recent">
            ${recent.length ? recent.map(txHtml).join('') : emptyState('inbox', t('no_transactions'), '')}
          </div>
        </div>
        <div>
          <div class="card mb-4">
            <div class="section-title"><i data-lucide="target"></i> ${t('budget_progress')}</div>
            ${budgets.length ? budgets.slice(0, 4).map(b => {
              const spent = state.getBudgetSpent(b.category);
              const pct = percent(spent, b.limit);
              const cls = pct >= 100 ? 'danger' : pct >= 80 ? 'warning' : '';
              return `
                <div style="margin-bottom:1rem">
                  <div style="display:flex;justify-content:space-between;font-size:0.8125rem;font-weight:500">
                    <span>${escapeHTML(catName(b.category))}</span>
                    <span class="${pct >= 100 ? 'text-danger' : ''}">${pct}%</span>
                  </div>
                  <div class="progress-bar"><div class="progress-fill ${cls}" style="width:${Math.min(pct, 100)}%"></div></div>
                  <div class="progress-info"><span>${formatMoney(spent)}</span><span>${formatMoney(b.limit)}</span></div>
                </div>`;
            }).join('') : emptyState('pie-chart', t('no_budgets'), '')}
          </div>
          <div class="card">
            <div class="section-title"><i data-lucide="sparkles"></i> ${t('smart_insights')}</div>
            ${insights.length ? insights.map(i => `
              <div class="insight-card">
                <div class="insight-icon ${i.type}"><i data-lucide="${i.icon}"></i></div>
                <div class="insight-text">${i.text}</div>
              </div>`).join('') : `<p class="text-muted" style="font-size:0.875rem">${t('no_insights')}</p>`}
          </div>
        </div>
      </div>
    </div>
  `;

  refreshIcons(container);
  container.querySelectorAll('[data-nav]').forEach(btn => {
    btn.addEventListener('click', () => router.navigate(btn.dataset.nav));
  });

  // Charts
  const month = today().slice(0, 7);
  const days = {};
  for (let i = 1; i <= new Date().getDate(); i++) {
    const d = `${month}-${String(i).padStart(2, '0')}`;
    days[d] = { income: 0, expense: 0 };
  }
  state.getTransactions({ month }).forEach(tx => {
    if (days[tx.date]) days[tx.date][tx.type] += tx.amount;
  });
  const labels = Object.keys(days).map(d => d.slice(8));
  const incData = Object.values(days).map(d => d.income);
  const expData = Object.values(days).map(d => d.expense);

  const ctx1 = document.getElementById('chart-income-expense');
  if (ctx1) {
    chartInstances.ie = new Chart(ctx1, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          { label: t('income'), data: incData, backgroundColor: 'rgba(34,197,94,0.7)', borderRadius: 4 },
          { label: t('expense'), data: expData, backgroundColor: 'rgba(239,68,68,0.7)', borderRadius: 4 }
        ]
      },
      options: chartOpts()
    });
  }

  const byCat = state.getExpensesByCategory({ month });
  const ctx2 = document.getElementById('chart-categories');
  if (ctx2 && byCat.length) {
    chartInstances.cat = new Chart(ctx2, {
      type: 'doughnut',
      data: {
        labels: byCat.map(c => catName(c.category)),
        datasets: [{ data: byCat.map(c => c.amount), backgroundColor: CHART_COLORS, borderWidth: 0 }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom', labels: { color: getComputedStyle(document.documentElement).getPropertyValue('--text-secondary'), boxWidth: 12, font: { size: 11 } } } }
      }
    });
  }
}

function chartOpts() {
  const muted = getComputedStyle(document.documentElement).getPropertyValue('--text-muted').trim();
  return {
    responsive: true, maintainAspectRatio: false,
    plugins: { legend: { labels: { color: muted, boxWidth: 12, font: { size: 11 } } } },
    scales: {
      x: { ticks: { color: muted, font: { size: 10 } }, grid: { color: 'rgba(128,128,128,0.1)' } },
      y: { ticks: { color: muted, font: { size: 10 }, callback: v => (v / 1000) + 'k' }, grid: { color: 'rgba(128,128,128,0.1)' } }
    }
  };
}

function txHtml(tx) {
  const cat = getCategory(tx.category);
  return `
    <div class="tx-item" data-id="${escapeHTML(tx.id)}">
      <div class="tx-icon ${escapeHTML(tx.type)}"><i data-lucide="${escapeHTML(cat.icon)}"></i></div>
      <div class="tx-info">
        <div class="tx-title">${escapeHTML(tx.note || catName(tx.category))}</div>
        <div class="tx-meta">${escapeHTML(catName(tx.category))} · ${formatDate(tx.date, getLanguage())}</div>
      </div>
      <div class="tx-amount ${escapeHTML(tx.type)}">${tx.type === 'income' ? '+' : '−'}${formatMoney(tx.amount)}</div>
    </div>`;
}

/* ========== TRANSACTIONS ========== */
export function renderTransactions(container) {
  let filters = { type: '', search: '', sort: 'date-desc', category: '' };

  function renderResults() {
    const list = state.getTransactions(filters);
    const results = container.querySelector('#tx-results');
    if (!results) return;
    results.innerHTML = list.length ? list.map(tx => `
      <div class="tx-item" data-id="${escapeHTML(tx.id)}">
        <div class="tx-icon ${escapeHTML(tx.type)}"><i data-lucide="${escapeHTML(getCategory(tx.category).icon)}"></i></div>
        <div class="tx-info">
          <div class="tx-title">${escapeHTML(tx.note || catName(tx.category))}</div>
          <div class="tx-meta">${escapeHTML(catName(tx.category))} · ${formatDate(tx.date, getLanguage())}</div>
        </div>
        <div class="tx-amount ${escapeHTML(tx.type)}">${tx.type === 'income' ? '+' : '−'}${formatMoney(tx.amount)}</div>
        <div class="tx-actions">
          <button class="tx-action-btn" data-edit="${escapeHTML(tx.id)}"><i data-lucide="pencil"></i></button>
          <button class="tx-action-btn danger" data-delete="${escapeHTML(tx.id)}"><i data-lucide="trash-2"></i></button>
        </div>
      </div>`).join('') : emptyState('inbox', t('no_results'), t('no_transactions'),
        `<button class="btn btn-primary" id="btn-add-tx-empty"><i data-lucide="plus"></i> ${t('add_transaction')}</button>`);
    refreshIcons(results);
    bindResultEvents();
  }

  function render() {
    container.innerHTML = `
      <div class="page">
        <div class="page-header">
          <h2>${t('transactions')}</h2>
          <div class="page-header-actions">
            <button class="btn btn-primary" id="btn-add-tx"><i data-lucide="plus"></i> ${t('add_transaction')}</button>
          </div>
        </div>
        <div class="filters">
          <div class="search-box">
            <i data-lucide="search"></i>
            <input type="text" placeholder="${t('search')}" id="tx-search" value="${escapeHTML(filters.search)}" />
          </div>
          <select class="filter-select" id="tx-type">
            <option value="">${t('filter_all')}</option>
            <option value="income" ${filters.type === 'income' ? 'selected' : ''}>${t('filter_income')}</option>
            <option value="expense" ${filters.type === 'expense' ? 'selected' : ''}>${t('filter_expense')}</option>
          </select>
          <select class="filter-select" id="tx-sort">
            <option value="date-desc">${t('sort_newest')}</option>
            <option value="date-asc">${t('sort_oldest')}</option>
            <option value="amount-desc">${t('sort_amount_high')}</option>
            <option value="amount-asc">${t('sort_amount_low')}</option>
          </select>
        </div>
        <div class="tx-list" id="tx-results"></div>
      </div>`;
    refreshIcons(container);
    container.querySelector('#btn-add-tx')?.addEventListener('click', () => openTxModal());
    container.querySelector('#tx-search')?.addEventListener('input', e => {
      filters.search = e.target.value;
      renderResults();
    });
    container.querySelector('#tx-type')?.addEventListener('change', e => {
      filters.type = e.target.value;
      renderResults();
    });
    container.querySelector('#tx-sort')?.addEventListener('change', e => {
      filters.sort = e.target.value;
      renderResults();
    });
    renderResults();
  }

  function bindResultEvents() {
    container.querySelector('#btn-add-tx-empty')?.addEventListener('click', () => openTxModal());
    container.querySelectorAll('[data-edit]').forEach(btn => {
      btn.addEventListener('click', e => { e.stopPropagation(); const tx = state.getTransactions().find(t => t.id === btn.dataset.edit); if (tx) openTxModal(tx); });
    });
    container.querySelectorAll('[data-delete]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        showConfirm({
          onConfirm: () => { state.deleteTransaction(btn.dataset.delete); showToast(t('success_deleted')); render(); updateHeaderBalance(); }
        });
      });
    });
  }

  render();
}

function openTxModal(tx = null) {
  const isEdit = !!tx;
  let selectedType = tx?.type || 'expense';
  let selectedCat = tx?.category || '';

  const cats = (type) => CATEGORIES[type].map(c => `
    <button type="button" class="category-option ${selectedCat === c.id ? 'selected' : ''}" data-cat="${c.id}">
      <i data-lucide="${c.icon}"></i>${catName(c.id)}
    </button>`).join('');

  const body = `
    <div class="type-toggle">
      <button type="button" class="type-btn income ${selectedType === 'income' ? 'active income' : ''}" data-type="income">
        <i data-lucide="trending-up"></i> ${t('income')}
      </button>
      <button type="button" class="type-btn expense ${selectedType === 'expense' ? 'active expense' : ''}" data-type="expense">
        <i data-lucide="trending-down"></i> ${t('expense')}
      </button>
    </div>
    <div class="form-group">
      <label class="form-label">${t('amount')}</label>
      <input class="form-input" type="number" id="tx-amount" value="${tx?.amount || ''}" placeholder="0" min="0" step="1000" />
    </div>
    <div class="form-group">
      <label class="form-label">${t('category')}</label>
      <div class="category-grid" id="tx-cats">${cats(selectedType)}</div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">${t('date')}</label>
        <input class="form-input" type="date" id="tx-date" value="${escapeHTML(tx?.date || today())}" />
      </div>
      <div class="form-group">
        <label class="form-label">${t('note')}</label>
        <input class="form-input" type="text" id="tx-note" value="${escapeHTML(tx?.note || '')}" placeholder="..." />
      </div>
    </div>
  `;
  const footer = `
    <button class="btn btn-secondary" data-action="cancel">${t('cancel')}</button>
    <button class="btn btn-primary" data-action="save">${t('save')}</button>
  `;
  const modal = showModal({ title: isEdit ? t('edit_transaction') : t('add_transaction'), body, footer });

  const updateCats = () => {
    modal.el.querySelector('#tx-cats').innerHTML = cats(selectedType);
    refreshIcons(modal.el);
    bindCats();
  };
  const bindCats = () => {
    modal.el.querySelectorAll('[data-cat]').forEach(btn => {
      btn.addEventListener('click', () => {
        selectedCat = btn.dataset.cat;
        modal.el.querySelectorAll('[data-cat]').forEach(b => b.classList.toggle('selected', b.dataset.cat === selectedCat));
      });
    });
  };
  bindCats();

  modal.el.querySelectorAll('[data-type]').forEach(btn => {
    btn.addEventListener('click', () => {
      selectedType = btn.dataset.type;
      selectedCat = '';
      modal.el.querySelectorAll('[data-type]').forEach(b => {
        b.classList.toggle('active', b.dataset.type === selectedType);
        b.classList.toggle('income', b.dataset.type === 'income' && selectedType === 'income');
        b.classList.toggle('expense', b.dataset.type === 'expense' && selectedType === 'expense');
      });
      updateCats();
    });
  });

  modal.el.querySelector('[data-action="cancel"]')?.addEventListener('click', () => modal.close());
  modal.el.querySelector('[data-action="save"]')?.addEventListener('click', () => {
    const amount = Number(modal.el.querySelector('#tx-amount').value);
    if (!amount || amount <= 0) { showToast(t('error_amount'), 'error'); return; }
    if (!selectedCat) { showToast(t('error_required') + ': ' + t('category'), 'error'); return; }
    const data = {
      type: selectedType,
      amount,
      category: selectedCat,
      date: modal.el.querySelector('#tx-date').value,
      note: modal.el.querySelector('#tx-note').value
    };
    if (isEdit) { state.updateTransaction(tx.id, data); showToast(t('success_saved')); }
    else { state.addTransaction(data); showToast(t('success_added')); }
    modal.close();
    router.navigate('transactions');
    updateHeaderBalance();
  });
}

function updateHeaderBalance() {
  const el = document.querySelector('#header-balance .balance-value');
  if (el) el.textContent = formatMoney(state.getBalance());
}

/* ========== BUDGETS ========== */
export function renderBudgets(container) {
  function render() {
    const budgets = state.getBudgets();
    container.innerHTML = `
      <div class="page">
        <div class="page-header">
          <h2>${t('budgets')}</h2>
          <button class="btn btn-primary" id="btn-add-budget"><i data-lucide="plus"></i> ${t('add_budget')}</button>
        </div>
        <div class="grid-2" id="budget-list">
          ${budgets.length ? budgets.map(b => {
            const spent = state.getBudgetSpent(b.category);
            const pct = percent(spent, b.limit);
            const remaining = b.limit - spent;
            const cls = pct >= 100 ? 'danger' : pct >= 80 ? 'warning' : 'success';
            const pctCls = pct >= 100 ? 'over' : pct >= 80 ? 'warn' : 'ok';
            return `
              <div class="budget-card">
                <div class="budget-header">
                  <div class="budget-name"><i data-lucide="${escapeHTML(getCategory(b.category).icon)}"></i> ${escapeHTML(catName(b.category))}</div>
                  <span class="budget-pct ${pctCls}">${pct}%</span>
                </div>
                <div class="progress-bar"><div class="progress-fill ${cls}" style="width:${Math.min(pct,100)}%"></div></div>
                <div class="progress-info">
                  <span>${t('spent')}: ${formatMoney(spent)}</span>
                  <span>${t('remaining')}: ${formatMoney(Math.max(remaining, 0))}</span>
                </div>
                ${pct >= 100 ? `<div class="badge badge-danger" style="margin-top:0.5rem">${t('over_budget')}</div>` :
                  pct >= 80 ? `<div class="badge badge-warning" style="margin-top:0.5rem">${t('near_limit')}</div>` : ''}
                <div class="goal-actions">
                  <button class="btn btn-ghost btn-sm" data-edit-budget="${escapeHTML(b.id)}"><i data-lucide="pencil"></i></button>
                  <button class="btn btn-ghost btn-sm" data-delete-budget="${escapeHTML(b.id)}"><i data-lucide="trash-2"></i></button>
                </div>
              </div>`;
          }).join('') : emptyState('pie-chart', t('no_budgets'), t('no_budget_set'),
            `<button class="btn btn-primary" id="btn-add-budget-empty"><i data-lucide="plus"></i> ${t('add_budget')}</button>`)}
        </div>
      </div>`;
    refreshIcons(container);
    container.querySelector('#btn-add-budget')?.addEventListener('click', () => openBudgetModal());
    container.querySelector('#btn-add-budget-empty')?.addEventListener('click', () => openBudgetModal());
    container.querySelectorAll('[data-edit-budget]').forEach(btn => {
      const b = budgets.find(x => x.id === btn.dataset.editBudget);
      btn.addEventListener('click', () => openBudgetModal(b));
    });
    container.querySelectorAll('[data-delete-budget]').forEach(btn => {
      btn.addEventListener('click', () => showConfirm({
        onConfirm: () => { state.deleteBudget(btn.dataset.deleteBudget); showToast(t('success_deleted')); render(); }
      }));
    });
  }
  render();
}

function openBudgetModal(budget = null) {
  const expenseCats = CATEGORIES.expense.map(c =>
    `<option value="${c.id}" ${budget?.category === c.id ? 'selected' : ''}>${catName(c.id)}</option>`
  ).join('');
  const body = `
    <div class="form-group">
      <label class="form-label">${t('category')}</label>
      <select class="form-select" id="b-cat" ${budget ? 'disabled' : ''}>${expenseCats}</select>
    </div>
    <div class="form-group">
      <label class="form-label">${t('budget_limit')}</label>
      <input class="form-input" type="number" id="b-limit" value="${budget?.limit || ''}" min="0" step="10000" placeholder="0" />
    </div>
  `;
  const footer = `<button class="btn btn-secondary" data-action="cancel">${t('cancel')}</button>
    <button class="btn btn-primary" data-action="save">${t('save')}</button>`;
  const modal = showModal({ title: budget ? t('edit_budget') : t('add_budget'), body, footer });
  modal.el.querySelector('[data-action="cancel"]').addEventListener('click', () => modal.close());
  modal.el.querySelector('[data-action="save"]').addEventListener('click', () => {
    const limit = Number(modal.el.querySelector('#b-limit').value);
    if (!limit || limit <= 0) { showToast(t('error_amount'), 'error'); return; }
    if (budget) {
      state.updateBudget(budget.id, { limit });
    } else {
      state.addBudget({ category: modal.el.querySelector('#b-cat').value, limit, month: today().slice(0, 7) });
    }
    showToast(t('success_saved'));
    modal.close();
    router.navigate('budgets');
  });
}

/* ========== SAVINGS ========== */
export function renderSavings(container) {
  function render() {
    const goals = state.getSavings();
    container.innerHTML = `
      <div class="page">
        <div class="page-header">
          <h2>${t('savings')}</h2>
          <button class="btn btn-primary" id="btn-add-goal"><i data-lucide="plus"></i> ${t('add_goal')}</button>
        </div>
        <div class="grid-2">
          ${goals.length ? goals.map(g => {
            const pct = percent(g.current, g.target);
            const done = g.current >= g.target;
            return `
              <div class="goal-card">
                <div class="goal-header">
                  <div>
                    <div class="goal-name">${escapeHTML(g.name)} ${done ? '<span class="badge badge-success">' + t('goal_reached') + '</span>' : ''}</div>
                    <div class="goal-target">${t('target_amount')}: ${formatMoney(g.target)}${g.deadline ? ' · ' + formatDate(g.deadline, getLanguage()) : ''}</div>
                  </div>
                  <div class="goal-amount">${formatMoney(g.current)}</div>
                </div>
                <div class="progress-bar"><div class="progress-fill ${done ? 'success' : ''}" style="width:${Math.min(pct,100)}%"></div></div>
                <div class="progress-info"><span>${pct}%</span><span>${formatMoney(Math.max(g.target - g.current, 0))} ${t('remaining')}</span></div>
                <div class="goal-actions">
                  <button class="btn btn-primary btn-sm" data-add-funds="${escapeHTML(g.id)}"><i data-lucide="plus"></i> ${t('add_funds')}</button>
                  <button class="btn btn-ghost btn-sm" data-edit-goal="${escapeHTML(g.id)}"><i data-lucide="pencil"></i></button>
                  <button class="btn btn-ghost btn-sm" data-delete-goal="${escapeHTML(g.id)}"><i data-lucide="trash-2"></i></button>
                </div>
              </div>`;
          }).join('') : emptyState('piggy-bank', t('no_savings'), '',
            `<button class="btn btn-primary" id="btn-add-goal-empty"><i data-lucide="plus"></i> ${t('add_goal')}</button>`)}
        </div>
      </div>`;
    refreshIcons(container);
    container.querySelector('#btn-add-goal')?.addEventListener('click', () => openGoalModal());
    container.querySelector('#btn-add-goal-empty')?.addEventListener('click', () => openGoalModal());
    container.querySelectorAll('[data-edit-goal]').forEach(btn => {
      const g = goals.find(x => x.id === btn.dataset.editGoal);
      btn.addEventListener('click', () => openGoalModal(g));
    });
    container.querySelectorAll('[data-delete-goal]').forEach(btn => {
      btn.addEventListener('click', () => showConfirm({
        onConfirm: () => { state.deleteSaving(btn.dataset.deleteGoal); showToast(t('success_deleted')); render(); }
      }));
    });
    container.querySelectorAll('[data-add-funds]').forEach(btn => {
      btn.addEventListener('click', () => {
        const body = `<div class="form-group"><label class="form-label">${t('amount')}</label>
          <input class="form-input" type="number" id="fund-amount" min="0" step="10000" placeholder="0" /></div>`;
        const footer = `<button class="btn btn-secondary" data-action="cancel">${t('cancel')}</button>
          <button class="btn btn-primary" data-action="save">${t('add')}</button>`;
        const modal = showModal({ title: t('add_funds'), body, footer });
        modal.el.querySelector('[data-action="cancel"]').addEventListener('click', () => modal.close());
        modal.el.querySelector('[data-action="save"]').addEventListener('click', () => {
          const amt = Number(modal.el.querySelector('#fund-amount').value);
          if (!amt || amt <= 0) { showToast(t('error_amount'), 'error'); return; }
          state.addToSaving(btn.dataset.addFunds, amt);
          showToast(t('success_saved'));
          modal.close();
          render();
          updateHeaderBalance();
        });
      });
    });
  }
  render();
}

function openGoalModal(goal = null) {
  const body = `
    <div class="form-group"><label class="form-label">${t('goal_name')}</label>
      <input class="form-input" id="g-name" value="${escapeHTML(goal?.name || '')}" /></div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">${t('target_amount')}</label>
        <input class="form-input" type="number" id="g-target" value="${goal?.target || ''}" min="0" /></div>
      <div class="form-group"><label class="form-label">${t('current_amount')}</label>
        <input class="form-input" type="number" id="g-current" value="${goal?.current || 0}" min="0" /></div>
    </div>
    <div class="form-group"><label class="form-label">${t('deadline')}</label>
      <input class="form-input" type="date" id="g-deadline" value="${escapeHTML(goal?.deadline || '')}" /></div>
  `;
  const footer = `<button class="btn btn-secondary" data-action="cancel">${t('cancel')}</button>
    <button class="btn btn-primary" data-action="save">${t('save')}</button>`;
  const modal = showModal({ title: goal ? t('edit_goal') : t('add_goal'), body, footer });
  modal.el.querySelector('[data-action="cancel"]').addEventListener('click', () => modal.close());
  modal.el.querySelector('[data-action="save"]').addEventListener('click', () => {
    const name = modal.el.querySelector('#g-name').value.trim();
    const target = Number(modal.el.querySelector('#g-target').value);
    if (!name || !target) { showToast(t('error_required'), 'error'); return; }
    const data = { name, target, current: Number(modal.el.querySelector('#g-current').value) || 0, deadline: modal.el.querySelector('#g-deadline').value };
    if (goal) state.updateSaving(goal.id, data);
    else state.addSaving(data);
    showToast(t('success_saved'));
    modal.close();
    router.navigate('savings');
  });
}

/* ========== ANALYTICS ========== */
export function renderAnalytics(container) {
  destroyCharts();
  let period = 'monthly';

  function getFilters() {
    if (period === 'weekly') return { from: startOfWeek(), to: today() };
    if (period === 'yearly') return { from: startOfYear(), to: today() };
    return { month: today().slice(0, 7) };
  }

  function render() {
    destroyCharts();
    const f = getFilters();
    const income = state.getTotalIncome(f);
    const expenses = state.getTotalExpenses(f);
    const rate = income > 0 ? percent(income - expenses, income) : 0;
    const byCat = state.getExpensesByCategory(f);

    container.innerHTML = `
      <div class="page">
        <div class="page-header"><h2>${t('analytics')}</h2></div>
        <div class="tabs">
          <button class="tab-btn ${period === 'weekly' ? 'active' : ''}" data-period="weekly">${t('weekly')}</button>
          <button class="tab-btn ${period === 'monthly' ? 'active' : ''}" data-period="monthly">${t('monthly')}</button>
          <button class="tab-btn ${period === 'yearly' ? 'active' : ''}" data-period="yearly">${t('yearly')}</button>
        </div>
        <div class="analytics-summary">
          <div class="analytics-stat">
            <div class="analytics-stat-label">${t('total_income')}</div>
            <div class="analytics-stat-value text-success">${formatMoney(income)}</div>
          </div>
          <div class="analytics-stat">
            <div class="analytics-stat-label">${t('total_expenses')}</div>
            <div class="analytics-stat-value text-danger">${formatMoney(expenses)}</div>
          </div>
          <div class="analytics-stat">
            <div class="analytics-stat-label">${t('savings_rate')}</div>
            <div class="analytics-stat-value">${rate}%</div>
          </div>
        </div>
        <div class="grid-2 mb-4">
          <div class="card">
            <div class="section-title"><i data-lucide="pie-chart"></i> ${t('by_category')}</div>
            <div class="chart-container"><canvas id="a-cat-chart"></canvas></div>
          </div>
          <div class="card">
            <div class="section-title"><i data-lucide="bar-chart-3"></i> ${t('top_expenses')}</div>
            <div class="legend-list">
              ${byCat.slice(0, 8).map((c, i) => `
                <div class="legend-item">
                  <div class="legend-dot" style="background:${CHART_COLORS[i % CHART_COLORS.length]}"></div>
                  <span class="legend-label">${escapeHTML(catName(c.category))}</span>
                  <span class="legend-value">${formatMoney(c.amount)}</span>
                </div>`).join('') || `<p class="text-muted">${t('no_transactions')}</p>`}
            </div>
          </div>
        </div>
      </div>`;
    refreshIcons(container);
    container.querySelectorAll('[data-period]').forEach(btn => {
      btn.addEventListener('click', () => { period = btn.dataset.period; render(); });
    });

    const ctx = document.getElementById('a-cat-chart');
    if (ctx && byCat.length) {
      chartInstances.acat = new Chart(ctx, {
        type: 'doughnut',
        data: {
          labels: byCat.map(c => catName(c.category)),
          datasets: [{ data: byCat.map(c => c.amount), backgroundColor: CHART_COLORS, borderWidth: 0 }]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { position: 'bottom', labels: { color: getComputedStyle(document.documentElement).getPropertyValue('--text-secondary'), boxWidth: 12, font: { size: 11 } } } }
        }
      });
    }
  }
  render();
}

/* ========== AI ADVISOR ========== */
export function renderAdvisor(container) {
  const insights = generateInsights();
  container.innerHTML = `
    <div class="page">
      <div class="page-header"><h2>${t('advisor')}</h2></div>
      <div class="advisor-hero">
        <div class="advisor-hero-icon"><i data-lucide="brain"></i></div>
        <div>
          <h3>${t('advisor_title')}</h3>
          <p>${t('advisor_desc')}</p>
        </div>
      </div>
      <div class="advice-list">
        ${insights.length ? insights.map(i => `
          <div class="insight-card">
            <div class="insight-icon ${i.type}"><i data-lucide="${i.icon}"></i></div>
            <div class="insight-text">${i.text}</div>
          </div>`).join('') : emptyState('sparkles', t('no_insights'), '')}
      </div>
    </div>`;
  refreshIcons(container);
}

/* ========== SUBSCRIPTIONS ========== */
export function renderSubscriptions(container) {
  function render() {
    const subs = state.getSubscriptions();
    const monthly = state.getMonthlySubscriptionCost();
    container.innerHTML = `
      <div class="page">
        <div class="page-header">
          <h2>${t('subscriptions')}</h2>
          <button class="btn btn-primary" id="btn-add-sub"><i data-lucide="plus"></i> ${t('add_subscription')}</button>
        </div>
        <div class="quick-stats">
          <div class="quick-stat">
            <div class="quick-stat-label">${t('monthly_cost')}</div>
            <div class="quick-stat-value text-danger">${formatMoney(Math.round(monthly))}</div>
          </div>
          <div class="quick-stat">
            <div class="quick-stat-label">${t('subscriptions')}</div>
            <div class="quick-stat-value">${subs.length}</div>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:0.75rem">
          ${subs.length ? subs.map(s => `
            <div class="item-card">
              <div class="tx-icon expense"><i data-lucide="repeat"></i></div>
              <div class="item-info">
                <div class="item-name">${escapeHTML(s.name)}</div>
                <div class="item-meta">${escapeHTML(t('cycle_' + s.cycle))} · ${t('next_payment')}: ${formatDate(s.nextDate, getLanguage())}</div>
              </div>
              <div class="item-amount text-danger">${formatMoney(s.amount)}</div>
              <div class="item-actions">
                <button class="tx-action-btn" data-edit-sub="${escapeHTML(s.id)}"><i data-lucide="pencil"></i></button>
                <button class="tx-action-btn danger" data-delete-sub="${escapeHTML(s.id)}"><i data-lucide="trash-2"></i></button>
              </div>
            </div>`).join('') : emptyState('repeat', t('no_transactions'), '',
              `<button class="btn btn-primary" id="btn-add-sub-empty"><i data-lucide="plus"></i> ${t('add_subscription')}</button>`)}
        </div>
      </div>`;
    refreshIcons(container);
    container.querySelector('#btn-add-sub')?.addEventListener('click', () => openSubModal());
    container.querySelector('#btn-add-sub-empty')?.addEventListener('click', () => openSubModal());
    container.querySelectorAll('[data-edit-sub]').forEach(btn => {
      const s = subs.find(x => x.id === btn.dataset.editSub);
      btn.addEventListener('click', () => openSubModal(s));
    });
    container.querySelectorAll('[data-delete-sub]').forEach(btn => {
      btn.addEventListener('click', () => showConfirm({
        onConfirm: () => { state.deleteSubscription(btn.dataset.deleteSub); showToast(t('success_deleted')); render(); }
      }));
    });
  }
  render();
}

function openSubModal(sub = null) {
  const body = `
    <div class="form-group"><label class="form-label">${t('sub_name')}</label>
      <input class="form-input" id="sub-name" value="${escapeHTML(sub?.name || '')}" /></div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">${t('amount')}</label>
        <input class="form-input" type="number" id="sub-amount" value="${sub?.amount || ''}" min="0" /></div>
      <div class="form-group"><label class="form-label">${t('cycle')}</label>
        <select class="form-select" id="sub-cycle">
          <option value="monthly" ${sub?.cycle === 'monthly' ? 'selected' : ''}>${t('cycle_monthly')}</option>
          <option value="weekly" ${sub?.cycle === 'weekly' ? 'selected' : ''}>${t('cycle_weekly')}</option>
          <option value="yearly" ${sub?.cycle === 'yearly' ? 'selected' : ''}>${t('cycle_yearly')}</option>
        </select></div>
    </div>
    <div class="form-group"><label class="form-label">${t('next_payment')}</label>
      <input class="form-input" type="date" id="sub-date" value="${escapeHTML(sub?.nextDate || today())}" /></div>
  `;
  const footer = `<button class="btn btn-secondary" data-action="cancel">${t('cancel')}</button>
    <button class="btn btn-primary" data-action="save">${t('save')}</button>`;
  const modal = showModal({ title: sub ? t('edit_subscription') : t('add_subscription'), body, footer });
  modal.el.querySelector('[data-action="cancel"]').addEventListener('click', () => modal.close());
  modal.el.querySelector('[data-action="save"]').addEventListener('click', () => {
    const name = modal.el.querySelector('#sub-name').value.trim();
    const amount = Number(modal.el.querySelector('#sub-amount').value);
    if (!name || !amount) { showToast(t('error_required'), 'error'); return; }
    const data = { name, amount, cycle: modal.el.querySelector('#sub-cycle').value, nextDate: modal.el.querySelector('#sub-date').value };
    if (sub) state.updateSubscription(sub.id, data);
    else state.addSubscription(data);
    showToast(t('success_saved'));
    modal.close();
    router.navigate('subscriptions');
  });
}

/* ========== DEBTS ========== */
export function renderDebts(container) {
  function render() {
    const debts = state.getDebts();
    container.innerHTML = `
      <div class="page">
        <div class="page-header">
          <h2>${t('debts')}</h2>
          <button class="btn btn-primary" id="btn-add-debt"><i data-lucide="plus"></i> ${t('add_debt')}</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:0.75rem">
          ${debts.length ? debts.map(d => {
            const remaining = d.amount - d.paid;
            const pct = percent(d.paid, d.amount);
            return `
              <div class="item-card">
                <div class="tx-icon ${d.type === 'lent' ? 'income' : 'expense'}"><i data-lucide="${d.type === 'lent' ? 'hand-coins' : 'landmark'}"></i></div>
                <div class="item-info">
                  <div class="item-name">${escapeHTML(d.person)} <span class="debt-type-badge ${escapeHTML(d.type)}">${d.type === 'lent' ? t('debt_lent') : t('debt_borrowed')}</span></div>
                  <div class="item-meta">${escapeHTML(d.note || '')} ${d.dueDate ? '· ' + formatDate(d.dueDate, getLanguage()) : ''}</div>
                  <div class="progress-bar" style="margin-top:0.5rem"><div class="progress-fill ${pct >= 100 ? 'success' : ''}" style="width:${Math.min(pct,100)}%"></div></div>
                  <div class="progress-info"><span>${t('paid')}: ${formatMoney(d.paid)}</span><span>${t('remaining_debt')}: ${formatMoney(remaining)}</span></div>
                </div>
                <div class="item-amount">${formatMoney(d.amount)}</div>
                <div class="item-actions">
                  ${remaining > 0 ? `<button class="btn btn-primary btn-sm" data-pay-debt="${escapeHTML(d.id)}"><i data-lucide="banknote"></i></button>` : ''}
                  <button class="tx-action-btn" data-edit-debt="${escapeHTML(d.id)}"><i data-lucide="pencil"></i></button>
                  <button class="tx-action-btn danger" data-delete-debt="${escapeHTML(d.id)}"><i data-lucide="trash-2"></i></button>
                </div>
              </div>`;
          }).join('') : emptyState('landmark', t('no_transactions'), '',
            `<button class="btn btn-primary" id="btn-add-debt-empty"><i data-lucide="plus"></i> ${t('add_debt')}</button>`)}
        </div>
      </div>`;
    refreshIcons(container);
    container.querySelector('#btn-add-debt')?.addEventListener('click', () => openDebtModal());
    container.querySelector('#btn-add-debt-empty')?.addEventListener('click', () => openDebtModal());
    container.querySelectorAll('[data-edit-debt]').forEach(btn => {
      const d = debts.find(x => x.id === btn.dataset.editDebt);
      btn.addEventListener('click', () => openDebtModal(d));
    });
    container.querySelectorAll('[data-delete-debt]').forEach(btn => {
      btn.addEventListener('click', () => showConfirm({
        onConfirm: () => { state.deleteDebt(btn.dataset.deleteDebt); showToast(t('success_deleted')); render(); }
      }));
    });
    container.querySelectorAll('[data-pay-debt]').forEach(btn => {
      btn.addEventListener('click', () => {
        const body = `<div class="form-group"><label class="form-label">${t('amount')}</label>
          <input class="form-input" type="number" id="pay-amt" min="0" /></div>`;
        const footer = `<button class="btn btn-secondary" data-action="cancel">${t('cancel')}</button>
          <button class="btn btn-primary" data-action="save">${t('make_payment')}</button>`;
        const modal = showModal({ title: t('make_payment'), body, footer });
        modal.el.querySelector('[data-action="cancel"]').addEventListener('click', () => modal.close());
        modal.el.querySelector('[data-action="save"]').addEventListener('click', () => {
          const amt = Number(modal.el.querySelector('#pay-amt').value);
          if (!amt || amt <= 0) { showToast(t('error_amount'), 'error'); return; }
          state.payDebt(btn.dataset.payDebt, amt);
          showToast(t('success_saved'));
          modal.close();
          render();
        });
      });
    });
  }
  render();
}

function openDebtModal(debt = null) {
  const body = `
    <div class="type-toggle">
      <button type="button" class="type-btn ${!debt || debt.type === 'lent' ? 'active income' : ''}" data-dtype="lent">${t('debt_lent')}</button>
      <button type="button" class="type-btn ${debt?.type === 'borrowed' ? 'active expense' : ''}" data-dtype="borrowed">${t('debt_borrowed')}</button>
    </div>
    <div class="form-group"><label class="form-label">${t('person')}</label>
      <input class="form-input" id="d-person" value="${escapeHTML(debt?.person || '')}" /></div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">${t('amount')}</label>
        <input class="form-input" type="number" id="d-amount" value="${debt?.amount || ''}" min="0" /></div>
      <div class="form-group"><label class="form-label">${t('paid')}</label>
        <input class="form-input" type="number" id="d-paid" value="${debt?.paid || 0}" min="0" /></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">${t('due_date')}</label>
        <input class="form-input" type="date" id="d-due" value="${escapeHTML(debt?.dueDate || '')}" /></div>
      <div class="form-group"><label class="form-label">${t('note')}</label>
        <input class="form-input" id="d-note" value="${escapeHTML(debt?.note || '')}" /></div>
    </div>
  `;
  let selectedType = debt?.type || 'lent';
  const footer = `<button class="btn btn-secondary" data-action="cancel">${t('cancel')}</button>
    <button class="btn btn-primary" data-action="save">${t('save')}</button>`;
  const modal = showModal({ title: debt ? t('edit_debt') : t('add_debt'), body, footer });
  modal.el.querySelectorAll('[data-dtype]').forEach(btn => {
    btn.addEventListener('click', () => {
      selectedType = btn.dataset.dtype;
      modal.el.querySelectorAll('[data-dtype]').forEach(b => {
        b.classList.toggle('active', b.dataset.dtype === selectedType);
        b.classList.toggle('income', selectedType === 'lent' && b.dataset.dtype === 'lent');
        b.classList.toggle('expense', selectedType === 'borrowed' && b.dataset.dtype === 'borrowed');
      });
    });
  });
  modal.el.querySelector('[data-action="cancel"]').addEventListener('click', () => modal.close());
  modal.el.querySelector('[data-action="save"]').addEventListener('click', () => {
    const person = modal.el.querySelector('#d-person').value.trim();
    const amount = Number(modal.el.querySelector('#d-amount').value);
    if (!person || !amount) { showToast(t('error_required'), 'error'); return; }
    const data = {
      type: selectedType, person, amount,
      paid: Number(modal.el.querySelector('#d-paid').value) || 0,
      dueDate: modal.el.querySelector('#d-due').value,
      note: modal.el.querySelector('#d-note').value
    };
    if (debt) state.updateDebt(debt.id, data);
    else state.addDebt(data);
    showToast(t('success_saved'));
    modal.close();
    router.navigate('debts');
  });
}

/* ========== REPORTS ========== */
export function renderReports(container) {
  let period = 'monthly';
  function render() {
    const data = getReportData(period);
    container.innerHTML = `
      <div class="page">
        <div class="page-header"><h2>${t('reports')}</h2></div>
        <div class="period-selector">
          <button class="period-btn ${period === 'daily' ? 'active' : ''}" data-period="daily">${t('daily')}</button>
          <button class="period-btn ${period === 'weekly' ? 'active' : ''}" data-period="weekly">${t('weekly')}</button>
          <button class="period-btn ${period === 'monthly' ? 'active' : ''}" data-period="monthly">${t('monthly')}</button>
          <button class="period-btn ${period === 'yearly' ? 'active' : ''}" data-period="yearly">${t('yearly')}</button>
        </div>
        <div class="analytics-summary mb-4">
          <div class="analytics-stat">
            <div class="analytics-stat-label">${t('total_income')}</div>
            <div class="analytics-stat-value text-success">${formatMoney(data.totalIncome)}</div>
          </div>
          <div class="analytics-stat">
            <div class="analytics-stat-label">${t('total_expenses')}</div>
            <div class="analytics-stat-value text-danger">${formatMoney(data.totalExpenses)}</div>
          </div>
          <div class="analytics-stat">
            <div class="analytics-stat-label">${t('savings_rate')}</div>
            <div class="analytics-stat-value">${data.savingsRate}%</div>
          </div>
        </div>
        <div class="export-btns mb-4">
          <button class="btn btn-primary" id="btn-pdf"><i data-lucide="file-text"></i> ${t('export_pdf')}</button>
          <button class="btn btn-secondary" id="btn-csv"><i data-lucide="download"></i> ${t('export_csv')}</button>
        </div>
        <div class="card">
          <div class="section-title"><i data-lucide="list"></i> ${t('by_category')}</div>
          ${data.byCat.length ? data.byCat.map(c => `
            <div class="legend-item" style="padding:0.5rem 0;border-bottom:1px solid var(--border)">
              <span class="legend-label">${escapeHTML(catName(c.category))}</span>
              <span class="legend-value">${formatMoney(c.amount)}</span>
            </div>`).join('') : `<p class="text-muted">${t('no_transactions')}</p>`}
        </div>
      </div>`;
    refreshIcons(container);
    container.querySelectorAll('[data-period]').forEach(btn => {
      btn.addEventListener('click', () => { period = btn.dataset.period; render(); });
    });
    container.querySelector('#btn-pdf')?.addEventListener('click', () => { exportPDF(period); showToast(t('success_saved')); });
    container.querySelector('#btn-csv')?.addEventListener('click', () => { exportCSV(period); showToast(t('success_saved')); });
  }
  render();
}

/* ========== SETTINGS ========== */
export function renderSettings(container) {
  const settings = state.getSettings();
  container.innerHTML = `
    <div class="page">
      <div class="page-header"><h2>${t('settings')}</h2></div>

      <div class="settings-section">
        <div class="settings-section-title">${t('language')} / ${t('theme')}</div>
        <div class="settings-item">
          <div><div class="settings-item-label">${t('language')}</div></div>
          <div class="lang-switch">
            <button class="lang-btn ${settings.language === 'uz' ? 'active' : ''}" data-set-lang="uz">UZ</button>
            <button class="lang-btn ${settings.language === 'en' ? 'active' : ''}" data-set-lang="en">EN</button>
          </div>
        </div>
        <div class="settings-item">
          <div><div class="settings-item-label">${t('theme')}</div></div>
          <div class="lang-switch">
            <button class="lang-btn ${settings.theme === 'dark' ? 'active' : ''}" data-set-theme="dark">${t('theme_dark')}</button>
            <button class="lang-btn ${settings.theme === 'light' ? 'active' : ''}" data-set-theme="light">${t('theme_light')}</button>
          </div>
        </div>
        <div class="settings-item">
          <div>
            <div class="settings-item-label">${t('currency')}</div>
            <div class="settings-item-desc">${t('currency_locked')}</div>
          </div>
          <span class="badge badge-primary">UZS</span>
        </div>
        <div class="settings-item">
          <div><div class="settings-item-label">${t('starting_balance')}</div></div>
          <div style="display:flex;gap:0.5rem;align-items:center">
            <input class="form-input" type="number" id="start-bal" value="${state.data.startingBalance}" style="width:160px" />
            <button class="btn btn-primary btn-sm" id="save-bal">${t('save')}</button>
          </div>
        </div>
      </div>

      <div class="settings-section">
        <div class="settings-section-title">Data</div>
        <div class="settings-item">
          <div><div class="settings-item-label">${t('export_data')}</div></div>
          <button class="btn btn-secondary btn-sm" id="btn-export"><i data-lucide="download"></i> JSON</button>
        </div>
        <div class="settings-item">
          <div><div class="settings-item-label">${t('import_data')}</div></div>
          <label class="btn btn-secondary btn-sm" style="cursor:pointer">
            <i data-lucide="upload"></i> JSON
            <input type="file" id="import-file" accept=".json" hidden />
          </label>
        </div>
        <div class="settings-item">
          <div><div class="settings-item-label">${t('load_demo')}</div></div>
          <button class="btn btn-secondary btn-sm" id="btn-demo">${t('load_demo')}</button>
        </div>
        <div class="settings-item">
          <div><div class="settings-item-label text-danger">${t('clear_data')}</div></div>
          <button class="btn btn-danger btn-sm" id="btn-clear">${t('clear_data')}</button>
        </div>
      </div>

      <div class="settings-section">
        <div class="settings-section-title">${t('about')}</div>
        <div class="settings-item">
          <div>
            <div class="settings-item-label">MoneyMap</div>
            <div class="settings-item-desc">${t('about_text')}</div>
          </div>
        </div>
        <div class="settings-item">
          <div class="settings-item-label">${t('version')}</div>
          <span class="text-muted">1.0.0</span>
        </div>
      </div>
    </div>`;
  refreshIcons(container);

  container.querySelectorAll('[data-set-lang]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.updateSettings({ language: btn.dataset.setLang });
      window.dispatchEvent(new CustomEvent('langchange', { detail: btn.dataset.setLang }));
    });
  });
  container.querySelectorAll('[data-set-theme]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.updateSettings({ theme: btn.dataset.setTheme });
      document.documentElement.setAttribute('data-theme', btn.dataset.setTheme);
      window.dispatchEvent(new CustomEvent('themechange'));
    });
  });
  container.querySelector('#save-bal')?.addEventListener('click', () => {
    state.setStartingBalance(container.querySelector('#start-bal').value);
    showToast(t('success_saved'));
    updateHeaderBalance();
  });
  container.querySelector('#btn-export')?.addEventListener('click', () => {
    exportAllData();
    showToast(t('success_saved'));
  });
  container.querySelector('#import-file')?.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      state.importData(data);
      const settings = state.getSettings();
      window.dispatchEvent(new CustomEvent('langchange', { detail: settings.language }));
      window.dispatchEvent(new CustomEvent('themechange'));
      showToast(t('success_saved'));
      router.navigate('dashboard');
    } catch {
      showToast(t('error_generic'), 'error');
    } finally {
      e.target.value = '';
    }
  });
  container.querySelector('#btn-demo')?.addEventListener('click', () => {
    showConfirm({
      title: t('load_demo'),
      text: t('confirm_delete_text'),
      danger: false,
      onConfirm: () => { state.loadDemoData(); showToast(t('success_saved')); router.navigate('dashboard'); updateHeaderBalance(); }
    });
  });
  container.querySelector('#btn-clear')?.addEventListener('click', () => {
    showConfirm({
      title: t('clear_data'),
      text: t('confirm_clear'),
      onConfirm: () => { state.clearAllData(); showToast(t('success_deleted')); router.navigate('dashboard'); updateHeaderBalance(); }
    });
  });
}

export { openTxModal, updateHeaderBalance };
