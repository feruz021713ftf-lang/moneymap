/** MoneyMap — Main Application Entry */

import { state } from './state.js';
import { t, setLanguage } from './translations.js';
import * as router from './router.js';
import { load, save, StorageKeys } from './storage.js';
import {
  renderDashboard, renderTransactions, renderBudgets, renderSavings,
  renderAnalytics, renderAdvisor, renderSubscriptions, renderDebts,
  renderReports, renderSettings, openTxModal, updateHeaderBalance
} from './pages/pages.js';

const NAV_ITEMS = [
  { id: 'dashboard', icon: 'layout-dashboard', label: 'nav_dashboard' },
  { id: 'transactions', icon: 'arrow-left-right', label: 'nav_transactions' },
  { id: 'budgets', icon: 'pie-chart', label: 'nav_budgets' },
  { id: 'savings', icon: 'piggy-bank', label: 'nav_savings' },
  { id: 'analytics', icon: 'bar-chart-3', label: 'nav_analytics' },
  { id: 'advisor', icon: 'brain', label: 'nav_advisor' },
  { id: 'subscriptions', icon: 'repeat', label: 'nav_subscriptions' },
  { id: 'debts', icon: 'landmark', label: 'nav_debts' },
  { id: 'reports', icon: 'file-text', label: 'nav_reports' },
  { id: 'settings', icon: 'settings', label: 'nav_settings' }
];

const BOTTOM_NAV = ['dashboard', 'transactions', 'budgets', 'savings', 'settings'];

const PAGE_RENDERERS = {
  dashboard: renderDashboard,
  transactions: renderTransactions,
  budgets: renderBudgets,
  savings: renderSavings,
  analytics: renderAnalytics,
  advisor: renderAdvisor,
  subscriptions: renderSubscriptions,
  debts: renderDebts,
  reports: renderReports,
  settings: renderSettings
};

function initNav() {
  const sidebarNav = document.getElementById('sidebar-nav');
  const bottomNav = document.getElementById('bottom-nav');

  sidebarNav.innerHTML = NAV_ITEMS.map(item => `
    <a class="nav-item" href="#${item.id}" data-route="${item.id}">
      <i data-lucide="${item.icon}"></i>
      <span data-i18n="${item.label}">${t(item.label)}</span>
    </a>
  `).join('');

  bottomNav.innerHTML = BOTTOM_NAV.map(id => {
    const item = NAV_ITEMS.find(n => n.id === id);
    return `
      <a class="bottom-nav-item" href="#${id}" data-route="${id}">
        <i data-lucide="${item.icon}"></i>
        <span data-i18n="${item.label}">${t(item.label)}</span>
      </a>
    `;
  }).join('');

  if (window.lucide) lucide.createIcons();
}

function setActiveNav(route) {
  document.querySelectorAll('.nav-item, .bottom-nav-item').forEach(el => {
    el.classList.toggle('active', el.dataset.route === route);
  });
  const title = document.getElementById('page-title');
  if (title) title.textContent = t('nav_' + route) || t(route);
}

function renderPage(route) {
  const container = document.getElementById('page-container');
  const renderer = PAGE_RENDERERS[route] || renderDashboard;
  renderer(container);
  setActiveNav(route);
  updateHeaderBalance();
  if (window.lucide) lucide.createIcons();
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme || 'dark');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = theme === 'light' ? '#F0F4F8' : '#0B1220';
}

function applyLanguage(lang) {
  setLanguage(lang);
  // Re-render i18n texts in static parts
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    el.textContent = t(key);
  });
  initNav();
  setActiveNav(router.getCurrent());
  renderPage(router.getCurrent());
}

function setupSidebar() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('overlay');
  const menuToggle = document.getElementById('menu-toggle');
  const sidebarClose = document.getElementById('sidebar-close');

  const open = () => { sidebar.classList.add('open'); overlay.classList.add('active'); };
  const close = () => { sidebar.classList.remove('open'); overlay.classList.remove('active'); };

  menuToggle?.addEventListener('click', open);
  sidebarClose?.addEventListener('click', close);
  overlay?.addEventListener('click', close);

  // Close sidebar on nav click (mobile)
  document.getElementById('sidebar-nav')?.addEventListener('click', (e) => {
    if (e.target.closest('[data-route]') && window.innerWidth <= 768) close();
  });
}

