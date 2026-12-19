/** MoneyMap Central State Management */

import { load, save, StorageKeys, getDefaultSettings, getDemoData } from './storage.js';
import { generateId, percent, today } from './utils.js';

const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isAmount = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const isDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);

const IMPORT_VALIDATORS = {
  transactions: item => typeof item.id === 'string' &&
    (item.type === 'income' || item.type === 'expense') &&
    isAmount(item.amount) && typeof item.category === 'string' &&
    isDate(item.date) && (item.note === undefined || typeof item.note === 'string'),
  budgets: item => typeof item.id === 'string' && typeof item.category === 'string' &&
    isAmount(item.limit) && typeof item.month === 'string' && /^\d{4}-\d{2}$/.test(item.month),
  savings: item => typeof item.id === 'string' && typeof item.name === 'string' &&
    isAmount(item.target) && isAmount(item.current) &&
    (item.deadline === undefined || item.deadline === '' || isDate(item.deadline)),
  subscriptions: item => typeof item.id === 'string' && typeof item.name === 'string' &&
    isAmount(item.amount) && ['weekly', 'monthly', 'yearly'].includes(item.cycle) &&
    isDate(item.nextDate),
  debts: item => typeof item.id === 'string' && ['lent', 'borrowed'].includes(item.type) &&
    typeof item.person === 'string' && isAmount(item.amount) && isAmount(item.paid)
};

function validateImport(data) {
  if (!isRecord(data)) throw new Error('Invalid import data');
  for (const [key, validate] of Object.entries(IMPORT_VALIDATORS)) {
    if (data[key] !== undefined &&
      (!Array.isArray(data[key]) || data[key].some(item => !isRecord(item) || !validate(item)))) {
      throw new Error(`Invalid ${key} data`);
    }
  }
  if (data.startingBalance !== undefined &&
    (typeof data.startingBalance !== 'number' || !Number.isFinite(data.startingBalance))) {
    throw new Error('Invalid starting balance');
  }
  if (data.settings !== undefined && (!isRecord(data.settings) ||
    (data.settings.language !== undefined && !['uz', 'en'].includes(data.settings.language)) ||
    (data.settings.theme !== undefined && !['dark', 'light'].includes(data.settings.theme)) ||
    (data.settings.currency !== undefined && data.settings.currency !== 'UZS'))) {
    throw new Error('Invalid settings data');
  }
}

class AppState {
  constructor() {
    this.listeners = [];
    this.data = {
      transactions: load(StorageKeys.transactions, []),
      budgets: load(StorageKeys.budgets, []),
      savings: load(StorageKeys.savings, []),
      subscriptions: load(StorageKeys.subscriptions, []),
      debts: load(StorageKeys.debts, []),
      settings: load(StorageKeys.settings, getDefaultSettings()),
      startingBalance: load(StorageKeys.startingBalance, 0)
    };
  }

  subscribe(fn) {
    this.listeners.push(fn);
    return () => { this.listeners = this.listeners.filter(l => l !== fn); };
  }

  notify() {
    this.listeners.forEach(fn => fn(this.data));
  }

  persist(key) {
    save(StorageKeys[key] || key, this.data[key]);
  }

  // ---- Transactions ----
  getTransactions(filters = {}) {
    let list = [...this.data.transactions];
    if (filters.type) list = list.filter(t => t.type === filters.type);
    if (filters.category) list = list.filter(t => t.category === filters.category);
    if (filters.search) {
      const q = filters.search.toLowerCase();
      list = list.filter(t =>
        (t.note || '').toLowerCase().includes(q) ||
        (t.category || '').toLowerCase().includes(q)
      );
    }
    if (filters.from) list = list.filter(t => t.date >= filters.from);
    if (filters.to) list = list.filter(t => t.date <= filters.to);
    if (filters.month) list = list.filter(t => t.date.startsWith(filters.month));

    const sort = filters.sort || 'date-desc';
    list.sort((a, b) => {
      if (sort === 'date-desc') return b.date.localeCompare(a.date) || b.createdAt?.localeCompare(a.createdAt || '');
      if (sort === 'date-asc') return a.date.localeCompare(b.date);
      if (sort === 'amount-desc') return b.amount - a.amount;
      if (sort === 'amount-asc') return a.amount - b.amount;
      return 0;
    });
    return list;
  }

  addTransaction(tx) {
    const item = {
      id: generateId(),
      type: tx.type,
      amount: Number(tx.amount),
      category: tx.category,
      date: tx.date || today(),
      note: tx.note || '',
      createdAt: new Date().toISOString()
    };
    this.data.transactions.unshift(item);
    save(StorageKeys.transactions, this.data.transactions);
    this.notify();
    return item;
  }

  updateTransaction(id, updates) {
    const idx = this.data.transactions.findIndex(t => t.id === id);
    if (idx === -1) return null;
    this.data.transactions[idx] = { ...this.data.transactions[idx], ...updates, amount: Number(updates.amount ?? this.data.transactions[idx].amount) };
    save(StorageKeys.transactions, this.data.transactions);
    this.notify();
    return this.data.transactions[idx];
  }

