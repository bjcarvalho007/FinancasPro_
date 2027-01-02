import { useState, useEffect, useRef, useMemo, MouseEvent, TouchEvent, SyntheticEvent } from 'react';
import { Transaction, Category } from '../types';
import { useLanguage } from '../utils/i18n';
import { X, Check, Landmark, Calendar, DollarSign, Layers, Plus, AlertCircle, Sparkles, Trash2, ArrowLeft, Search } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const EMOJI_OPTIONS = [
  '⚽', '🏀', '🎾', '🏐', '🏋️', '🥊', '🚴', '🏊', '🛹', '🏎️', '⛳', '🧘', '🏆',
  '🍔', '🍕', '🍣', '🍦', '☕', '🍺', '🍿', '🍖', '🥑', '🍩', '🍹', '🥖', '🥩',
  '🚗', '⛽', '🚌', '✈️', '🛵', '🔧', '🚕', '🚲', '⛵', '🚂', '🅿️',
  '🎮', '🎬', '🎵', '🎧', '🎟️', '📷', '🎨', '🎲', '🎯', '📺', '🎪',
  '🏠', '🔌', '📶', '🛋️', '🧹', '💧', '🪴', '🔑', '🛠️', '💡', '⚡', '🔥',
  '🏥', '💊', '🩺', '💇', '💈', '🧴', '💄', '🧼', '🦷', '👓', '💅', '✨',
  '🎓', '📚', '🖊️', '💻', '💼', '📊', '📝', '🔬', '🏫',
  '🛍️', '👕', '👠', '💍', '🏷️', '⌚', '🎒', '💰', '💳', '📈', '🏦', '💎',
  '🎁', '🐾', '👶', '🚀', '🎈', '🎂', '🐶', '🐱', '🌲', '🔮', '🌟', '📱'
];

const PRESET_SUGGESTIONS = [
  { icon: '⚽', label: 'Futebol / Pelada' },
  { icon: '🏋️', label: 'Academia / Fitness' },
  { icon: '💈', label: 'Barbeiro / Salão' },
  { icon: '🎮', label: 'Jogos / Steam' },
  { icon: '🐾', label: 'Pet Shop / Vet' },
  { icon: '🍿', label: 'Cinema / Lazer' },
  { icon: '🚗', label: 'Uber / Táxi' },
  { icon: '✈️', label: 'Viagem / Férias' },
  { icon: '💊', label: 'Farmácia' },
  { icon: '🍕', label: 'Restaurante / Pizza' },
  { icon: '🎓', label: 'Cursos / Idiomas' },
  { icon: '🧼', label: 'Limpeza & Casa' },
];

interface TransactionFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: {
    name: string;
    amount: number;
    type: 'fixos' | 'variaveis' | 'parcelas';
    cat: string;
    due: string;
    total_parcelado?: number;
    establishment?: string;
    installmentsCount?: number;
  }) => void;
  initialData?: Transaction | null;
  categoriesList: Category[];
  onCreateCategory: (icon: string, label: string) => void;
  onDeleteCategory?: (category: Category) => void;
  defaultType?: 'fixos' | 'variaveis' | 'parcelas';
  theme?: 'dark' | 'light';
  currentMonthKey?: string;
  recentTransactions?: Transaction[];
}

