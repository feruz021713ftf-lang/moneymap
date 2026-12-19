/** MoneyMap Storage Layer — LocalStorage + optional IndexedDB helpers */

const PREFIX = 'moneymap_';

const KEYS = {
  transactions: 'transactions',
  budgets: 'budgets',
  savings: 'savings',
  subscriptions: 'subscriptions',
  debts: 'debts',
  settings: 'settings',
  startingBalance: 'startingBalance',
  onboardingDone: 'onboardingDone'
};

function key(k) {
  return PREFIX + k;
}

export function load(k, fallback = null) {
  try {
    const raw = localStorage.getItem(key(k));
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function save(k, data) {
  try {
    localStorage.setItem(key(k), JSON.stringify(data));
    return true;
  } catch (e) {
    console.error('Storage save error:', e);
    return false;
  }
}

export function remove(k) {
  localStorage.removeItem(key(k));
}

export function clearAll() {
  Object.values(KEYS).forEach(k => remove(k));
}

export function exportAll() {
  const data = {};
  Object.entries(KEYS).forEach(([name, k]) => {
    data[name] = load(k);
  });
  data.exportedAt = new Date().toISOString();
  data.version = 1;
  return data;
}

export function importAll(data) {
  if (!data || typeof data !== 'object') throw new Error('Invalid data');
  Object.entries(KEYS).forEach(([name, k]) => {
    if (data[name] !== undefined && data[name] !== null) {
      save(k, data[name]);
    }
  });
  return true;
}

export const StorageKeys = KEYS;

/* ---- Defaults & Demo Data ---- */

export function getDefaultSettings() {
  return {
    language: 'uz',
    theme: 'dark',
    currency: 'UZS'
  };
}

export function getDemoData() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = (day) => `${y}-${m}-${String(day).padStart(2, '0')}`;

  return {
    startingBalance: 5000000,
    transactions: [
      { id: 't1', type: 'income', amount: 8500000, category: 'salary', date: d(1), note: 'Oylik maosh', createdAt: new Date().toISOString() },
      { id: 't2', type: 'income', amount: 1200000, category: 'freelance', date: d(5), note: 'Web loyiha', createdAt: new Date().toISOString() },
      { id: 't3', type: 'expense', amount: 2500000, category: 'housing', date: d(2), note: 'Ijara', createdAt: new Date().toISOString() },
      { id: 't4', type: 'expense', amount: 450000, category: 'food', date: d(3), note: 'Oziq-ovqat', createdAt: new Date().toISOString() },
      { id: 't5', type: 'expense', amount: 180000, category: 'transport', date: d(4), note: 'Metro + taksi', createdAt: new Date().toISOString() },
      { id: 't6', type: 'expense', amount: 320000, category: 'utilities', date: d(6), note: 'Kommunal', createdAt: new Date().toISOString() },
      { id: 't7', type: 'expense', amount: 150000, category: 'entertainment', date: d(7), note: 'Kino', createdAt: new Date().toISOString() },
      { id: 't8', type: 'expense', amount: 89000, category: 'subscriptions', date: d(8), note: 'Netflix', createdAt: new Date().toISOString() },
      { id: 't9', type: 'expense', amount: 275000, category: 'shopping', date: d(10), note: 'Kiyim', createdAt: new Date().toISOString() },
      { id: 't10', type: 'expense', amount: 120000, category: 'health', date: d(12), note: 'Dorixona', createdAt: new Date().toISOString() },
      { id: 't11', type: 'income', amount: 500000, category: 'gift', date: d(14), note: 'Tug\'ilgan kun', createdAt: new Date().toISOString() },
      { id: 't12', type: 'expense', amount: 200000, category: 'food', date: d(15), note: 'Restoran', createdAt: new Date().toISOString() }
    ],
    budgets: [
      { id: 'b1', category: 'food', limit: 1500000, month: `${y}-${m}` },
      { id: 'b2', category: 'transport', limit: 500000, month: `${y}-${m}` },
      { id: 'b3', category: 'entertainment', limit: 300000, month: `${y}-${m}` },
      { id: 'b4', category: 'shopping', limit: 800000, month: `${y}-${m}` },
      { id: 'b5', category: 'utilities', limit: 400000, month: `${y}-${m}` }
    ],
    savings: [
      { id: 's1', name: 'Zaxira fond', target: 10000000, current: 3500000, deadline: `${y + 1}-06-01`, createdAt: new Date().toISOString() },
      { id: 's2', name: 'Yangi telefon', target: 5000000, current: 1800000, deadline: `${y + 1}-03-01`, createdAt: new Date().toISOString() },
      { id: 's3', name: 'Ta\'til', target: 8000000, current: 8000000, deadline: `${y}-12-31`, createdAt: new Date().toISOString() }
    ],
    subscriptions: [
      { id: 'sub1', name: 'Netflix', amount: 89000, cycle: 'monthly', nextDate: d(25), category: 'subscriptions', createdAt: new Date().toISOString() },
      { id: 'sub2', name: 'Spotify', amount: 25000, cycle: 'monthly', nextDate: d(20), category: 'subscriptions', createdAt: new Date().toISOString() },
      { id: 'sub3', name: 'Internet', amount: 150000, cycle: 'monthly', nextDate: d(5), category: 'utilities', createdAt: new Date().toISOString() }
    ],
    debts: [
      { id: 'd1', type: 'lent', person: 'Aziz', amount: 1500000, paid: 500000, dueDate: `${y}-${m}-28`, note: 'Do\'stga qarz', createdAt: new Date().toISOString() },
      { id: 'd2', type: 'borrowed', person: 'Bank', amount: 5000000, paid: 2000000, dueDate: `${y + 1}-01-15`, note: 'Kredit', createdAt: new Date().toISOString() }
    ],
    settings: getDefaultSettings()
  };
}

export function seedDemoIfEmpty() {
  if (load(KEYS.onboardingDone)) return false;
  const hasData = load(KEYS.transactions);
  if (hasData && hasData.length > 0) return false;
  return false; // onboarding will handle
}

export function loadDemo() {
  const demo = getDemoData();
  save(KEYS.transactions, demo.transactions);
  save(KEYS.budgets, demo.budgets);
  save(KEYS.savings, demo.savings);
  save(KEYS.subscriptions, demo.subscriptions);
  save(KEYS.debts, demo.debts);
  save(KEYS.startingBalance, demo.startingBalance);
  save(KEYS.settings, demo.settings);
  save(KEYS.onboardingDone, true);
}