  deleteTransaction(id) {
    this.data.transactions = this.data.transactions.filter(t => t.id !== id);
    save(StorageKeys.transactions, this.data.transactions);
    this.notify();
  }

  // ---- Budgets ----
  getBudgets(month) {
    const m = month || today().slice(0, 7);
    return this.data.budgets.filter(b => b.month === m);
  }

  addBudget(budget) {
    const existing = this.data.budgets.find(b => b.category === budget.category && b.month === budget.month);
    if (existing) {
      existing.limit = Number(budget.limit);
      save(StorageKeys.budgets, this.data.budgets);
      this.notify();
      return existing;
    }
    const item = { id: generateId(), category: budget.category, limit: Number(budget.limit), month: budget.month };
    this.data.budgets.push(item);
    save(StorageKeys.budgets, this.data.budgets);
    this.notify();
    return item;
  }

  updateBudget(id, updates) {
    const idx = this.data.budgets.findIndex(b => b.id === id);
    if (idx === -1) return null;
    this.data.budgets[idx] = { ...this.data.budgets[idx], ...updates, limit: Number(updates.limit ?? this.data.budgets[idx].limit) };
    save(StorageKeys.budgets, this.data.budgets);
    this.notify();
    return this.data.budgets[idx];
  }

  deleteBudget(id) {
    this.data.budgets = this.data.budgets.filter(b => b.id !== id);
    save(StorageKeys.budgets, this.data.budgets);
    this.notify();
  }

  getBudgetSpent(category, month) {
    const m = month || today().slice(0, 7);
    return this.data.transactions
      .filter(t => t.type === 'expense' && t.category === category && t.date.startsWith(m))
      .reduce((s, t) => s + t.amount, 0);
  }

  // ---- Savings ----
  getSavings() {
    return [...this.data.savings];
  }

  addSaving(s) {
    const item = {
      id: generateId(),
      name: s.name,
      target: Number(s.target),
      current: Number(s.current) || 0,
      deadline: s.deadline || '',
      createdAt: new Date().toISOString()
    };
    this.data.savings.push(item);
    save(StorageKeys.savings, this.data.savings);
    this.notify();
    return item;
  }

  updateSaving(id, updates) {
    const idx = this.data.savings.findIndex(s => s.id === id);
    if (idx === -1) return null;
    this.data.savings[idx] = {
      ...this.data.savings[idx],
      ...updates,
      target: Number(updates.target ?? this.data.savings[idx].target),
      current: Number(updates.current ?? this.data.savings[idx].current)
    };
    save(StorageKeys.savings, this.data.savings);
    this.notify();
    return this.data.savings[idx];
  }

  addToSaving(id, amount) {
    const s = this.data.savings.find(x => x.id === id);
    if (!s) return null;
    s.current = Math.min(s.current + Number(amount), s.target * 2);
    save(StorageKeys.savings, this.data.savings);
    this.notify();
    return s;
  }

  deleteSaving(id) {
    this.data.savings = this.data.savings.filter(s => s.id !== id);
    save(StorageKeys.savings, this.data.savings);
    this.notify();
  }

  // ---- Subscriptions ----
  getSubscriptions() {
    return [...this.data.subscriptions];
  }

  addSubscription(sub) {
    const item = {
      id: generateId(),
      name: sub.name,
      amount: Number(sub.amount),
      cycle: sub.cycle || 'monthly',
      nextDate: sub.nextDate || today(),
      category: sub.category || 'subscriptions',
      createdAt: new Date().toISOString()
    };
    this.data.subscriptions.push(item);
    save(StorageKeys.subscriptions, this.data.subscriptions);
    this.notify();
    return item;
  }

  updateSubscription(id, updates) {
    const idx = this.data.subscriptions.findIndex(s => s.id === id);
    if (idx === -1) return null;
    this.data.subscriptions[idx] = { ...this.data.subscriptions[idx], ...updates, amount: Number(updates.amount ?? this.data.subscriptions[idx].amount) };
    save(StorageKeys.subscriptions, this.data.subscriptions);
    this.notify();
    return this.data.subscriptions[idx];
  }

  deleteSubscription(id) {
    this.data.subscriptions = this.data.subscriptions.filter(s => s.id !== id);
    save(StorageKeys.subscriptions, this.data.subscriptions);
    this.notify();
  }

  getMonthlySubscriptionCost() {
    return this.data.subscriptions.reduce((sum, s) => {
      if (s.cycle === 'monthly') return sum + s.amount;
      if (s.cycle === 'yearly') return sum + s.amount / 12;
      if (s.cycle === 'weekly') return sum + s.amount * 4.33;
      return sum + s.amount;
    }, 0);
  }

  // ---- Debts ----
  getDebts() {
    return [...this.data.debts];
  }

  addDebt(d) {
    const item = {
      id: generateId(),
      type: d.type,
      person: d.person,
      amount: Number(d.amount),
      paid: Number(d.paid) || 0,
      dueDate: d.dueDate || '',
      note: d.note || '',
      createdAt: new Date().toISOString()
    };
    this.data.debts.push(item);
    save(StorageKeys.debts, this.data.debts);
    this.notify();
    return item;
  }