export default function TransactionFormModal({
  isOpen,
  onClose,
  onSave,
  initialData,
  categoriesList,
  onCreateCategory,
  onDeleteCategory,
  defaultType = 'fixos',
  theme = 'dark',
  currentMonthKey,
  recentTransactions = []
}: TransactionFormModalProps) {
  const isLight = theme === 'light';
  const { t, formatCurrency } = useLanguage();
  const [name, setName] = useState<string>('');
  const [amountStr, setAmountStr] = useState<string>('');
  const [type, setType] = useState<'fixos' | 'variaveis' | 'parcelas'>('fixos');
  const [cat, setCat] = useState<string>('moradia');
  const [due, setDue] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [establishment, setEstablishment] = useState<string>('');
  const [installmentsCount, setInstallmentsCount] = useState<string>('');
  const [installmentAmountStr, setInstallmentAmountStr] = useState<string>('');
  
  // Custom interactive sub-state for creating categories on the flow
  const [showCatDropdown, setShowCatDropdown] = useState<boolean>(false);
  const [showAddCustomCat, setShowAddCustomCat] = useState<boolean>(false);
  const [customCatIcon, setCustomCatIcon] = useState<string>('🏷️');
  const [customCatName, setCustomCatName] = useState<string>('');
  const [catSearch, setCatSearch] = useState<string>('');

  // Long-press deletion state and drag/scroll detection
  const [categoryToDelete, setCategoryToDelete] = useState<Category | null>(null);
  const longPressTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isLongPressRef = useRef<boolean>(false);
  const pressStartPosRef = useRef<{ x: number; y: number } | null>(null);
  const hasDraggedRef = useRef<boolean>(false);
  const lastCatSelectedTimeRef = useRef<number>(0);

  const handlePressStart = (item: Category, e: MouseEvent | TouchEvent) => {
    isLongPressRef.current = false;
    hasDraggedRef.current = false;

    const clientX = 'touches' in e ? e.touches[0]?.clientX : (e as MouseEvent).clientX;
    const clientY = 'touches' in e ? e.touches[0]?.clientY : (e as MouseEvent).clientY;
    if (clientX !== undefined && clientY !== undefined) {
      pressStartPosRef.current = { x: clientX, y: clientY };
    }

    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = setTimeout(() => {
      if (!hasDraggedRef.current) {
        isLongPressRef.current = true;
        if (typeof navigator !== 'undefined' && navigator.vibrate) {
          try { navigator.vibrate(60); } catch (err) {}
        }
        setCategoryToDelete(item);
      }
    }, 500);
  };

  const handlePressMove = (e: TouchEvent | MouseEvent) => {
    if (!pressStartPosRef.current) return;
    const clientX = 'touches' in e ? e.touches[0]?.clientX : (e as MouseEvent).clientX;
    const clientY = 'touches' in e ? e.touches[0]?.clientY : (e as MouseEvent).clientY;

    if (clientX !== undefined && clientY !== undefined) {
      const dx = Math.abs(clientX - pressStartPosRef.current.x);
      const dy = Math.abs(clientY - pressStartPosRef.current.y);

      // Threshold of 25px movement indicates intentional dragging/scrolling
      if (dx > 25 || dy > 25) {
        hasDraggedRef.current = true;
        if (longPressTimerRef.current) {
          clearTimeout(longPressTimerRef.current);
          longPressTimerRef.current = null;
        }
      }
    }
  };

  const selectCategory = (item: Category) => {
    lastCatSelectedTimeRef.current = Date.now();
    setCat(item.value);
    setShowCatDropdown(false);
    setCatSearch('');
    setShowAddCustomCat(false);
  };

  const handlePressEnd = (_item: Category, e?: SyntheticEvent) => {
    if (e) e.stopPropagation();
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pressStartPosRef.current = null;
    setTimeout(() => {
      isLongPressRef.current = false;
      hasDraggedRef.current = false;
    }, 120);
  };

  const handlePressCancel = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pressStartPosRef.current = null;
  };

  const getTodayISO = (): string => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const getYesterdayISO = (): string => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const normalizeToISODate = (val?: string): string => {
    if (!val) return getTodayISO();
    const clean = val.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean;
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(clean)) {
      const [d, m, y] = clean.split('/');
      return `${y}-${m}-${d}`;
    }
    const dayMatch = clean.match(/\d+/);
    if (dayMatch) {
      const d = new Date();
      const day = parseInt(dayMatch[0], 10);
      const dayStr = String(Math.min(31, Math.max(1, day))).padStart(2, '0');
      const month = String(d.getMonth() + 1).padStart(2, '0');
      return `${d.getFullYear()}-${month}-${dayStr}`;
    }
    return getTodayISO();
  };

  const formatFriendlyDate = (isoStr: string): string => {
    if (!isoStr) return '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(isoStr)) return isoStr;
    const [year, month, day] = isoStr.split('-');
    const today = getTodayISO();
    const yesterday = getYesterdayISO();
    if (isoStr === today) {
      return `${day}/${month}/${year} (Hoje)`;
    }
    if (isoStr === yesterday) {
      return `${day}/${month}/${year} (Ontem)`;
    }
    return `${day}/${month}/${year}`;
  };

  const justOpenedRef = useRef<boolean>(true);

  useEffect(() => {
    if (isOpen) {
      setError(null);
      justOpenedRef.current = true;
      if (initialData) {
        setName(initialData.name);
        const rawAmt = initialData.type === 'parcelas' ? (initialData.total_parcelado || initialData.amount) : initialData.amount;
        setAmountStr(rawAmt && rawAmt > 0 ? formatMoney(rawAmt) : '');
        setType(initialData.type);
        setCat(initialData.cat);
        setDue(normalizeToISODate(initialData.due));
        setEstablishment(initialData.establishment || '');
        setInstallmentsCount(initialData.installmentsCount ? String(initialData.installmentsCount) : '');
        setInstallmentAmountStr(initialData.type === 'parcelas' ? formatMoney(initialData.amount || 0) : '');
      } else {
        setName('');
        setAmountStr('');
        setType(defaultType);
        setCat('moradia');
        let defaultDue = getTodayISO();
        if (currentMonthKey && /^\d{4}-\d{2}$/.test(currentMonthKey.trim())) {
          const today = new Date();
          const [tYear, tMonth] = currentMonthKey.trim().split('-').map(Number);
          const maxDays = new Date(tYear, tMonth, 0).getDate();
          const targetDay = Math.min(Math.max(1, today.getDate()), maxDays);
          defaultDue = `${currentMonthKey.trim()}-${String(targetDay).padStart(2, '0')}`;
        }
        setDue(defaultDue);
        setEstablishment('');
        setInstallmentsCount('');
        setInstallmentAmountStr('');
      }
      setShowCatDropdown(false);
      setShowAddCustomCat(false);
      setCustomCatName('');
    }
  }, [isOpen, initialData, defaultType, currentMonthKey]);

  // Dynamically calculate and pre-fill monthly installment if total or count changes (if not already custom modified by user)
  useEffect(() => {
    if (type === 'parcelas' && amountStr) {
      if (justOpenedRef.current && initialData) {
        // If we just opened the modal to edit an existing item, do NOT recalculate and overwrite the custom loaded value
        justOpenedRef.current = false;
        return;
      }
      justOpenedRef.current = false;

      const totalVal = parseMoney(amountStr);
      const count = parseInt(installmentsCount, 10);
      if (totalVal > 0) {
        if (count > 0) {
          const calculated = totalVal / count;
          setInstallmentAmountStr(formatMoney(calculated));
        } else {
          setInstallmentAmountStr(formatMoney(totalVal));
        }
      }
    }
  }, [amountStr, installmentsCount, type]);

  const formatMoney = (val: number): string => {
    return formatCurrency(val);
  };

  const handleAmountInput = (val: string) => {
    let numeric = val.replace(/\D/g, "");
    if (!numeric) {
      setAmountStr("");
      return;
    }
    const valFloat = parseFloat(numeric) / 100;
    setAmountStr(formatMoney(valFloat));
  };

  const parseMoney = (str: string): number => {
    if (!str) return 0;
    const clean = str.replace(/[^\d,]/g, "").replace(",", ".");
    return parseFloat(clean) || 0;
  };

  const handleSubmit = () => {
    setError(null);
    if (!name.trim()) {
      setError("Por favor, preencha a descrição do lançamento de forma clara.");
      return;
    }
    const amountVal = parseMoney(amountStr);
    if (amountVal <= 0) {
      setError("Por favor, digite um valor maior de lançamento que zero.");
      return;
    }

    const totalVal = type === 'parcelas' ? amountVal : undefined;
    const installmentsNum = type === 'parcelas' && installmentsCount ? parseInt(installmentsCount, 10) : undefined;

    if (type === 'parcelas' && installmentsNum !== undefined && (isNaN(installmentsNum) || installmentsNum <= 0)) {
      setError("Por favor, digite uma quantidade de parcelas válida (número maior que zero).");
      return;
    }

    const finalInstallmentAmt = type === 'parcelas' ? parseMoney(installmentAmountStr) : undefined;
    const computedAmt = type === 'parcelas'
      ? (finalInstallmentAmt && finalInstallmentAmt > 0 ? finalInstallmentAmt : (installmentsNum ? amountVal / installmentsNum : amountVal))
      : amountVal;

    onSave({
      name,
      amount: computedAmt,
      type,
      cat,
      due: due.trim() || '',
      total_parcelado: totalVal || undefined,
      establishment: establishment.trim() || undefined,
      installmentsCount: installmentsNum || undefined
    });
    onClose();
  };

  const handleCreateCategory = () => {
    if (!customCatName.trim()) return;
    const key = customCatName.toLowerCase().replace(/\s+/g, '-');
    onCreateCategory(customCatIcon, customCatName);
    lastCatSelectedTimeRef.current = Date.now();
    setCat(key);
    setCustomCatName('');
    setShowAddCustomCat(false);
    setShowCatDropdown(false);
  };

  const activeCategoryObject = categoriesList.find(c => c.value === cat) || categoriesList.find(c => c.value === 'outros') || categoriesList[0];
  const filteredCategories = categoriesList.filter(item =>
    !catSearch.trim() || item.label.toLowerCase().includes(catSearch.toLowerCase().trim())
  );

  const smartSuggestions = useMemo(() => {
    if (!Array.isArray(recentTransactions) || recentTransactions.length === 0) return [];
    const seen = new Map<string, { name: string; cat: string; establishment?: string; type: 'fixos' | 'variaveis' | 'parcelas'; ts: number }>();
    for (const tx of recentTransactions) {
      if (!tx || tx.is_skipped || !tx.name) continue;
      const key = tx.name.trim().toLowerCase();
      if (!key) continue;
      const ts = new Date(tx.updatedAt || tx.createdAt || 0).getTime() || 0;
      const existing = seen.get(key);
      if (!existing || ts >= existing.ts) {
        seen.set(key, {
          name: tx.name.trim(),
          cat: tx.cat || 'outros',
          establishment: tx.establishment,
          type: tx.type,
          ts
        });
      }
    }
    const sorted = Array.from(seen.values()).sort((a, b) => b.ts - a.ts);
    const q = name.trim().toLowerCase();
    if (!q) {
      return !initialData ? sorted.slice(0, 4) : [];
    }
    return sorted
      .filter((s) => s.name.toLowerCase().includes(q) && s.name.toLowerCase() !== q)
      .slice(0, 4);
  }, [recentTransactions, name, initialData]);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4">
        {/* Backdrop overlay */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={(e) => {
            e.stopPropagation();
            if (showCatDropdown) return;
            if (Date.now() - lastCatSelectedTimeRef.current < 400) return;
            onClose();
          }}
          className={`fixed inset-0 ${isLight ? 'bg-slate-900/40 backdrop-blur-xs' : 'bg-slate-950/80 backdrop-blur-md'}`}
        />

        {/* Modal Window (Bottom Sheet on mobile, Centered Modal on desktop) */}
        <motion.div
          initial={{ opacity: 0, y: 36, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 36, scale: 0.98 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          onClick={(e) => e.stopPropagation()}
          className={`${
            isLight
              ? 'bg-white border-slate-200 text-slate-900 shadow-2xl shadow-slate-900/10'
              : 'bg-[#111114] border-white/[0.08] text-zinc-100 shadow-2xl'
          } border w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 md:p-8 relative overflow-visible max-h-[92vh] overflow-y-auto z-10`}
        >
          {/* Mobile bottom-sheet handle */}
          <div className="flex justify-center pb-3 sm:hidden">
            <div className={`w-10 h-1 rounded-full ${isLight ? 'bg-slate-300' : 'bg-white/15'}`} />
          </div>

          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <h3 className={`font-display font-extrabold text-lg ${isLight ? 'text-slate-900' : 'text-white'}`}>
              {initialData ? `✏️ ${t('editarTransacao', 'Editar Lançamento')}` : `💸 ${t('novaTransacao', 'Novo Lançamento')}`}
            </h3>
            <button
              onClick={onClose}
              className={`w-9 h-9 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                isLight 
                  ? 'border-slate-200 bg-slate-100 text-slate-500 hover:text-slate-900 hover:bg-slate-200' 
                  : 'border-white/5 bg-white/5 text-slate-400 hover:text-white'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {error && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`p-3.5 mb-4 rounded-xl border text-xs flex items-center gap-2.5 ${
                isLight ? 'bg-rose-50 border-rose-200 text-rose-700' : 'bg-rose-500/10 border-rose-500/25 text-rose-250'
              }`}
            >
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
              <span className="font-semibold">{error}</span>
            </motion.div>
          )}

          <div className="space-y-4">
            {/* Description input + Smart Autocomplete from user history */}
            <div>
              <label className={`block text-[10px] font-bold uppercase tracking-widest mb-1.5 flex items-center gap-1.5 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                <Landmark className="w-3.5 h-3.5 text-indigo-500" /> {t('descricao', 'Descrição do Gastos / Receita')}
              </label>
              <input
                id="modal-desc-input"
                type="text"
                placeholder={t('placeholderDesc', 'Ex: Aluguel, Supermercado, Freelance')}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={`w-full border focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm px-4 py-3.5 rounded-xl transition-all font-medium ${
                  isLight 
                    ? 'bg-slate-50/80 border-slate-200 text-slate-900 placeholder:text-slate-400 focus:bg-white' 
                    : 'bg-slate-950/50 border-white/5 text-slate-100 placeholder:text-slate-500'
                }`}
              />
              {smartSuggestions.length > 0 && (
                <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                  <span className={`text-[10px] font-semibold ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                    Sugestões:
                  </span>
                  {smartSuggestions.map((sug) => {
                    const sugCat = categoriesList.find((c) => c.value === sug.cat);
                    return (
                      <button
                        key={sug.name}
                        type="button"
                        onClick={() => {
                          setName(sug.name);
                          setCat(sug.cat);
                          if (sug.establishment) setEstablishment(sug.establishment);
                          if (!initialData) setType(sug.type);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer flex items-center gap-1 ${
                          isLight
                            ? 'bg-indigo-50/70 hover:bg-indigo-100 border-indigo-200 text-indigo-800'
                            : 'bg-indigo-500/10 hover:bg-indigo-500/20 border-indigo-500/25 text-indigo-300'
                        }`}
                        title="Preencher descrição, categoria e estabelecimento"
                      >
                        <span>{sugCat?.icon || '📌'}</span>
                        <span>{sug.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Transaction type selector */}
            <div>
              <label className={`block text-[10px] font-bold uppercase tracking-widest mb-1.5 flex items-center gap-1.5 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                <Layers className="w-3.5 h-3.5 text-indigo-500" /> {t('tipoConta', 'Tipo de Fluxo Financeiro')}
              </label>
              <select
                id="modal-type-select"
                value={type}
                onChange={(e) => setType(e.target.value as any)}
                className={`w-full border focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm px-4 py-3.5 rounded-xl transition-all cursor-pointer font-semibold ${
                  isLight
                    ? 'bg-slate-50/80 border-slate-200 text-slate-900 focus:bg-white'
                    : 'bg-slate-950/60 border-white/5 text-slate-200'
                }`}
              >
                <option value="fixos">📌 {t('contaFixa', 'Gasto Fixo (Se repete mensalmente)')}</option>
                <option value="variaveis">📊 {t('gastoVariavelTipo', 'Gasto Variável (Apenas neste mês)')}</option>
                <option value="parcelas">💳 {t('parceladoTipo', 'Parcelamento Fatura (Débito parcelado)')}</option>
              </select>
            </div>

            {/* Optional Establishment Info */}
            <div>
              <label className={`block text-[10px] font-bold uppercase tracking-widest mb-1.5 flex items-center gap-1.5 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                🏢 {t('estabelecimento', 'Estabelecimento / Beneficiário (Opcional)')}
              </label>
              <input
                id="modal-establishment-input"
                type="text"
                placeholder="Ex: Amazon, Mercado Livre, etc."
                value={establishment}
                onChange={(e) => setEstablishment(e.target.value)}
                className={`w-full border focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm px-4 py-3.5 rounded-xl transition-all font-medium ${
                  isLight 
                    ? 'bg-slate-50/80 border-slate-200 text-slate-900 placeholder:text-slate-400 focus:bg-white' 
                    : 'bg-slate-950/50 border-white/5 text-slate-100 placeholder:text-slate-500'
                }`}
              />
            </div>

            {/* Quantity of Installments & Monthly Installment Amount (only for parcelas) */}
            {type === 'parcelas' && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="overflow-hidden space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={`block text-[10px] font-bold uppercase tracking-widest mb-1.5 flex items-center gap-1.5 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                      🔢 {t('numParcelas', 'Quantidade de Parcelas')}
                    </label>
                    <input
                      id="modal-installments-count-input"
                      type="number"
                      min="1"
                      placeholder="Ex: 5, 10, 12, etc."
                      value={installmentsCount}
                      onChange={(e) => setInstallmentsCount(e.target.value)}
                      className={`w-full border focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm px-4 py-3.5 rounded-xl transition-all font-mono font-bold ${
                        isLight 
                          ? 'bg-slate-50/80 border-slate-200 text-slate-900 focus:bg-white' 
                          : 'bg-slate-950/50 border-white/5 text-slate-100'
                      }`}
                    />
                  </div>
                  <div>
                    <label className={`block text-[10px] font-bold uppercase tracking-widest mb-1.5 flex items-center gap-1.5 ${isLight ? 'text-amber-700' : 'text-yellow-400'}`}>
                      💡 {t('valorParcelaDesteMes', 'Valor da Parcela deste Mês')}
                    </label>
                    <input
                      id="modal-installment-amount-input"
                      type="text"
                      inputMode="numeric"
                      placeholder="R$ 0,00"
                      value={installmentAmountStr}
                      onChange={(e) => {
                        let numeric = e.target.value.replace(/\D/g, "");
                        if (!numeric) {
                          setInstallmentAmountStr("");
                          return;
                        }
                        const valFloat = parseFloat(numeric) / 100;
                        setInstallmentAmountStr(formatMoney(valFloat));
                      }}
                      className={`w-full border focus:outline-none focus:ring-2 text-sm px-4 py-3.5 rounded-xl transition-all font-mono font-bold ${
                        isLight 
                          ? 'bg-amber-50/40 border-amber-300 text-amber-800 focus:border-amber-500 focus:ring-amber-500/20 focus:bg-white' 
                          : 'bg-slate-950/50 border-yellow-500/20 focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 text-yellow-400'
                      }`}
                    />
                    <p className={`text-[9px] mt-1 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                      {t('sistemaUsaraValorSobra', 'O sistema usará este valor para calcular a sobra do mês.')}
                    </p>
                  </div>
                </div>
              </motion.div>
            )}

            {/* Custom Interactive Category Selector Trigger */}
            <div className="relative">
              <label className="block text-[10px] font-bold uppercase tracking-widest mb-1.5 flex items-center justify-between">
                <span className={`flex items-center gap-1.5 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>📁 {t('categoria', 'Categoria')}</span>
                <span className={`text-[10px] font-bold uppercase tracking-wider ${isLight ? 'text-indigo-600' : 'text-indigo-400'}`}>Clique p/ abrir tela cheia</span>
              </label>
              
              <div
                id="modal-cat-trigger"
                onClick={() => setShowCatDropdown(true)}
                className={`w-full border rounded-2xl flex items-center justify-between cursor-pointer transition-all px-4 py-3 group ${
                  isLight 
                    ? 'bg-slate-50/80 border-slate-200 hover:border-indigo-400 hover:bg-white text-slate-800 shadow-xs' 
                    : 'bg-slate-950/50 border-indigo-500/30 hover:border-indigo-400 hover:bg-slate-900/60 text-slate-200 shadow-inner'
                }`}
              >
                <span className="font-semibold flex items-center gap-3">
                  <span className={`text-2xl p-1.5 rounded-xl border shadow-xs ${
                    isLight ? 'bg-white border-slate-200' : 'bg-slate-900 border-white/10'
                  }`}>{activeCategoryObject?.icon || '📦'}</span> 
                  <div>
                    <span className={`font-extrabold block text-sm ${isLight ? 'text-slate-900' : 'text-white'}`}>{activeCategoryObject?.label || 'Outros'}</span>
                    <span className={`text-[10px] font-medium ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Toque para selecionar ou ver todas em tela cheia</span>
                  </div>
                </span>
                <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                  isLight 
                    ? 'bg-indigo-50 group-hover:bg-indigo-600 text-indigo-700 group-hover:text-white border-indigo-200' 
                    : 'bg-indigo-600/20 group-hover:bg-indigo-600 text-indigo-300 group-hover:text-white border-indigo-500/30'
                }`}>
                  <span>Ver Categorias</span>
                  <span className="text-xs">→</span>
                </div>
              </div>
            </div>

            {/* Split row: Amount and Due date */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={`block text-[10px] font-bold uppercase tracking-widest mb-1.5 flex items-center gap-1.5 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                  <DollarSign className={`w-3.5 h-3.5 ${isLight ? 'text-emerald-600' : 'text-emerald-400'}`} /> {type === 'parcelas' ? t('valorTotalParcelado', 'Valor Total Parcelado') : t('valor', 'Valor')}
                </label>
                <input
                  id="modal-amount-input"
                  type="text"
                  inputMode="numeric"
                  placeholder="R$ 0,00"
                  value={amountStr}
                  onChange={(e) => handleAmountInput(e.target.value)}
                  className={`w-full border focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm px-4 py-3.5 rounded-xl transition-all font-mono font-bold ${
                    isLight 
                      ? 'bg-slate-50/80 border-slate-200 text-slate-900 placeholder:text-slate-400 focus:bg-white' 
                      : 'bg-slate-950/50 border-white/5 text-slate-100 placeholder:text-slate-500'
                  }`}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className={`block text-[10px] font-bold uppercase tracking-widest flex items-center gap-1.5 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                    <Calendar className={`w-3.5 h-3.5 ${isLight ? 'text-indigo-600' : 'text-indigo-400'}`} />
                    <span>{type === 'fixos' ? t('vencimento', 'Data de Vencimento') : 'Data do Gasto'}</span>
                  </label>
                  {due && (
                    <span className={`text-[10px] font-bold truncate max-w-[120px] ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
                      {formatFriendlyDate(due)}
                    </span>
                  )}
                </div>
                
                <input
                  id="modal-due-input"
                  type="date"
                  value={due}
                  onChange={(e) => setDue(e.target.value)}
                  className={`w-full border hover:border-indigo-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm px-4 py-3 rounded-xl transition-all font-medium cursor-pointer ${
                    isLight 
                      ? 'bg-slate-50/80 border-slate-200 text-slate-900 [color-scheme:light] focus:bg-white' 
                      : 'bg-slate-950/50 border-white/5 text-slate-100 [color-scheme:dark]'
                  }`}
                />

                {/* Quick Date Shortcuts */}
                <div className="flex items-center gap-1.5 mt-2">
                  <button
                    type="button"
                    onClick={() => setDue(getTodayISO())}
                    className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold tracking-wide transition-all cursor-pointer border ${
                      due === getTodayISO()
                        ? isLight ? 'bg-emerald-100 text-emerald-800 border-emerald-300 shadow-xs' : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 shadow-sm'
                        : isLight ? 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200' : 'bg-white/5 text-slate-400 border-white/5 hover:bg-white/10 hover:text-slate-200'
                    }`}
                  >
                    ✨ Hoje
                  </button>
                  <button
                    type="button"
                    onClick={() => setDue(getYesterdayISO())}
                    className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold tracking-wide transition-all cursor-pointer border ${
                      due === getYesterdayISO()
                        ? isLight ? 'bg-indigo-100 text-indigo-800 border-indigo-300 shadow-xs' : 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40 shadow-sm'
                        : isLight ? 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200' : 'bg-white/5 text-slate-400 border-white/5 hover:bg-white/10 hover:text-slate-200'
                    }`}
                  >
                    ⏳ Ontem
                  </button>
                  <span className={`text-[9.5px] ml-auto truncate ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                    {due === getTodayISO() ? 'Padrão: Hoje' : 'Data alterada'}
                  </span>
                </div>

                {type === 'fixos' && due && (
                  <p className={`text-[10px] mt-2 font-medium flex items-center gap-1.5 ${isLight ? 'text-indigo-600' : 'text-indigo-400'}`}>
                    <span>💡</span>
                    <span>
                      Válida para este mês no <strong>dia {parseInt(due.split('-')[2] || '1', 10)}</strong> e continuará nos próximos meses no mesmo dia.
                    </span>
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="mt-8 flex flex-col sm:flex-row gap-3">
            <button
              id="modal-save-btn"
              onClick={handleSubmit}
              className="flex-1 bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 text-white font-bold py-3.5 rounded-2xl text-xs uppercase tracking-wider shadow-lg shadow-indigo-500/10 hover:shadow-indigo-500/25 active:translate-y-0.5 transition-all text-center cursor-pointer"
            >
              {t('salvar', 'Salvar')}
            </button>
            <button
              onClick={onClose}
              className={`px-6 py-3.5 rounded-2xl border text-xs font-bold transition-all text-center cursor-pointer ${
                isLight 
                  ? 'border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100' 
                  : 'border-white/10 text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              {t('cancelar', 'Cancelar')}
            </button>
          </div>
        </motion.div>
      </div>

      {/* Full Screen Category Selection View Overlay */}
      {showCatDropdown && (
        <motion.div
          initial={{ opacity: 0, scale: 0.97, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: 15 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => e.stopPropagation()}
          className={`fixed inset-0 z-[120] flex flex-col p-4 sm:p-6 overflow-hidden select-none ${
            isLight ? 'bg-slate-50 text-slate-900' : 'bg-[#0b0f19] text-white'
          }`}
        >
          {/* Header with prominent Voltar button */}
          <div className={`flex items-center justify-between border-b pb-4 mb-3 gap-3 shrink-0 ${
            isLight ? 'border-slate-200' : 'border-white/10'
          }`}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowCatDropdown(false);
                setCatSearch('');
                setShowAddCustomCat(false);
              }}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl border font-bold text-xs shadow-md transition-all cursor-pointer group ${
                isLight 
                  ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-800' 
                  : 'bg-slate-900 hover:bg-slate-800 border-white/15 text-white'
              }`}
            >
              <ArrowLeft className="w-4 h-4 text-indigo-500 group-hover:-translate-x-1 transition-transform" />
              <span>Voltar ao Formulário</span>
            </button>

            <div className="text-right">
              <h3 className={`text-base sm:text-lg font-black uppercase tracking-wider flex items-center justify-end gap-2 ${
                isLight ? 'text-slate-900' : 'text-white'
              }`}>
                <span>📁 Central de Categorias</span>
              </h3>
              <p className={`text-[11px] hidden sm:block ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                Escolha uma categoria para sua movimentação ou crie uma nova
              </p>
            </div>
          </div>

          {/* Main Container */}
          <div className="flex-1 min-h-0 flex flex-col max-w-5xl w-full mx-auto space-y-4">
            {/* Search Input & Action Button */}
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between shrink-0">
              <div className="relative flex-1">
                <Search className={`w-4 h-4 absolute left-3.5 top-3.5 ${isLight ? 'text-slate-400' : 'text-slate-400'}`} />
                <input
                  type="text"
                  placeholder="Pesquisar categoria por nome (ex: futebol, mercado, academia...)"
                  value={catSearch}
                  onChange={(e) => setCatSearch(e.target.value)}
                  className={`w-full border text-xs pl-10 pr-4 py-3 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all ${
                    isLight 
                      ? 'bg-white border-slate-200 text-slate-900 placeholder:text-slate-400 shadow-xs' 
                      : 'bg-slate-900/90 border-white/10 text-white placeholder-slate-500 shadow-inner'
                  }`}
                />
                {catSearch && (
                  <button
                    type="button"
                    onClick={() => setCatSearch('')}
                    className={`absolute right-3.5 top-3.5 ${isLight ? 'text-slate-400 hover:text-slate-700' : 'text-slate-500 hover:text-white'}`}
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowAddCustomCat(true)}
                className="flex items-center justify-center gap-2 px-4 py-3 rounded-2xl text-xs font-bold transition-all border cursor-pointer bg-indigo-600 hover:bg-indigo-500 border-indigo-500 text-white shadow-lg shadow-indigo-600/30"
              >
                <Plus className="w-4 h-4" />
                <span>Nova Categoria</span>
              </button>
            </div>

            {/* Categories Grid Area (Full Height Scrollable) */}
            <div className="flex-1 overflow-y-auto pr-1">
              <div className={`flex items-center justify-between mb-3 text-[10px] uppercase font-extrabold tracking-wider px-1 ${
                isLight ? 'text-slate-500' : 'text-slate-400'
              }`}>
                <span>Todas as Categorias ({filteredCategories.length})</span>
                <span>💡 Pressione & segure p/ apagar</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5 pb-8">
                {/* Quick Create Card */}
                <div
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowAddCustomCat(true);
                  }}
                  className={`p-4 rounded-2xl border-2 border-dashed text-center cursor-pointer transition-all flex flex-col items-center justify-center min-h-[110px] group shadow-xs ${
                    isLight 
                      ? 'bg-white border-indigo-300 hover:border-indigo-500 hover:bg-indigo-50 text-indigo-700' 
                      : 'bg-slate-900/40 border-indigo-500/30 hover:border-indigo-400 hover:bg-indigo-600/10 text-indigo-300'
                  }`}
                >
                  <div className={`w-10 h-10 rounded-2xl border flex items-center justify-center mb-1.5 group-hover:scale-110 transition-transform ${
                    isLight 
                      ? 'bg-indigo-50 border-indigo-200 text-indigo-600' 
                      : 'bg-indigo-600/20 border-indigo-500/30 text-indigo-400'
                  }`}>
                    <Plus className="w-5 h-5" />
                  </div>
                  <span className={`text-xs font-extrabold uppercase tracking-wider ${
                    isLight ? 'text-indigo-700' : 'text-indigo-300'
                  }`}>
                    Criar Nova
                  </span>
                </div>

                {filteredCategories.map((item) => {
                  const isSelected = cat === item.value;
                  return (
                    <div
                      key={item.value}
                      onClick={(e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        if (!hasDraggedRef.current && !isLongPressRef.current) {
                          selectCategory(item);
                        }
                      }}
                      onMouseDown={(e) => handlePressStart(item, e)}
                      onMouseMove={(e) => handlePressMove(e)}
                      onMouseUp={(e) => handlePressEnd(item, e)}
                      onMouseLeave={handlePressCancel}
                      onTouchStart={(e) => handlePressStart(item, e)}
                      onTouchMove={(e) => handlePressMove(e)}
                      onTouchEnd={(e) => handlePressEnd(item, e)}
                      className={`group relative p-4 rounded-2xl text-center cursor-pointer transition-all border select-none min-h-[110px] flex flex-col items-center justify-center ${
                        isSelected
                          ? isLight 
                            ? 'bg-indigo-50 border-2 border-indigo-600 text-indigo-950 shadow-md scale-[1.02]' 
                            : 'bg-indigo-600/30 border-2 border-indigo-400 text-white shadow-xl shadow-indigo-600/25 scale-[1.02]'
                          : isLight 
                            ? 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50 hover:border-slate-300 shadow-xs' 
                            : 'bg-slate-900/60 border-white/10 text-slate-200 hover:bg-slate-800/80 hover:border-white/20'
                      }`}
                    >
                      {isSelected && (
                        <span className="absolute top-2 left-2 bg-indigo-600 text-white text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full flex items-center gap-1 shadow-sm">
                          <Check className="w-3 h-3" /> Atual
                        </span>
                      )}

                      {onDeleteCategory && (
                        <button
                          type="button"
                          title="Excluir Categoria"
                          onClick={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                            handlePressCancel();
                            setCategoryToDelete(item);
                          }}
                          className={`absolute top-2 right-2 p-1.5 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity z-10 cursor-pointer border ${
                            isLight 
                              ? 'bg-white hover:bg-rose-600 hover:text-white text-slate-500 border-slate-200 shadow-sm' 
                              : 'bg-slate-950/80 hover:bg-rose-600 text-slate-400 hover:text-white border-white/10'
                          }`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <span className="text-3xl sm:text-4xl mb-2 transition-transform group-hover:scale-110 drop-shadow-xs">
                        {item.icon}
                      </span>
                      <span className="text-xs uppercase font-extrabold tracking-wider truncate max-w-full px-1">
                        {item.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {/* Full Screen Custom Category Creator View Overlay */}
      {showAddCustomCat && (
        <motion.div
          initial={{ opacity: 0, scale: 0.98, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.98, y: 15 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => e.stopPropagation()}
          className={`fixed inset-0 z-[130] flex flex-col p-4 sm:p-6 overflow-hidden select-none ${
            isLight ? 'bg-slate-50 text-slate-900' : 'bg-[#0b0f19] text-white'
          }`}
        >
          {/* Header */}
          <div className={`flex items-center justify-between border-b pb-4 mb-4 gap-3 shrink-0 ${
            isLight ? 'border-slate-200' : 'border-white/10'
          }`}>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowAddCustomCat(false);
                }}
                className={`flex items-center gap-2 px-3.5 py-2.5 rounded-2xl border font-bold text-xs shadow-md transition-all cursor-pointer group ${
                  isLight 
                    ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-800' 
                    : 'bg-slate-900 hover:bg-slate-800 border-white/15 text-white'
                }`}
              >
                <ArrowLeft className="w-4 h-4 text-indigo-500 group-hover:-translate-x-1 transition-transform" />
                <span>Voltar pras Categorias</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowAddCustomCat(false);
                  setShowCatDropdown(false);
                }}
                className={`hidden sm:flex items-center gap-1.5 px-3 py-2.5 rounded-2xl border font-semibold text-xs transition-all cursor-pointer ${
                  isLight 
                    ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700' 
                    : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-300'
                }`}
              >
                <span>Voltar ao Formulário</span>
              </button>
            </div>

            <div className="text-right">
              <h3 className={`text-base sm:text-lg font-black uppercase tracking-wider flex items-center justify-end gap-2 ${
                isLight ? 'text-slate-900' : 'text-white'
              }`}>
                <Sparkles className="w-5 h-5 text-indigo-500" />
                <span>Criar Nova Categoria</span>
              </h3>
              <p className={`text-[11px] hidden sm:block ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                Personalize o nome e ícone para usar em seus lançamentos
              </p>
            </div>
          </div>

          {/* Main Content Area */}
          <div className="flex-1 min-h-0 flex flex-col max-w-3xl w-full mx-auto space-y-5 overflow-y-auto pr-1 pb-6">
            {/* Live Preview Card */}
            <div className={`p-5 rounded-3xl border flex items-center justify-between shadow-md ${
              isLight 
                ? 'bg-white border-indigo-200 text-slate-900' 
                : 'bg-gradient-to-r from-indigo-950/60 via-slate-900 to-slate-950 border-indigo-500/30 text-white'
            }`}>
              <div className="flex items-center gap-4">
                <div className={`w-14 h-14 rounded-2xl border-2 flex items-center justify-center text-3xl shadow-xs ${
                  isLight ? 'bg-indigo-50 border-indigo-200' : 'bg-indigo-600/20 border-indigo-400/50'
                }`}>
                  {customCatIcon || '📦'}
                </div>
                <div>
                  <span className={`text-[10px] uppercase tracking-widest font-extrabold block mb-0.5 ${
                    isLight ? 'text-indigo-600' : 'text-indigo-400'
                  }`}>
                    Pré-visualização da Categoria
                  </span>
                  <h4 className={`text-lg font-bold leading-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
                    {customCatName.trim() || 'Nome da Categoria'}
                  </h4>
                </div>
              </div>

              <div className={`hidden sm:flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold border ${
                isLight ? 'bg-indigo-50 border-indigo-200 text-indigo-700' : 'bg-indigo-500/10 border-indigo-500/20 text-indigo-300'
              }`}>
                <Sparkles className="w-3.5 h-3.5" />
                <span>Personalizada</span>
              </div>
            </div>

            {/* Input Name */}
            <div className="space-y-2">
              <label className={`text-xs font-extrabold uppercase tracking-wider block ${
                isLight ? 'text-slate-700' : 'text-slate-300'
              }`}>
                1. Nome da Categoria:
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Ex: Futebol, Studio Pilates, Pet Shop, Barbeiro..."
                  value={customCatName}
                  onChange={(e) => setCustomCatName(e.target.value)}
                  className={`w-full border text-sm sm:text-base px-4 py-3.5 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all ${
                    isLight 
                      ? 'bg-white border-slate-200 text-slate-900 placeholder:text-slate-400 shadow-xs' 
                      : 'bg-slate-900 border-white/20 text-white placeholder-slate-500 shadow-inner'
                  }`}
                />
                {customCatName && (
                  <button
                    type="button"
                    onClick={() => setCustomCatName('')}
                    className={`absolute right-3.5 top-3.5 ${isLight ? 'text-slate-400 hover:text-slate-700' : 'text-slate-400 hover:text-white'}`}
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Quick Suggestions */}
            <div className="space-y-2">
              <label className={`text-xs font-extrabold uppercase tracking-wider flex items-center justify-between ${
                isLight ? 'text-slate-700' : 'text-slate-300'
              }`}>
                <span>2. Sugestões de Categorias Populares:</span>
                <span className={`text-[10px] font-normal ${isLight ? 'text-indigo-600' : 'text-indigo-400'}`}>Toque para preencher rápido</span>
              </label>
              <div className="flex flex-wrap gap-2 max-h-[130px] overflow-y-auto p-1">
                {PRESET_SUGGESTIONS.map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setCustomCatIcon(preset.icon);
                      setCustomCatName(preset.label);
                    }}
                    className={`px-3 py-2 rounded-xl border text-xs font-medium flex items-center gap-2 transition-all cursor-pointer ${
                      customCatName === preset.label
                        ? 'bg-indigo-600 border-indigo-400 text-white shadow-md'
                        : isLight 
                          ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-800 shadow-xs' 
                          : 'bg-slate-900 hover:bg-slate-800 border-white/10 text-slate-300'
                    }`}
                  >
                    <span className="text-sm">{preset.icon}</span>
                    <span>{preset.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Emoji Selector */}
            <div className="space-y-2">
              <label className={`text-xs font-extrabold uppercase tracking-wider block ${
                isLight ? 'text-slate-700' : 'text-slate-300'
              }`}>
                3. Escolha o Ícone (Emoji):
              </label>
              <div className={`grid grid-cols-6 sm:grid-cols-10 md:grid-cols-12 gap-2 max-h-[180px] overflow-y-auto p-3 rounded-2xl border ${
                isLight ? 'bg-white border-slate-200 shadow-xs' : 'bg-slate-900/80 border-white/10'
              }`}>
                {EMOJI_OPTIONS.map((emoji, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setCustomCatIcon(emoji)}
                    className={`h-10 w-10 flex items-center justify-center rounded-xl text-xl transition-all cursor-pointer ${
                      customCatIcon === emoji
                        ? 'bg-indigo-600 text-white scale-110 shadow-lg ring-2 ring-indigo-400'
                        : isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-white/10 text-slate-200'
                    }`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className={`border-t pt-4 mt-auto flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0 max-w-3xl w-full mx-auto ${
            isLight ? 'border-slate-200' : 'border-white/10'
          }`}>
            <button
              type="button"
              onClick={() => {
                setShowAddCustomCat(false);
              }}
              className={`w-full sm:w-auto px-5 py-3 rounded-2xl border font-bold text-xs transition-all cursor-pointer ${
                isLight 
                  ? 'border-slate-200 text-slate-700 hover:bg-slate-100' 
                  : 'border-white/15 text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              Cancelar / Voltar
            </button>

            <button
              type="button"
              onClick={handleCreateCategory}
              disabled={!customCatName.trim()}
              className={`w-full sm:w-auto px-8 py-3.5 rounded-2xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-xl cursor-pointer ${
                customCatName.trim()
                  ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-600/30 active:scale-95'
                  : isLight 
                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed' 
                    : 'bg-slate-800 text-slate-500 border border-white/5 cursor-not-allowed'
              }`}
            >
              <Check className="w-4 h-4" />
              <span>Criar e Usar Categoria</span>
            </button>
          </div>
        </motion.div>
      )}

      {/* Confirmation Modal for Category Deletion */}
      {categoryToDelete && (
        <div className={`fixed inset-0 z-[130] flex items-center justify-center p-4 backdrop-blur-xs select-none ${
          isLight ? 'bg-slate-900/40' : 'bg-slate-950/80'
        }`}>
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            className={`p-6 rounded-3xl max-w-xs w-full shadow-2xl space-y-4 text-center relative z-[131] border ${
              isLight ? 'bg-white border-zinc-200 text-zinc-900' : 'bg-[#111114] border-white/[0.08] text-zinc-100'
            }`}
          >
            <div className={`w-14 h-14 rounded-2xl border flex items-center justify-center mx-auto text-3xl shadow-xs ${
              isLight ? 'bg-rose-50 border-rose-200 text-rose-600' : 'bg-rose-500/10 border-rose-500/20 text-rose-400 shadow-inner'
            }`}>
              {categoryToDelete.icon || '🗑️'}
            </div>
            <div>
              <h4 className={`text-sm font-extrabold uppercase tracking-wider ${
                isLight ? 'text-slate-900' : 'text-white'
              }`}>
                Excluir Categoria?
              </h4>
              <p className={`text-xs mt-1.5 leading-relaxed ${
                isLight ? 'text-slate-600' : 'text-slate-400'
              }`}>
                Tem certeza que deseja apagar a categoria <strong className={isLight ? 'text-slate-900 font-bold' : 'text-white'}>"{categoryToDelete.label}"</strong>?
              </p>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCategoryToDelete(null)}
                className={`flex-1 py-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                  isLight 
                    ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700' 
                    : 'bg-slate-900 hover:bg-slate-800 border-white/10 text-slate-300'
                }`}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onDeleteCategory) {
                    onDeleteCategory(categoryToDelete);
                  }
                  if (cat === categoryToDelete.value) {
                    setCat('outros');
                  }
                  setCategoryToDelete(null);
                }}
                className="flex-1 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-lg shadow-rose-600/30 transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Sim, Apagar
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
