import { useState, useMemo, useEffect, useRef } from 'react';
import { Transaction, Category, CobrancaItem } from '../types';
import {
  Search,
  X,
  Plus,
  Bell,
  DollarSign,
  HandCoins,
  ArrowRight,
  CheckCircle2,
  Clock
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface QuickSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  transactions: Transaction[];
  categories: Category[];
  cobrancas: CobrancaItem[];
  theme?: 'dark' | 'light';
  hideValues?: boolean;
  formatCurrency: (val: number) => string;
  formatDisplayDueDate: (due?: string) => string;
  onSelectTransaction: (tx: Transaction) => void;
  onSelectCobranca: () => void;
  onQuickAdd: () => void;
  onOpenRadar: () => void;
  onOpenIncome: () => void;
}

export default function QuickSearchModal({
  isOpen,
  onClose,
  transactions,
  categories,
  cobrancas,
  theme = 'dark',
  hideValues = false,
  formatCurrency,
  formatDisplayDueDate,
  onSelectTransaction,
  onSelectCobranca,
  onQuickAdd,
  onOpenRadar,
  onOpenIncome
}: QuickSearchModalProps) {
  const isLight = theme === 'light';
  const [query, setQuery] = useState<string>('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const maskValue = (val: number) => (hideValues ? 'R$ •••••' : formatCurrency(val));

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    categories.forEach((c) => map.set(c.value, c));
    return map;
  }, [categories]);

  const normalizedQuery = query.trim().toLowerCase();

  const matchingTransactions = useMemo(() => {
    const valid = transactions.filter((t) => !t.is_skipped);
    if (!normalizedQuery) return valid.slice(0, 5);
    return valid
      .filter((t) => {
        const catLabel = categoryMap.get(t.cat)?.label?.toLowerCase() || '';
        const name = (t.name || '').toLowerCase();
        const est = (t.establishment || '').toLowerCase();
        const amtStr = String(t.amount || '');
        return (
          name.includes(normalizedQuery) ||
          est.includes(normalizedQuery) ||
          catLabel.includes(normalizedQuery) ||
          amtStr.includes(normalizedQuery)
        );
      })
      .slice(0, 12);
  }, [transactions, normalizedQuery, categoryMap]);

  const matchingCobrancas = useMemo(() => {
    const valid = cobrancas.filter(Boolean);
    if (!normalizedQuery) return valid.filter((c) => c.status !== 'pago').slice(0, 3);
    return valid
      .filter((c) => {
        const name = (c.debtorName || '').toLowerCase();
        const desc = (c.description || '').toLowerCase();
        return name.includes(normalizedQuery) || desc.includes(normalizedQuery);
      })
      .slice(0, 8);
  }, [cobrancas, normalizedQuery]);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[110] flex items-end sm:items-start justify-center sm:pt-16 p-0 sm:p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className={`fixed inset-0 ${isLight ? 'bg-slate-900/40 backdrop-blur-xs' : 'bg-slate-950/80 backdrop-blur-md'}`}
        />

        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 24, scale: 0.98 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          onClick={(e) => e.stopPropagation()}
          className={`relative z-10 w-full max-w-2xl rounded-t-3xl sm:rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[88vh] ${
            isLight
              ? 'bg-white border-slate-200 text-slate-900'
              : 'bg-[#111114] border-white/[0.08] text-zinc-100'
          }`}
        >
          {/* Mobile bottom-sheet handle */}
          <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
            <div className={`w-10 h-1 rounded-full ${isLight ? 'bg-slate-300' : 'bg-white/15'}`} />
          </div>

          {/* Search input bar */}
          <div
            className={`flex items-center gap-3 px-4 sm:px-5 py-3.5 border-b ${
              isLight ? 'border-slate-200' : 'border-white/10'
            }`}
          >
            <Search className={`w-5 h-5 shrink-0 ${isLight ? 'text-indigo-600' : 'text-indigo-400'}`} />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar conta, estabelecimento, categoria ou devedor..."
              className={`flex-1 bg-transparent text-sm sm:text-base font-medium focus:outline-none ${
                isLight ? 'text-slate-900 placeholder:text-slate-400' : 'text-white placeholder:text-slate-500'
              }`}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className={`p-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  isLight ? 'text-slate-500 hover:bg-slate-100' : 'text-slate-400 hover:bg-white/5'
                }`}
                aria-label="Limpar busca"
              >
                Limpar
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className={`w-8 h-8 rounded-xl flex items-center justify-center border cursor-pointer transition-colors ${
                isLight
                  ? 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200'
                  : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
              }`}
              aria-label="Fechar busca"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Scrollable results */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
            {/* Quick Actions */}
            {!normalizedQuery && (
              <div className="space-y-2">
                <span className={`text-xs font-semibold block ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                  Atalhos rápidos
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onQuickAdd();
                    }}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 min-h-[44px] ${
                      isLight
                        ? 'bg-indigo-50/70 hover:bg-indigo-100 border-indigo-200 text-indigo-800'
                        : 'bg-indigo-500/10 hover:bg-indigo-500/20 border-indigo-500/25 text-indigo-300'
                    }`}
                  >
                    <Plus className="w-4 h-4 shrink-0" />
                    <span className="text-xs font-bold whitespace-nowrap">Novo Gasto</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenRadar();
                    }}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 min-h-[44px] ${
                      isLight
                        ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800'
                        : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-200'
                    }`}
                  >
                    <Bell className="w-4 h-4 text-amber-500 shrink-0" />
                    <span className="text-xs font-bold whitespace-nowrap">Radar do Dia</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenIncome();
                    }}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 min-h-[44px] ${
                      isLight
                        ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800'
                        : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-200'
                    }`}
                  >
                    <DollarSign className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span className="text-xs font-bold whitespace-nowrap">Ganhos</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectCobranca();
                    }}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 min-h-[44px] ${
                      isLight
                        ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800'
                        : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-200'
                    }`}
                  >
                    <HandCoins className="w-4 h-4 text-amber-500 shrink-0" />
                    <span className="text-xs font-bold whitespace-nowrap">Cobranças</span>
                  </button>
                </div>
              </div>
            )}

            {/* Transactions Results */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className={`text-xs font-semibold ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                  {normalizedQuery ? `Contas e gastos (${matchingTransactions.length})` : 'Lançamentos do mês'}
                </span>
              </div>

              {matchingTransactions.length === 0 ? (
                <div
                  className={`p-5 rounded-2xl border border-dashed text-center text-xs ${
                    isLight ? 'border-slate-200 text-slate-500' : 'border-white/10 text-slate-400'
                  }`}
                >
                  Nenhuma conta ou gasto encontrado com "{query}".
                </div>
              ) : (
                <div className="space-y-1.5">
                  {matchingTransactions.map((tx) => {
                    const cat = categoryMap.get(tx.cat) || { icon: '📦', label: 'Outros' };
                    const isPaid = (tx.paid_amount || 0) >= (tx.amount || 0) && (tx.amount || 0) > 0;
                    const typeName =
                      tx.type === 'fixos' ? 'Fixo' : tx.type === 'parcelas' ? 'Parcelado' : 'Variável';

                    return (
                      <button
                        key={tx.id}
                        type="button"
                        onClick={() => {
                          onSelectTransaction(tx);
                          onClose();
                        }}
                        className={`w-full p-3 rounded-xl border flex items-center justify-between gap-3 text-left transition-all cursor-pointer min-h-[52px] ${
                          isLight
                            ? 'bg-slate-50/70 hover:bg-indigo-50/60 border-slate-200/80 hover:border-indigo-300'
                            : 'bg-white/3 hover:bg-white/8 border-white/5 hover:border-indigo-500/30'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="text-xl shrink-0">{cat.icon}</span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-sm font-bold truncate">{tx.name}</span>
                              {isPaid ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                              ) : (
                                <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                              )}
                            </div>
                            <p className={`text-xs truncate ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                              {typeName} · {cat.label}
                              {tx.due ? ` · ${formatDisplayDueDate(tx.due)}` : ''}
                              {tx.establishment ? ` · ${tx.establishment}` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`font-mono tabular-nums text-sm font-bold ${
                              isPaid
                                ? isLight
                                  ? 'text-emerald-700'
                                  : 'text-emerald-400'
                                : isLight
                                ? 'text-slate-900'
                                : 'text-white'
                            }`}
                          >
                            {maskValue(tx.amount)}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Cobranças Results */}
            {matchingCobrancas.length > 0 && (
              <div className="space-y-2">
                <span className={`text-xs font-semibold block ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                  {normalizedQuery ? `Cobranças (${matchingCobrancas.length})` : 'Cobranças pendentes'}
                </span>
                <div className="space-y-1.5">
                  {matchingCobrancas.map((cob) => {
                    const total = Number(cob.totalWithInterest ?? cob.totalAmount ?? cob.amount) || 0;
                    const paid = Number(cob.paidAmount) || 0;
                    const remaining =
                      cob.remainingAmount !== undefined ? Number(cob.remainingAmount) : Math.max(0, total - paid);
                    return (
                      <button
                        key={cob.id}
                        type="button"
                        onClick={() => {
                          onSelectCobranca();
                          onClose();
                        }}
                        className={`w-full p-3 rounded-xl border flex items-center justify-between gap-3 text-left transition-all cursor-pointer min-h-[52px] ${
                          isLight
                            ? 'bg-amber-50/50 hover:bg-amber-100/70 border-amber-200/80'
                            : 'bg-amber-500/5 hover:bg-amber-500/10 border-amber-500/20'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <HandCoins className="w-5 h-5 text-amber-500 shrink-0" />
                          <div className="min-w-0">
                            <span className="text-sm font-bold truncate block">{cob.debtorName}</span>
                            <span className={`text-xs truncate block ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                              {cob.description || 'Valor a receber'} · {cob.status === 'pago' ? 'Quitado' : 'Em aberto'}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono tabular-nums text-sm font-bold text-amber-500">
                            {maskValue(cob.status === 'pago' ? total : remaining)}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div
            className={`hidden sm:flex items-center justify-between px-5 py-2.5 border-t text-[11px] ${
              isLight ? 'bg-slate-50 border-slate-200 text-slate-500' : 'bg-slate-950/60 border-white/5 text-slate-400'
            }`}
          >
            <span>Toque em um item para abrir direto</span>
            <span className="font-mono">Ctrl + K · Esc para fechar</span>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
