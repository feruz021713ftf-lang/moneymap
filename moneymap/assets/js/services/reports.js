/** Reports — PDF & CSV Export */

import { state } from '../state.js';
import { formatMoney, today, startOfMonth, endOfMonth, startOfWeek, startOfYear, downloadBlob } from '../utils.js';
import { catName } from '../translations.js';
import { exportAll } from '../storage.js';

function getPeriodRange(period) {
  const now = new Date();
  switch (period) {
    case 'daily':
      return { from: today(), to: today() };
    case 'weekly':
      return { from: startOfWeek(), to: today() };
    case 'monthly':
      return { from: startOfMonth(), to: endOfMonth() };
    case 'yearly':
      return { from: startOfYear(), to: today() };
    default:
      return { from: startOfMonth(), to: endOfMonth() };
  }
}

export function getReportData(period = 'monthly') {
  const range = getPeriodRange(period);
  const txs = state.getTransactions({ from: range.from, to: range.to });
  const income = txs.filter(t => t.type === 'income');
  const expenses = txs.filter(t => t.type === 'expense');
  const byCat = state.getExpensesByCategory({ from: range.from, to: range.to });
  const budgets = state.getBudgets(today().slice(0, 7));
  const totalIncome = income.reduce((s, t) => s + t.amount, 0);
  const totalExpenses = expenses.reduce((s, t) => s + t.amount, 0);

  return {
    period,
    range,
    income,
    expenses,
    totalIncome,
    totalExpenses,
    byCat,
    budgets,
    balance: state.getBalance(),
    savingsRate: totalIncome > 0 ? Math.round(((totalIncome - totalExpenses) / totalIncome) * 100) : 0
  };
}

export function exportCSV(period = 'monthly') {
  const data = getReportData(period);
  const rows = [
    ['Type', 'Category', 'Amount', 'Date', 'Note'],
    ...data.income.map(t => ['Income', catName(t.category), t.amount, t.date, t.note || '']),
    ...data.expenses.map(t => ['Expense', catName(t.category), t.amount, t.date, t.note || ''])
  ];
  const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, `moneymap-report-${period}-${today()}.csv`);
}

export function exportPDF(period = 'monthly') {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  const data = getReportData(period);

  doc.setFontSize(18);
  doc.text('MoneyMap Report', 14, 20);
  doc.setFontSize(11);
  doc.setTextColor(100);
  doc.text(`${period.toUpperCase()} | ${data.range.from} — ${data.range.to}`, 14, 28);
  doc.text(`Generated: ${today()}`, 14, 34);

  doc.setTextColor(0);
  doc.setFontSize(13);
  doc.text(`Total Income: ${formatMoney(data.totalIncome)}`, 14, 48);
  doc.text(`Total Expenses: ${formatMoney(data.totalExpenses)}`, 14, 56);
  doc.text(`Net: ${formatMoney(data.totalIncome - data.totalExpenses)}`, 14, 64);
  doc.text(`Balance: ${formatMoney(data.balance)}`, 14, 72);
  doc.text(`Savings Rate: ${data.savingsRate}%`, 14, 80);

  let y = 95;
  doc.setFontSize(12);
  doc.text('Expenses by Category', 14, y);
  y += 8;
  doc.setFontSize(10);
  data.byCat.forEach(c => {
    if (y > 270) { doc.addPage(); y = 20; }
    doc.text(`${catName(c.category)}: ${formatMoney(c.amount)}`, 18, y);
    y += 6;
  });

  y += 10;
  if (y > 250) { doc.addPage(); y = 20; }
  doc.setFontSize(12);
  doc.text('Recent Transactions', 14, y);
  y += 8;
  doc.setFontSize(9);
  [...data.income, ...data.expenses]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 30)
    .forEach(t => {
      if (y > 280) { doc.addPage(); y = 20; }
      const line = `${t.date} | ${t.type} | ${catName(t.category)} | ${formatMoney(t.amount)} | ${t.note || ''}`;
      doc.text(line.substring(0, 90), 14, y);
      y += 5;
    });

  doc.save(`moneymap-report-${period}-${today()}.pdf`);
}

export function exportAllData() {
  const data = exportAll();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  downloadBlob(blob, `moneymap-backup-${today()}.json`);
}
