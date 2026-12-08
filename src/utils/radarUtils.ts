import type { Transaction, CobrancaItem, Goal, Setting } from '../types';
import { adjustDueToMonthKey } from './dateUtils';

export interface RadarExpiringBill {
  id: string;
  name: string;
  due: string;
  cat: string;
  type: string;
  amount: number;
  paid_amount: number;
  remaining: number;
  isOverdue: boolean;
  isDueToday: boolean;
  diffDays: number;
}

export interface RadarPendingCobranca {
  id: string;
  debtorName: string;
  description?: string;
  dueDate?: string;
  amountDueThisMonth: number;
  totalRemaining: number;
  installmentsCount: number;
  isOverdue: boolean;
  isDueToday: boolean;
  isUpcoming: boolean;
  diffDays: number | null;
}

export interface RadarGoalAlert {
  id: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  remaining: number;
  progressPct: number;
  deadline?: string;
  diffDays: number | null;
  kind: 'overdue' | 'due_soon' | 'almost_done';
}

export interface RadarSmartInsights {
  topExpense: { name: string; amount: number; category: string } | null;
  totalExpenses: number;
  totalPaid: number;
  totalPending: number;
  paidPercentage: number;
  topCategory: string | null;
  expensesCount: number;
  unpaidCount: number;
}

export interface RadarSettingsSummary {
  income?: number;
  balance?: number;
  monthlyIncome?: Record<string, number>;
  monthlyBalance?: Record<string, number>;
  extras?: Record<string, number>;
}

export interface RadarSnapshot {
  currentMonthKey: string;
  todayDateStr: string;
  expiringBills: RadarExpiringBill[];
  insights: RadarSmartInsights;
  pendingCobrancas: RadarPendingCobranca[];
  cobrancasTotals: {
    pendingCount: number;
    overdueCount: number;
    dueTodayCount: number;
    totalMonthToReceive: number;
    totalAllRemaining: number;
  };
  goalAlerts: RadarGoalAlert[];
  budgetAlert: {
    isOverBudget: boolean;
    deficit: number;
    totalInflows: number;
    totalExpenses: number;
  };
}

export function getMonthsDiff(startKey: string, targetKey: string): number {
  const [startY, startM] = startKey.split('-').map(Number);
  const [targetY, targetM] = targetKey.split('-').map(Number);
  if (isNaN(startY) || isNaN(startM) || isNaN(targetY) || isNaN(targetM)) return 0;
  return (targetY - startY) * 12 + (targetM - startM);
}

export function addMonthsToKey(monthKey: string, monthsToAdd: number): string {
  if (!monthsToAdd) return monthKey;
  const [yearStr, monthStr] = monthKey.split('-');
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10);
  if (isNaN(year) || isNaN(month)) return monthKey;

  const totalMonths = year * 12 + (month - 1) + monthsToAdd;
  const newYear = Math.floor(totalMonths / 12);
  const newMonth = (totalMonths % 12) + 1;

  return `${newYear}-${String(newMonth).padStart(2, '0')}`;
}

function getTxMonth(t: Transaction): string {
  if (t.monthKey && typeof t.monthKey === 'string' && t.monthKey.trim().length >= 7) {
    return t.monthKey.trim().substring(0, 7);
  }
  if (t.due && typeof t.due === 'string' && /^\d{4}-\d{2}/.test(t.due.trim())) {
    return t.due.trim().substring(0, 7);
  }
  if (t.createdAt && typeof t.createdAt === 'string' && /^\d{4}-\d{2}/.test(t.createdAt.trim())) {
    return t.createdAt.trim().substring(0, 7);
  }
  return '';
}

function isExpenseType(txType: unknown): boolean {
  const s = String(txType || '').toLowerCase();
  return s !== 'rendas' && s !== 'entradas' && s !== 'receita';
}