function setupThemeToggle() {
  document.getElementById('theme-toggle')?.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme') || 'dark';
    const next = current === 'dark' ? 'light' : 'dark';
    state.updateSettings({ theme: next });
    applyTheme(next);
  });
}

function setupLangSwitch() {
  document.querySelectorAll('.lang-btn[data-lang]').forEach(btn => {
    btn.addEventListener('click', () => {
      const lang = btn.dataset.lang;
      state.updateSettings({ language: lang });
      document.querySelectorAll('.lang-btn[data-lang]').forEach(b => b.classList.toggle('active', b.dataset.lang === lang));
      applyLanguage(lang);
    });
  });
}

function setupQuickAdd() {
  document.getElementById('quick-add-btn')?.addEventListener('click', () => openTxModal());
}

function showOnboarding() {
  const done = load(StorageKeys.onboardingDone);
  if (done) return;

  const root = document.getElementById('onboarding-root');
  root.innerHTML = `
    <div class="onboarding-overlay">
      <div class="onboarding-card">
        <div class="onboarding-logo"><i data-lucide="wallet"></i></div>
        <h1 data-i18n="onboarding_title">${t('onboarding_title')}</h1>
        <p class="tagline" data-i18n="onboarding_desc">${t('onboarding_desc')}</p>
        <div class="onboarding-features">
          <div class="onboarding-feature">
            <div class="onboarding-feature-icon"><i data-lucide="arrow-left-right"></i></div>
            <div class="onboarding-feature-text">${t('feat_track')}</div>
          </div>
          <div class="onboarding-feature">
            <div class="onboarding-feature-icon"><i data-lucide="pie-chart"></i></div>
            <div class="onboarding-feature-text">${t('feat_budget')}</div>
          </div>
          <div class="onboarding-feature">
            <div class="onboarding-feature-icon"><i data-lucide="piggy-bank"></i></div>
            <div class="onboarding-feature-text">${t('feat_save')}</div>
          </div>
          <div class="onboarding-feature">
            <div class="onboarding-feature-icon"><i data-lucide="sparkles"></i></div>
            <div class="onboarding-feature-text">${t('feat_insights')}</div>
          </div>
        </div>
        <button class="btn btn-primary btn-block" id="ob-demo" style="margin-bottom:0.75rem">
          <i data-lucide="play"></i> ${t('load_demo_btn')}
        </button>
        <button class="btn btn-secondary btn-block" id="ob-fresh">${t('start_fresh')}</button>
      </div>
    </div>
  `;
  if (window.lucide) lucide.createIcons({ nodes: [root] });

  const finish = () => {
    save(StorageKeys.onboardingDone, true);
    root.innerHTML = '';
  };

  root.querySelector('#ob-demo')?.addEventListener('click', () => {
    state.loadDemoData();
    finish();
    renderPage('dashboard');
    updateHeaderBalance();
  });
  root.querySelector('#ob-fresh')?.addEventListener('click', () => {
    finish();
    renderPage('dashboard');
  });
}

function registerRoutes() {
  Object.keys(PAGE_RENDERERS).forEach(path => {
    router.register(path, () => renderPage(path));
  });
}

function init() {
  const settings = state.getSettings();
  applyTheme(settings.theme);
  setLanguage(settings.language);
  document.documentElement.lang = settings.language;

  // Sync lang buttons
  document.querySelectorAll('.lang-btn[data-lang]').forEach(b => {
    b.classList.toggle('active', b.dataset.lang === settings.language);
  });

  initNav();
  setupSidebar();
  setupThemeToggle();
  setupLangSwitch();
  setupQuickAdd();
  registerRoutes();

  // Listen for settings changes from settings page
  window.addEventListener('langchange', (e) => applyLanguage(e.detail));
  window.addEventListener('themechange', () => {
    applyTheme(state.getSettings().theme);
  });

  // Re-render on state change for balance badge
  state.subscribe(() => updateHeaderBalance());

  router.init();
  showOnboarding();
  updateHeaderBalance();

  if (window.lucide) lucide.createIcons();
}

// Boot
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