  updateDebt(id, updates) {
    const idx = this.data.debts.findIndex(d => d.id === id);
    if (idx === -1) return null;
    this.data.debts[idx] = {
      ...this.data.debts[idx],
      ...updates,
      amount: Number(updates.amount ?? this.data.debts[idx].amount),
      paid: Number(updates.paid ?? this.data.debts[idx].paid)
    };
    save(StorageKeys.debts, this.data.debts);
    this.notify();
    return this.data.debts[idx];
  }

  payDebt(id, amount) {
    const d = this.data.debts.find(x => x.id === id);
    if (!d) return null;
    d.paid = Math.min(d.paid + Number(amount), d.amount);
    save(StorageKeys.debts, this.data.debts);
    this.notify();
    return d;
  }

  deleteDebt(id) {
    this.data.debts = this.data.debts.filter(d => d.id !== id);
    save(StorageKeys.debts, this.data.debts);
    this.notify();
  }

  // ---- Settings ----
  getSettings() {
    return { ...this.data.settings };
  }

  updateSettings(updates) {
    this.data.settings = { ...this.data.settings, ...updates };
    save(StorageKeys.settings, this.data.settings);
    this.notify();
  }

  setStartingBalance(val) {
    this.data.startingBalance = Number(val) || 0;
    save(StorageKeys.startingBalance, this.data.startingBalance);
    this.notify();
  }

  // ---- Computed ----
  getTotalIncome(filters = {}) {
    return this.getTransactions({ ...filters, type: 'income' }).reduce((s, t) => s + t.amount, 0);
  }

  getTotalExpenses(filters = {}) {
    return this.getTransactions({ ...filters, type: 'expense' }).reduce((s, t) => s + t.amount, 0);
  }

  getBalance() {
    return this.data.startingBalance + this.getTotalIncome() - this.getTotalExpenses();
  }

  getMonthlyIncome() {
    const m = today().slice(0, 7);
    return this.getTotalIncome({ month: m });
  }

  getMonthlyExpenses() {
    const m = today().slice(0, 7);
    return this.getTotalExpenses({ month: m });
  }

  getTotalSavings() {
    return this.data.savings.reduce((s, g) => s + g.current, 0);
  }

  getSavingsRate() {
    const income = this.getMonthlyIncome();
    if (income <= 0) return 0;
    const expenses = this.getMonthlyExpenses();
    return percent(income - expenses, income);
  }

  getExpensesByCategory(filters = {}) {
    const expenses = this.getTransactions({ ...filters, type: 'expense' });
    const map = {};
    expenses.forEach(t => {
      map[t.category] = (map[t.category] || 0) + t.amount;
    });
    return Object.entries(map)
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);
  }

  // ---- Bulk ----
  loadDemoData() {
    const demo = getDemoData();
    this.data.transactions = demo.transactions;
    this.data.budgets = demo.budgets;
    this.data.savings = demo.savings;
    this.data.subscriptions = demo.subscriptions;
    this.data.debts = demo.debts;
    this.data.startingBalance = demo.startingBalance;
    save(StorageKeys.transactions, demo.transactions);
    save(StorageKeys.budgets, demo.budgets);
    save(StorageKeys.savings, demo.savings);
    save(StorageKeys.subscriptions, demo.subscriptions);
    save(StorageKeys.debts, demo.debts);
    save(StorageKeys.startingBalance, demo.startingBalance);
    this.notify();
  }

  clearAllData() {
    this.data.transactions = [];
    this.data.budgets = [];
    this.data.savings = [];
    this.data.subscriptions = [];
    this.data.debts = [];
    this.data.startingBalance = 0;
    save(StorageKeys.transactions, []);
    save(StorageKeys.budgets, []);
    save(StorageKeys.savings, []);
    save(StorageKeys.subscriptions, []);
    save(StorageKeys.debts, []);
    save(StorageKeys.startingBalance, 0);
    this.notify();
  }

  importData(data) {
    validateImport(data);
    if (data.transactions) { this.data.transactions = data.transactions; save(StorageKeys.transactions, data.transactions); }
    if (data.budgets) { this.data.budgets = data.budgets; save(StorageKeys.budgets, data.budgets); }
    if (data.savings) { this.data.savings = data.savings; save(StorageKeys.savings, data.savings); }
    if (data.subscriptions) { this.data.subscriptions = data.subscriptions; save(StorageKeys.subscriptions, data.subscriptions); }
    if (data.debts) { this.data.debts = data.debts; save(StorageKeys.debts, data.debts); }
    if (data.startingBalance !== undefined) { this.data.startingBalance = data.startingBalance; save(StorageKeys.startingBalance, data.startingBalance); }
    if (data.settings) { this.data.settings = { ...this.data.settings, ...data.settings }; save(StorageKeys.settings, this.data.settings); }
    this.notify();
  }
}

export const state = new AppState();