export function getActiveTransactionsForMonth(
  transactions: Transaction[],
  targetMonthKey: string
): Transaction[] {
  const safeList = Array.isArray(transactions)
    ? transactions.filter(t => t && typeof t === 'object' && isExpenseType(t.type))
    : [];

  if (!targetMonthKey || !/^\d{4}-\d{2}$/.test(targetMonthKey)) {
    return safeList.filter(t => !t.is_skipped);
  }

  // 1. Real transactions belonging to targetMonthKey
  const realTransactionsThisMonth = safeList.filter(t => {
    const m = getTxMonth(t);
    return m === targetMonthKey || t.monthKey === targetMonthKey;
  });

  // Normalize real transactions of targetMonthKey
  const normalizedRealTransactions = realTransactionsThisMonth.map(t => {
    const txTypeStr = String(t.type || '');
    const adjustedDue =
      txTypeStr === 'fixos' || txTypeStr === 'contas' || txTypeStr === 'parcelas'
        ? adjustDueToMonthKey(t.due, targetMonthKey)
        : t.due;

    if (txTypeStr === 'parcelas') {
      const masterId = t.masterId || t.id;
      const masterTx = safeList.find(m => m.id === masterId) || t;
      const extraGasto = Number(masterTx.extra_gasto) || 0;

      const totalOriginalBase = Number(masterTx.total_parcelado) || Number(masterTx.amount) || 0;
      const count = Math.max(1, Number(masterTx.installmentsCount) || 1);

      const rawAmt = Number(t.amount) || 0;
      const isTotalPlanAmount = Math.abs(rawAmt - totalOriginalBase) < 0.01;
      const hasCustomInstallmentAmount = rawAmt > 0 && !isTotalPlanAmount;

      const masterAmt = Number(masterTx.amount) || 0;
      const baseInstallment =
        masterAmt > 0 && Math.abs(masterAmt - (Number(masterTx.total_parcelado) || 0)) > 0.01
          ? masterAmt
          : totalOriginalBase / count;

      const installmentValue = hasCustomInstallmentAmount
        ? rawAmt
        : baseInstallment + extraGasto / count;

      return {
        ...t,
        due: adjustedDue,
        amount: installmentValue,
        total_parcelado: totalOriginalBase
      };
    }

    return {
      ...t,
      due: adjustedDue
    };
  });

  const nonVirtualUserTxs = safeList.filter(
    t => t && !String(t.id || '').startsWith('v_') && !t.is_skipped && getTxMonth(t)
  );
  const earliestRealMonthKey =
    nonVirtualUserTxs.length > 0
      ? nonVirtualUserTxs.reduce((min, t) => {
          const m = getTxMonth(t);
          return m && m < min ? m : min;
        }, getTxMonth(nonVirtualUserTxs[0]) || targetMonthKey)
      : targetMonthKey;

  if (targetMonthKey < earliestRealMonthKey) {
    return normalizedRealTransactions.filter(t => !t.is_skipped);
  }

  // 2. Master templates (fixed and installments) for projection
  const masterTransactions = safeList.filter(t => {
    const txTypeStr = String(t.type || '');
    return (
      (txTypeStr === 'fixos' || txTypeStr === 'contas' || txTypeStr === 'parcelas') &&
      !String(t.id || '').startsWith('v_')
    );
  });

  const mastersMap = new Map<string, Transaction>();
  const sortedMasters = [...masterTransactions].sort((a, b) => {
    const dateA = String(a?.updatedAt || a?.createdAt || '');
    const dateB = String(b?.updatedAt || b?.createdAt || '');
    return dateB.localeCompare(dateA);
  });

  for (const tx of sortedMasters) {
    const matchKey = tx.masterId || `name_${String(tx.name || '').trim().toLowerCase()}`;
    if (!mastersMap.has(matchKey)) {
      mastersMap.set(matchKey, tx);
    }
  }

  const enrichedTransactions = [...normalizedRealTransactions];

  mastersMap.forEach(masterTx => {
    const exists = normalizedRealTransactions.some(t => {
      if (t.id === masterTx.id) return true;
      if (masterTx.masterId && t.masterId === masterTx.masterId) return true;
      if (t.masterId === masterTx.id) return true;
      if (
        t.type === masterTx.type &&
        String(t.name || '').trim().toLowerCase() === String(masterTx.name || '').trim().toLowerCase()
      ) {
        return true;
      }
      return false;
    });

    if (!exists) {
      const startMonthKey =
        masterTx.monthKey ||
        (masterTx.createdAt ? masterTx.createdAt.substring(0, 7) : targetMonthKey);
      const monthsDiff = getMonthsDiff(startMonthKey, targetMonthKey);

      if (monthsDiff < 0) return;

      if (masterTx.type === 'parcelas') {
        const masterId = masterTx.masterId || masterTx.id;
        const totalOriginalBase = Number(masterTx.total_parcelado) || Number(masterTx.amount) || 0;
        const totalExtraGasto = Number(masterTx.extra_gasto) || 0;
        const totalOriginal = totalOriginalBase + totalExtraGasto;

        const totalPaidAcrossMonths = safeList
          .filter(t => !t.is_skipped && t.type === 'parcelas' && (t.id === masterId || t.masterId === masterId))
          .reduce((sum, t) => sum + (Number(t.paid_amount) || 0), 0);

        const totalDevedorRestante = Math.max(0, totalOriginal - totalPaidAcrossMonths);

        let standardEndMonthKey = startMonthKey;
        if (masterTx.installmentsCount) {
          standardEndMonthKey = addMonthsToKey(startMonthKey, masterTx.installmentsCount - 1);
        } else {
          standardEndMonthKey =
            masterTx.target_payoff_month ||
            (masterTx.target_payoff_date ? masterTx.target_payoff_date.substring(0, 7) : targetMonthKey);
        }

        const extendedEndMonthKey = addMonthsToKey(standardEndMonthKey, masterTx.extension_months || 0);
        const isWithinTimeline = targetMonthKey <= extendedEndMonthKey;

        if (totalDevedorRestante <= 0.05 && !isWithinTimeline) {
          return;
        }
      }

      const virtualId = `v_${masterTx.masterId || masterTx.id}_${targetMonthKey}`;

      let defaultAmount = 0;
      if (masterTx.type === 'parcelas') {
        const totalOriginalBase = Number(masterTx.total_parcelado) || Number(masterTx.amount) || 0;
        const history = Array.isArray(masterTx.extra_gastos_history) ? masterTx.extra_gastos_history : [];

        const unassignedExtraGasto =
          history.length > 0
            ? history.filter(h => !h.assignedMonthKey).reduce((sum, h) => sum + (Number(h.amount) || 0), 0)
            : Number(masterTx.extra_gasto) || 0;

        const monthAssignedExtraGasto = history
          .filter(h => h.assignedMonthKey === targetMonthKey)
          .reduce((sum, h) => sum + (Number(h.amount) || 0), 0);

        let count = Number(masterTx.installmentsCount) || 1;
        if (!masterTx.installmentsCount) {
          const standardEndMonthKey =
            masterTx.target_payoff_month ||
            (masterTx.target_payoff_date ? masterTx.target_payoff_date.substring(0, 7) : targetMonthKey);
          count = Math.max(1, getMonthsDiff(startMonthKey, standardEndMonthKey) + 1);
        }

        const masterAmt = Number(masterTx.amount) || 0;
        const baseInstallment =
          masterAmt > 0 && Math.abs(masterAmt - (Number(masterTx.total_parcelado) || 0)) > 0.01
            ? masterAmt
            : totalOriginalBase / count;

        defaultAmount = baseInstallment + unassignedExtraGasto / count + monthAssignedExtraGasto;
      } else {
        defaultAmount = Number(masterTx.amount) || 0;
      }

      enrichedTransactions.push({
        id: virtualId,
        userId: masterTx.userId,
        name: masterTx.name,
        amount: defaultAmount,
        type: masterTx.type,
        cat: masterTx.cat,
        due: adjustDueToMonthKey(masterTx.due, targetMonthKey),
        paid_amount: 0,
        paid_at: '',
        masterId: masterTx.masterId || masterTx.id,
        monthKey: targetMonthKey,
        total_parcelado:
          masterTx.type === 'parcelas'
            ? Number(masterTx.total_parcelado) || Number(masterTx.amount) || 0
            : undefined,
        establishment: masterTx.establishment,
        installmentsCount: masterTx.installmentsCount,
        createdAt: masterTx.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        keep_showing: masterTx.keep_showing,
        extension_months: masterTx.extension_months,
        target_payoff_month: masterTx.target_payoff_month,
        target_payoff_date: masterTx.target_payoff_date
      });
    }
  });

  return enrichedTransactions.filter(t => !t.is_skipped);
}

