/** MoneyMap Utilities */

export const formatMoney = (amount) => {
  const n = Number(amount) || 0;
  return new Intl.NumberFormat('uz-UZ', {
    style: 'currency',
    currency: 'UZS',
    maximumFractionDigits: 0
  }).format(n).replace('UZS', "so'm").trim();
};

export const formatNumber = (n) => {
  return new Intl.NumberFormat('uz-UZ').format(Number(n) || 0);
};

export const parseAmount = (val) => {
  if (typeof val === 'number') return val;
  return parseFloat(String(val).replace(/[^\d.-]/g, '')) || 0;
};

const parseDate = (value) => {
  if (value instanceof Date) return new Date(value.getTime());
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));
  return dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(value);
};

export const formatDate = (dateStr, locale = 'uz') => {
  if (!dateStr) return '';
  const d = parseDate(dateStr);
  if (isNaN(d)) return dateStr;
  return d.toLocaleDateString(locale === 'uz' ? 'uz-UZ' : 'en-US', {
    year: 'numeric', month: 'short', day: 'numeric'
  });
};

export const formatDateISO = (d = new Date()) => {
  const date = d instanceof Date ? d : new Date(d);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const escapeHTML = (value) => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
})[char]);

export const today = () => formatDateISO(new Date());

export const startOfMonth = (d = new Date()) => {
  const date = parseDate(d);
  return formatDateISO(new Date(date.getFullYear(), date.getMonth(), 1));
};

export const endOfMonth = (d = new Date()) => {
  const date = parseDate(d);
  return formatDateISO(new Date(date.getFullYear(), date.getMonth() + 1, 0));
};

export const startOfWeek = (d = new Date()) => {
  const date = parseDate(d);
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1);
  return formatDateISO(new Date(date.setDate(diff)));
};

export const startOfYear = (d = new Date()) => {
  return formatDateISO(new Date(d.getFullYear(), 0, 1));
};

export const generateId = () => {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
};

export const debounce = (fn, ms = 300) => {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
};

export const clamp = (val, min, max) => Math.min(Math.max(val, min), max);

export const percent = (part, total) => {
  if (!total || total === 0) return 0;
  return Math.round((part / total) * 100);
};

export const daysUntil = (dateStr) => {
  const target = parseDate(dateStr);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  return Math.ceil((target - now) / (1000 * 60 * 60 * 24));
};

export const addMonths = (dateStr, months) => {
  const d = parseDate(dateStr);
  d.setMonth(d.getMonth() + months);
  return formatDateISO(d);
};

export const addDays = (dateStr, days) => {
  const d = parseDate(dateStr);
  d.setDate(d.getDate() + days);
  return formatDateISO(d);
};

export const isThisMonth = (dateStr) => {
  const d = parseDate(dateStr);
  const now = new Date();
  return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
};

export const isThisWeek = (dateStr) => {
  const d = parseDate(dateStr);
  const start = parseDate(startOfWeek());
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  return d >= start && d <= end;
};

export const isThisYear = (dateStr) => {
  return parseDate(dateStr).getFullYear() === new Date().getFullYear();
};

export const groupBy = (arr, keyFn) => {
  return arr.reduce((acc, item) => {
    const key = keyFn(item);
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});
};

export const sumBy = (arr, key) => {
  return arr.reduce((s, item) => s + (Number(item[key]) || 0), 0);
};

export const downloadBlob = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const CATEGORIES = {
  income: [
    { id: 'salary', icon: 'briefcase', color: '#22C55E' },
    { id: 'freelance', icon: 'laptop', color: '#3B82F6' },
    { id: 'business', icon: 'building-2', color: '#8B5CF6' },
    { id: 'investment', icon: 'trending-up', color: '#06B6D4' },
    { id: 'gift', icon: 'gift', color: '#F59E0B' },
    { id: 'other_income', icon: 'plus-circle', color: '#64748B' }
  ],
  expense: [
    { id: 'food', icon: 'utensils', color: '#EF4444' },
    { id: 'transport', icon: 'car', color: '#F59E0B' },
    { id: 'housing', icon: 'home', color: '#8B5CF6' },
    { id: 'utilities', icon: 'zap', color: '#06B6D4' },
    { id: 'health', icon: 'heart-pulse', color: '#EC4899' },
    { id: 'education', icon: 'graduation-cap', color: '#3B82F6' },
    { id: 'entertainment', icon: 'gamepad-2', color: '#A855F7' },
    { id: 'shopping', icon: 'shopping-bag', color: '#F97316' },
    { id: 'subscriptions', icon: 'repeat', color: '#14B8A6' },
    { id: 'other_expense', icon: 'more-horizontal', color: '#64748B' }
  ]
};

export const getCategory = (id) => {
  return [...CATEGORIES.income, ...CATEGORIES.expense].find(c => c.id === id) || { id, icon: 'circle', color: '#64748B' };
};

export const CHART_COLORS = [
  '#16A085', '#3B82F6', '#8B5CF6', '#EF4444', '#F59E0B',
  '#EC4899', '#06B6D4', '#22C55E', '#F97316', '#A855F7'
];
