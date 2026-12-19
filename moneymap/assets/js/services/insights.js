/** Smart Financial Insights — rule-based AI Advisor */

import { state } from '../state.js';
import { percent, formatMoney, today, escapeHTML } from '../utils.js';
import { t, catName } from '../translations.js';

export function generateInsights() {
  const insights = [];
  const month = today().slice(0, 7);
  const income = state.getMonthlyIncome();
  const expenses = state.getMonthlyExpenses();
  const balance = state.getBalance();
  const savingsRate = state.getSavingsRate();
  const byCat = state.getExpensesByCategory({ month });
  const budgets = state.getBudgets(month);
  const subs = state.getMonthlySubscriptionCost();
  const savings = state.getSavings();
  const debts = state.getDebts();

  // 1. Savings rate
  if (income > 0) {
    if (savingsRate >= 20) {
      insights.push({
        type: 'success',
        icon: 'trending-up',
        text: t('savings_rate') + `: <strong>${savingsRate}%</strong>. ` +
          (getLanguage() === 'uz'
            ? 'Ajoyib! Moliyaviy barqarorlik yo\'lida.'
            : 'Great! You are on a solid financial path.')
      });
    } else if (savingsRate >= 10) {
      insights.push({
        type: 'info',
        icon: 'info',
        text: t('savings_rate') + `: <strong>${savingsRate}%</strong>. ` +
          (getLanguage() === 'uz'
            ? 'Yaxshi, lekin 20% ga yetishishga harakat qiling.'
            : 'Good, but try to reach 20%.')
      });
    } else if (savingsRate < 0) {
      insights.push({
        type: 'danger',
        icon: 'alert-triangle',
        text: getLanguage() === 'uz'
          ? `Bu oy xarajatlar daromaddan <strong>${formatMoney(expenses - income)}</strong> ga oshib ketdi.`
          : `This month expenses exceed income by <strong>${formatMoney(expenses - income)}</strong>.`
      });
    } else {
      insights.push({
        type: 'warning',
        icon: 'alert-circle',
        text: t('savings_rate') + `: <strong>${savingsRate}%</strong>. ` +
          (getLanguage() === 'uz'
            ? 'Jamg\'arma foizini oshirish tavsiya etiladi.'
            : 'Consider increasing your savings rate.')
      });
    }
  }

  // 2. Top spending category
  if (byCat.length > 0 && income > 0) {
    const top = byCat[0];
    const pct = percent(top.amount, expenses);
    if (pct >= 30) {
      insights.push({
        type: 'warning',
        icon: 'pie-chart',
        text: getLanguage() === 'uz'
          ? `<strong>${escapeHTML(catName(top.category))}</strong> kategoriyasi xarajatlarning <strong>${pct}%</strong> ini tashkil qiladi (${formatMoney(top.amount)}).`
          : `<strong>${escapeHTML(catName(top.category))}</strong> accounts for <strong>${pct}%</strong> of expenses (${formatMoney(top.amount)}).`
      });
    }
  }

  // 3. Budget warnings
  budgets.forEach(b => {
    const spent = state.getBudgetSpent(b.category, month);
    const pct = percent(spent, b.limit);
    if (pct >= 100) {
      insights.push({
        type: 'danger',
        icon: 'alert-octagon',
        text: getLanguage() === 'uz'
          ? `<strong>${escapeHTML(catName(b.category))}</strong> budjeti oshib ketdi: ${formatMoney(spent)} / ${formatMoney(b.limit)}.`
          : `<strong>${escapeHTML(catName(b.category))}</strong> budget exceeded: ${formatMoney(spent)} / ${formatMoney(b.limit)}.`
      });
    } else if (pct >= 80) {
      insights.push({
        type: 'warning',
        icon: 'alert-triangle',
        text: getLanguage() === 'uz'
          ? `<strong>${escapeHTML(catName(b.category))}</strong> budjetining <strong>${pct}%</strong> i ishlatildi.`
          : `<strong>${escapeHTML(catName(b.category))}</strong> budget is <strong>${pct}%</strong> used.`
      });
    }
  });

  // 4. Subscriptions cost
  if (subs > 0 && income > 0) {
    const subPct = percent(subs, income);
    if (subPct >= 10) {
      insights.push({
        type: 'warning',
        icon: 'repeat',
        text: getLanguage() === 'uz'
          ? `Obunalar oylik daromadning <strong>${subPct}%</strong> ini oladi (${formatMoney(Math.round(subs))}). Keraksizlarini bekor qiling.`
          : `Subscriptions take <strong>${subPct}%</strong> of monthly income (${formatMoney(Math.round(subs))}). Cancel unused ones.`
      });
    }
  }

  // 5. Savings goals progress
  const completed = savings.filter(s => s.current >= s.target);
  if (completed.length > 0) {
    insights.push({
      type: 'success',
      icon: 'trophy',
      text: getLanguage() === 'uz'
        ? `<strong>${completed.length}</strong> ta jamg\'arma maqsadiga erishdingiz! 🎉`
        : `You've reached <strong>${completed.length}</strong> savings goal(s)! 🎉`
    });
  }

  const nearGoals = savings.filter(s => s.current < s.target && percent(s.current, s.target) >= 75);
  nearGoals.forEach(g => {
    insights.push({
      type: 'info',
      icon: 'target',
      text: getLanguage() === 'uz'
        ? `<strong>${escapeHTML(g.name)}</strong> maqsadiga deyarli yetdingiz: ${percent(g.current, g.target)}%.`
        : `Almost there on <strong>${escapeHTML(g.name)}</strong>: ${percent(g.current, g.target)}%.`
    });
  });

  // 6. Debts
  const borrowed = debts.filter(d => d.type === 'borrowed' && d.paid < d.amount);
  if (borrowed.length > 0) {
    const totalDebt = borrowed.reduce((s, d) => s + (d.amount - d.paid), 0);
    insights.push({
      type: 'warning',
      icon: 'landmark',
      text: getLanguage() === 'uz'
        ? `Sizda <strong>${formatMoney(totalDebt)}</strong> qarz bor. To\'lov rejasini tuzing.`
        : `You have <strong>${formatMoney(totalDebt)}</strong> in outstanding debt. Make a payment plan.`
    });
  }

  // 7. Low activity
  const txs = state.getTransactions({ month });
  if (txs.length === 0) {
    insights.push({
      type: 'info',
      icon: 'plus-circle',
      text: getLanguage() === 'uz'
        ? 'Bu oy hali tranzaksiya yo\'q. Birinchi yozuvni qo\'shing!'
        : 'No transactions this month. Add your first entry!'
    });
  }

  // 8. Balance positive tip
  if (balance > 0 && income > 0 && expenses > 0 && savingsRate >= 15) {
    insights.push({
      type: 'success',
      icon: 'shield-check',
      text: getLanguage() === 'uz'
        ? `Balansingiz <strong>${formatMoney(balance)}</strong>. Moliyaviy sog\'lig\'ingiz yaxshi holatda.`
        : `Your balance is <strong>${formatMoney(balance)}</strong>. Your finances look healthy.`
    });
  }

  return insights;
}

function getLanguage() {
  return document.documentElement.lang || 'uz';
}