function parseIsoToNoonMs(dateStr: string): number | null {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())) return null;
  const [y, m, d] = dateStr.trim().split('-').map(Number);
  if (isNaN(y) || isNaN(m) || isNaN(d)) return null;
  return new Date(y, m - 1, d, 12, 0, 0).getTime();
}

function parseBillDueDate(dueStr: string | undefined, monthKey: string): Date | null {
  if (!dueStr) return null;
  const s = String(dueStr).trim();
  if (!s) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y, m, d] = s.split('-').map(Number);
    const maxDays = new Date(y, m, 0).getDate();
    const safeDay = Math.min(Math.max(1, d), maxDays);
    return new Date(y, m - 1, safeDay, 12, 0, 0);
  }

  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(s)) {
    const [d, m, y] = s.split('/').map(Number);
    const maxDays = new Date(y, m, 0).getDate();
    const safeDay = Math.min(Math.max(1, d), maxDays);
    return new Date(y, m - 1, safeDay, 12, 0, 0);
  }

  const dayMatch = s.match(/\d+/);
  if (dayMatch && /^\d{4}-\d{2}$/.test(monthKey)) {
    const dueDay = parseInt(dayMatch[0], 10);
    const [y, m] = monthKey.split('-').map(Number);
    const maxDays = new Date(y, m, 0).getDate();
    const safeDay = Math.min(Math.max(1, dueDay), maxDays);
    return new Date(y, m - 1, safeDay, 12, 0, 0);
  }

  return null;
}

