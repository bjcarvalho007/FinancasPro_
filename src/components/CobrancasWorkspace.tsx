import React, { useState, useMemo } from 'react';
import { Setting, CobrancaItem } from '../types';
import { useLanguage } from '../utils/i18n';
import {
  ArrowLeft,
  HandCoins,
  Plus,
  Search,
  Clock,
  CheckCircle2,
  Coins,
  AlertTriangle,
  Calendar,
  Layers,
  Percent,
  Check,
  RotateCcw,
  Trash2,
  Pencil,
  History,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  DollarSign,
  Sparkles,
  Users,
  X,
  MessageCircle,
  UserCheck,
  ArrowUpDown,
  Copy,
  Send
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface CobrancasWorkspaceProps {
  isOpen: boolean;
  onClose: () => void;
  currentMonthKey: string;
  onChangeMonth: (direction: number) => void;
  settings: Setting | null;
  theme?: 'dark' | 'light';
  onAddCobranca: (cobranca: Omit<CobrancaItem, 'id' | 'createdAt'>) => Promise<void>;
  onEditCobranca: (
    id: string,
    updates: {
      debtorName: string;
      description?: string;
      totalAmount: number;
      installmentsCount: number;
      interestRatePercent: number;
      startDate?: string;
      dueDate?: string;
      monthKey: string;
    }
  ) => Promise<void>;
  onRegisterCobrancaPayment: (
    cobrancaId: string,
    payment: { amount: number; monthKey: string; date: string; installmentNumber?: number; note?: string }
  ) => Promise<void>;
  onDeleteCobrancaPayment: (cobrancaId: string, paymentId: string) => Promise<void>;
  onToggleCobrancaStatus: (id: string, targetPaidMonthKey?: string) => Promise<void>;
  onDeleteCobranca: (id: string) => Promise<void>;
  showToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

type ScopeFilter = 'all' | 'current';
type StatusFilter = 'all' | 'pendente' | 'vencidas' | 'pago';
type SortOption = 'priority' | 'highest' | 'due_date' | 'name';

export default function CobrancasWorkspace({
  isOpen,
  onClose,
  currentMonthKey,
  onChangeMonth,
  settings,
  theme = 'dark',
  onAddCobranca,
  onEditCobranca,
  onRegisterCobrancaPayment,
  onDeleteCobrancaPayment,
  onToggleCobrancaStatus,
  onDeleteCobranca,
  showToast
}: CobrancasWorkspaceProps) {
  const { formatMonthKey, formatCurrency } = useLanguage();
  const isLight = theme === 'light';

  const todayIso = useMemo(() => new Date().toISOString().split('T')[0], []);

  // Filters & view state
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('priority');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedDebtors, setExpandedDebtors] = useState<Record<string, boolean>>({});
  const [expandedHistories, setExpandedHistories] = useState<Record<string, boolean>>({});

  // Create / Edit Modal State
  const [isFormOpen, setIsFormOpen] = useState<boolean>(false);
  const [editingItem, setEditingItem] = useState<CobrancaItem | null>(null);
  const [debtorInput, setDebtorInput] = useState<string>('');
  const [descInput, setDescInput] = useState<string>('');
  const [principalStr, setPrincipalStr] = useState<string>('');
  const [installmentsInput, setInstallmentsInput] = useState<number>(1);
  const [hasInterestInput, setHasInterestInput] = useState<boolean>(false);
  const [interestRateInput, setInterestRateInput] = useState<number>(0);
  const [startDateInput, setStartDateInput] = useState<string>(todayIso);
  const [dueDateInput, setDueDateInput] = useState<string>(todayIso);
  const [monthKeyInput, setMonthKeyInput] = useState<string>(currentMonthKey);
  const [isSavingForm, setIsSavingForm] = useState<boolean>(false);

  // Payment Recording Modal State
  const [payingCobranca, setPayingCobranca] = useState<CobrancaItem | null>(null);
  const [paymentAmountStr, setPaymentAmountStr] = useState<string>('');
  const [paymentMonthKey, setPaymentMonthKey] = useState<string>(currentMonthKey);
  const [paymentDate, setPaymentDate] = useState<string>(todayIso);
  const [paymentNote, setPaymentNote] = useState<string>('');
  const [isSubmittingPayment, setIsSubmittingPayment] = useState<boolean>(false);

  // WhatsApp Billing Modal State
  const [whatsappCobranca, setWhatsappCobranca] = useState<CobrancaItem | null>(null);
  const [whatsappMode, setWhatsappMode] = useState<'parcela' | 'total' | 'custom'>('parcela');
  const [whatsappCustomAmountStr, setWhatsappCustomAmountStr] = useState<string>('');

  // Delete Confirmation Modal State
  const [deletingCobranca, setDeletingCobranca] = useState<CobrancaItem | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  const handleMaskMoney = (val: string): string => {
    const numeric = val.replace(/\D/g, '');
    if (!numeric) return '';
    return formatCurrency(parseFloat(numeric) / 100);
  };

  const parseMoney = (str: string): number => {
    if (!str) return 0;
    const clean = str.replace(/[^\d]/g, '');
    return parseFloat(clean) / 100 || 0;
  };

  const cobrancasAll = useMemo(
    () => (Array.isArray(settings?.cobrancas) ? settings.cobrancas.filter(Boolean) : []),
    [settings?.cobrancas]
  );

  // Helper to compute exact financials & overdue status for any CobrancaItem
  const getItemMetrics = (item: CobrancaItem) => {
    const totalTarget = Number(item.totalWithInterest ?? item.totalAmount ?? item.amount) || 0;
    const paymentsList = Array.isArray(item.payments) ? item.payments : [];
    const totalPaid =
      item.paidAmount !== undefined
        ? Number(item.paidAmount) || 0
        : paymentsList.reduce((s, p) => s + (Number(p?.amount) || 0), 0);
    const remaining =
      item.remainingAmount !== undefined
        ? Math.max(0, Number(item.remainingAmount) || 0)
        : Math.max(0, totalTarget - totalPaid);
    const isQuitado = item.status === 'pago' || remaining <= 0.01;
    const isOverdue = Boolean(!isQuitado && item.dueDate && item.dueDate < todayIso);
    const installments = Math.max(1, item.installmentsCount || 1);
    const installmentVal = item.installmentAmount || Math.round((totalTarget / installments) * 100) / 100;
    const progressPercent = totalTarget > 0 ? Math.min(100, Math.max(0, Math.round((totalPaid / totalTarget) * 100))) : 0;

    return {
      totalTarget,
      paymentsList,
      totalPaid,
      remaining,
      isQuitado,
      isOverdue,
      installments,
      installmentVal,
      progressPercent
    };
  };

  // KPI Metrics
  const kpis = useMemo(() => {
    let totalRemaining = 0;
    let openCount = 0;
    let overdueTotal = 0;
    let overdueCount = 0;
    let totalReceivedAllTime = 0;
    let totalContractedAllTime = 0;
    let receivedInMonth = 0;

    for (const item of cobrancasAll) {
      const m = getItemMetrics(item);
      totalContractedAllTime += m.totalTarget;
      totalReceivedAllTime += m.totalPaid;

      if (!m.isQuitado) {
        totalRemaining += m.remaining;
        openCount += 1;
        if (m.isOverdue) {
          overdueTotal += m.remaining;
          overdueCount += 1;
        }
      }

      if (m.paymentsList.length > 0) {
        receivedInMonth += m.paymentsList
          .filter(p => p?.monthKey === currentMonthKey)
          .reduce((acc, p) => acc + (Number(p?.amount) || 0), 0);
      } else if (
        m.isQuitado &&
        (item.paidMonthKey === currentMonthKey || (!item.paidMonthKey && item.monthKey === currentMonthKey))
      ) {
        receivedInMonth += Number(item.paidAmount ?? item.amount) || 0;
      }
    }

    const recoveryPct =
      totalContractedAllTime > 0
        ? Math.min(100, Math.round((totalReceivedAllTime / totalContractedAllTime) * 100))
        : 0;

    return {
      totalRemaining,
      openCount,
      overdueTotal,
      overdueCount,
      totalReceivedAllTime,
      receivedInMonth,
      recoveryPct
    };
  }, [cobrancasAll, currentMonthKey, todayIso]);

  // Filtered & sorted list
  const filteredCobrancas = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return cobrancasAll
      .filter(item => {
        const m = getItemMetrics(item);

        // Scope filter
        if (scopeFilter === 'current') {
          const hasMonthPayment = m.paymentsList.some(p => p?.monthKey === currentMonthKey);
          const isRefMonth = item.monthKey === currentMonthKey || item.paidMonthKey === currentMonthKey;
          if (!hasMonthPayment && !isRefMonth && m.isQuitado) return false;
          if (!hasMonthPayment && !isRefMonth && !m.isQuitado && item.monthKey > currentMonthKey) return false;
        }

        // Status filter
        if (statusFilter === 'pendente' && m.isQuitado) return false;
        if (statusFilter === 'vencidas' && !m.isOverdue) return false;
        if (statusFilter === 'pago' && !m.isQuitado) return false;

        // Search filter
        if (query) {
          const matchName = String(item.debtorName || '').toLowerCase().includes(query);
          const matchDesc = String(item.description || '').toLowerCase().includes(query);
          if (!matchName && !matchDesc) return false;
        }

        return true;
      })
      .sort((a, b) => {
        const ma = getItemMetrics(a);
        const mb = getItemMetrics(b);

        if (sortBy === 'highest') {
          return mb.remaining - ma.remaining || mb.totalTarget - ma.totalTarget;
        }
        if (sortBy === 'name') {
          return String(a.debtorName || '').localeCompare(String(b.debtorName || ''), 'pt-BR');
        }
        if (sortBy === 'due_date') {
          if (ma.isQuitado !== mb.isQuitado) return ma.isQuitado ? 1 : -1;
          return String(a.dueDate || '9999-12-31').localeCompare(String(b.dueDate || '9999-12-31'));
        }

        // Default 'priority': overdue first, then open/partial, then paid; within group by nearest due date
        const rank = (m: ReturnType<typeof getItemMetrics>) => (m.isOverdue ? 0 : !m.isQuitado ? 1 : 2);
        const ra = rank(ma);
        const rb = rank(mb);
        if (ra !== rb) return ra - rb;
        return String(a.dueDate || a.createdAt || '').localeCompare(String(b.dueDate || b.createdAt || ''));
      });
  }, [cobrancasAll, scopeFilter, statusFilter, sortBy, searchQuery, currentMonthKey, todayIso]);

  const toggleDebtorDetails = (cobId: string) => {
    setExpandedDebtors(prev => ({ ...prev, [cobId]: !prev[cobId] }));
  };

  const toggleHistory = (cobId: string) => {
    setExpandedHistories(prev => ({ ...prev, [cobId]: !prev[cobId] }));
  };

  // Open New / Edit Modal
  const openCreateModal = () => {
    setEditingItem(null);
    setDebtorInput('');
    setDescInput('');
    setPrincipalStr('');
    setInstallmentsInput(1);
    setHasInterestInput(false);
    setInterestRateInput(0);
    setStartDateInput(todayIso);
    setDueDateInput(todayIso);
    setMonthKeyInput(currentMonthKey);
    setIsFormOpen(true);
  };

  const openEditModal = (item: CobrancaItem) => {
    setEditingItem(item);
    const principal = Number(item.totalAmount ?? item.amount) || 0;
    const rate = Number(item.interestRatePercent) || 0;
    setDebtorInput(item.debtorName || '');
    setDescInput(item.description || '');
    setPrincipalStr(principal > 0 ? formatCurrency(principal) : '');
    setInstallmentsInput(Math.max(1, item.installmentsCount || 1));
    setHasInterestInput(rate > 0);
    setInterestRateInput(rate);
    setStartDateInput(item.startDate || todayIso);
    setDueDateInput(item.dueDate || todayIso);
    setMonthKeyInput(item.monthKey || currentMonthKey);
    setIsFormOpen(true);
  };

  const handleDueDateChange = (dateVal: string) => {
    setDueDateInput(dateVal);
    if (dateVal && !editingItem) {
      const [y, m] = dateVal.split('-');
      if (y && m) setMonthKeyInput(`${y}-${m}`);
    }
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!debtorInput.trim()) {
      showToast('Informe o nome da pessoa que deve.', 'warning');
      return;
    }
    const principal = parseMoney(principalStr);
    if (principal <= 0) {
      showToast('Informe o valor principal da cobrança.', 'warning');
      return;
    }

    const installments = Math.max(1, installmentsInput || 1);
    const interest = hasInterestInput ? Math.max(0, interestRateInput || 0) : 0;
    const withInterest = interest > 0 ? Math.round(principal * (1 + interest / 100) * 100) / 100 : principal;
    const perInstallment = Math.round((withInterest / installments) * 100) / 100;
    const assignedMonth = monthKeyInput || (dueDateInput ? dueDateInput.substring(0, 7) : currentMonthKey);

    setIsSavingForm(true);
    try {
      if (editingItem) {
        await onEditCobranca(editingItem.id, {
          debtorName: debtorInput.trim(),
          description: descInput.trim() || undefined,
          totalAmount: principal,
          installmentsCount: installments,
          interestRatePercent: interest,
          startDate: startDateInput || undefined,
          dueDate: dueDateInput || undefined,
          monthKey: assignedMonth
        });
      } else {
        await onAddCobranca({
          debtorName: debtorInput.trim(),
          description: descInput.trim() || undefined,
          amount: withInterest,
          totalAmount: principal,
          installmentsCount: installments,
          interestRatePercent: interest,
          totalWithInterest: withInterest,
          installmentAmount: perInstallment,
          remainingAmount: withInterest,
          paidAmount: 0,
          payments: [],
          startDate: startDateInput || todayIso,
          dueDate: dueDateInput || undefined,
          monthKey: assignedMonth,
          status: 'pendente'
        });
      }
      setIsFormOpen(false);
    } finally {
      setIsSavingForm(false);
    }
  };

  // Payment Modal helpers
  const handleOpenPayModal = (item: CobrancaItem) => {
    const m = getItemMetrics(item);
    const suggested = m.installmentVal > 0 ? Math.min(m.installmentVal, m.remaining) : m.remaining;
    setPayingCobranca(item);
    setPaymentAmountStr(formatCurrency(suggested > 0 ? suggested : m.remaining));
    setPaymentMonthKey(currentMonthKey);
    setPaymentDate(todayIso);
    const nextNum = m.paymentsList.length + 1;
    setPaymentNote(`Parcela ${nextNum}${item.installmentsCount ? ` de ${item.installmentsCount}` : ''}`);
  };

  const handleConfirmPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingCobranca) return;
    const amt = parseMoney(paymentAmountStr);
    if (amt <= 0) {
      showToast('Informe o valor recebido nesta parcela.', 'warning');
      return;
    }
    if (!paymentMonthKey) {
      showToast('Informe o mês de competência para somar na renda.', 'warning');
      return;
    }

    setIsSubmittingPayment(true);
    try {
      await onRegisterCobrancaPayment(payingCobranca.id, {
        amount: amt,
        monthKey: paymentMonthKey,
        date: paymentDate || todayIso,
        note: paymentNote.trim() || undefined
      });
      setPayingCobranca(null);
    } finally {
      setIsSubmittingPayment(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingCobranca) return;
    setIsDeleting(true);
    try {
      await onDeleteCobranca(deletingCobranca.id);
      setDeletingCobranca(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const openWhatsappModal = (item: CobrancaItem) => {
    const m = getItemMetrics(item);
    const defaultParcel = Math.min(m.installmentVal, m.remaining);
    setWhatsappCobranca(item);
    setWhatsappMode(m.installments > 1 ? 'parcela' : 'total');
    setWhatsappCustomAmountStr(formatCurrency(defaultParcel > 0 ? defaultParcel : m.remaining));
  };

  const generateWhatsappMessage = (
    item: CobrancaItem,
    mode: 'parcela' | 'total' | 'custom',
    customAmount: number
  ): string => {
    const m = getItemMetrics(item);
    const parcelValue = Math.min(m.installmentVal, m.remaining);
    const nextInstallmentNumber = Math.min(m.installments, m.paymentsList.length + 1);
    const descPart = item.description ? ` referente a ${item.description}` : '';
    const duePart = item.dueDate ? `\nVencimento previsto: ${item.dueDate.split('-').reverse().join('/')}.` : '';
    const monthLabel = formatMonthKey(currentMonthKey);

    if (mode === 'parcela') {
      const parcelTag =
        m.installments > 1 ? `parcela ${nextInstallmentNumber}/${m.installments} (${monthLabel})` : `cobrança de ${monthLabel}`;
      return (
        `Olá, ${item.debtorName}! Tudo bem?\n\n` +
        `Passando com cordialidade para lembrar sobre a ${parcelTag}${descPart}, no valor de ${formatCurrency(parcelValue)}.` +
        `${duePart}\n\n` +
        `Assim que o pagamento for realizado, por gentileza me avise para que eu possa registrar a baixa por aqui. Muito obrigado pela atenção!`
      );
    }

    if (mode === 'total') {
      return (
        `Olá, ${item.debtorName}! Tudo bem?\n\n` +
        `Passando com cordialidade para alinharmos sobre o valor total em aberto${descPart}, atualmente em ${formatCurrency(m.remaining)}.` +
        `${duePart}\n\n` +
        `Caso já tenha efetuado o pagamento ou precise combinar a melhor forma, fico à disposição. Muito obrigado pela atenção!`
      );
    }

    const validCustom = Math.max(0, customAmount);
    return (
      `Olá, ${item.debtorName}! Tudo bem?\n\n` +
      `Passando com cordialidade para lembrar sobre o pagamento${descPart}, no valor combinado de ${formatCurrency(validCustom)}.` +
      `\nSaldo total em aberto: ${formatCurrency(m.remaining)}.` +
      `${duePart}\n\n` +
      `Assim que realizar o pagamento, por gentileza me avise para que eu dê baixa por aqui. Muito obrigado pela atenção!`
    );
  };

  if (!isOpen) return null;

  return (
    <div
      className={`fixed inset-0 z-[55] flex flex-col overflow-hidden transition-colors ${
        isLight ? 'bg-[#f4f7fa] text-slate-900' : 'bg-[#070a13] text-slate-100'
      }`}
    >
      {/* Top Full-Screen Bar */}
      <header
        className={`shrink-0 border-b backdrop-blur-xl px-4 sm:px-6 lg:px-8 py-3 ${
          isLight ? 'bg-white/95 border-slate-200' : 'bg-[#0b101d]/95 border-white/10'
        }`}
      >
        <div className="max-w-7xl mx-auto">
          {/* Primary Header Row: Back Button + Title on Left | Month Filter (md+) & Nova Cobrança CTA on Right */}
          <div className="flex items-center justify-between gap-2.5 sm:gap-4">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
              <button
                type="button"
                onClick={onClose}
                aria-label="Voltar"
                title="Voltar"
                className={`h-10 w-10 sm:w-auto sm:px-3.5 rounded-xl flex items-center justify-center gap-1.5 text-xs font-bold border transition-colors cursor-pointer shrink-0 ${
                  isLight
                    ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
                    : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-200'
                }`}
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline whitespace-nowrap">Voltar</span>
              </button>

              <div className={`hidden sm:block h-5 w-px shrink-0 ${isLight ? 'bg-slate-200' : 'bg-white/10'}`} />

              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500 shrink-0">
                  <HandCoins className="w-4.5 h-4.5" />
                </div>
                <h1 className="font-display font-extrabold text-sm sm:text-lg tracking-tight truncate">
                  Cobranças &amp; Valores a Receber
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {/* Desktop Month Switcher */}
              <div
                className={`hidden md:flex items-center gap-1 h-10 px-1.5 rounded-xl border ${
                  isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900/90 border-white/10'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onChangeMonth(-1)}
                  className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
                    isLight ? 'hover:bg-white text-slate-600' : 'hover:bg-white/10 text-slate-300'
                  }`}
                  aria-label="Mês anterior"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-2 text-xs font-bold capitalize min-w-[120px] text-center inline-flex items-center justify-center gap-1.5 whitespace-nowrap">
                  <Calendar className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span>{formatMonthKey(currentMonthKey)}</span>
                </span>
                <button
                  type="button"
                  onClick={() => onChangeMonth(1)}
                  className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
                    isLight ? 'hover:bg-white text-slate-600' : 'hover:bg-white/10 text-slate-300'
                  }`}
                  aria-label="Próximo mês"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={openCreateModal}
                className="h-10 bg-amber-600 hover:bg-amber-500 text-white font-bold px-3.5 sm:px-4 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-sm transition-all active:scale-[0.98] whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>Nova Cobrança</span>
              </button>
            </div>
          </div>

          {/* Mobile Month Filter Bar (clean dedicated sub-row on < md so header never wraps awkwardly) */}
          <div
            className={`md:hidden mt-2.5 pt-2.5 border-t flex items-center justify-between gap-2 ${
              isLight ? 'border-slate-200/80' : 'border-white/10'
            }`}
          >
            <span className={`text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
              <Calendar className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>Mês de referência</span>
            </span>

            <div
              className={`flex items-center gap-1 h-9 px-1 rounded-xl border ${
                isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-white/10'
              }`}
            >
              <button
                type="button"
                onClick={() => onChangeMonth(-1)}
                className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
                  isLight ? 'hover:bg-white text-slate-600' : 'hover:bg-white/10 text-slate-300'
                }`}
                aria-label="Mês anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2 text-xs font-bold capitalize min-w-[116px] text-center whitespace-nowrap">
                {formatMonthKey(currentMonthKey)}
              </span>
              <button
                type="button"
                onClick={() => onChangeMonth(1)}
                className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
                  isLight ? 'hover:bg-white text-slate-600' : 'hover:bg-white/10 text-slate-300'
                }`}
                aria-label="Próximo mês"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Scrollable Workspace */}
      <main className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
        <div className="max-w-7xl mx-auto space-y-5">
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div
              className={`p-4 rounded-2xl border ${
                isLight ? 'bg-white border-slate-200 shadow-xs' : 'bg-[#0d1323] border-white/10'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-amber-500">
                <span>Saldo a Receber</span>
                <Clock className="w-3.5 h-3.5" />
              </div>
              <div className="text-xl sm:text-2xl font-black font-mono tabular-nums text-amber-400 mt-1.5">
                {formatCurrency(kpis.totalRemaining)}
              </div>
              <div className={`text-[11px] mt-1 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                {kpis.openCount} {kpis.openCount === 1 ? 'cobrança em aberto' : 'cobranças em aberto'}
              </div>
            </div>

            <div
              className={`p-4 rounded-2xl border ${
                isLight ? 'bg-white border-slate-200 shadow-xs' : 'bg-[#0d1323] border-white/10'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-emerald-500">
                <span className="truncate">Recebido em {formatMonthKey(currentMonthKey)}</span>
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              </div>
              <div className="text-xl sm:text-2xl font-black font-mono tabular-nums text-emerald-400 mt-1.5">
                +{formatCurrency(kpis.receivedInMonth)}
              </div>
              <div className="text-[11px] text-emerald-500/80 mt-1 font-medium">
                Somado na renda deste mês
              </div>
            </div>

            <div
              className={`p-4 rounded-2xl border ${
                isLight ? 'bg-white border-slate-200 shadow-xs' : 'bg-[#0d1323] border-white/10'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-indigo-400">
                <span>Total Já Quitado</span>
                <Coins className="w-3.5 h-3.5" />
              </div>
              <div className="text-xl sm:text-2xl font-black font-mono tabular-nums text-indigo-400 mt-1.5">
                {formatCurrency(kpis.totalReceivedAllTime)}
              </div>
              <div className={`text-[11px] mt-1 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                {kpis.recoveryPct}% do total cadastrado recuperado
              </div>
            </div>

            <div
              className={`p-4 rounded-2xl border ${
                kpis.overdueCount > 0
                  ? isLight
                    ? 'bg-rose-50/80 border-rose-200 shadow-xs'
                    : 'bg-rose-950/20 border-rose-500/25'
                  : isLight
                  ? 'bg-white border-slate-200 shadow-xs'
                  : 'bg-[#0d1323] border-white/10'
              }`}
            >
              <div
                className={`flex items-center justify-between text-[10px] font-black uppercase tracking-wider ${
                  kpis.overdueCount > 0 ? 'text-rose-500' : isLight ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                <span>Vencidas / Atenção</span>
                <AlertTriangle className="w-3.5 h-3.5" />
              </div>
              <div
                className={`text-xl sm:text-2xl font-black font-mono tabular-nums mt-1.5 ${
                  kpis.overdueCount > 0 ? 'text-rose-500' : isLight ? 'text-slate-700' : 'text-slate-300'
                }`}
              >
                {formatCurrency(kpis.overdueTotal)}
              </div>
              <div className={`text-[11px] mt-1 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                {kpis.overdueCount === 0
                  ? 'Nenhuma parcela vencida'
                  : `${kpis.overdueCount} ${kpis.overdueCount === 1 ? 'cobrança vencida' : 'cobranças vencidas'}`}
              </div>
            </div>
          </div>

          {/* Filter, Scope, Sort & Search Toolbar */}
          <div
            className={`p-3 sm:p-3.5 rounded-2xl border flex flex-col xl:flex-row xl:items-center justify-between gap-3 ${
              isLight ? 'bg-white border-slate-200 shadow-xs' : 'bg-[#0d1323] border-white/10'
            }`}
          >
            {/* Left: Period Scope & Status Filters */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 min-w-0">
              {/* Period Scope */}
              <div
                className={`p-1 rounded-xl inline-flex items-center gap-1 self-start shrink-0 ${
                  isLight ? 'bg-slate-100' : 'bg-slate-950/80'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setScopeFilter('all')}
                  className={`h-8 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    scopeFilter === 'all'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : isLight
                      ? 'text-slate-600 hover:text-slate-900'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Todas ({cobrancasAll.length})
                </button>
                <button
                  type="button"
                  onClick={() => setScopeFilter('current')}
                  className={`h-8 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    scopeFilter === 'current'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : isLight
                      ? 'text-slate-600 hover:text-slate-900'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Mês Atual
                </button>
              </div>

              <div className={`hidden sm:block h-5 w-px shrink-0 ${isLight ? 'bg-slate-200' : 'bg-white/10'}`} />

              {/* Status Tabs (Single crisp scrollable row on mobile) */}
              <div
                className={`p-1 rounded-xl flex items-center gap-1 overflow-x-auto no-scrollbar ${
                  isLight ? 'bg-slate-100' : 'bg-slate-950/80'
                }`}
              >
                {(
                  [
                    { id: 'all', label: 'Todos' },
                    { id: 'pendente', label: 'Em Aberto' },
                    { id: 'vencidas', label: `Vencidas${kpis.overdueCount > 0 ? ` (${kpis.overdueCount})` : ''}` },
                    { id: 'pago', label: 'Quitadas' }
                  ] as const
                ).map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`h-8 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      statusFilter === tab.id
                        ? tab.id === 'vencidas'
                          ? 'bg-rose-600 text-white shadow-xs'
                          : tab.id === 'pago'
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-indigo-600 text-white shadow-xs'
                        : isLight
                        ? 'text-slate-600 hover:text-slate-900'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Right: Search & Sort */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
              <div className="relative flex-1 sm:w-56 lg:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar por pessoa ou motivo..."
                  className={`w-full h-9 text-xs pl-8 pr-8 rounded-xl border focus:outline-none ${
                    isLight
                      ? 'bg-slate-50 border-slate-200 text-slate-900 focus:border-amber-500'
                      : 'bg-slate-950 border-white/10 text-white focus:border-amber-500'
                  }`}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                    aria-label="Limpar busca"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="relative flex items-center shrink-0">
                <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  aria-label="Ordenar cobranças"
                  className={`w-full sm:w-auto h-9 text-xs font-bold pl-8 pr-3 rounded-xl border focus:outline-none cursor-pointer ${
                    isLight
                      ? 'bg-slate-50 border-slate-200 text-slate-800'
                      : 'bg-slate-950 border-white/10 text-slate-200'
                  }`}
                >
                  <option value="priority">Ordenar: Prioridade</option>
                  <option value="highest">Ordenar: Maior Saldo</option>
                  <option value="due_date">Ordenar: Vencimento</option>
                  <option value="name">Ordenar: Nome (A–Z)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Cobranças Cards Grid */}
          {filteredCobrancas.length === 0 ? (
            <div
              className={`p-10 sm:p-14 rounded-3xl border text-center space-y-3 ${
                isLight ? 'bg-white border-slate-200' : 'bg-[#0d1323] border-white/10'
              }`}
            >
              <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center mx-auto">
                <Users className="w-6 h-6" />
              </div>
              <div className="font-display font-bold text-base">
                {cobrancasAll.length === 0
                  ? 'Nenhuma cobrança cadastrada ainda'
                  : 'Nenhuma cobrança encontrada com este filtro'}
              </div>
              <p className={`text-xs max-w-md mx-auto ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                {cobrancasAll.length === 0
                  ? 'Cadastre empréstimos, vendas parceladas ou valores a receber de terceiros. Cada parcela recebida entra automaticamente na sua renda do mês.'
                  : 'Ajuste os filtros de status, período ou busca para visualizar outras cobranças.'}
              </p>
              <div className="pt-2 flex justify-center gap-2">
                {cobrancasAll.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setScopeFilter('all');
                      setStatusFilter('all');
                      setSearchQuery('');
                    }}
                    className={`px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                      isLight
                        ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
                        : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-300'
                    }`}
                  >
                    Limpar Filtros
                  </button>
                )}
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="bg-amber-600 hover:bg-amber-700 text-white font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-md"
                >
                  <Plus className="w-4 h-4" />
                  <span>Nova Cobrança</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3 pb-8">
              {filteredCobrancas.map(item => {
                const m = getItemMetrics(item);
                const paymentsCount = m.paymentsList.length;

                const paidInCurrentMonth =
                  m.paymentsList
                    .filter(p => p.monthKey === currentMonthKey)
                    .reduce((s, p) => s + (p.amount || 0), 0) +
                  (!m.paymentsList.length &&
                  m.isQuitado &&
                  (item.paidMonthKey === currentMonthKey || item.monthKey === currentMonthKey)
                    ? Number(item.paidAmount || item.amount) || 0
                    : 0);

                const isDetailsOpen = !!expandedDebtors[item.id];
                const isHistoryOpen = !!expandedHistories[item.id];
                const isPaidInMonth = paidInCurrentMonth > 0;

                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl border transition-colors overflow-hidden ${
                      m.isQuitado
                        ? isLight
                          ? 'bg-emerald-50/40 border-emerald-200'
                          : 'bg-[#0b171b] border-emerald-500/25'
                        : m.isOverdue
                        ? isLight
                          ? 'bg-white border-rose-300 shadow-xs'
                          : 'bg-[#12101c] border-rose-500/35'
                        : isLight
                        ? 'bg-white border-slate-200 shadow-xs'
                        : 'bg-[#0d1323] border-white/10'
                    }`}
                  >
                    {/* Compact Summary Row (Click to Expand All Details) */}
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => toggleDebtorDetails(item.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          toggleDebtorDetails(item.id);
                        }
                      }}
                      className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer transition-colors ${
                        isLight ? 'hover:bg-slate-50/80' : 'hover:bg-white/[0.02]'
                      }`}
                    >
                      {/* Left: Avatar + Name + Payment Status */}
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-2xl flex items-center justify-center font-black text-sm shrink-0 border ${
                            m.isQuitado
                              ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                              : m.isOverdue
                              ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                              : isPaidInMonth
                              ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                              : 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                          }`}
                        >
                          {item.debtorName.charAt(0).toUpperCase()}
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-bold text-sm sm:text-base leading-tight truncate">
                              {item.debtorName}
                            </h3>

                            {m.isQuitado ? (
                              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-400 inline-flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3" /> Quitado
                              </span>
                            ) : isPaidInMonth ? (
                              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-400 inline-flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3" /> Pago no mês
                              </span>
                            ) : m.isOverdue ? (
                              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-400 inline-flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" /> Vencida
                              </span>
                            ) : (
                              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-400 inline-flex items-center gap-1">
                                <Clock className="w-3 h-3" /> Não pago
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Right: Valor Devido + Valor Pago no Mês + Quick WhatsApp + Expand Chevron */}
                      <div className="flex items-center justify-between sm:justify-end gap-4 sm:gap-5 shrink-0 pl-13 sm:pl-0">
                        <div className="flex items-center gap-4 sm:gap-6">
                          <div>
                            <div className="text-[9.5px] uppercase font-bold text-slate-500">Valor Devido</div>
                            <div
                              className={`text-xs sm:text-sm font-black font-mono tabular-nums ${
                                m.isQuitado ? 'text-slate-400 line-through' : 'text-amber-400'
                              }`}
                            >
                              {formatCurrency(m.isQuitado ? m.totalTarget : m.remaining)}
                            </div>
                          </div>

                          <div>
                            <div className="text-[9.5px] uppercase font-bold text-slate-500">Pago no Mês</div>
                            <div
                              className={`text-xs sm:text-sm font-black font-mono tabular-nums ${
                                isPaidInMonth ? 'text-emerald-400' : isLight ? 'text-slate-400' : 'text-slate-500'
                              }`}
                            >
                              {formatCurrency(paidInCurrentMonth)}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {!m.isQuitado && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openWhatsappModal(item);
                              }}
                              className="h-8 px-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/25 flex items-center gap-1.5 text-[11px] font-bold cursor-pointer transition-colors"
                              title="Cobrar via WhatsApp"
                              aria-label="Cobrar via WhatsApp"
                            >
                              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                              <span className="hidden sm:inline">Cobrar</span>
                            </button>
                          )}

                          <div
                            className={`w-8 h-8 rounded-xl flex items-center justify-center transition-colors ${
                              isLight ? 'bg-slate-100 text-slate-500' : 'bg-white/5 text-slate-400'
                            }`}
                          >
                            {isDetailsOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Expanded Details Panel (Visible ONLY when user clicks the debtor) */}
                    {isDetailsOpen && (
                      <div
                        className={`px-4 pb-4 pt-3 border-t space-y-3.5 ${
                          isLight ? 'border-slate-200 bg-slate-50/60' : 'border-white/5 bg-slate-950/30'
                        }`}
                      >
                        {/* Description, Dates & Toolbar */}
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="space-y-1.5 min-w-0">
                            {item.description && (
                              <p className={`text-xs font-medium ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                                {item.description}
                              </p>
                            )}

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                              {item.startDate && (
                                <span className="inline-flex items-center gap-1 font-mono">
                                  <Calendar className="w-3 h-3" />
                                  Início: {item.startDate.split('-').reverse().join('/')}
                                </span>
                              )}
                              {item.dueDate && (
                                <span
                                  className={`inline-flex items-center gap-1 font-mono font-bold ${
                                    m.isOverdue ? 'text-rose-500' : 'text-amber-500'
                                  }`}
                                >
                                  <Clock className="w-3 h-3" />
                                  Venc.: {item.dueDate.split('-').reverse().join('/')}
                                </span>
                              )}
                              {item.monthKey && (
                                <span className="inline-flex items-center gap-1 font-semibold text-sky-400">
                                  Comp.: {formatMonthKey(item.monthKey)}
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1 font-mono">
                                <Layers className="w-3 h-3" />
                                {m.installments}x de {formatCurrency(m.installmentVal)}
                              </span>
                              {item.interestRatePercent && item.interestRatePercent > 0 ? (
                                <span className="inline-flex items-center gap-0.5 text-indigo-400 font-bold">
                                  <Percent className="w-3 h-3" />+{item.interestRatePercent}% juros
                                </span>
                              ) : null}
                            </div>
                          </div>

                          {/* Edit / Delete quick tools */}
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              className={`px-2.5 h-8 rounded-xl flex items-center gap-1.5 text-[11px] font-bold cursor-pointer transition-colors border ${
                                isLight
                                  ? 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
                                  : 'bg-white/5 hover:bg-white/10 text-slate-300 border-white/10'
                              }`}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Editar</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setDeletingCobranca(item)}
                              className="px-2.5 h-8 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 flex items-center gap-1.5 text-[11px] font-bold cursor-pointer transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Excluir</span>
                            </button>
                          </div>
                        </div>

                        {/* Financial Progress Box */}
                        <div
                          className={`p-3.5 rounded-xl border space-y-2.5 ${
                            isLight ? 'bg-white border-slate-200' : 'bg-slate-950/60 border-white/5'
                          }`}
                        >
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span className={isLight ? 'text-slate-600' : 'text-slate-400'}>
                              Progresso: <strong className="text-emerald-400 font-mono">{m.progressPercent}%</strong>
                            </span>
                            <span className="text-[11px] text-slate-400 font-mono">
                              {paymentsCount} de {m.installments} {m.installments === 1 ? 'parcela' : 'parcelas'}
                            </span>
                          </div>

                          <div className={`w-full h-2 rounded-full overflow-hidden ${isLight ? 'bg-slate-200' : 'bg-slate-800'}`}>
                            <div
                              className={`h-full transition-all duration-500 ${
                                m.isQuitado ? 'bg-emerald-500' : m.isOverdue ? 'bg-rose-500' : 'bg-amber-500'
                              }`}
                              style={{ width: `${m.progressPercent}%` }}
                            />
                          </div>

                          <div className="grid grid-cols-3 gap-2 pt-0.5">
                            <div>
                              <div className="text-[9.5px] uppercase font-bold text-slate-500">Total Devido</div>
                              <div className="text-xs sm:text-sm font-black font-mono tabular-nums mt-0.5">
                                {formatCurrency(m.totalTarget)}
                              </div>
                            </div>
                            <div>
                              <div className="text-[9.5px] uppercase font-bold text-emerald-500">Já Recebido</div>
                              <div className="text-xs sm:text-sm font-black font-mono tabular-nums text-emerald-400 mt-0.5">
                                {formatCurrency(m.totalPaid)}
                              </div>
                            </div>
                            <div>
                              <div className="text-[9.5px] uppercase font-bold text-amber-500">Restante</div>
                              <div className="text-xs sm:text-sm font-black font-mono tabular-nums text-amber-400 mt-0.5">
                                {formatCurrency(m.remaining)}
                              </div>
                            </div>
                          </div>

                          {paidInCurrentMonth > 0 && (
                            <div className="pt-2 border-t border-white/5 flex items-center gap-1.5 text-[11px] font-bold text-emerald-400">
                              <Sparkles className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                +{formatCurrency(paidInCurrentMonth)} recebido em {formatMonthKey(currentMonthKey)} (somado à renda)
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Primary Action Row */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            {!m.isQuitado ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleOpenPayModal(item)}
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                                >
                                  <Check className="w-4 h-4" />
                                  <span>Pagar Parcela ({formatCurrency(Math.min(m.installmentVal, m.remaining))})</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => onToggleCobrancaStatus(item.id, currentMonthKey)}
                                  className={`px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer border ${
                                    isLight
                                      ? 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                                      : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-white/10'
                                  }`}
                                >
                                  Quitar Total
                                </button>

                                <button
                                  type="button"
                                  onClick={() => openWhatsappModal(item)}
                                  className="px-3 py-2 rounded-xl text-xs font-bold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5 cursor-pointer transition-colors"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                  <span>Cobrar no WhatsApp</span>
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onToggleCobrancaStatus(item.id)}
                                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer border ${
                                  isLight
                                    ? 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-white/10'
                                }`}
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Reabrir Cobrança</span>
                              </button>
                            )}
                          </div>

                          {m.paymentsList.length > 0 && (
                            <button
                              type="button"
                              onClick={() => toggleHistory(item.id)}
                              className={`text-[11px] font-bold flex items-center gap-1 cursor-pointer py-1.5 px-2.5 rounded-xl transition-colors ${
                                isLight ? 'hover:bg-slate-200/70 text-slate-600' : 'hover:bg-white/5 text-slate-400'
                              }`}
                            >
                              <History className="w-3.5 h-3.5" />
                              <span>Histórico ({m.paymentsList.length})</span>
                              {isHistoryOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                            </button>
                          )}
                        </div>

                        {/* Expandable Payment History */}
                        {isHistoryOpen && m.paymentsList.length > 0 && (
                          <div className="space-y-1.5 pt-2 border-t border-white/5">
                            {m.paymentsList.map((p, idx) => (
                              <div
                                key={p.id}
                                className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                                  isLight ? 'bg-white border-slate-200' : 'bg-slate-950/70 border-white/5'
                                }`}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-[10px] font-bold shrink-0">
                                    ✓
                                  </div>
                                  <div className="min-w-0">
                                    <div className="font-bold text-[11px] truncate">
                                      {p.note || `Parcela ${p.installmentNumber || idx + 1}`}
                                    </div>
                                    <div className="text-[10px] text-slate-500 flex items-center gap-2">
                                      <span>{p.date ? p.date.split('-').reverse().join('/') : '-'}</span>
                                      <span className="text-emerald-400 font-semibold">
                                        Renda de {formatMonthKey(p.monthKey)}
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  <span className="font-mono font-bold text-emerald-400 text-xs">
                                    +{formatCurrency(p.amount)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => onDeleteCobrancaPayment(item.id, p.id)}
                                    className="w-6 h-6 rounded-md hover:bg-rose-500/20 text-rose-500 flex items-center justify-center cursor-pointer transition-colors"
                                    title="Desfazer pagamento"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* Modal: Create / Edit Cobrança */}
      <AnimatePresence>
        {isFormOpen && (() => {
          const formPrincipal = parseMoney(principalStr);
          const formInstallments = Math.max(1, installmentsInput || 1);
          const formInterestPercent = hasInterestInput ? Math.max(0, interestRateInput || 0) : 0;
          const formInterestAmount = formPrincipal * (formInterestPercent / 100);
          const formTotalWithInterest = formPrincipal + formInterestAmount;
          const formInstallmentVal = formTotalWithInterest / formInstallments;

          return (
            <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 overflow-y-auto">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => !isSavingForm && setIsFormOpen(false)}
                className="fixed inset-0 bg-slate-950/80 backdrop-blur-md"
              />

              <motion.div
                initial={{ scale: 0.95, y: 15 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.95, y: 15 }}
                className={`w-full max-w-lg rounded-3xl p-6 shadow-2xl relative z-10 max-h-[92vh] flex flex-col space-y-4 border ${
                  isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-slate-900 border-white/10 text-white'
                }`}
              >
                <div className="flex items-center justify-between pb-3 border-b border-white/5">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold">
                      <UserCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-display font-extrabold text-base leading-tight">
                        {editingItem ? 'Editar Cobrança' : 'Nova Cobrança Parcelada'}
                      </h3>
                      <p className={`text-xs ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                        {editingItem
                          ? 'Atualize os dados ou prazos desta cobrança'
                          : 'Cadastre valores a receber, parcelas e juros'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => !isSavingForm && setIsFormOpen(false)}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form onSubmit={handleSubmitForm} className="space-y-4 overflow-y-auto pr-1 flex-1">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <div className="sm:col-span-12">
                      <label className={`block text-[10px] font-bold uppercase tracking-wider mb-1 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                        Nome da Pessoa que Deve *
                      </label>
                      <input
                        type="text"
                        value={debtorInput}
                        onChange={(e) => setDebtorInput(e.target.value)}
                        placeholder="Ex: Carlos Oliveira, Juliana..."
                        className={`w-full text-xs px-3.5 py-2.5 rounded-xl border focus:outline-none ${
                          isLight
                            ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500 focus:bg-white'
                            : 'bg-slate-950 border-white/10 text-white focus:border-amber-500'
                        }`}
                        required
                        autoFocus
                      />
                    </div>

                    <div className="sm:col-span-12">
                      <label className={`block text-[10px] font-bold uppercase tracking-wider mb-1 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                        Motivo / Descrição
                      </label>
                      <input
                        type="text"
                        value={descInput}
                        onChange={(e) => setDescInput(e.target.value)}
                        placeholder="Ex: Venda de celular, Empréstimo, Serviço prestado..."
                        className={`w-full text-xs px-3.5 py-2.5 rounded-xl border focus:outline-none ${
                          isLight
                            ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500 focus:bg-white'
                            : 'bg-slate-950 border-white/10 text-white focus:border-amber-500'
                        }`}
                      />
                    </div>

                    <div className="sm:col-span-6">
                      <label className={`block text-[10px] font-bold uppercase tracking-wider mb-1 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                        Total Devido (Principal) *
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={principalStr}
                        onChange={(e) => setPrincipalStr(handleMaskMoney(e.target.value))}
                        placeholder="Ex: R$ 2.500,00"
                        className={`w-full text-sm font-mono font-black px-3.5 py-2.5 rounded-xl border focus:outline-none ${
                          isLight
                            ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500 focus:bg-white'
                            : 'bg-slate-950 border-white/10 text-amber-400 focus:border-amber-500'
                        }`}
                        required
                      />
                    </div>

                    <div className="sm:col-span-6">
                      <label className={`block text-[10px] font-bold uppercase tracking-wider mb-1 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                        Quantidade de Parcelas *
                      </label>
                      <div className="space-y-1.5">
                        <input
                          type="number"
                          min="1"
                          max="72"
                          value={installmentsInput}
                          onChange={(e) => setInstallmentsInput(Math.max(1, parseInt(e.target.value, 10) || 1))}
                          className={`w-full text-xs font-mono font-bold px-3 py-2.5 rounded-xl border focus:outline-none text-center ${
                            isLight
                              ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500 focus:bg-white'
                              : 'bg-slate-950 border-white/10 text-white focus:border-amber-500'
                          }`}
                          required
                        />
                        <div className="flex flex-wrap gap-1">
                          {[1, 2, 3, 5, 10, 12].map(n => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => setInstallmentsInput(n)}
                              className={`px-2 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer transition-colors border ${
                                installmentsInput === n
                                  ? 'bg-amber-600 text-white border-amber-600'
                                  : isLight
                                  ? 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                                  : 'bg-slate-950 text-slate-300 border-white/10 hover:bg-slate-800'
                              }`}
                            >
                              {n === 1 ? '1x (À vista)' : `${n}x`}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="sm:col-span-12">
                      <div
                        className={`p-3 rounded-2xl border space-y-2 ${
                          isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-white/5'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <label className={`text-[10px] font-bold uppercase tracking-wider ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                            Cobrança de Juros
                          </label>
                          <label className="flex items-center gap-1.5 cursor-pointer text-xs font-bold text-amber-500">
                            <input
                              type="checkbox"
                              checked={hasInterestInput}
                              onChange={(e) => setHasInterestInput(e.target.checked)}
                              className="rounded border-slate-300 text-amber-600 focus:ring-amber-500 w-4 h-4 cursor-pointer"
                            />
                            <span>{hasInterestInput ? 'Cobrar Juros (%)' : 'Sem Juros (0%)'}</span>
                          </label>
                        </div>

                        {hasInterestInput && (
                          <div className="relative">
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              max="100"
                              value={interestRateInput || ''}
                              onChange={(e) => setInterestRateInput(parseFloat(e.target.value) || 0)}
                              placeholder="Ex: 10 (taxa percentual total de juros)"
                              className={`w-full text-xs font-mono font-bold pl-3 pr-8 py-2 rounded-xl border focus:outline-none ${
                                isLight
                                  ? 'bg-white border-slate-300 text-slate-900 focus:border-amber-500'
                                  : 'bg-slate-900 border-white/10 text-white focus:border-amber-500'
                              }`}
                            />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">%</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Dates */}
                    <div className="sm:col-span-4">
                      <label className={`block text-[10px] font-bold uppercase tracking-wider mb-1 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                        Data de Início
                      </label>
                      <input
                        type="date"
                        value={startDateInput}
                        onChange={(e) => setStartDateInput(e.target.value)}
                        style={{ colorScheme: isLight ? 'light' : 'dark' }}
                        className={`w-full text-xs font-bold px-3 py-2 rounded-xl border focus:outline-none cursor-pointer ${
                          isLight
                            ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500'
                            : 'bg-slate-950 border-white/10 text-white focus:border-amber-500'
                        }`}
                      />
                    </div>

                    <div className="sm:col-span-4">
                      <label className={`block text-[10px] font-bold uppercase tracking-wider mb-1 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                        1º Vencimento *
                      </label>
                      <input
                        type="date"
                        value={dueDateInput}
                        onChange={(e) => handleDueDateChange(e.target.value)}
                        style={{ colorScheme: isLight ? 'light' : 'dark' }}
                        className={`w-full text-xs font-bold px-3 py-2 rounded-xl border focus:outline-none cursor-pointer ${
                          isLight
                            ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500'
                            : 'bg-slate-950 border-white/10 text-white focus:border-amber-500'
                        }`}
                        required
                      />
                    </div>

                    <div className="sm:col-span-4">
                      <label className={`block text-[10px] font-bold uppercase tracking-wider mb-1 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                        Competência *
                      </label>
                      <input
                        type="month"
                        value={monthKeyInput}
                        onChange={(e) => setMonthKeyInput(e.target.value)}
                        style={{ colorScheme: isLight ? 'light' : 'dark' }}
                        className={`w-full text-xs font-bold px-3 py-2 rounded-xl border focus:outline-none cursor-pointer ${
                          isLight
                            ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500'
                            : 'bg-slate-950 border-white/10 text-white focus:border-amber-500'
                        }`}
                        required
                      />
                    </div>
                  </div>

                  {formPrincipal > 0 && (
                    <div
                      className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                        isLight ? 'bg-amber-50/70 border-amber-200' : 'bg-slate-950 border-amber-500/25'
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="text-[10px] font-black uppercase text-amber-500">Resumo da Cobrança</div>
                        <div className="font-bold">
                          Principal: <span className="font-mono">{formatCurrency(formPrincipal)}</span>
                          {formInterestPercent > 0 && (
                            <span>
                              {' '}
                              + Juros ({formInterestPercent}%):{' '}
                              <span className="text-amber-400 font-mono">+{formatCurrency(formInterestAmount)}</span>
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Total a receber:{' '}
                          <strong className="text-emerald-400 font-mono">{formatCurrency(formTotalWithInterest)}</strong>
                        </div>
                      </div>

                      <div className="text-left sm:text-right">
                        <div className="text-[10px] uppercase text-slate-400 font-bold">Cada Parcela ({formInstallments}x)</div>
                        <div className="text-base font-black font-mono text-emerald-400">
                          {formatCurrency(formInstallmentVal)}
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end gap-2.5 pt-3 border-t border-white/5">
                    <button
                      type="button"
                      disabled={isSavingForm}
                      onClick={() => setIsFormOpen(false)}
                      className={`px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                        isLight ? 'bg-slate-200 hover:bg-slate-300 text-slate-700' : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                      }`}
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={isSavingForm}
                      className="bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-bold px-6 py-2.5 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-lg transition-colors"
                    >
                      <Check className="w-4 h-4" />
                      <span>{isSavingForm ? 'Salvando...' : editingItem ? 'Salvar Alterações' : 'Salvar Cobrança'}</span>
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

      {/* Modal: Record Payment */}
      <AnimatePresence>
        {payingCobranca && (() => {
          const cob = payingCobranca;
          const m = getItemMetrics(cob);
          const amtEntered = parseMoney(paymentAmountStr);
          const projectedRemaining = Math.max(0, m.remaining - amtEntered);

          return (
            <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => !isSubmittingPayment && setPayingCobranca(null)}
                className="fixed inset-0 bg-slate-950/80 backdrop-blur-md"
              />

              <motion.div
                initial={{ scale: 0.95, y: 15 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.95, y: 15 }}
                className={`w-full max-w-md rounded-3xl p-6 shadow-2xl relative z-10 space-y-4 border ${
                  isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-slate-900 border-white/10 text-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
                      <DollarSign className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm leading-tight">Registrar Recebimento</h3>
                      <p className="text-[11px] text-slate-400">
                        Devedor: <strong>{cob.debtorName}</strong>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => !isSubmittingPayment && setPayingCobranca(null)}
                    className="text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div
                  className={`p-3 rounded-2xl border grid grid-cols-2 gap-2 text-xs ${
                    isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/50 border-white/5'
                  }`}
                >
                  <div>
                    <div className="text-[10px] uppercase text-slate-400 font-bold">Total da Dívida</div>
                    <div className="text-xs font-mono font-bold mt-0.5">{formatCurrency(m.totalTarget)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-amber-500 font-bold">Saldo Restante</div>
                    <div className="text-xs font-mono font-black text-amber-400 mt-0.5">{formatCurrency(m.remaining)}</div>
                  </div>
                </div>

                <form onSubmit={handleConfirmPayment} className="space-y-3.5">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider mb-1 text-slate-400">
                      Valor Recebido nesta Parcela *
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={paymentAmountStr}
                      onChange={(e) => setPaymentAmountStr(handleMaskMoney(e.target.value))}
                      className={`w-full text-base font-mono font-black px-3.5 py-2.5 rounded-xl border focus:outline-none ${
                        isLight
                          ? 'bg-white border-slate-300 text-slate-900 focus:border-emerald-500'
                          : 'bg-slate-950 border-white/10 text-emerald-400 focus:border-emerald-500'
                      }`}
                      required
                    />

                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      <button
                        type="button"
                        onClick={() => setPaymentAmountStr(formatCurrency(Math.min(m.installmentVal, m.remaining)))}
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer border ${
                          isLight
                            ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                            : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-white/10'
                        }`}
                      >
                        1 Parcela ({formatCurrency(Math.min(m.installmentVal, m.remaining))})
                      </button>
                      {m.remaining > m.installmentVal && (
                        <button
                          type="button"
                          onClick={() => setPaymentAmountStr(formatCurrency(m.remaining))}
                          className="px-2 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30"
                        >
                          Quitar Restante ({formatCurrency(m.remaining)})
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Mês de Competência (Soma na Renda) *
                      </label>
                      <button
                        type="button"
                        onClick={() => setPaymentMonthKey(currentMonthKey)}
                        className="px-2 py-0.5 rounded-lg text-[10px] font-black bg-emerald-400 hover:bg-emerald-300 text-slate-950 cursor-pointer"
                      >
                        Mês Atual
                      </button>
                    </div>
                    <input
                      type="month"
                      value={paymentMonthKey}
                      onChange={(e) => setPaymentMonthKey(e.target.value)}
                      style={{ colorScheme: isLight ? 'light' : 'dark' }}
                      className={`w-full text-xs font-bold px-3.5 py-2.5 rounded-xl border focus:outline-none cursor-pointer ${
                        isLight
                          ? 'bg-white border-slate-300 text-slate-900 focus:border-emerald-500'
                          : 'bg-slate-950 border-white/10 text-white focus:border-emerald-500'
                      }`}
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider mb-1 text-slate-400">
                        Data do Recebimento
                      </label>
                      <input
                        type="date"
                        value={paymentDate}
                        onChange={(e) => setPaymentDate(e.target.value)}
                        style={{ colorScheme: isLight ? 'light' : 'dark' }}
                        className={`w-full text-xs font-bold px-3 py-2 rounded-xl border focus:outline-none cursor-pointer ${
                          isLight
                            ? 'bg-white border-slate-300 text-slate-900 focus:border-emerald-500'
                            : 'bg-slate-950 border-white/10 text-white focus:border-emerald-500'
                        }`}
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider mb-1 text-slate-400">
                        Identificação / Parcela
                      </label>
                      <input
                        type="text"
                        value={paymentNote}
                        onChange={(e) => setPaymentNote(e.target.value)}
                        placeholder="Ex: Parcela 1 de 5"
                        className={`w-full text-xs px-3 py-2 rounded-xl border focus:outline-none ${
                          isLight
                            ? 'bg-white border-slate-300 text-slate-900 focus:border-emerald-500'
                            : 'bg-slate-950 border-white/10 text-white focus:border-emerald-500'
                        }`}
                      />
                    </div>
                  </div>

                  {amtEntered > 0 && (
                    <div
                      className={`p-3 rounded-xl border text-xs space-y-1 ${
                        isLight ? 'bg-emerald-50/70 border-emerald-200' : 'bg-emerald-950/20 border-emerald-500/25'
                      }`}
                    >
                      <div className="font-bold text-emerald-400 flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Impacto no orçamento:</span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        • <strong className="text-emerald-400 font-mono">+{formatCurrency(amtEntered)}</strong> somado na renda de{' '}
                        <strong>{formatMonthKey(paymentMonthKey)}</strong>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        • Restará <strong className="text-amber-400 font-mono">{formatCurrency(projectedRemaining)}</strong>{' '}
                        {projectedRemaining <= 0.01 ? '(Dívida 100% quitada!)' : 'para os próximos meses'}
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      disabled={isSubmittingPayment}
                      onClick={() => setPayingCobranca(null)}
                      className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                        isLight ? 'bg-slate-200 text-slate-700' : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmittingPayment}
                      className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold px-5 py-2 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-md"
                    >
                      <Check className="w-4 h-4" />
                      <span>{isSubmittingPayment ? 'Registrando...' : 'Confirmar Pagamento'}</span>
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

      {/* Modal: WhatsApp Cobrança Personalizada */}
      <AnimatePresence>
        {whatsappCobranca && (() => {
          const item = whatsappCobranca;
          const m = getItemMetrics(item);
          const parcelValue = Math.min(m.installmentVal, m.remaining);
          const customAmount = parseMoney(whatsappCustomAmountStr);
          const messageText = generateWhatsappMessage(item, whatsappMode, customAmount);
          const isValidAmount = whatsappMode !== 'custom' || customAmount > 0;
          const waUrl = `https://wa.me/?text=${encodeURIComponent(messageText)}`;

          return (
            <div className="fixed inset-0 z-[75] flex items-center justify-center p-4 overflow-y-auto">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setWhatsappCobranca(null)}
                className="fixed inset-0 bg-slate-950/80 backdrop-blur-md"
              />

              <motion.div
                initial={{ scale: 0.95, y: 15 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.95, y: 15 }}
                className={`w-full max-w-md rounded-3xl p-6 shadow-2xl relative z-10 space-y-4 border ${
                  isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-slate-900 border-white/10 text-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                      <MessageCircle className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm leading-tight">Cobrar via WhatsApp</h3>
                      <p className="text-[11px] text-slate-400">
                        Para: <strong>{item.debtorName}</strong>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setWhatsappCobranca(null)}
                    className="text-slate-400 hover:text-white cursor-pointer"
                    aria-label="Fechar"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Option Selection */}
                <div className="space-y-2">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Escolha o que cobrar
                  </label>

                  <div className="grid grid-cols-1 gap-2">
                    <button
                      type="button"
                      onClick={() => setWhatsappMode('parcela')}
                      className={`p-3 rounded-xl border text-left flex items-center justify-between cursor-pointer transition-colors ${
                        whatsappMode === 'parcela'
                          ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-400'
                          : isLight
                          ? 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                          : 'bg-slate-950/60 border-white/10 text-slate-300 hover:bg-white/5'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-bold">Parcela do mês</div>
                        <div className="text-[10.5px] opacity-75">
                          Cobra apenas a parcela atual ({formatMonthKey(currentMonthKey)})
                        </div>
                      </div>
                      <span className="font-mono font-black text-xs">{formatCurrency(parcelValue)}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setWhatsappMode('total')}
                      className={`p-3 rounded-xl border text-left flex items-center justify-between cursor-pointer transition-colors ${
                        whatsappMode === 'total'
                          ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-400'
                          : isLight
                          ? 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                          : 'bg-slate-950/60 border-white/10 text-slate-300 hover:bg-white/5'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-bold">Todo valor em aberto</div>
                        <div className="text-[10.5px] opacity-75">Cobra o saldo total restante da dívida</div>
                      </div>
                      <span className="font-mono font-black text-xs">{formatCurrency(m.remaining)}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setWhatsappMode('custom')}
                      className={`p-3 rounded-xl border text-left flex items-center justify-between cursor-pointer transition-colors ${
                        whatsappMode === 'custom'
                          ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-400'
                          : isLight
                          ? 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                          : 'bg-slate-950/60 border-white/10 text-slate-300 hover:bg-white/5'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-bold">Valor específico</div>
                        <div className="text-[10.5px] opacity-75">Digite manualmente quanto deseja cobrar</div>
                      </div>
                      <span className="font-mono font-bold text-[11px]">Personalizado</span>
                    </button>
                  </div>

                  {whatsappMode === 'custom' && (
                    <div className="pt-1">
                      <label className="block text-[10px] font-bold uppercase tracking-wider mb-1 text-slate-400">
                        Informe o valor a cobrar *
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={whatsappCustomAmountStr}
                        onChange={(e) => setWhatsappCustomAmountStr(handleMaskMoney(e.target.value))}
                        placeholder="R$ 0,00"
                        autoFocus
                        className={`w-full text-sm font-mono font-black px-3.5 py-2.5 rounded-xl border focus:outline-none ${
                          isLight
                            ? 'bg-white border-slate-300 text-slate-900 focus:border-emerald-500'
                            : 'bg-slate-950 border-white/10 text-emerald-400 focus:border-emerald-500'
                        }`}
                      />
                    </div>
                  )}
                </div>

                {/* Live Polite Message Preview */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Prévia da Mensagem
                    </span>
                    <button
                      type="button"
                      disabled={!isValidAmount}
                      onClick={() => {
                        navigator.clipboard?.writeText(messageText);
                        showToast('Mensagem copiada!', 'success');
                      }}
                      className="text-[11px] font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 cursor-pointer disabled:opacity-40"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copiar texto</span>
                    </button>
                  </div>
                  <div
                    className={`p-3 rounded-xl border text-xs whitespace-pre-line leading-relaxed max-h-40 overflow-y-auto ${
                      isLight ? 'bg-slate-50 border-slate-200 text-slate-700' : 'bg-slate-950/70 border-white/10 text-slate-300'
                    }`}
                  >
                    {messageText}
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setWhatsappCobranca(null)}
                    className={`px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer ${
                      isLight ? 'bg-slate-200 text-slate-700' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    Voltar
                  </button>

                  {isValidAmount ? (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setWhatsappCobranca(null)}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-5 py-2.5 rounded-xl text-xs flex items-center gap-1.5 shadow-md transition-colors"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Enviar no WhatsApp</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => showToast('Informe um valor maior que zero para cobrar.', 'warning')}
                      className="bg-emerald-600/50 text-white/70 font-bold px-5 py-2.5 rounded-xl text-xs flex items-center gap-1.5 cursor-not-allowed"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Enviar no WhatsApp</span>
                    </button>
                  )}
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

      {/* Modal: Delete Confirmation */}
      <AnimatePresence>
        {deletingCobranca && (
          <div className="fixed inset-0 z-[75] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !isDeleting && setDeletingCobranca(null)}
              className="fixed inset-0 bg-slate-950/80 backdrop-blur-md"
            />
            <motion.div
              initial={{ scale: 0.95, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 12 }}
              className={`w-full max-w-sm rounded-3xl p-6 shadow-2xl relative z-10 border space-y-4 ${
                isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-slate-900 border-white/10 text-white'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm">Excluir Cobrança</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Tem certeza que deseja excluir a cobrança de <strong>{deletingCobranca.debtorName}</strong>?
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setDeletingCobranca(null)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                    isLight ? 'bg-slate-200 text-slate-700' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={handleConfirmDelete}
                  className="bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold px-4 py-2 rounded-xl text-xs cursor-pointer"
                >
                  {isDeleting ? 'Excluindo...' : 'Excluir'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