export function computeRadarSnapshot(params: {
  transactions: Transaction[];
  cobrancas?: CobrancaItem[];
  goals?: Goal[];
  settingsSummary?: RadarSettingsSummary | Setting | null;
  todayDateStr: string; // YYYY-MM-DD
  alertThresholdDays?: number;
}): RadarSnapshot {
  const {
    transactions,
    cobrancas = [],
    goals = [],
    settingsSummary = null,
    todayDateStr,
    alertThresholdDays = 3
  } = params;

  const thresholdDays = Math.max(0, Number(alertThresholdDays) || 3);
  const currentMonthKey = todayDateStr.substring(0, 7);
  const todayNoonMs = parseIsoToNoonMs(todayDateStr) ?? Date.now();

  // 1. Active bills for TODAY's real month (includes real + virtual recurring/installments)
  const activeBills = getActiveTransactionsForMonth(transactions, currentMonthKey);

  const expiringBills: RadarExpiringBill[] = [];
  let topExpense: { name: string; amount: number; category: string } | null = null;
  let totalExpenses = 0;
  let totalPaid = 0;
  let totalPending = 0;
  let unpaidCount = 0;
  const categoryTotals: Record<string, number> = {};

  for (const tx of activeBills) {
    if (!tx || !tx.name) continue;
    const amount = Number(tx.amount) || 0;
    const paid = Number(tx.paid_amount) || 0;
    const remaining = Math.max(0, amount - paid);

    if (amount > 0 || paid > 0) {
      totalExpenses += amount;
      totalPaid += paid;
      totalPending += remaining;
      if (remaining > 0.01) unpaidCount++;

      if (!topExpense || amount > topExpense.amount) {
        topExpense = {
          name: tx.name,
          amount,
          category: String(tx.cat || 'Outros')
        };
      }

      const catName = String(tx.cat || 'Outros').trim();
      categoryTotals[catName] = (categoryTotals[catName] || 0) + amount;
    }

    if (remaining <= 0.01 || !tx.due) continue;

    const dueDate = parseBillDueDate(tx.due, currentMonthKey);
    if (!dueDate) continue;

    const diffDays = Math.round((dueDate.getTime() - todayNoonMs) / (1000 * 60 * 60 * 24));
    const isOverdue = diffDays < 0;
    const isDueToday = diffDays === 0;
    const isUpcoming = diffDays > 0 && diffDays <= thresholdDays;

    if (isOverdue || isDueToday || isUpcoming) {
      expiringBills.push({
        id: String(tx.id || ''),
        name: String(tx.name),
        due: String(tx.due),
        cat: String(tx.cat || 'Outros'),
        type: String(tx.type || 'fixos'),
        amount,
        paid_amount: paid,
        remaining,
        isOverdue,
        isDueToday,
        diffDays
      });
    }
  }

  expiringBills.sort((a, b) => {
    if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
    return a.diffDays - b.diffDays;
  });

  let topCategory: string | null = null;
  let topCatAmount = 0;
  for (const [cat, sum] of Object.entries(categoryTotals)) {
    if (sum > topCatAmount) {
      topCatAmount = sum;
      topCategory = cat;
    }
  }

  const paidPercentage =
    totalExpenses > 0 ? Math.min(100, Math.max(0, Math.round((totalPaid / totalExpenses) * 100))) : 100;

  // 2. Pending Cobranças (Pessoas que devem ao usuário no mês atual)
  const safeCobrancas = Array.isArray(cobrancas) ? cobrancas.filter(Boolean) : [];
  const pendingCobrancas: RadarPendingCobranca[] = [];
  let cobrancasRecebidasNoMes = 0;

  for (const item of safeCobrancas) {
    const totalTarget = Number(item.totalWithInterest ?? item.totalAmount ?? item.amount) || 0;
    const paymentsList = Array.isArray(item.payments) ? item.payments : [];
    const totalPaidCob =
      item.paidAmount !== undefined
        ? Number(item.paidAmount) || 0
        : paymentsList.reduce((s, p) => s + (Number(p?.amount) || 0), 0);
    const remaining =
      item.remainingAmount !== undefined
        ? Math.max(0, Number(item.remainingAmount) || 0)
        : Math.max(0, totalTarget - totalPaidCob);
    const isQuitado = item.status === 'pago' || remaining <= 0.01;

    // Sum what was received in currentMonthKey for budget comparison
    const paidInMonth =
      paymentsList.length > 0
        ? paymentsList
            .filter(p => p?.monthKey === currentMonthKey)
            .reduce((s, p) => s + (Number(p?.amount) || 0), 0)
        : isQuitado && (item.paidMonthKey === currentMonthKey || (!item.paidMonthKey && item.monthKey === currentMonthKey))
        ? Number(item.paidAmount ?? item.amount) || 0
        : 0;

    cobrancasRecebidasNoMes += paidInMonth;

    if (isQuitado) continue;

    // Ignore agreements scheduled strictly for future months
    if (item.monthKey && /^\d{4}-\d{2}$/.test(item.monthKey) && item.monthKey > currentMonthKey) {
      continue;
    }

    // Already paid in the active month -> do not warn as pending for this month
    if (paidInMonth > 0.01) continue;

    const installments = Math.max(1, Number(item.installmentsCount) || 1);
    const installmentVal =
      Number(item.installmentAmount) || Math.round((totalTarget / installments) * 100) / 100;
    const amountDueThisMonth = installments > 1 ? Math.min(remaining, installmentVal) : remaining;

    const dueNoon = item.dueDate ? parseIsoToNoonMs(item.dueDate) : null;
    const diffDays = dueNoon !== null ? Math.round((dueNoon - todayNoonMs) / (1000 * 60 * 60 * 24)) : null;

    const isOverdue = Boolean(item.dueDate && item.dueDate < todayDateStr);
    const isDueToday = Boolean(item.dueDate && item.dueDate === todayDateStr);
    const isUpcoming = Boolean(diffDays !== null && diffDays > 0 && diffDays <= thresholdDays);

    pendingCobrancas.push({
      id: String(item.id || ''),
      debtorName: String(item.debtorName || 'Devedor'),
      description: item.description,
      dueDate: item.dueDate,
      amountDueThisMonth,
      totalRemaining: remaining,
      installmentsCount: installments,
      isOverdue,
      isDueToday,
      isUpcoming,
      diffDays
    });
  }

  pendingCobrancas.sort((a, b) => {
    if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
    if (a.isDueToday !== b.isDueToday) return a.isDueToday ? -1 : 1;
    const dueA = a.dueDate || '9999-12-31';
    const dueB = b.dueDate || '9999-12-31';
    if (dueA !== dueB) return dueA.localeCompare(dueB);
    return b.amountDueThisMonth - a.amountDueThisMonth;
  });

  const cobrancasTotals = {
    pendingCount: pendingCobrancas.length,
    overdueCount: pendingCobrancas.filter(c => c.isOverdue).length,
    dueTodayCount: pendingCobrancas.filter(c => !c.isOverdue && c.isDueToday).length,
    totalMonthToReceive: pendingCobrancas.reduce((s, c) => s + c.amountDueThisMonth, 0),
    totalAllRemaining: pendingCobrancas.reduce((s, c) => s + c.totalRemaining, 0)
  };

  // 3. Goals alerts (deadlines near/overdue or >= 85% progress)
  const safeGoals = Array.isArray(goals) ? goals.filter(Boolean) : [];
  const goalAlerts: RadarGoalAlert[] = [];

  for (const g of safeGoals) {
    const target = Number(g.targetAmount) || 0;
    const current = Number(g.currentAmount) || 0;
    if (target <= 0 || current >= target) continue;

    const remaining = Math.max(0, target - current);
    const progressPct = Math.min(100, Math.round((current / target) * 100));
    const deadlineMs = g.deadline ? parseIsoToNoonMs(g.deadline) : null;
    const diffDays = deadlineMs !== null ? Math.round((deadlineMs - todayNoonMs) / (1000 * 60 * 60 * 24)) : null;

    if (diffDays !== null && diffDays < 0) {
      goalAlerts.push({
        id: String(g.id || ''),
        title: String(g.title || 'Meta'),
        targetAmount: target,
        currentAmount: current,
        remaining,
        progressPct,
        deadline: g.deadline,
        diffDays,
        kind: 'overdue'
      });
    } else if (diffDays !== null && diffDays <= 7) {
      goalAlerts.push({
        id: String(g.id || ''),
        title: String(g.title || 'Meta'),
        targetAmount: target,
        currentAmount: current,
        remaining,
        progressPct,
        deadline: g.deadline,
        diffDays,
        kind: 'due_soon'
      });
    } else if (progressPct >= 85) {
      goalAlerts.push({
        id: String(g.id || ''),
        title: String(g.title || 'Meta'),
        targetAmount: target,
        currentAmount: current,
        remaining,
        progressPct,
        deadline: g.deadline,
        diffDays,
        kind: 'almost_done'
      });
    }
  }

  // 4. Budget / cashflow warning
  const inc = Number(settingsSummary?.monthlyIncome?.[currentMonthKey] ?? settingsSummary?.income) || 0;
  const bal = Number(settingsSummary?.monthlyBalance?.[currentMonthKey] ?? settingsSummary?.balance) || 0;
  const ext = Number(settingsSummary?.extras?.[currentMonthKey]) || 0;
  const totalInflows = inc + bal + ext + cobrancasRecebidasNoMes;
  const deficit = Math.max(0, totalExpenses - totalInflows);
  const isOverBudget = totalInflows > 0 && deficit > 0.01;

  return {
    currentMonthKey,
    todayDateStr,
    expiringBills,
    insights: {
      topExpense,
      totalExpenses,
      totalPaid,
      totalPending,
      paidPercentage,
      topCategory,
      expensesCount: activeBills.length,
      unpaidCount
    },
    pendingCobrancas,
    cobrancasTotals,
    goalAlerts,
    budgetAlert: {
      isOverBudget,
      deficit,
      totalInflows,
      totalExpenses
    }
  };
}
