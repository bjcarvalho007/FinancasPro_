import React, { useState, useEffect, useMemo, useRef } from 'react';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { formatDisplayDueDate, adjustDueToMonthKey } from './utils/dateUtils';
import { computeRadarSnapshot } from './utils/radarUtils';
import {
  onAuthStateChanged,
  signOut,
  User
} from 'firebase/auth';
import {
  collection,
  doc,
  query,
  where,
  onSnapshot,
  setDoc,
  deleteDoc,
  getDoc,
  getDocFromServer,
  updateDoc,
  limit
} from 'firebase/firestore';
import { Transaction, Category, Goal, Setting, AppNotification, ExtraEarning, ExtraGastoHistoryItem, CobrancaItem, CobrancaPayment, AppBroadcast } from './types';
import AuthScreen from './components/AuthScreen';
import SplashLoader from './components/SplashLoader';
import TransactionFormModal from './components/TransactionFormModal';
import DashboardAnalytics from './components/DashboardAnalytics';
import GoalsPanel from './components/GoalsPanel';
import SettingsPanel from './components/SettingsPanel';
import OnboardingTutorial from './components/OnboardingTutorial';
import ExtraEarningsManager from './components/ExtraEarningsManager';
import AdminPanel from './components/AdminPanel';
import GanhosModal from './components/GanhosModal';
import GroupedExpensesModal from './components/GroupedExpensesModal';
import UserProfileModal from './components/UserProfileModal';
import CobrancasWorkspace from './components/CobrancasWorkspace';
import AnimatedCurrency from './components/AnimatedCurrency';
import QuickSearchModal from './components/QuickSearchModal';
import { UserBroadcastBanner, FeedbackResponseModal } from './components/BroadcastFeedbackModals';
import { getActiveSeasonalConfig } from './utils/seasonalTheme';
import { SeasonalLightsGarland, SeasonalLogoAccent } from './components/SeasonalDecorations';
import { 
  TrendingUp, 
  Plus, 
  ChevronLeft, 
  ChevronRight, 
  ChevronDown,
  Globe,
  Check,
  Settings, 
  Target, 
  LogOut, 
  DollarSign, 
  Calendar, 
  Sparkles, 
  CheckCircle, 
  CheckCircle2,
  AlertCircle, 
  Bell, 
  FolderLock,
  Layers,
  ArrowRightLeft,
  LayoutDashboard,
  Receipt,
  Coins,
  CreditCard,
  ShieldCheck,
  Zap,
  ArrowRight,
  ArrowUp,
  MessageCircle,
  Clock,
  Crown,
  X,
  BellOff,
  VolumeX,
  Eye,
  EyeOff,
  Search,
  AlertTriangle,
  Smartphone,
  RefreshCw,
  Wallet,
  Users,
  HandCoins,
  MoreVertical,
  HelpCircle,
  ExternalLink,
  User as UserIcon,
  RotateCcw,
  Pencil,
  Trash2,
  Download,
  Share,
  PlusSquare
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { usePWAInstall } from './hooks/usePWAInstall';
import { LANGUAGES, Language, useLanguage, LanguageProvider, normalizeSafeCurrency } from './utils/i18n';

// Default built-in categories
const defaultCategories = [
  { icon: '🏠', label: 'Moradia', value: 'moradia' },
  { icon: '🛒', label: 'Mercado', value: 'mercado' },
  { icon: '🥩', label: 'Açougue / Carne', value: 'carne' },
  { icon: '🥖', label: 'Padaria', value: 'padaria' },
  { icon: '🚗', label: 'Transporte', value: 'transporte' },
  { icon: '⛽', label: 'Combustível', value: 'combustivel' },
  { icon: '⚽', label: 'Futebol / Esportes', value: 'futebol' },
  { icon: '🏋️', label: 'Academia / Fitness', value: 'academia' },
  { icon: '🏥', label: 'Saúde', value: 'saude' },
  { icon: '💊', label: 'Farmácia', value: 'farmacia' },
  { icon: '📚', label: 'Educação', value: 'educacao' },
  { icon: '💈', label: 'Barbeiro / Salão', value: 'barbeiro' },
  { icon: '✨', label: 'Estética / Beleza', value: 'estetica' },
  { icon: '🎮', label: 'Lazer & Jogos', value: 'lazer' },
  { icon: '🍽️', label: 'Restaurantes', value: 'restaurante' },
  { icon: '🛵', label: 'Delivery / Ifood', value: 'delivery' },
  { icon: '💳', label: 'Stream', value: 'assinaturas' },
  { icon: '🌐', label: 'Internet', value: 'comunicacao' },
  { icon: '🐾', label: 'Pets', value: 'pet' },
  { icon: '👕', label: 'Roupas', value: 'vestuario' },
  { icon: '🛋️', label: 'Casa / Móveis', value: 'casa' },
  { icon: '📈', label: 'Invest.', value: 'investimento' },
  { icon: '📄', label: 'Taxas / Imposto', value: 'imposto' },
  { icon: '💧', label: 'Água', value: 'agua' },
  { icon: '⚡', label: 'Energia', value: 'energia' },
  { icon: '🔥', label: 'Gás', value: 'gas' },
  { icon: '🎁', label: 'Presentes / Mimo', value: 'presentes' },
  { icon: '✈️', label: 'Viagem', value: 'viagem' },
  { icon: '💳', label: 'Cartão', value: 'cartao' },
  { icon: '📦', label: 'Outros', value: 'outros' }
];

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding)
    .replace(/\-/g, '+')
    .replace(/_/g, '/');

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export { formatDisplayDueDate, adjustDueToMonthKey };

const saveLocalUserCache = (uid: string, key: string, data: any) => {
  try {
    if (data === null || data === undefined) {
      localStorage.removeItem(`finpro_cache_${key}_${uid}`);
    } else {
      localStorage.setItem(`finpro_cache_${key}_${uid}`, JSON.stringify(data));
    }
  } catch (e) {
    // ignore quota errors
  }
};

const getLocalUserCache = (uid: string, key: string, fallback: any) => {
  try {
    const raw = localStorage.getItem(`finpro_cache_${key}_${uid}`);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
};

function MainApp() {
  const [user, setUser] = useState<User | null>(null);
  const [loadingUser, setLoadingUser] = useState<boolean>(true);
  const [userProfile, setUserProfile] = useState<any | null>(null);
  const [loadingProfile, setLoadingProfile] = useState<boolean>(true);
  
  // App Data State loaded directly from Firestore
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [settings, setSettings] = useState<Setting | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [adminUnreadNewUsersCount, setAdminUnreadNewUsersCount] = useState<number>(0);
  const [appBroadcasts, setAppBroadcasts] = useState<AppBroadcast[]>([]);
  const [dismissedBroadcastIds, setDismissedBroadcastIds] = useState<Record<string, boolean>>({});
  const [feedbackModalBroadcast, setFeedbackModalBroadcast] = useState<AppBroadcast | null>(null);
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState<boolean>(false);
  const [isFirebaseOffline, setIsFirebaseOffline] = useState<boolean>(false);
  const [minSplashLoading, setMinSplashLoading] = useState<boolean>(true);
  const pushSyncInFlightRef = useRef<boolean>(false);
  const lastPushSubscribeAtRef = useRef<number>(0);
  const lastSyncedBillsSignatureRef = useRef<string>('');
  const adminSeenNotifIdsRef = useRef<Set<string>>(new Set());
  const adminNotifInitializedRef = useRef<boolean>(false);
  const userSeenBroadcastIdsRef = useRef<Set<string>>(new Set());
  const userBroadcastsInitRef = useRef<boolean>(false);
  
  // Instant local user data hydration from cache upon authentication
  useEffect(() => {
    if (!user) return;
    const uid = user.uid;

    const cachedProfile = getLocalUserCache(uid, 'profile', null);
    if (cachedProfile && typeof cachedProfile === 'object') {
      setUserProfile(cachedProfile);
      setLoadingProfile(false);
    }

    const cachedTxs = getLocalUserCache(uid, 'txs', null);
    if (cachedTxs && Array.isArray(cachedTxs) && cachedTxs.length > 0) {
      const sanitizedTxs = cachedTxs
        .filter((t: any) => t && typeof t === 'object')
        .map((t: any, idx: number) => ({
          ...t,
          id: String(t.id || `cached_tx_${idx}`),
          name: String(t.name || 'Despesa'),
          amount: Number(t.amount) || 0,
          paid_amount: Number(t.paid_amount) || 0
        }));
      if (sanitizedTxs.length > 0) setTransactions(sanitizedTxs);
    }

    const cachedCats = getLocalUserCache(uid, 'cats', null);
    if (cachedCats && Array.isArray(cachedCats) && cachedCats.length > 0) {
      setCategories(cachedCats.filter((c: any) => c && typeof c === 'object'));
    }

    const cachedGoals = getLocalUserCache(uid, 'goals', null);
    if (cachedGoals && Array.isArray(cachedGoals) && cachedGoals.length > 0) {
      setGoals(cachedGoals.filter((g: any) => g && typeof g === 'object'));
    }

    const cachedSettings = getLocalUserCache(uid, 'settings', null);
    if (cachedSettings && typeof cachedSettings === 'object') {
      setSettings(cachedSettings);
      if (cachedSettings.theme === 'light' || cachedSettings.theme === 'dark') {
        setTheme(cachedSettings.theme);
      }
      if (cachedSettings.currency) {
        setCurrency(normalizeSafeCurrency(cachedSettings.currency));
      }
    }

    const cachedNotifs = getLocalUserCache(uid, 'notifs', null);
    if (cachedNotifs && Array.isArray(cachedNotifs) && cachedNotifs.length > 0) {
      setNotifications(cachedNotifs.filter((n: any) => n && typeof n === 'object'));
    }
  }, [user?.uid]);
  
  // Dynamic splash introduction experience with time greeting and animated emblem (~2400ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setMinSplashLoading(false);
    }, 2400);
    return () => clearTimeout(timer);
  }, []);

  // Remove any legacy unauthenticated username cache so logged-out startup never leaks names
  useEffect(() => {
    try {
      localStorage.removeItem('finpro_last_username');
    } catch (e) {}
  }, []);
  
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [currency, setCurrency] = useState<'BRL' | 'USD' | 'EUR'>('BRL');
  const [showScrollTop, setShowScrollTop] = useState<boolean>(false);

  const { lang, setLang, t, monthsList, formatMonthKey, formatCurrency: i18nFormatCurrency } = useLanguage();

  const handleMainScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const scrollTop = e.currentTarget.scrollTop;
    if (scrollTop > 140) {
      setShowScrollTop(true);
    } else {
      setShowScrollTop(false);
    }
  };

  const scrollToTop = () => {
    const container = document.getElementById('main-scroller-view');
    if (container) {
      container.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Ledger timeline Navigation state
  const [calendarDate, setCalendarDate] = useState<Date>(new Date());
  const currentMonthKey = `${calendarDate.getFullYear()}-${String(calendarDate.getMonth() + 1).padStart(2, '0')}`;

  // Tabs context
  const [activeTab, setActiveTab] = useState<'contas' | 'fixos' | 'variaveis' | 'parcelas' | 'dashboard' | 'goals' | 'settings' | 'admin'>('dashboard');
  
  // Layout and sorting settings for transactions categories (fixos, variaveis, parcelas)
  const [tabLayout, setTabLayout] = useState<'detalhado' | 'lista'>('lista');
  const [tabSortBy, setTabSortBy] = useState<'cadastro' | 'nome' | 'valor' | 'vencimento'>('cadastro');
  const [tabStatusFilter, setTabStatusFilter] = useState<'all' | 'pending' | 'paid'>('all');
  const [tabSearchQuery, setTabSearchQuery] = useState<string>('');
  const [selectedDetailTxId, setSelectedDetailTxId] = useState<string | null>(null);
  const [detailPartialPayStr, setDetailPartialPayStr] = useState<string>('');

  // Privacy mode (mask monetary figures across UI) & Quick Search Modal (Ctrl+K)
  const [hideValues, setHideValues] = useState<boolean>(() => {
    try {
      return localStorage.getItem('finpro_privacy_mode') === 'true';
    } catch {
      return false;
    }
  });
  const [isQuickSearchOpen, setIsQuickSearchOpen] = useState<boolean>(false);

  const togglePrivacyMode = () => {
    setHideValues((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('finpro_privacy_mode', String(next));
      } catch {}
      return next;
    });
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsQuickSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Custom Toasts and Alerts (with optional Undo support)
  const [toastMessage, setToastMessage] = useState<string>('');
  const [toastType, setToastType] = useState<'success' | 'error' | 'warning'>('success');
  const [showToast, setShowToast] = useState<boolean>(false);
  const [toastAction, setToastAction] = useState<{ label: string; onClick: () => void } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [launchNotice, setLaunchNotice] = useState<{
    id: string;
    txId?: string;
    kind: 'new' | 'extra' | 'installment';
    badge: string;
    title: string;
    subtitle: string;
    amount: number;
  } | null>(null);
  const [recentlyLaunchedTxId, setRecentlyLaunchedTxId] = useState<string | null>(null);
  const launchNoticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recentHighlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerLaunchNotice = (data: {
    txId?: string;
    kind: 'new' | 'extra' | 'installment';
    badge: string;
    title: string;
    subtitle: string;
    amount: number;
  }) => {
    if (launchNoticeTimerRef.current) {
      clearTimeout(launchNoticeTimerRef.current);
      launchNoticeTimerRef.current = null;
    }
    if (recentHighlightTimerRef.current) {
      clearTimeout(recentHighlightTimerRef.current);
      recentHighlightTimerRef.current = null;
    }
    setLaunchNotice({ ...data, id: String(Date.now()) });
    launchNoticeTimerRef.current = setTimeout(() => {
      setLaunchNotice(null);
    }, 4200);

    if (data.txId) {
      setRecentlyLaunchedTxId(data.txId);
      recentHighlightTimerRef.current = setTimeout(() => {
        setRecentlyLaunchedTxId(null);
      }, 8000);
    }
  };

  useEffect(() => {
    return () => {
      if (launchNoticeTimerRef.current) clearTimeout(launchNoticeTimerRef.current);
      if (recentHighlightTimerRef.current) clearTimeout(recentHighlightTimerRef.current);
    };
  }, []);
  const [floatingAlert, setFloatingAlert] = useState<{ id: string; title: string; desc: string; type: string } | null>(null);
  const [expiringBillsList, setExpiringBillsList] = useState<{ item: Transaction; diffInDays: number; isOverdue: boolean }[]>([]);
  const [isExpiringBillsModalOpen, setIsExpiringBillsModalOpen] = useState<boolean>(false);
  const [dismissedAlerts, setDismissedAlerts] = useState<Record<string, boolean>>({});
  const [showUpdateAlert, setShowUpdateAlert] = useState<boolean>(false);
  const [isPremiumAlertDismissed, setIsPremiumAlertDismissed] = useState<boolean>(false);
  const [isTrialAlertDismissed, setIsTrialAlertDismissed] = useState<boolean>(false);
  const [showUsernamePromptModal, setShowUsernamePromptModal] = useState<boolean>(false);
  const [newUsernameInput, setNewUsernameInput] = useState<string>('');
  const [usernameSaving, setUsernameSaving] = useState<boolean>(false);
  const [sessionClosedAlert, setSessionClosedAlert] = useState<boolean>(false);

  // Native & Background Push Notifications State
  const [pushPermissionStatus, setPushPermissionStatus] = useState<NotificationPermission | 'unsupported'>('default');
  const [isPushBannerDismissed, setIsPushBannerDismissed] = useState<boolean>(() => {
    return localStorage.getItem('financaspro_push_banner_dismissed') === 'true';
  });
  const [isTestingPush, setIsTestingPush] = useState<boolean>(false);
  const [testPushCountdown, setTestPushCountdown] = useState<number | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setPushPermissionStatus(Notification.permission);
    } else {
      setPushPermissionStatus('unsupported');
    }
  }, []);

  const handleRequestPushPermission = async () => {
    const isInIframe = window.self !== window.top;
    if (isInIframe) {
      setToastMessage('⚠️ Para ativar notificações no celular ou computador, abra o app em uma aba própria!');
      setToastType('warning');
      setShowToast(true);
      window.open(window.location.href, '_blank');
      return;
    }

    if (!('Notification' in window) || !('serviceWorker' in navigator)) {
      setToastMessage('Notificações não são suportadas neste navegador ou dispositivo.');
      setToastType('warning');
      setShowToast(true);
      setTimeout(() => setShowToast(false), 4000);
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      setPushPermissionStatus(permission);
      if (permission === 'granted') {
        setToastMessage('🔔 Notificações permitidas! Registrando seu dispositivo no servidor...');
        setToastType('success');
        setShowToast(true);
        if (user) {
          const sub = await silentAutoSubscribe(user, transactions, true);
          if (sub) {
            setToastMessage('✅ Dispositivo registrado com sucesso! Você receberá alertas mesmo com o app fechado.');
          } else {
            setToastMessage('⚠️ Permissão concedida. Finalizando sincronização em segundo plano...');
          }
        }
        setShowToast(true);
        setTimeout(() => setShowToast(false), 4500);
      } else if (permission === 'denied') {
        setToastMessage('As notificações foram bloqueadas no navegador. Toque no ícone de configurações/cadeado da barra de endereço para permitir.');
        setToastType('error');
        setShowToast(true);
        setTimeout(() => setShowToast(false), 5000);
      } else {
        setToastMessage('Permissão de notificações não foi concedida.');
        setToastType('warning');
        setShowToast(true);
        setTimeout(() => setShowToast(false), 4000);
      }
    } catch (e) {
      setToastMessage('Falha ao ativar notificações.');
      setToastType('error');
      setShowToast(true);
      setTimeout(() => setShowToast(false), 4000);
    }
  };

  const handleTriggerPushNow = async () => {
    if (!user) return;
    try {
      setToastMessage('⏳ Verificando contas e disparando notificação imediata...');
      setToastType('info');
      setShowToast(true);

      // Re-register push subscription and sync bills + cobrancas + goals first
      const sub = await silentAutoSubscribe(user, transactions, true);

      const res = await fetch('/api/push/trigger-now', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          userId: user.uid,
          subscription: sub,
          bills: buildSyncBillsPayload(transactions),
          cobrancas: Array.isArray(settings?.cobrancas) ? settings.cobrancas : [],
          goals: Array.isArray(goals) ? goals : [],
          settingsSummary: settings
            ? {
                income: settings.income,
                balance: settings.balance,
                monthlyIncome: settings.monthlyIncome,
                monthlyBalance: settings.monthlyBalance,
                extras: settings.extras
              }
            : null,
          alertThresholdDays: settings?.alertThresholdDays ?? 3
        })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Falha ao disparar.');
      }
      if (data.result && data.result.sent > 0) {
        setToastMessage(`✅ Notificação despachada com sucesso para ${data.result.sent} aparelho(s)!`);
        setToastType('success');
      } else {
        setToastMessage('ℹ️ Varredura realizada com sucesso.');
        setToastType('info');
      }
      setShowToast(true);
      setTimeout(() => setShowToast(false), 5000);
    } catch (err: any) {
      setToastMessage(err.message || 'Erro ao disparar alerta imediato.');
      setToastType('error');
      setShowToast(true);
      setTimeout(() => setShowToast(false), 4000);
    }
  };

  const handleTestBackgroundPush = async (delaySeconds: number = 10) => {
    if (!user) return;
    try {
      setIsTestingPush(true);
      const sub = await silentAutoSubscribe(user, transactions, true);

      const res = await fetch('/api/push/test-background', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          userId: user.uid, 
          delaySeconds,
          subscription: sub,
          bills: buildSyncBillsPayload(transactions),
          cobrancas: Array.isArray(settings?.cobrancas) ? settings.cobrancas : [],
          goals: Array.isArray(goals) ? goals : [],
          settingsSummary: settings
            ? {
                income: settings.income,
                balance: settings.balance,
                monthlyIncome: settings.monthlyIncome,
                monthlyBalance: settings.monthlyBalance,
                extras: settings.extras
              }
            : null,
          alertThresholdDays: settings?.alertThresholdDays ?? 3
        })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Falha ao agendar teste.');
      }

      setToastMessage(`⏰ Teste agendado para daqui a ${delaySeconds}s! Bloqueie a tela ou feche o app agora.`);
      setToastType('info');
      setShowToast(true);

      setTestPushCountdown(delaySeconds);
      let count = delaySeconds;
      const interval = setInterval(() => {
        count--;
        if (count <= 0) {
          clearInterval(interval);
          setTestPushCountdown(null);
          setIsTestingPush(false);
        } else {
          setTestPushCountdown(count);
        }
      }, 1000);
    } catch (err: any) {
      setIsTestingPush(false);
      setTestPushCountdown(null);
      setToastMessage(err.message || 'Erro ao disparar teste em segundo plano.');
      setToastType('error');
      setShowToast(true);
      setTimeout(() => setShowToast(false), 4000);
    }
  };
  useEffect(() => {
    setDismissedAlerts({});
  }, [currentMonthKey]);

  // Frequency and Silence Handlers for Expiring Bills Modal Pop-up
  const handleSnoozeAlerts = (days: number) => {
    const snoozeUntil = Date.now() + days * 24 * 60 * 60 * 1000;
    localStorage.setItem('financaspro_bills_snooze_until', snoozeUntil.toString());
    localStorage.removeItem('financaspro_bills_never_show');
    sessionStorage.setItem('financaspro_bills_modal_dismissed_session', 'true');
    setIsExpiringBillsModalOpen(false);
    setToastMessage(`Alertas de vencimento silenciados por ${days} dia(s).`);
    setToastType('warning');
    setShowToast(true);
    setTimeout(() => setShowToast(false), 4000);
  };

  const handleNeverShowAlerts = () => {
    localStorage.setItem('financaspro_bills_never_show', 'true');
    localStorage.removeItem('financaspro_bills_snooze_until');
    sessionStorage.setItem('financaspro_bills_modal_dismissed_session', 'true');
    setIsExpiringBillsModalOpen(false);
    setToastMessage('Pop-up de vencimentos desativado. Você ainda pode visualizar suas contas pelo ícone de sino.');
    setToastType('warning');
    setShowToast(true);
    setTimeout(() => setShowToast(false), 4000);
  };

  const handleCloseModalSession = () => {
    sessionStorage.setItem('financaspro_bills_modal_dismissed_session', 'true');
    setIsExpiringBillsModalOpen(false);
  };

  // Floating Action Support Widget State
  const [isSupportOpen, setIsSupportOpen] = useState<boolean>(false);
  const [isRecentItemsOpen, setIsRecentItemsOpen] = useState<boolean>(false);

  // Modal display parameters
  const [isAddOpen, setIsAddOpen] = useState<boolean>(false);
  const [isQuickInstallmentOpen, setIsQuickInstallmentOpen] = useState<boolean>(false);
  const [quickInstallmentTxId, setQuickInstallmentTxId] = useState<string>('');
  const [quickInstallmentValueStr, setQuickInstallmentValueStr] = useState<string>('');
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  
  // Custom confirmation dialog state
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
    confirmText?: string;
    cancelText?: string;
    classNameConfirm?: string;
    showThreeButtons?: boolean;
    confirmText2?: string;
    classNameConfirm2?: string;
    onConfirm2?: () => void;
    confirmText3?: string;
    classNameConfirm3?: string;
    onConfirm3?: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });
  const [isPayOpen, setIsPayOpen] = useState<boolean>(false);
  const [payTransactionId, setPayTransactionId] = useState<string | null>(null);
  const [confirmValueStr, setConfirmValueStr] = useState<string>('');
  const [isPendingDebtListOpen, setIsPendingDebtListOpen] = useState<boolean>(false);
  const [installmentInputs, setInstallmentInputs] = useState<Record<string, string>>({});
  const [extraGastoInputs, setExtraGastoInputs] = useState<Record<string, string>>({});
  const [extensionInputs, setExtensionInputs] = useState<Record<string, number>>({});

  // Income parameters custom configuration trigger modal
  const [isIncomeOpen, setIsIncomeOpen] = useState<boolean>(false);
  const [ganhosInitialEnv, setGanhosInitialEnv] = useState<'renda' | 'extras'>('renda');
  const [isCobrancasOpen, setIsCobrancasOpen] = useState<boolean>(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState<boolean>(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const [isPWAInstallGuideOpen, setIsPWAInstallGuideOpen] = useState<boolean>(false);
  const { isInstallable: isPWAInstallable, isInstalled: isPWAInstalled, isIOS: isIOSDevice, isInIframe: isAppInIframe, install: promptPWAInstall } = usePWAInstall();
  const seasonalConfig = useMemo(() => getActiveSeasonalConfig(), []);
  const [isLogoutOpen, setIsLogoutOpen] = useState<boolean>(false);
  const [tempIncomeStr, setTempIncomeStr] = useState<string>('');
  const [tempBalanceStr, setTempBalanceStr] = useState<string>('');
  const [tempExtraStr, setTempExtraStr] = useState<string>('');
  const [isTutorialOpen, setIsTutorialOpen] = useState<boolean>(false);
  const [showPaymentInfoModal, setShowPaymentInfoModal] = useState<boolean>(false);
  const [selectedPaymentPlan, setSelectedPaymentPlan] = useState<'1_month' | '3_months' | '6_months'>('1_month');
  const [manualPaymentId, setManualPaymentId] = useState<string>('');
  const [verifyingManual, setVerifyingManual] = useState<boolean>(false);
  const [autoSyncingPayment, setAutoSyncingPayment] = useState<boolean>(false);
  const [checkoutLoading, setCheckoutLoading] = useState<boolean>(false);
  const checkoutStartedAtRef = useRef<number>(0);
  const syncInFlightRef = useRef<boolean>(false);
  const initialAutoSyncDoneForUidRef = useRef<string>('');
  const [showCelebrationModal, setShowCelebrationModal] = useState<boolean>(false);
  const [celebratedTx, setCelebratedTx] = useState<{ name: string; amount: number } | null>(null);
  const [selectedGroupedExpenseName, setSelectedGroupedExpenseName] = useState<string | null>(null);
  const [isGroupVariableEnabled, setIsGroupVariableEnabled] = useState<boolean>(true);

  // Pull to refresh support variables
  const [startY, setStartY] = useState<number>(0);
  const [pullProgress, setPullProgress] = useState<number>(0);

  const monthsPortuguese = monthsList;

  const VIP_EMAILS = useMemo(() => [
    'bjcarvalho07@gmail.com', 
    'msouzacintia600@gmail.com', 
    'teste@gmail.com'
  ], []);

  const isVIP = useMemo(() => {
    return !!(user && user.email && VIP_EMAILS.includes(user.email.toLowerCase().trim()));
  }, [user, VIP_EMAILS]);

  const ADMIN_EMAILS = useMemo(() => ['bjcarvalho07@gmail.com'], []);

  const isAdmin = useMemo(() => {
    return !!(user && user.email && ADMIN_EMAILS.includes(user.email.toLowerCase().trim()));
  }, [user, ADMIN_EMAILS]);

  const timeGreeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) {
      return t('bomDia');
    } else if (hour >= 12 && hour < 18) {
      return t('boaTarde');
    } else {
      return t('boaNoite');
    }
  }, [t, lang]);

  const formattedUserName = useMemo(() => {
    if (!user) return '';
    const rawUsername = typeof userProfile?.username === 'string' ? userProfile.username.trim() : '';
    if (rawUsername !== '') {
      return rawUsername;
    }
    const rawProfileName = typeof userProfile?.name === 'string' ? userProfile.name.trim() : '';
    if (rawProfileName !== '') {
      return rawProfileName;
    }
    const rawProfileDisplay = typeof userProfile?.displayName === 'string' ? userProfile.displayName.trim() : '';
    if (rawProfileDisplay !== '') {
      return rawProfileDisplay;
    }
    const rawDisplay = typeof user.displayName === 'string' ? user.displayName.trim() : '';
    if (rawDisplay !== '') {
      return rawDisplay;
    }
    if (typeof user.email === 'string' && user.email.trim() !== '') {
      const emailPrefix = user.email.split('@')[0] || 'Usuário';
      return emailPrefix.charAt(0).toUpperCase() + emailPrefix.slice(1);
    }
    return 'Usuário';
  }, [user, userProfile?.username, userProfile?.name, userProfile?.displayName]);

  const isWithinFiveDaysTrial = useMemo(() => {
    if (!user) return false;
    let creationDateStr = userProfile?.createdAt;
    
    let creationTime = Date.now();
    if (creationDateStr) {
      creationTime = Date.parse(creationDateStr);
    } else if (user.metadata.creationTime) {
      creationTime = Date.parse(user.metadata.creationTime);
    }
    
    const diff = Date.now() - creationTime;
    const fiveDaysInMs = 5 * 24 * 60 * 60 * 1000;
    return diff >= 0 && diff < fiveDaysInMs;
  }, [user, userProfile]);

  const hasActiveSubscription = useMemo(() => {
    if (!userProfile) return false;
    
    if (userProfile.assinante !== true || !userProfile.dataVencimento) {
      return false;
    }
    
    const expiryTime = Date.parse(userProfile.dataVencimento);
    if (isNaN(expiryTime)) return false;
    
    return Date.now() <= expiryTime;
  }, [userProfile]);

  const subExpiryDetails = useMemo(() => {
    if (!userProfile || userProfile.assinante !== true || !userProfile.dataVencimento) {
      return null;
    }
    
    const expiryTime = Date.parse(userProfile.dataVencimento);
    if (isNaN(expiryTime)) return null;
    
    const diffMs = expiryTime - Date.now();
    if (diffMs <= 0) return null;
    
    const diffHours = Math.ceil(diffMs / (1000 * 60 * 60));
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    
    let daysText = '';
    if (diffHours <= 24) {
      daysText = 'menos de 24 horas';
    } else if (diffDays === 1) {
      daysText = '1 dia';
    } else {
      daysText = `${diffDays} dias`;
    }

    const expiryFormatted = new Date(expiryTime).toLocaleDateString('pt-BR');

    // Alerta ativo quando faltarem 3 dias ou menos para expirar
    return {
      diffMs,
      diffDays,
      diffHours,
      daysText,
      expiryFormatted,
      isEndingSoon: diffDays <= 3.1
    };
  }, [userProfile]);

  const freeTrialExpiryDetails = useMemo(() => {
    // Only for FREE / trial users (not VIP and not active subscribers)
    if (!user || isVIP || hasActiveSubscription) {
      return null;
    }

    let trialExpiryTime: number | null = null;
    if (userProfile?.dataVencimento) {
      trialExpiryTime = Date.parse(userProfile.dataVencimento);
    } else {
      let creationTime = Date.now();
      if (userProfile?.createdAt) {
        creationTime = Date.parse(userProfile.createdAt);
      } else if (user.metadata.creationTime) {
        creationTime = Date.parse(user.metadata.creationTime);
      }
      trialExpiryTime = creationTime + 5 * 24 * 60 * 60 * 1000;
    }

    if (!trialExpiryTime || isNaN(trialExpiryTime)) return null;

    const diffMs = trialExpiryTime - Date.now();
    if (diffMs <= 0) return null; // Already expired trial, blocked overlay handles it

    const diffHours = Math.ceil(diffMs / (1000 * 60 * 60));
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

    let daysText = '';
    if (diffHours <= 24) {
      daysText = 'menos de 24 horas';
    } else if (diffDays === 1) {
      daysText = '1 dia';
    } else {
      daysText = `${diffDays} dias`;
    }

    const expiryFormatted = new Date(trialExpiryTime).toLocaleDateString('pt-BR');

    return {
      diffMs,
      diffDays,
      diffHours,
      daysText,
      expiryFormatted,
      isTrialEndingSoon: true
    };
  }, [user, isVIP, hasActiveSubscription, userProfile]);

  const isSubscriptionEndingSoon = Boolean(subExpiryDetails?.isEndingSoon);

  const hasAccess = isVIP || isWithinFiveDaysTrial || hasActiveSubscription;
  const isBlocked = !!(user && !hasAccess);

  // Validate Firestore Access on Boot as mandated by Skill rules
  useEffect(() => {
    async function testConnection() {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (error) {
        if (error instanceof Error) {
          if (error.message.includes('the client is offline') || error.message.includes('Failed to get document')) {
            console.warn("Firebase connection checked: Sandbox/database offline state detected. Showing helpful guidelines.");
            setIsFirebaseOffline(true);
          }
        }
      }
    }
    testConnection();
  }, []);

  const buildSyncBillsPayload = (sourceTxs: Transaction[]) =>
    (sourceTxs || [])
      .filter(t => t && !String(t.id || '').startsWith('v_'))
      .map(t => ({
        id: t.id,
        name: t.name,
        due: t.due,
        cat: t.cat,
        amount: t.amount || t.total_parcelado || 0,
        total_parcelado: t.total_parcelado,
        extra_gasto: t.extra_gasto,
        extra_gastos_history: t.extra_gastos_history,
        installmentsCount: t.installmentsCount,
        paid_amount: t.paid_amount || 0,
        type: t.type,
        monthKey: t.monthKey,
        masterId: t.masterId,
        is_skipped: t.is_skipped,
        keep_showing: t.keep_showing,
        extension_months: t.extension_months,
        target_payoff_month: t.target_payoff_month,
        target_payoff_date: t.target_payoff_date,
        createdAt: t.createdAt,
        updatedAt: t.updatedAt
      }));

  const syncBillsToPushServer = (
    uid: string,
    billsSource: Transaction[],
    currentSettings?: Setting | null,
    currentGoals?: Goal[]
  ) => {
    if (!uid) return;
    const billsPayload = buildSyncBillsPayload(billsSource);
    const cobrancasPayload = Array.isArray(currentSettings?.cobrancas) ? currentSettings!.cobrancas : [];
    const goalsPayload = Array.isArray(currentGoals) ? currentGoals : [];
    const threshold = currentSettings?.alertThresholdDays ?? 3;
    const settingsSummary = currentSettings
      ? {
          income: currentSettings.income,
          balance: currentSettings.balance,
          monthlyIncome: currentSettings.monthlyIncome,
          monthlyBalance: currentSettings.monthlyBalance,
          extras: currentSettings.extras
        }
      : null;

    if (billsPayload.length === 0 && cobrancasPayload.length === 0 && goalsPayload.length === 0) return;

    const signature = JSON.stringify({
      uid,
      bills: billsPayload.map(b => [b.id, b.due, b.amount, b.paid_amount, b.monthKey, b.is_skipped ? 1 : 0, b.extra_gasto || 0]),
      cobrancas: cobrancasPayload.map(c => [c.id, c.status, c.dueDate, c.paidAmount, c.remainingAmount, c.monthKey, (c.payments || []).length]),
      goals: goalsPayload.map(g => [g.id, g.currentAmount, g.targetAmount, g.deadline]),
      threshold,
      inc: settingsSummary?.income || 0
    });
    if (lastSyncedBillsSignatureRef.current === signature) {
      return;
    }
    lastSyncedBillsSignatureRef.current = signature;
    fetch('/api/push/sync-bills', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: uid,
        bills: billsPayload,
        cobrancas: cobrancasPayload,
        goals: goalsPayload,
        settingsSummary,
        alertThresholdDays: threshold
      })
    }).catch(() => {});
  };

  const silentAutoSubscribe = async (currentUser: User, currentBills?: any[], force: boolean = false) => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      console.warn('[PUSH] Notificações ou PushManager não suportados no ambiente.');
      return null;
    }
    if (Notification.permission !== 'granted') {
      console.log('[PUSH] Permissão de notificações ainda não concedida:', Notification.permission);
      return null;
    }
    if (!force && (pushSyncInFlightRef.current || (Date.now() - lastPushSubscribeAtRef.current < 4000))) {
      return null;
    }

    pushSyncInFlightRef.current = true;
    try {
      let reg = await navigator.serviceWorker.getRegistration();
      if (!reg) {
        reg = await navigator.serviceWorker.register('/sw.js');
      }
      await navigator.serviceWorker.ready;
      
      const keyResponse = await fetch('/api/push/vapid-public-key');
      if (!keyResponse.ok) return null;
      const { publicKey } = await keyResponse.json();
      if (!publicKey || publicKey.length < 65) {
        console.warn('Chave VAPID recebida inválida.');
        return null;
      }

      let sub = await reg.pushManager.getSubscription();

      // Check if existing sub is valid for the current key
      if (sub) {
        try {
          const expectedKeyArray = urlBase64ToUint8Array(publicKey);
          const rawKey = sub.options.applicationServerKey;
          let match = false;
          if (rawKey) {
            const rawKeyArray = new Uint8Array(rawKey);
            if (rawKeyArray.length === expectedKeyArray.length) {
              match = rawKeyArray.every((byte, idx) => byte === expectedKeyArray[idx]);
            }
          }
          if (!match) {
            console.log('🔄 [PUSH] Chave VAPID atualizada no servidor. Renovando assinatura push local...');
            await sub.unsubscribe();
            sub = null;
          }
        } catch (subErr) {
          await sub.unsubscribe().catch(() => {});
          sub = null;
        }
      }

      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey)
        });
      }

      // 1. Post subscription and complete current bills/cobrancas/goals to Express backend for OS background push
      const billsToSend = (currentBills && currentBills.length > 0) ? currentBills : transactions;
      const idToken = await currentUser.getIdToken().catch(() => null);
      const subscribeRes = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(idToken ? { Authorization: `Bearer ${idToken}` } : {})
        },
        body: JSON.stringify({
          userId: currentUser.uid,
          subscription: sub,
          bills: buildSyncBillsPayload(billsToSend || []),
          cobrancas: Array.isArray(settings?.cobrancas) ? settings.cobrancas : [],
          goals: Array.isArray(goals) ? goals : [],
          settingsSummary: settings
            ? {
                income: settings.income,
                balance: settings.balance,
                monthlyIncome: settings.monthlyIncome,
                monthlyBalance: settings.monthlyBalance,
                extras: settings.extras
              }
            : null,
          alertThresholdDays: settings?.alertThresholdDays ?? 3
        })
      });

      if (subscribeRes.ok) {
        console.log('✅ [PUSH] Inscrição de push registrada no servidor com sucesso.');
      }

      // 2. Backup to Firestore
      try {
        const cleanEndpoint = sub.endpoint
          .replace(/[^a-zA-Z0-9]/g, '_')
          .substring(sub.endpoint.length - 60);
        const subId = `sub_${currentUser.uid}_${cleanEndpoint}`;

        await setDoc(doc(db, 'push_subscriptions', subId), {
          id: subId,
          userId: currentUser.uid,
          subscription: JSON.stringify(sub),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        });
      } catch (e) {}

      lastPushSubscribeAtRef.current = Date.now();
      console.log('👷 Auto-inscrição de push do usuário ativa no servidor e Firestore.');
      return sub;
    } catch (e) {
      console.warn('Falha silenciosa ao atualizar inscrição de push:', e);
      return null;
    } finally {
      pushSyncInFlightRef.current = false;
    }
  };

  // Listen to Auth State
  useEffect(() => {
    let authResolved = false;
    const authFallbackTimer = setTimeout(() => {
      if (!authResolved) {
        console.warn('Auth state listener timeout fallback reached; releasing splash.');
        setLoadingUser(false);
      }
    }, 5500);

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      authResolved = true;
      clearTimeout(authFallbackTimer);
      setUser(currentUser);
      setLoadingUser(false);

      if (currentUser) {
        if ('Notification' in window) {
          setPushPermissionStatus(Notification.permission);
          if (Notification.permission === 'granted') {
            silentAutoSubscribe(currentUser);
          }
        }
      } else {
        lastSyncedBillsSignatureRef.current = '';
        try {
          localStorage.removeItem('finpro_last_username');
        } catch (e) {}
      }
    });
    return () => {
      clearTimeout(authFallbackTimer);
      unsubscribe();
    };
  }, []);

  // Handle payment modal trigger from URL parameter or ServiceWorker notification click
  useEffect(() => {
    // 1. URL parameter check on startup
    const params = new URLSearchParams(window.location.search);
    if (params.get('action') === 'open_pay' || params.get('open_pay') === 'true') {
      setShowPaymentInfoModal(true);
      const newUrl = window.location.pathname + window.location.hash;
      window.history.replaceState({}, '', newUrl);
    }

    // 2. ServiceWorker message listener (when notification is clicked while app is open)
    if ('serviceWorker' in navigator) {
      const handleSWMessage = (event: MessageEvent) => {
        if (event.data && (event.data.type === 'OPEN_PAYMENT' || event.data.action === 'OPEN_PAYMENT')) {
          setShowPaymentInfoModal(true);
        }
      };
      navigator.serviceWorker.addEventListener('message', handleSWMessage);
      return () => {
        navigator.serviceWorker.removeEventListener('message', handleSWMessage);
      };
    }
  }, []);

  // Load premium alert dismissal state (differentiating by remaining days so 1-day warning triggers even if 3-day was dismissed)
  useEffect(() => {
    if (user) {
      const dayKey = subExpiryDetails?.diffDays ?? 'general';
      const dismissedByDay = localStorage.getItem(`dismiss_premium_alert_${user.uid}_day_${dayKey}`) === 'true';
      const dismissedGeneral = localStorage.getItem(`dismiss_premium_alert_${user.uid}`) === 'true';
      setIsPremiumAlertDismissed(dismissedByDay || (subExpiryDetails?.diffDays === undefined ? dismissedGeneral : false));
    } else {
      setIsPremiumAlertDismissed(false);
    }
  }, [user, subExpiryDetails?.diffDays]);

  // Load trial alert dismissal state for FREE users
  useEffect(() => {
    if (user && freeTrialExpiryDetails) {
      const dayKey = freeTrialExpiryDetails.diffDays;
      const dismissedByDay = localStorage.getItem(`dismiss_trial_alert_${user.uid}_day_${dayKey}`) === 'true';
      const dismissedGeneral = localStorage.getItem(`dismiss_trial_alert_${user.uid}`) === 'true';
      setIsTrialAlertDismissed(dismissedByDay || dismissedGeneral);
    } else {
      setIsTrialAlertDismissed(false);
    }
  }, [user, freeTrialExpiryDetails?.diffDays]);

  // Trigger browser desktop notification when subscription is ending soon
  useEffect(() => {
    if (subExpiryDetails?.isEndingSoon && userProfile?.dataVencimento) {
      const expiryDateStr = userProfile.dataVencimento.split('T')[0];
      const sessionKey = `financaspro_notified_sub_expiry_${expiryDateStr}_day_${subExpiryDetails.diffDays}`;

      if (!sessionStorage.getItem(sessionKey)) {
        if ('Notification' in window && Notification.permission === 'granted') {
          try {
            const title = 'FinançasPro Premium - Vencimento Próximo! ✨';
            const body = `Atenção: Seu plano Premium vence em ${subExpiryDetails.daysText} (dia ${subExpiryDetails.expiryFormatted}). Clique para renovar antes do vencimento!`;
            const options = {
              body,
              icon: '/app_icon.png',
              badge: '/app_icon.png',
              tag: `financaspro-sub-expiry-${expiryDateStr}`,
              renotify: true,
              data: {
                action: 'OPEN_PAYMENT',
                url: '/?action=open_pay'
              }
            };

            if ('serviceWorker' in navigator) {
              navigator.serviceWorker.ready.then((reg) => {
                reg.showNotification(title, options);
              }).catch(() => {
                const notif = new Notification(title, options);
                notif.onclick = (e) => {
                  e.preventDefault();
                  window.focus();
                  setShowPaymentInfoModal(true);
                };
              });
            } else {
              const notif = new Notification(title, options);
              notif.onclick = (e) => {
                e.preventDefault();
                window.focus();
                setShowPaymentInfoModal(true);
              };
            }
          } catch (e) {
            console.warn("Subscription notification trigger warning:", e);
          }
        }
        sessionStorage.setItem(sessionKey, 'true');
      }
    }
  }, [subExpiryDetails, userProfile?.dataVencimento]);

  // Trigger browser desktop notification when FREE trial access is ending
  useEffect(() => {
    if (freeTrialExpiryDetails?.isTrialEndingSoon && user && !isVIP && !hasActiveSubscription) {
      const sessionKey = `financaspro_notified_free_trial_${user.uid}_day_${freeTrialExpiryDetails.diffDays}`;

      if (!sessionStorage.getItem(sessionKey)) {
        if ('Notification' in window && Notification.permission === 'granted') {
          try {
            const title = 'FinançasPro - Seu Teste Gratuito vence em breve! ⏳';
            const body = `Atenção: Seu acesso de teste gratuito expira em ${freeTrialExpiryDetails.daysText} (dia ${freeTrialExpiryDetails.expiryFormatted}). Ative seu Plano Premium e continue organizando suas finanças!`;
            const options = {
              body,
              icon: '/app_icon.png',
              badge: '/app_icon.png',
              tag: `financaspro-free-trial-expiry-${user.uid}`,
              renotify: true,
              data: {
                action: 'OPEN_PAYMENT',
                url: '/?action=open_pay'
              }
            };

            if ('serviceWorker' in navigator) {
              navigator.serviceWorker.ready.then((reg) => {
                reg.showNotification(title, options);
              }).catch(() => {
                const notif = new Notification(title, options);
                notif.onclick = (e) => {
                  e.preventDefault();
                  window.focus();
                  setShowPaymentInfoModal(true);
                };
              });
            } else {
              const notif = new Notification(title, options);
              notif.onclick = (e) => {
                e.preventDefault();
                window.focus();
                setShowPaymentInfoModal(true);
              };
            }
          } catch (e) {
            console.warn("Trial notification trigger warning:", e);
          }
        }
        sessionStorage.setItem(sessionKey, 'true');
      }
    }
  }, [freeTrialExpiryDetails, user, isVIP, hasActiveSubscription]);

  // Monitor if user needs to configure a username (only for new registrations that explicitly require it)
  useEffect(() => {
    // DO NOT evaluate or show prompt while application, auth, or user profile is loading
    if (!user || loadingUser || loadingProfile || minSplashLoading || usernameSaving) {
      setShowUsernamePromptModal(false);
      return;
    }

    const uProfile = userProfile || {};
    
    // Check if user explicitly needs username prompt (only brand new signups)
    const needsPrompt = uProfile.needs_username_prompt === true;

    // Check if user already has a name or has configured it
    const hasUsername = Boolean(uProfile.username && String(uProfile.username).trim().length > 0);
    const hasProfileName = Boolean(uProfile.name && String(uProfile.name).trim().length > 0) || Boolean(uProfile.nome && String(uProfile.nome).trim().length > 0);
    const hasDisplayName = Boolean(uProfile.displayName && String(uProfile.displayName).trim().length > 0);
    const hasAuthDisplayName = Boolean(user.displayName && user.displayName.trim().length > 0);
    const isConfiguredFlag = Boolean(uProfile.username_configured === true);
    const promptDoneLocal = localStorage.getItem(`financas_username_prompt_done_${user.uid}`) === 'true';

    const userAlreadyHasName = hasUsername || hasProfileName || hasDisplayName || hasAuthDisplayName || isConfiguredFlag || promptDoneLocal;

    // ONLY show modal if it is a brand new registration explicitly marked for username prompt AND they haven't configured a name yet
    if (needsPrompt && !userAlreadyHasName) {
      setShowUsernamePromptModal(true);
    } else {
      setShowUsernamePromptModal(false);
    }
  }, [user, userProfile, loadingUser, loadingProfile, minSplashLoading, usernameSaving]);

  // Profile snapshot stream
  useEffect(() => {
    if (!user) {
      setUserProfile(null);
      setLoadingProfile(false);
      return;
    }

    // Ensure user document exists in Firestore upon authentication
    const userRef = doc(db, 'users', user.uid);
    const userEmail = user.email || '';
    const nowIso = new Date().toISOString();

    const syncData: any = {
      uid: user.uid,
      email: userEmail,
      lastLoginAt: nowIso,
      updatedAt: nowIso
    };

    if (user.displayName && user.displayName.trim() !== '') {
      syncData.displayName = user.displayName.trim();
    }

    if (userEmail && VIP_EMAILS.includes(userEmail.toLowerCase().trim())) {
      syncData.assinante = true;
      syncData.dataVencimento = new Date('2030-12-31T23:59:59Z').toISOString();
      syncData.paymentStatus = 'vip_access';
    }

    let cancelled = false;
    const syncAndLogUserAccess = async () => {
      try {
        if (!ADMIN_EMAILS.includes(userEmail.toLowerCase().trim())) {
          const deletedSnap = await getDoc(doc(db, 'deleted_accounts', user.uid)).catch(() => null);
          if (deletedSnap && deletedSnap.exists()) {
            if (!cancelled) {
              triggerToast('Esta conta foi removida pelo administrador por inatividade.', 'warning');
              await signOut(auth).catch(() => {});
            }
            return;
          }
        }
      } catch {
        // Proceed cleanly if tombstone check unavailable
      }

      if (cancelled) return;

      setDoc(userRef, syncData, { merge: true }).catch((err) => {
        console.warn("Erro ao sincronizar documento do usuário no Firestore:", err);
      });

      // Registrar histórico de login/acesso no Firestore
      try {
        const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : '';
        const platform = typeof navigator !== 'undefined' ? navigator.platform : '';
        let device = 'Navegador Web';
        if (/iphone/i.test(userAgent)) device = 'iPhone (iOS)';
        else if (/ipad/i.test(userAgent)) device = 'iPad (iOS)';
        else if (/android/i.test(userAgent)) device = 'Android (Mobile)';
        else if (/windows/i.test(userAgent)) device = 'Windows (PC)';
        else if (/macintosh|mac os x/i.test(userAgent)) device = 'Macintosh (Mac)';
        else if (/linux/i.test(userAgent)) device = 'Linux (PC)';

        const lastLoggedKey = `financas_last_login_log_${user.uid}`;
        const lastLoggedTs = localStorage.getItem(lastLoggedKey);
        const fiveMinsMs = 5 * 60 * 1000;

        if (!lastLoggedTs || (Date.now() - parseInt(lastLoggedTs, 10)) > fiveMinsMs) {
          localStorage.setItem(lastLoggedKey, Date.now().toString());
          const logRef = doc(collection(db, 'users', user.uid, 'login_history'));
          setDoc(logRef, {
            timestamp: nowIso,
            userAgent,
            platform,
            device,
            screen: typeof window !== 'undefined' ? `${window.screen.width}x${window.screen.height}` : '',
            type: 'Acesso / Login'
          }).catch(() => {});
        }
      } catch (e) {
        // Ignorar erros de log de login
      }
    };

    syncAndLogUserAccess();

    if (!getLocalUserCache(user.uid, 'profile', null)) {
      setLoadingProfile(true);
    }

    let profileResolved = false;
    const profileFallbackTimer = setTimeout(() => {
      if (!profileResolved) {
        console.warn('Profile listener timeout fallback reached; releasing splash.');
        setLoadingProfile(false);
      }
    }, 5500);

    const unsubUserProfile = onSnapshot(userRef, (docSnap) => {
      profileResolved = true;
      clearTimeout(profileFallbackTimer);
      let profileData = docSnap.exists() ? docSnap.data() : null;

      // Inicialização / Ajuste de acesso PRO para a assinante irakellygaby1@icloud.com com vencimento em 07/10/2026
      if (user && user.email && user.email.toLowerCase().trim() === 'irakellygaby1@icloud.com') {
        const currentExpiryStr = profileData?.dataVencimento;
        // Se ainda estiver com a data antiga indevida de 2030 ou sem vencimento definido, ajusta para 07/10/2026
        if (!currentExpiryStr || currentExpiryStr.includes('2030')) {
          setDoc(userRef, {
            assinante: true,
            dataVencimento: '2026-10-07T23:59:59.999Z',
            paymentStatus: 'approved',
            paymentSystem: 'Pro',
            updatedAt: new Date().toISOString()
          }, { merge: true }).catch(err => {
            console.error("Erro ao sincronizar vencimento de irakellygaby1@icloud.com:", err);
          });
        }
      }

      setUserProfile(profileData);
      saveLocalUserCache(user.uid, 'profile', profileData);
      setLoadingProfile(false);
    }, (error) => {
      profileResolved = true;
      clearTimeout(profileFallbackTimer);
      console.error("Error reading user profile:", error);
      setLoadingProfile(false);
    });
    return () => {
      cancelled = true;
      clearTimeout(profileFallbackTimer);
      unsubUserProfile();
    };
  }, [user, VIP_EMAILS]);

  // Live Admin stream for unread new-user signup alerts (strictly gated for bjcarvalho07@gmail.com)
  useEffect(() => {
    if (!user || !isAdmin) {
      setAdminUnreadNewUsersCount(0);
      adminSeenNotifIdsRef.current = new Set();
      adminNotifInitializedRef.current = false;
      return;
    }

    const qAdminAlerts = query(collection(db, 'admin_notifications'), limit(100));
    const unsubAdminAlerts = onSnapshot(
      qAdminAlerts,
      (snapshot) => {
        let unread = 0;
        const newlyArrived: Array<{
          id: string;
          type: string;
          userEmail: string;
          username?: string;
          planType?: string;
          rating?: number;
        }> = [];

        snapshot.forEach((docSnap) => {
          const data = docSnap.data() || {};
          if (data.read !== true) {
            unread++;
            if (adminNotifInitializedRef.current && !adminSeenNotifIdsRef.current.has(docSnap.id)) {
              newlyArrived.push({
                id: docSnap.id,
                type: String(data.type || 'new_user'),
                userEmail: String(data.userEmail || ''),
                username: String(data.username || ''),
                planType: String(data.planType || 'Trial'),
                rating: typeof data.rating === 'number' ? data.rating : undefined
              });
            }
          }
          adminSeenNotifIdsRef.current.add(docSnap.id);
        });

        adminNotifInitializedRef.current = true;
        setAdminUnreadNewUsersCount(unread);

        if (newlyArrived.length > 0) {
          const latest = newlyArrived[0];
          const isFb = latest.type === 'user_feedback';
          triggerToast(
            isFb
              ? `⭐ Novo feedback (${latest.rating || 5}★) enviado por ${latest.username || latest.userEmail}`
              : `👤 Novo usuário cadastrado: ${latest.userEmail}`,
            'success',
            {
              label: isFb ? 'Avaliar no Admin' : 'Ver no Admin',
              onClick: () => setActiveTab('admin')
            }
          );

          if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
            try {
              const title = isFb
                ? '⭐ Novo Feedback no FinançasPro!'
                : '👤 Novo Usuário no FinançasPro!';
              const body = isFb
                ? `${latest.username || latest.userEmail} enviou uma avaliação (${latest.rating || 5}★). Clique para revisar e aprovar.`
                : `${latest.userEmail} acabou de criar uma conta (${latest.planType || 'Trial'}).`;
              if ('serviceWorker' in navigator) {
                navigator.serviceWorker.ready
                  .then((reg) => reg.showNotification(title, { body, icon: '/app_icon.png', badge: '/app_icon.png', tag: `admin-alert-${latest.id}` }))
                  .catch(() => new Notification(title, { body, icon: '/app_icon.png' }));
              } else {
                new Notification(title, { body, icon: '/app_icon.png' });
              }
            } catch {}
          }
        }
      },
      (err) => {
        console.warn('Aviso stream admin_notifications:', err);
      }
    );

    return () => unsubAdminAlerts();
  }, [user, isAdmin]);

  // Handle subscriber monthly check or update database accordingly
  useEffect(() => {
    if (user && userProfile && !isVIP) {
      if (userProfile.assinante === true && userProfile.dataVencimento) {
        const expiryTime = Date.parse(userProfile.dataVencimento);
        if (!isNaN(expiryTime) && Date.now() > expiryTime) {
          // Expirou! Set assinante: false in DB
          const userRef = doc(db, 'users', user.uid);
          updateDoc(userRef, { assinante: false }).catch((err) => {
            console.error("Erro ao desativar assinante expirado:", err);
          });
        }
      }
    }
  }, [user, userProfile, isVIP]);

  const computeNextExpiryIso = (
    currentVencimento: string | null | undefined,
    isCurrentSubscriber: boolean,
    daysToAdd: number
  ): string => {
    const safeDays = Number.isFinite(daysToAdd) && daysToAdd > 0 ? daysToAdd : 30;
    const nowMs = Date.now();
    let baseMs = nowMs;
    if (isCurrentSubscriber && currentVencimento) {
      const currentExpiryTime = Date.parse(currentVencimento);
      if (!isNaN(currentExpiryTime) && currentExpiryTime > nowMs) {
        baseMs = currentExpiryTime;
      }
    }
    return new Date(baseMs + safeDays * 24 * 60 * 60 * 1000).toISOString();
  };

  const applyVerifiedPaymentToProfile = async (
    targetUser: User,
    paymentInfo: {
      paymentId: string;
      daysToAdd: number;
      planKey?: string;
      planLabel?: string;
      dateApproved?: string;
    },
    currentProfile: any
  ): Promise<boolean> => {
    const pid = String(paymentInfo.paymentId || '').trim();
    if (!pid) return false;

    const existingApplied: string[] = Array.isArray(currentProfile?.appliedPaymentIds)
      ? currentProfile.appliedPaymentIds.map((x: unknown) => String(x || ''))
      : [];

    if (
      (currentProfile?.paymentId && String(currentProfile.paymentId) === pid && currentProfile?.assinante === true) ||
      existingApplied.includes(pid)
    ) {
      return false;
    }

    const daysToAdd = Number(paymentInfo.daysToAdd) > 0 ? Number(paymentInfo.daysToAdd) : 30;
    const isActivePaidSubscriber = currentProfile?.assinante === true;
    const nextExpiryIso = computeNextExpiryIso(
      currentProfile?.dataVencimento,
      isActivePaidSubscriber,
      daysToAdd
    );

    const nowIso = new Date().toISOString();
    const userRef = doc(db, 'users', targetUser.uid);

    await setDoc(
      userRef,
      {
        assinante: true,
        dataVencimento: nextExpiryIso,
        paymentApprovedAt: paymentInfo.dateApproved || nowIso,
        dataAquisicao: currentProfile?.dataAquisicao || nowIso,
        paymentId: pid,
        appliedPaymentIds: Array.from(new Set([...existingApplied, pid])),
        planKey: paymentInfo.planKey || (daysToAdd >= 180 ? '6_months' : daysToAdd >= 90 ? '3_months' : '1_month'),
        planDays: daysToAdd,
        paymentStatus: 'approved',
        paymentSystem: 'MercadoPago',
        updatedAt: nowIso
      },
      { merge: true }
    );

    const label =
      paymentInfo.planLabel ||
      (daysToAdd >= 180 ? 'Plano 6 Meses (180 dias)' : daysToAdd >= 90 ? 'Plano 3 Meses (90 dias)' : 'Plano 1 Mês (30 dias)');
    triggerToast(`Assinatura Ativada! ${label} liberado com sucesso.`, 'success');
    return true;
  };

  const syncMercadoPagoPaymentNow = async (showNotFoundFeedback = false): Promise<boolean> => {
    if (!user || isVIP || syncInFlightRef.current) return false;
    syncInFlightRef.current = true;
    if (showNotFoundFeedback) setAutoSyncingPayment(true);
    try {
      const idToken = await user.getIdToken();
      const response = await fetch('/api/mercadopago/sync-user-payment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`
        },
        body: JSON.stringify({
          currentPaymentId: userProfile?.paymentId || '',
          knownAppliedIds: Array.isArray(userProfile?.appliedPaymentIds) ? userProfile.appliedPaymentIds : []
        })
      });

      if (!response.ok) {
        if (showNotFoundFeedback) {
          triggerToast('Não foi possível consultar o Mercado Pago agora. Tente novamente ou informe o ID do pagamento.', 'warning');
        }
        return false;
      }

      const data = await response.json();
      if (data?.found && data?.status === 'approved' && data?.paymentId) {
        const applied = await applyVerifiedPaymentToProfile(
          user,
          {
            paymentId: String(data.paymentId),
            daysToAdd: Number(data.daysToAdd) || 30,
            planKey: data.planKey,
            planLabel: data.planLabel,
            dateApproved: data.dateApproved
          },
          userProfile
        );
        if (applied) {
          checkoutStartedAtRef.current = 0;
          setShowPaymentInfoModal(false);
          return true;
        }
      }

      if (showNotFoundFeedback) {
        triggerToast('Nenhum novo pagamento aprovado foi localizado ainda. Se acabou de pagar via Pix, aguarde alguns segundos ou informe o ID do comprovante.', 'warning');
      }
      return false;
    } catch (err) {
      if (showNotFoundFeedback) {
        triggerToast('Erro de conexão ao verificar seu pagamento.', 'error');
      }
      return false;
    } finally {
      syncInFlightRef.current = false;
      if (showNotFoundFeedback) setAutoSyncingPayment(false);
    }
  };

  // Handle anti-fraud redirect callbacks (handles both payment_id and collection_id + verifies real duration)
  useEffect(() => {
    const handlePaymentReturn = async () => {
      if (!user || loadingProfile) return;
      const urlParams = new URLSearchParams(window.location.search);
      const rawStatus = urlParams.get('status') || urlParams.get('collection_status') || '';
      const rawPaymentId = urlParams.get('payment_id') || urlParams.get('collection_id') || '';
      const cleanPaymentId =
        rawPaymentId && rawPaymentId !== 'null' && rawPaymentId !== 'undefined' ? rawPaymentId.trim() : '';

      if (rawStatus === 'approved') {
        const cleanUrl = window.location.origin + window.location.pathname;
        try {
          if (cleanPaymentId) {
            const idToken = await user.getIdToken().catch(() => '');
            const verifyRes = await fetch('/api/mercadopago/verify-payment', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...(idToken ? { Authorization: `Bearer ${idToken}` } : {})
              },
              body: JSON.stringify({
                paymentId: cleanPaymentId,
                userId: user.uid,
                currentPaymentId: userProfile?.paymentId || '',
                knownAppliedIds: Array.isArray(userProfile?.appliedPaymentIds) ? userProfile.appliedPaymentIds : []
              })
            });
            const verifyData = await verifyRes.json().catch(() => null);
            if (verifyRes.ok && verifyData?.success && verifyData?.status === 'approved') {
              await applyVerifiedPaymentToProfile(
                user,
                {
                  paymentId: String(verifyData.paymentId || cleanPaymentId),
                  daysToAdd: Number(verifyData.daysToAdd) || 30,
                  planKey: verifyData.planKey,
                  planLabel: verifyData.planLabel,
                  dateApproved: verifyData.dateApproved
                },
                userProfile
              );
              setShowPaymentInfoModal(false);
            } else {
              await syncMercadoPagoPaymentNow(false);
            }
          } else {
            await syncMercadoPagoPaymentNow(false);
          }
        } catch (err) {
          console.error('Erro ao atualizar assinatura por pagamento de retorno:', err);
          await syncMercadoPagoPaymentNow(false);
        } finally {
          window.history.replaceState({}, document.title, cleanUrl);
        }
      }
    };

    handlePaymentReturn();
  }, [user, loadingProfile]);

  // Automatic payment sync: on login when blocked/non-active, on tab focus return, and brief polling right after checkout opens
  useEffect(() => {
    if (!user || loadingProfile || isVIP) return;

    if (initialAutoSyncDoneForUidRef.current !== user.uid && !hasActiveSubscription) {
      initialAutoSyncDoneForUidRef.current = user.uid;
      syncMercadoPagoPaymentNow(false);
    }

    const handleReturnFocus = () => {
      if (document.visibilityState === 'hidden') return;
      const recentlyStartedCheckout =
        checkoutStartedAtRef.current > 0 && Date.now() - checkoutStartedAtRef.current < 30 * 60 * 1000;
      if (isBlocked || !hasActiveSubscription || recentlyStartedCheckout) {
        syncMercadoPagoPaymentNow(false);
      }
    };

    window.addEventListener('focus', handleReturnFocus);
    document.addEventListener('visibilitychange', handleReturnFocus);

    const pollInterval = window.setInterval(() => {
      const checkoutAge = checkoutStartedAtRef.current > 0 ? Date.now() - checkoutStartedAtRef.current : Infinity;
      if (checkoutAge <= 10 * 60 * 1000) {
        syncMercadoPagoPaymentNow(false);
      }
    }, 7000);

    return () => {
      window.removeEventListener('focus', handleReturnFocus);
      document.removeEventListener('visibilitychange', handleReturnFocus);
      window.clearInterval(pollInterval);
    };
  }, [user, loadingProfile, isVIP, isBlocked, hasActiveSubscription, userProfile?.paymentId]);

  // Fire up Firestore Snapshot streams when Authenticated
  useEffect(() => {
    if (!user) {
      setTransactions([]);
      setCategories([]);
      setGoals([]);
      setSettings(null);
      setNotifications([]);
      return;
    }

    const uid = user.uid;

    const handleStreamError = (path: string, error: any) => {
      console.error(`Firestore stream error (${path}):`, error);
      const msg = String(error?.message || error || '').toLowerCase();
      if (msg.includes('offline') || msg.includes('unavailable') || msg.includes('failed to get')) {
        setIsFirebaseOffline(true);
      }
    };

    // Stream 1: Transactions owner-filtered query
    const transactionsPath = 'transactions';
    const qTransactions = query(collection(db, transactionsPath), where('userId', '==', uid));
    const unsubTransactions = onSnapshot(qTransactions, (snapshot) => {
      const items: Transaction[] = [];
      snapshot.forEach(docSnap => {
        const raw = docSnap.data() || {};
        items.push({
          ...raw,
          id: String(raw.id || docSnap.id),
          name: String(raw.name || 'Despesa'),
          amount: Number(raw.amount) || 0,
          paid_amount: Number(raw.paid_amount) || 0
        } as Transaction);
      });
      setTransactions(items);
      saveLocalUserCache(uid, 'txs', items);

      // Re-ensure push subscription is synced with latest bills
      if (items.length > 0) {
        silentAutoSubscribe(user, items);
      }
    }, (error) => {
      handleStreamError(transactionsPath, error);
    });

    // Stream 2: Custom Categories
    const categoriesPath = 'categories';
    const qCategories = query(collection(db, categoriesPath), where('userId', '==', uid));
    const unsubCategories = onSnapshot(qCategories, (snapshot) => {
      const items: Category[] = [];
      snapshot.forEach(docSnap => {
        const raw = docSnap.data() || {};
        items.push({ ...raw, id: String(raw.id || docSnap.id) } as Category);
      });
      setCategories(items);
      saveLocalUserCache(uid, 'cats', items);
    }, (error) => {
      handleStreamError(categoriesPath, error);
    });

    // Stream 3: Goals
    const goalsPath = 'goals';
    const qGoals = query(collection(db, goalsPath), where('userId', '==', uid));
    const unsubGoals = onSnapshot(qGoals, (snapshot) => {
      const items: Goal[] = [];
      snapshot.forEach(docSnap => {
        const raw = docSnap.data() || {};
        items.push({ ...raw, id: String(raw.id || docSnap.id) } as Goal);
      });
      setGoals(items);
      saveLocalUserCache(uid, 'goals', items);
    }, (error) => {
      handleStreamError(goalsPath, error);
    });

    // Stream 4: Settings
    const settingsPath = `settings/${uid}`;
    const unsubSettings = onSnapshot(doc(db, 'settings', uid), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data() as Setting;
        setSettings(data);
        saveLocalUserCache(uid, 'settings', data);
        if (data?.theme === 'light' || data?.theme === 'dark') setTheme(data.theme);
        if (data?.currency) setCurrency(normalizeSafeCurrency(data.currency));
      } else {
        // Bootstrap standard empty settings if none present
        const initData: Setting = {
          userId: uid,
          currency: 'BRL',
          theme: 'dark',
          income: 0,
          balance: 0,
          extras: {},
          monthlyIncome: {},
          monthlyBalance: {},
          extraEarnings: []
        };
        setDoc(doc(db, 'settings', uid), initData).catch(e => {
          handleStreamError(`settings/${uid}`, e);
        });
      }
    }, (error) => {
      handleStreamError(settingsPath, error);
    });

    // Stream 5: Notifications
    const notificationsPath = 'notifications';
    const qNotifications = query(collection(db, notificationsPath), where('userId', '==', uid));
    const unsubNotifications = onSnapshot(qNotifications, (snapshot) => {
      const items: AppNotification[] = [];
      snapshot.forEach(docSnap => {
        const raw = docSnap.data() || {};
        items.push({ ...raw, id: String(raw.id || docSnap.id) } as AppNotification);
      });
      setNotifications(items);
      saveLocalUserCache(uid, 'notifs', items);
    }, (error) => {
      handleStreamError(notificationsPath, error);
    });

    return () => {
      unsubTransactions();
      unsubCategories();
      unsubGoals();
      unsubSettings();
      unsubNotifications();
    };
  }, [user]);

  // Stream Admin Broadcast Notifications & Per-User Dismiss/Reply State
  useEffect(() => {
    if (!user) {
      setAppBroadcasts([]);
      setDismissedBroadcastIds({});
      userSeenBroadcastIdsRef.current = new Set();
      userBroadcastsInitRef.current = false;
      return;
    }

    const qBroadcasts = query(
      collection(db, 'app_broadcasts'),
      where('active', '==', true),
      limit(20)
    );
    const unsubBroadcasts = onSnapshot(
      qBroadcasts,
      (snapshot) => {
        const items: AppBroadcast[] = [];
        const newArrivals: AppBroadcast[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() || {};
          const item = { ...data, id: String(data.id || docSnap.id) } as AppBroadcast;
          items.push(item);
          if (userBroadcastsInitRef.current && !userSeenBroadcastIdsRef.current.has(item.id)) {
            newArrivals.push(item);
          }
          userSeenBroadcastIdsRef.current.add(item.id);
        });
        items.sort((a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || ''));
        userBroadcastsInitRef.current = true;
        setAppBroadcasts(items);

        if (newArrivals.length > 0) {
          const first = newArrivals[0];
          triggerToast(`📢 ${first.title}`, 'success', first.requireFeedback ? {
            label: 'Responder',
            onClick: () => setFeedbackModalBroadcast(first)
          } : undefined);
        }
      },
      (err) => {
        console.warn('Aviso stream app_broadcasts:', err);
      }
    );

    const qReads = query(
      collection(db, 'users', user.uid, 'broadcast_reads'),
      limit(50)
    );
    const unsubReads = onSnapshot(
      qReads,
      (snapshot) => {
        const map: Record<string, boolean> = {};
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() || {};
          if (data.dismissed === true || data.responded === true) {
            map[docSnap.id] = true;
          }
        });
        setDismissedBroadcastIds(map);
      },
      (err) => {
        console.warn('Aviso stream broadcast_reads:', err);
      }
    );

    return () => {
      unsubBroadcasts();
      unsubReads();
    };
  }, [user]);

  const visibleBroadcasts = useMemo(() => {
    const userIsPro = hasActiveSubscription || isVIP;
    return appBroadcasts.filter((bc) => {
      if (!bc.active) return false;
      if (dismissedBroadcastIds[bc.id]) return false;
      if (bc.targetAudience === 'premium' && !userIsPro) return false;
      if (bc.targetAudience === 'free' && userIsPro) return false;
      return true;
    });
  }, [appBroadcasts, dismissedBroadcastIds, hasActiveSubscription, isVIP]);

  const handleDismissBroadcast = async (bc: AppBroadcast) => {
    if (!user) return;
    setDismissedBroadcastIds((prev) => ({ ...prev, [bc.id]: true }));
    try {
      await setDoc(doc(db, 'users', user.uid, 'broadcast_reads', bc.id), {
        broadcastId: bc.id,
        userId: user.uid,
        dismissed: true,
        responded: false,
        updatedAt: new Date().toISOString()
      });
    } catch (err) {
      console.warn('Aviso ao salvar leitura de comunicado:', err);
    }
  };

  const handleSubmitBroadcastFeedback = async ({
    rating,
    authorName,
    message
  }: {
    rating: number;
    authorName: string;
    message: string;
  }) => {
    if (!user || !feedbackModalBroadcast || isSubmittingFeedback) return;
    setIsSubmittingFeedback(true);
    try {
      const nowIso = new Date().toISOString();
      const feedbackId = `fb_${user.uid.slice(0, 8)}_${Date.now()}`;
      const safeName = authorName.includes('@')
        ? authorName.split('@')[0].trim()
        : authorName.trim();
      const finalAuthorName = (safeName || 'Usuário FinançasPro').slice(0, 80);
      const userPlanLabel = isVIP
        ? 'Membro VIP'
        : hasActiveSubscription
        ? 'Assinante Pro'
        : 'Usuário FinançasPro';

      await setDoc(doc(db, 'user_feedbacks', feedbackId), {
        id: feedbackId,
        userId: user.uid,
        authorName: finalAuthorName,
        userPlanLabel,
        rating,
        message: message.trim().slice(0, 800),
        broadcastId: feedbackModalBroadcast.id,
        broadcastTitle: feedbackModalBroadcast.title.slice(0, 150),
        status: 'pending',
        createdAt: nowIso
      });

      await setDoc(doc(db, 'users', user.uid, 'broadcast_reads', feedbackModalBroadcast.id), {
        broadcastId: feedbackModalBroadcast.id,
        userId: user.uid,
        dismissed: true,
        responded: true,
        updatedAt: nowIso
      });

      if (user.email) {
        const notifId = `feedback_${feedbackId}`;
        await setDoc(doc(db, 'admin_notifications', notifId), {
          id: notifId,
          type: 'user_feedback',
          userId: user.uid,
          userEmail: user.email,
          username: finalAuthorName,
          feedbackId,
          feedbackPreview: message.trim().slice(0, 260),
          rating,
          broadcastTitle: feedbackModalBroadcast.title.slice(0, 150),
          read: false,
          createdAt: nowIso
        }).catch(() => {});
      }

      setDismissedBroadcastIds((prev) => ({
        ...prev,
        [feedbackModalBroadcast.id]: true
      }));
      setFeedbackModalBroadcast(null);
      triggerToast('Feedback enviado! Obrigado por ajudar o FinançasPro a melhorar.', 'success');
    } catch (err) {
      console.error('Erro ao enviar feedback:', err);
      triggerToast('Não foi possível enviar seu feedback. Tente novamente.', 'error');
    } finally {
      setIsSubmittingFeedback(false);
    }
  };

  const [tutorialInitialView, setTutorialInitialView] = useState<'step_by_step' | 'summary' | 'faq'>('step_by_step');

  // Novidades: Agrupamento Inteligente de Gastos Variáveis (exibido apenas UMA VEZ após finalizar splash e sem colidir com outros modais críticos)
  useEffect(() => {
    if (!user || loadingUser || loadingProfile || minSplashLoading || isBlocked || isExpiringBillsModalOpen || showUsernamePromptModal) {
      return;
    }
    const userKey = `novidades_agrupamento_variaveis_${user.uid}`;
    const alreadySeen = localStorage.getItem(userKey);
    if (!alreadySeen) {
      const timer = setTimeout(() => {
        setShowUpdateAlert(true);
      }, 600);
      return () => clearTimeout(timer);
    }
  }, [user, loadingUser, loadingProfile, minSplashLoading, isBlocked, isExpiringBillsModalOpen, showUsernamePromptModal]);

  const handleDismissUpdateAlert = () => {
    if (user) {
      localStorage.setItem(`novidades_agrupamento_variaveis_${user.uid}`, 'true');
    }
    localStorage.setItem('novidades_agrupamento_variaveis_v1_seen', 'true');
    setShowUpdateAlert(false);
  };

  const handleOpenFaqFromUpdateAlert = () => {
    handleDismissUpdateAlert();
    setTutorialInitialView('faq');
    setIsTutorialOpen(true);
  };

  // Alert triggers relocated beneath activeMonthTransactions definition for dynamic virtual projection compatibility

  // Toast helper triggers (supports optional Undo action)
  function triggerToast(
    msg: string,
    type: 'success' | 'error' | 'warning' = 'success',
    action?: { label: string; onClick: () => void }
  ) {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToastMessage(msg);
    setToastType(type);
    setToastAction(action || null);
    setShowToast(true);
    toastTimerRef.current = setTimeout(() => {
      setShowToast(false);
      setToastAction(null);
    }, action ? 5500 : 3200);
  }

  const formatCurrency = (val: number): string => {
    return i18nFormatCurrency(val, currency);
  };

  const displayCurrency = (val: number): string => {
    return hideValues ? 'R$ •••••' : formatCurrency(val);
  };

  const handleMaskMoney = (val: string): string => {
    let numeric = val.replace(/\D/g, "");
    if (!numeric) return "";
    return formatCurrency(parseFloat(numeric) / 100);
  };

  const handleParseMoney = (str: string): number => {
    if (!str) return 0;
    const clean = str.replace(/[^\d,]/g, "").replace(",", ".");
    return parseFloat(clean) || 0;
  };

  const getMonthsDiff = (startKey: string, targetKey: string): number => {
    const [startY, startM] = startKey.split('-').map(Number);
    const [targetY, targetM] = targetKey.split('-').map(Number);
    return (targetY - startY) * 12 + (targetM - startM);
  };

  const addMonthsToKey = (monthKey: string, monthsToAdd: number): string => {
    if (!monthsToAdd) return monthKey;
    const [yearStr, monthStr] = monthKey.split('-');
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10);
    
    const totalMonths = (year * 12 + (month - 1)) + monthsToAdd;
    const newYear = Math.floor(totalMonths / 12);
    const newMonth = (totalMonths % 12) + 1;
    
    return `${newYear}-${String(newMonth).padStart(2, '0')}`;
  };

  const getInstallmentIndex = (tx: Transaction, currentMonth: string): string => {
    if (!tx.installmentsCount) {
      if (tx.target_payoff_month || tx.target_payoff_date) {
        const target = tx.target_payoff_month || (tx.target_payoff_date ? tx.target_payoff_date.substring(0, 7) : '');
        if (target) {
          const [yr, mn] = target.split('-');
          const monthNamesShort = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
          const mIdx = parseInt(mn, 10) - 1;
          const label = mIdx >= 0 && mIdx < 12 ? `${monthNamesShort[mIdx]}/${yr}` : target;
          return `Meta: ${label}`;
        }
      }
      return '';
    }
    
    const masterId = tx.masterId || tx.id;
    // Find all real transactions of this same installment series in the database
    const seriesTransactions = transactions.filter(t => 
      !t.is_skipped &&
      (t.id === masterId || t.masterId === masterId)
    );

    // Filter to find how many have been paid (paid_amount > 0) in months strictly before the current month
    const paidBeforeCurrentMonth = seriesTransactions.filter(t => 
      t.monthKey < currentMonth && 
      (t.paid_amount || 0) > 0
    );
    const countPaidBefore = paidBeforeCurrentMonth.length;

    // Check if the current transaction itself is a paid transaction for this current month
    const isPaidCurrentMonth = tx.paid_amount > 0 || seriesTransactions.some(t => t.monthKey === currentMonth && (t.paid_amount || 0) > 0);

    if (isPaidCurrentMonth) {
      // Find where currentMonth ranks among paid months for this series
      const paidMonths = Array.from(new Set(
        seriesTransactions
          .filter(t => (t.paid_amount || 0) > 0)
          .map(t => t.monthKey)
      )).sort();
      
      const idx = paidMonths.indexOf(currentMonth);
      if (idx !== -1) {
        return `${idx + 1}/${tx.installmentsCount}`;
      }
      return `${countPaidBefore + 1}/${tx.installmentsCount}`;
    } else {
      // It is not paid, so the upcoming installment to pay is (countPaidBefore + 1)
      const nextIndex = countPaidBefore + 1;
      return `${nextIndex}/${tx.installmentsCount}`;
    }
  };

  // Switch ledger timeline month helper
  const handleMonthTurn = (direction: number) => {
    const nextDate = new Date(calendarDate);
    nextDate.setMonth(calendarDate.getMonth() + direction);
    setCalendarDate(nextDate);
  };

  // Transaction Actions Bound to Firestore
  const handleSaveTransaction = async (data: {
    name: string;
    amount: number;
    type: 'fixos' | 'variaveis' | 'parcelas';
    cat: string;
    due: string;
    total_parcelado?: number;
    establishment?: string;
    installmentsCount?: number;
  }, forcePaidState?: 'paid' | 'unpaid') => {
    if (!user) return;

    const isEditingExisting = Boolean(editingTransaction && editingTransaction.id);

    if (!isEditingExisting && data.type === 'variaveis' && !forcePaidState) {
      setConfirmModal({
        isOpen: true,
        title: 'Gasto variável já pago?',
        message: `O seu gasto variável "${data.name}" no valor de ${formatCurrency(data.amount)} já está pago ou deseja deixá-lo pendente para quitação posterior?`,
        showThreeButtons: true,
        confirmText: '✔️ Sim, já foi pago',
        confirmText2: '⏳ Não, deixar pendente',
        cancelText: 'Cancelar',
        classNameConfirm: 'bg-emerald-600 hover:bg-emerald-700 text-white',
        classNameConfirm2: 'bg-indigo-600 hover:bg-indigo-700 text-white border-none',
        onConfirm: () => {
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
          handleSaveTransaction(data, 'paid');
        },
        onConfirm2: () => {
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
          handleSaveTransaction(data, 'unpaid');
        }
      });
      return;
    }

    const docId = isEditingExisting ? editingTransaction!.id : `tx_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    const path = `transactions/${docId}`;
    
    // Merge existing item status if editing
    let fallbackPaid = isEditingExisting ? (editingTransaction?.paid_amount || 0) : 0;
    let fallbackPaidAt = isEditingExisting ? (editingTransaction?.paid_at || '') : '';

    if (forcePaidState === 'paid') {
      fallbackPaid = data.amount;
      fallbackPaidAt = new Date().toLocaleDateString('pt-BR') + ' às ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    } else if (forcePaidState === 'unpaid') {
      fallbackPaid = 0;
      fallbackPaidAt = '';
    }

    // Determine robust masterId identifier if this belongs to a series
    let inferredMasterId = isEditingExisting ? editingTransaction?.masterId : undefined;
    if (!inferredMasterId && isEditingExisting && editingTransaction?.id) {
      if (editingTransaction.id.startsWith('v_')) {
        const parts = editingTransaction.id.split('_');
        if (parts.length >= 2) {
          inferredMasterId = parts[1]; // Extract the original master ID
        }
      } else if (
        editingTransaction.type === 'fixos' || 
        data.type === 'fixos' || 
        editingTransaction.type === 'parcelas' || 
        data.type === 'parcelas'
      ) {
        inferredMasterId = editingTransaction.id;
      }
    }
    if (!inferredMasterId && (data.type === 'fixos' || data.type === 'parcelas')) {
      inferredMasterId = docId;
    }

    let assignedMonthKey = (isEditingExisting && editingTransaction?.monthKey) ? editingTransaction.monthKey : currentMonthKey;
    if (data.due && /^\d{4}-\d{2}-\d{2}$/.test(data.due.trim())) {
      const selectedMonthKey = data.due.trim().substring(0, 7);
      if (!isEditingExisting) {
        assignedMonthKey = selectedMonthKey;
      }
    }

    const newTx: any = {
      id: docId,
      userId: user.uid,
      name: data.name,
      amount: data.amount,
      type: data.type,
      cat: data.cat,
      due: data.due,
      monthKey: assignedMonthKey,
      paid_amount: fallbackPaid,
      paid_at: fallbackPaidAt || '',
      createdAt: (isEditingExisting && editingTransaction?.createdAt) ? editingTransaction.createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    if (data.total_parcelado !== undefined) {
      newTx.total_parcelado = data.total_parcelado;
    } else if (isEditingExisting && editingTransaction?.total_parcelado !== undefined) {
      newTx.total_parcelado = editingTransaction.total_parcelado;
    }

    if (data.establishment !== undefined) {
      newTx.establishment = data.establishment;
    } else if (isEditingExisting && editingTransaction?.establishment !== undefined) {
      newTx.establishment = editingTransaction.establishment;
    }

    if (data.installmentsCount !== undefined) {
      newTx.installmentsCount = data.installmentsCount;
    } else if (isEditingExisting && editingTransaction?.installmentsCount !== undefined) {
      newTx.installmentsCount = editingTransaction.installmentsCount;
    }

    if (inferredMasterId) {
      newTx.masterId = inferredMasterId;
    }

    try {
      await setDoc(doc(db, 'transactions', docId), newTx);
      
      // If we are editing a child transaction, also update its master template so all months stay synchronized
      if (inferredMasterId && inferredMasterId !== docId && (data.type === 'parcelas' || data.type === 'fixos')) {
        const masterRef = doc(db, 'transactions', inferredMasterId);
        const masterUpdate: any = {
          name: data.name,
          cat: data.cat,
          due: data.due,
          updatedAt: new Date().toISOString()
        };
        if (data.total_parcelado !== undefined) {
          masterUpdate.total_parcelado = data.total_parcelado;
        }
        if (data.installmentsCount !== undefined) {
          masterUpdate.installmentsCount = data.installmentsCount;
        }
        if (data.type === 'parcelas') {
          // If editing installment value in full modal, synchronize default installment amount
          masterUpdate.amount = data.amount;
        } else {
          masterUpdate.amount = data.amount;
        }
        try {
          await updateDoc(masterRef, masterUpdate);
        } catch (mErr) {
          console.warn('Could not update master transaction template:', mErr);
        }
      }

      if (!isEditingExisting) {
        const typeDesc = forcePaidState === 'paid'
          ? 'Lançado e marcado como pago'
          : data.type === 'fixos'
            ? 'Conta fixa adicionada com sucesso'
            : data.type === 'parcelas'
              ? 'Parcelamento adicionado com sucesso'
              : 'Gasto variável adicionado com sucesso';
        triggerLaunchNotice({
          txId: docId,
          kind: 'new',
          badge: 'Lançado Agora',
          title: data.name,
          subtitle: typeDesc,
          amount: data.amount
        });
      } else {
        triggerToast('Gasto atualizado com segurança!', 'success');
      }
      setEditingTransaction(null);
    } catch (e) {
      handleFirestoreError(e, OperationType.WRITE, path);
    }
  };

  const handleDeleteTransaction = (id: string) => {
    const isVirtual = id.startsWith('v_');
    let realIdToTarget = id;
    
    if (isVirtual) {
      const lastUnderscore = id.lastIndexOf('_');
      realIdToTarget = id.substring(2, lastUnderscore);
    }

    // Find local reference
    const tx = transactions.find(t => t.id === realIdToTarget || (t.masterId === realIdToTarget && t.monthKey === currentMonthKey));
    const finalTx = tx || (transactions.find(t => t.id === realIdToTarget));
    
    const isRecurringOrInstallment = isVirtual || 
      (finalTx && (finalTx.type === 'fixos' || finalTx.type === 'parcelas' || !!finalTx.masterId));

    if (isRecurringOrInstallment) {
      const masterId = finalTx?.masterId || realIdToTarget;
      const txName = finalTx?.name || 'este lançamento';
      const isInstallment = finalTx?.type === 'parcelas' || (finalTx?.masterId && transactions.find(t => t.id === finalTx.masterId)?.type === 'parcelas');
      const typeLabel = isInstallment ? 'parcelada' : 'fixa recorrente';

      setConfirmModal({
        isOpen: true,
        title: 'Excluir Despesa Recorrente',
        message: `A despesa "${txName}" é uma conta ${typeLabel}. Como você deseja excluí-la?`,
        showThreeButtons: true,
        confirmText: 'Apenas deste mês',
        classNameConfirm: 'bg-indigo-600 hover:bg-indigo-700 text-white font-bold',
        confirmText2: 'Toda a série (Geral)',
        classNameConfirm2: 'bg-rose-600 hover:bg-rose-700 text-white font-bold',
        cancelText: 'Cancelar',
        onConfirm: async () => {
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
          if (!user) return;
          
          // Save a skip record for this master in this month
          const skipId = `skip_${masterId}_${currentMonthKey}`;
          const skipTx = {
            id: skipId,
            userId: user.uid,
            name: txName,
            amount: 0,
            paid_amount: 0,
            type: finalTx?.type || 'fixos',
            cat: finalTx?.cat || 'outros',
            due: finalTx?.due || '',
            masterId: masterId,
            monthKey: currentMonthKey,
            is_skipped: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          };
          
          const path = `transactions/${skipId}`;
          try {
            // Delete any existing real doc this month referencing this masterId
            const existingRealDocThisMonth = transactions.find(t => t.monthKey === currentMonthKey && (t.id === masterId || t.masterId === masterId) && t.id !== skipId);
            const restoredDocBackup = existingRealDocThisMonth ? { ...existingRealDocThisMonth } : null;
            if (existingRealDocThisMonth) {
              await deleteDoc(doc(db, 'transactions', existingRealDocThisMonth.id));
            }
            
            await setDoc(doc(db, 'transactions', skipId), skipTx);
            triggerToast('Despesa removida apenas para este mês.', 'success', {
              label: 'Desfazer',
              onClick: async () => {
                try {
                  await deleteDoc(doc(db, 'transactions', skipId));
                  if (restoredDocBackup) {
                    await setDoc(doc(db, 'transactions', restoredDocBackup.id), restoredDocBackup);
                  }
                  triggerToast('Remoção desfeita!', 'success');
                } catch (undoErr) {
                  handleFirestoreError(undoErr, OperationType.WRITE, path);
                }
              }
            });
          } catch (e) {
            handleFirestoreError(e, OperationType.WRITE, path);
          }
        },
        onConfirm2: async () => {
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
          if (!user) return;
          // Delete master & all instances of this masterId
          const toDelete = transactions.filter(t => t.id === masterId || t.masterId === masterId);
          try {
            for (const docToDelete of toDelete) {
              await deleteDoc(doc(db, 'transactions', docToDelete.id));
            }
            triggerToast('Toda a série e lançamentos recorrentes foram removidos com sucesso.', 'success');
          } catch (e) {
            handleFirestoreError(e, OperationType.DELETE, `transactions/${masterId}`);
          }
        }
      });
    } else {
      // Normal variable transaction (type === 'variaveis')
      const txName = finalTx?.name || 'este lançamento';
      const txAmount = finalTx ? finalTx.amount : 0;
      const deletedBackup = finalTx ? { ...finalTx } : null;
      setConfirmModal({
        isOpen: true,
        title: 'Excluir Gasto Variável',
        message: `Deseja mesmo remover permanentemente a despesa "${txName}" de R$ ${txAmount.toFixed(2).replace('.', ',')}?`,
        confirmText: 'Confirmar Exclusão',
        cancelText: 'Manter Gasto',
        classNameConfirm: 'bg-rose-600 hover:bg-rose-700 text-white font-bold',
        onConfirm: async () => {
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
          const path = `transactions/${realIdToTarget}`;
          try {
            await deleteDoc(doc(db, 'transactions', realIdToTarget));
            triggerToast('Gasto excluído com sucesso!', 'success', deletedBackup ? {
              label: 'Desfazer',
              onClick: async () => {
                try {
                  await setDoc(doc(db, 'transactions', realIdToTarget), deletedBackup);
                  triggerToast('Gasto restaurado!', 'success');
                } catch (undoErr) {
                  handleFirestoreError(undoErr, OperationType.WRITE, path);
                }
              }
            } : undefined);
          } catch (e) {
            handleFirestoreError(e, OperationType.DELETE, path);
          }
        }
      });
    }
  };

  const handleOpenEdit = (tx: Transaction) => {
    setEditingTransaction(tx);
    setIsAddOpen(true);
  };

  const handleOpenDetail = (tx: Transaction) => {
    setSelectedDetailTxId(tx.id);
    const rem = Math.max(0, tx.amount - (tx.paid_amount || 0));
    setDetailPartialPayStr(rem > 0 ? formatCurrency(rem) : '');
  };

  // Payments / Income confirmation flow
  const handleOpenPay = (txId: string) => {
    const tx = activeMonthTransactions.find(t => t.id === txId);
    if (!tx) return;
    setPayTransactionId(txId);
    const pendingVal = Math.max(0, tx.amount - (tx.paid_amount || 0));
    setConfirmValueStr(formatCurrency(pendingVal));
    setIsPayOpen(true);
  };

  const handleApplyPayment = async () => {
    if (!payTransactionId || !user) return;
    const payVal = handleParseMoney(confirmValueStr);
    if (payVal <= 0) return;

    const tx = activeMonthTransactions.find(t => t.id === payTransactionId);
    if (!tx) return;

    const targetPaidSum = (tx.paid_amount || 0) + payVal;
    const finishedPaying = targetPaidSum >= tx.amount;

    const path = `transactions/${payTransactionId}`;
    const previousTxBackup = { ...tx };
    const targetTxId = payTransactionId;
    const updatedTx: Transaction = {
      ...tx,
      paid_amount: targetPaidSum,
      paid_at: finishedPaying ? new Date().toLocaleDateString('pt-BR') + ' às ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '',
      updatedAt: new Date().toISOString()
    };

    try {
      await setDoc(doc(db, 'transactions', targetTxId), updatedTx);
      triggerToast('Liquidação de débito registrada!', 'success', {
        label: 'Desfazer',
        onClick: async () => {
          try {
            await setDoc(doc(db, 'transactions', targetTxId), previousTxBackup);
            triggerToast('Pagamento desfeito!', 'success');
          } catch (undoErr) {
            handleFirestoreError(undoErr, OperationType.UPDATE, path);
          }
        }
      });
      setIsPayOpen(false);
      setPayTransactionId(null);
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, path);
    }
  };

  // Preset configuration and extras cumulative earnings save
  const handleOpenIncome = () => {
    setGanhosInitialEnv('renda');
    const incVal = settings?.monthlyIncome?.[currentMonthKey] || settings?.income || 0;
    const balVal = settings?.monthlyBalance?.[currentMonthKey] || settings?.balance || 0;
    const ext = settings?.extras?.[currentMonthKey] || 0;

    setTempIncomeStr(incVal > 0 ? formatCurrency(incVal) : '');
    setTempBalanceStr(balVal > 0 ? formatCurrency(balVal) : '');
    setTempExtraStr(ext > 0 ? formatCurrency(ext) : '');
    setIsIncomeOpen(true);
  };

  const handleOpenCobrancas = () => {
    setIsCobrancasOpen(true);
  };

  const pendingCobrancasCount = useMemo(() => {
    const list = Array.isArray(settings?.cobrancas) ? settings.cobrancas : [];
    return list.filter(c => c && c.status !== 'pago').length;
  }, [settings?.cobrancas]);

  const handleSaveIncomeConfigs = async () => {
    if (!user || !settings) return;
    const incVal = handleParseMoney(tempIncomeStr);
    const balVal = handleParseMoney(tempBalanceStr);
    const extVal = handleParseMoney(tempExtraStr);

    const path = `settings/${user.uid}`;
    try {
      const updatedMonthlyIncome = { ...(settings.monthlyIncome || {}), [currentMonthKey]: incVal };
      const updatedMonthlyBalance = { ...(settings.monthlyBalance || {}), [currentMonthKey]: balVal };
      const updatedExtras = { ...(settings.extras || {}), [currentMonthKey]: extVal };

      await updateDoc(doc(db, 'settings', user.uid), {
        monthlyIncome: updatedMonthlyIncome,
        monthlyBalance: updatedMonthlyBalance,
        extras: updatedExtras
      });
      triggerToast('Ganhos do mês atualizados!', 'success');
      setIsIncomeOpen(false);
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, path);
    }
  };

  const handleAddExtraEarning = async (earning: Omit<ExtraEarning, 'id' | 'createdAt'>) => {
    if (!user || !settings) return;
    const newId = `ext_${Date.now()}`;
    const newEarning: ExtraEarning = {
      ...earning,
      id: newId,
      createdAt: new Date().toISOString()
    };

    const currentEarningList = settings.extraEarnings || [];
    const updatedEarningList = [...currentEarningList, newEarning];

    // Compute the sum of all itemized extra earnings for this monthKey
    const targetMonthKey = earning.monthKey;
    const sameMonthEarnings = updatedEarningList.filter(item => item.monthKey === targetMonthKey);
    const sumForMonth = sameMonthEarnings.reduce((acc, item) => acc + item.amount, 0);

    const path = `settings/${user.uid}`;
    try {
      const updatedExtras = { ...(settings.extras || {}), [targetMonthKey]: sumForMonth };
      await updateDoc(doc(db, 'settings', user.uid), {
        extraEarnings: updatedEarningList,
        extras: updatedExtras
      });
      if (targetMonthKey === currentMonthKey) {
        setTempExtraStr(formatCurrency(sumForMonth));
      }
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, path);
    }
  };

  const handleDeleteExtraEarning = async (id: string) => {
    if (!user || !settings) return;
    const currentEarningList = settings.extraEarnings || [];
    const targetEarning = currentEarningList.find(item => item.id === id);
    if (!targetEarning) return;

    const targetMonthKey = targetEarning.monthKey;
    const updatedEarningList = currentEarningList.filter(item => item.id !== id);

    // Compute the sum of all itemized extra earnings for this monthKey after deletion
    const sameMonthEarnings = updatedEarningList.filter(item => item.monthKey === targetMonthKey);
    const sumForMonth = sameMonthEarnings.reduce((acc, item) => acc + item.amount, 0);

    const path = `settings/${user.uid}`;
    try {
      const updatedExtras = { ...(settings.extras || {}), [targetMonthKey]: sumForMonth };
      await updateDoc(doc(db, 'settings', user.uid), {
        extraEarnings: updatedEarningList,
        extras: updatedExtras
      });
      if (targetMonthKey === currentMonthKey) {
        setTempExtraStr(sumForMonth > 0 ? formatCurrency(sumForMonth) : '');
      }
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, path);
    }
  };

  const handleSaveMonthlyIncome = async (newIncome: number, newBalance?: number, applyToFuture?: boolean) => {
    if (!user || !settings) return;
    const path = `settings/${user.uid}`;
    try {
      const updatedMonthlyIncome = { ...(settings.monthlyIncome || {}), [currentMonthKey]: newIncome };
      const updatedMonthlyBalance = { ...(settings.monthlyBalance || {}) };
      if (newBalance !== undefined) {
        updatedMonthlyBalance[currentMonthKey] = newBalance;
      }

      if (applyToFuture) {
        const [yearStr, monthStr] = currentMonthKey.split('-');
        const y = parseInt(yearStr, 10);
        const m = parseInt(monthStr, 10);
        for (let i = m + 1; i <= 12; i++) {
          const nextKey = `${y}-${String(i).padStart(2, '0')}`;
          updatedMonthlyIncome[nextKey] = newIncome;
        }
      }

      await updateDoc(doc(db, 'settings', user.uid), {
        monthlyIncome: updatedMonthlyIncome,
        monthlyBalance: updatedMonthlyBalance,
        income: newIncome,
        ...(newBalance !== undefined ? { balance: newBalance } : {})
      });
      triggerToast('Renda do mês atualizada com sucesso!', 'success');
      setIsIncomeOpen(false);
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, path);
    }
  };

  const handleSaveMonthlyIncomeForMonth = async (targetMonthKey: string, newIncome: number, newBalance?: number) => {
    if (!user || !settings) return;
    const path = `settings/${user.uid}`;
    try {
      const updatedMonthlyIncome = { ...(settings.monthlyIncome || {}), [targetMonthKey]: newIncome };
      const updatedMonthlyBalance = { ...(settings.monthlyBalance || {}) };
      if (newBalance !== undefined) {
        updatedMonthlyBalance[targetMonthKey] = newBalance;
      }
      await updateDoc(doc(db, 'settings', user.uid), {
        monthlyIncome: updatedMonthlyIncome,
        monthlyBalance: updatedMonthlyBalance
      });
      triggerToast(`Renda de ${targetMonthKey} atualizada!`, 'success');
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, path);
    }
  };

  const handleAddCobranca = async (cobrancaData: Omit<CobrancaItem, 'id' | 'createdAt'>) => {
    if (!user || !settings) return;
    const path = `settings/${user.uid}`;
    
    const principal = cobrancaData.totalAmount || cobrancaData.amount || 0;
    const installments = Math.max(1, cobrancaData.installmentsCount || 1);
    const interest = Math.max(0, cobrancaData.interestRatePercent || 0);
    const withInterest = interest > 0 
      ? Math.round((principal * (1 + interest / 100)) * 100) / 100
      : principal;
    const perInstallment = Math.round((withInterest / installments) * 100) / 100;

    const newCobranca: CobrancaItem = {
      ...cobrancaData,
      id: `cob_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      amount: withInterest,
      totalAmount: principal,
      installmentsCount: installments,
      interestRatePercent: interest,
      totalWithInterest: withInterest,
      installmentAmount: perInstallment,
      remainingAmount: withInterest,
      paidAmount: 0,
      payments: [],
      status: 'pendente',
      createdAt: new Date().toISOString()
    };
    const currentList = settings.cobrancas || [];
    const updatedList = [newCobranca, ...currentList];
    try {
      await updateDoc(doc(db, 'settings', user.uid), {
        cobrancas: updatedList
      });
      triggerToast(`Cobrança de ${cobrancaData.debtorName} cadastrada (${installments}x de ${formatCurrency(perInstallment)})!`, 'success');
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, path);
    }
  };

  const handleEditCobranca = async (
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
  ) => {
    if (!user || !settings) return;
    const path = `settings/${user.uid}`;
    const currentList = settings.cobrancas || [];
    const itemIndex = currentList.findIndex(c => c.id === id);
    if (itemIndex === -1) return;

    const existing = currentList[itemIndex];
    const principal = Math.max(0, updates.totalAmount || 0);
    const installments = Math.max(1, updates.installmentsCount || 1);
    const interest = Math.max(0, updates.interestRatePercent || 0);
    const withInterest =
      interest > 0 ? Math.round(principal * (1 + interest / 100) * 100) / 100 : principal;
    const perInstallment = Math.round((withInterest / installments) * 100) / 100;

    const payments = existing.payments || [];
    const totalPaid =
      payments.length > 0
        ? Math.round(payments.reduce((sum, p) => sum + (p.amount || 0), 0) * 100) / 100
        : existing.paidAmount || 0;
    const remaining = Math.max(0, Math.round((withInterest - totalPaid) * 100) / 100);
    const newStatus: 'pendente' | 'parcial' | 'pago' =
      remaining <= 0.01 ? 'pago' : totalPaid > 0 ? 'parcial' : 'pendente';

    const updatedItem: CobrancaItem = {
      ...existing,
      debtorName: updates.debtorName,
      description: updates.description,
      amount: withInterest,
      totalAmount: principal,
      installmentsCount: installments,
      interestRatePercent: interest,
      totalWithInterest: withInterest,
      installmentAmount: perInstallment,
      paidAmount: totalPaid,
      remainingAmount: remaining,
      status: newStatus,
      startDate: updates.startDate,
      dueDate: updates.dueDate,
      monthKey: updates.monthKey
    };

    const updatedList = [...currentList];
    updatedList[itemIndex] = updatedItem;

    try {
      await updateDoc(doc(db, 'settings', user.uid), {
        cobrancas: updatedList
      });
      triggerToast(`Cobrança de ${updates.debtorName} atualizada!`, 'success');
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, path);
    }
  };

  const handleRegisterCobrancaPayment = async (
    cobrancaId: string,
    payment: { amount: number; monthKey: string; date: string; installmentNumber?: number; note?: string }
  ) => {
    if (!user || !settings) return;
    const path = `settings/${user.uid}`;
    const currentList = settings.cobrancas || [];
    const itemIndex = currentList.findIndex(c => c.id === cobrancaId);
    if (itemIndex === -1) return;

    const item = currentList[itemIndex];
    const totalToPay = item.totalWithInterest || item.totalAmount || item.amount;
    const existingPayments = item.payments || [];
    
    const newPayment: CobrancaPayment = {
      id: `pay_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      amount: payment.amount,
      monthKey: payment.monthKey,
      date: payment.date,
      installmentNumber: payment.installmentNumber || (existingPayments.length + 1),
      note: payment.note,
      createdAt: new Date().toISOString()
    };

    const updatedPayments = [...existingPayments, newPayment];
    const totalPaid = Math.round(updatedPayments.reduce((sum, p) => sum + (p.amount || 0), 0) * 100) / 100;
    const remaining = Math.max(0, Math.round((totalToPay - totalPaid) * 100) / 100);
    const isFullyPaid = remaining <= 0.01;

    const updatedItem: CobrancaItem = {
      ...item,
      payments: updatedPayments,
      paidAmount: totalPaid,
      remainingAmount: remaining,
      status: isFullyPaid ? 'pago' : 'parcial',
      paidAt: isFullyPaid ? payment.date : item.paidAt,
      paidMonthKey: payment.monthKey
    };

    const updatedList = [...currentList];
    updatedList[itemIndex] = updatedItem;

    try {
      await updateDoc(doc(db, 'settings', user.uid), {
        cobrancas: updatedList
      });
      if (isFullyPaid) {
        triggerToast(`🎉 Cobrança de ${item.debtorName} quitada por completo! Valor somado na renda de ${payment.monthKey}.`, 'success');
      } else {
        triggerToast(`✓ Recebido ${formatCurrency(payment.amount)} de ${item.debtorName}! Resta ${formatCurrency(remaining)} para os próximos meses.`, 'success');
      }
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, path);
    }
  };

  const handleDeleteCobrancaPayment = async (cobrancaId: string, paymentId: string) => {
    if (!user || !settings) return;
    const path = `settings/${user.uid}`;
    const currentList = settings.cobrancas || [];
    const itemIndex = currentList.findIndex(c => c.id === cobrancaId);
    if (itemIndex === -1) return;

    const item = currentList[itemIndex];
    const existingPayments = item.payments || [];
    const updatedPayments = existingPayments.filter(p => p.id !== paymentId);
    const totalPaid = Math.round(updatedPayments.reduce((sum, p) => sum + (p.amount || 0), 0) * 100) / 100;
    const totalToPay = item.totalWithInterest || item.totalAmount || item.amount;
    const remaining = Math.max(0, Math.round((totalToPay - totalPaid) * 100) / 100);
    const newStatus = remaining <= 0.01 ? 'pago' : (totalPaid > 0 ? 'parcial' : 'pendente');

    const updatedItem: CobrancaItem = {
      ...item,
      payments: updatedPayments,
      paidAmount: totalPaid,
      remainingAmount: remaining,
      status: newStatus,
      paidAt: newStatus === 'pago' ? item.paidAt : undefined
    };

    const updatedList = [...currentList];
    updatedList[itemIndex] = updatedItem;

    try {
      await updateDoc(doc(db, 'settings', user.uid), {
        cobrancas: updatedList
      });
      triggerToast('Pagamento desfeito com sucesso.', 'success');
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, path);
    }
  };

  const handleToggleCobrancaStatus = async (id: string, targetPaidMonthKey?: string) => {
    if (!user || !settings) return;
    const path = `settings/${user.uid}`;
    const currentList = settings.cobrancas || [];
    const itemIndex = currentList.findIndex(c => c.id === id);
    if (itemIndex === -1) return;

    const item = currentList[itemIndex];
    const totalTarget = item.totalWithInterest || item.totalAmount || item.amount;
    const willBePaid = item.status !== 'pago';
    
    let updatedPayments = item.payments || [];
    let updatedPaidAmount = item.paidAmount || 0;
    let updatedRemaining = item.remainingAmount ?? totalTarget;

    if (willBePaid) {
      // Quitar todo o saldo restante de uma vez
      const currentPaid = updatedPayments.reduce((s, p) => s + (p.amount || 0), 0);
      const remainingToPay = Math.max(0, totalTarget - currentPaid);
      if (remainingToPay > 0) {
        updatedPayments = [
          ...updatedPayments,
          {
            id: `pay_${Date.now()}_full`,
            amount: remainingToPay,
            date: new Date().toISOString().split('T')[0],
            monthKey: targetPaidMonthKey || currentMonthKey,
            installmentNumber: (item.installmentsCount || updatedPayments.length + 1),
            note: 'Quitação integral',
            createdAt: new Date().toISOString()
          }
        ];
      }
      updatedPaidAmount = totalTarget;
      updatedRemaining = 0;
    } else {
      // Reabrir: limpa pagamentos ou reabre como pendente
      updatedPayments = [];
      updatedPaidAmount = 0;
      updatedRemaining = totalTarget;
    }

    const updatedItem: CobrancaItem = {
      ...item,
      status: willBePaid ? 'pago' : 'pendente',
      paidAt: willBePaid ? new Date().toISOString().split('T')[0] : undefined,
      paidMonthKey: willBePaid ? (targetPaidMonthKey || currentMonthKey) : undefined,
      paidAmount: updatedPaidAmount,
      remainingAmount: updatedRemaining,
      payments: updatedPayments
    };

    const updatedList = [...currentList];
    updatedList[itemIndex] = updatedItem;

    try {
      await updateDoc(doc(db, 'settings', user.uid), {
        cobrancas: updatedList
      });
      if (willBePaid) {
        triggerToast(`Cobrança de ${item.debtorName} quitada por completo! Valor somado na renda do mês.`, 'success');
      } else {
        triggerToast(`Cobrança de ${item.debtorName} reaberta como pendente.`, 'warning');
      }
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, path);
    }
  };

  const handleDeleteCobranca = async (id: string) => {
    if (!user || !settings) return;
    const path = `settings/${user.uid}`;
    const currentList = settings.cobrancas || [];
    const updatedList = currentList.filter(c => c.id !== id);
    try {
      await updateDoc(doc(db, 'settings', user.uid), {
        cobrancas: updatedList
      });
      triggerToast('Cobrança removida com sucesso!', 'success');
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, path);
    }
  };

  // Standard category creating via modal callback
  const handleCreateCustomCategory = async (icon: string, label: string) => {
    if (!user) return;
    const id = `cat_${Date.now()}`;
    const val = label.toLowerCase().replace(/\s+/g, '-');
    const newCategory: Category = {
      id,
      userId: user.uid,
      icon,
      label,
      value: val
    };

    const path = `categories/${id}`;
    try {
      await setDoc(doc(db, 'categories', id), newCategory);
      triggerToast('Categoria criada!', 'success');
    } catch (e) {
      handleFirestoreError(e, OperationType.WRITE, path);
    }
  };

  const handleDeleteCategory = async (category: Category) => {
    if (!user) return;
    try {
      if (category.id) {
        await deleteDoc(doc(db, 'categories', category.id));
      } else {
        const currentHidden = settings?.hiddenCategories || [];
        if (!currentHidden.includes(category.value)) {
          const updatedHidden = [...currentHidden, category.value];
          const payload = settings
            ? { hiddenCategories: updatedHidden }
            : {
                userId: user.uid,
                currency,
                theme,
                income: 0,
                balance: 0,
                extras: {},
                monthlyIncome: {},
                monthlyBalance: {},
                extraEarnings: [],
                hiddenCategories: updatedHidden
              };
          await setDoc(doc(db, 'settings', user.uid), payload, { merge: true });
        }
      }
      triggerToast(`Categoria "${category.label}" excluída com sucesso!`, 'success');
    } catch (e) {
      handleFirestoreError(e, OperationType.DELETE, `categories/${category.id || category.value}`);
    }
  };

  // Goals operations bound: ADD/PROGRESS/DELETE
  const handleCreateGoal = async (
    title: string,
    target: number,
    current: number,
    deadline: string,
    initialAmount?: number,
    monthlyContribution?: number,
    targetMonths?: number
  ) => {
    if (!user) return;
    const id = `goal_${Date.now()}`;
    const newG: Goal = {
      id,
      userId: user.uid,
      title,
      targetAmount: target,
      currentAmount: current,
      deadline,
      initialAmount: initialAmount || 0,
      monthlyContribution: monthlyContribution || 0,
      targetMonths: targetMonths || 12,
      createdAt: new Date().toISOString()
    };

    const path = `goals/${id}`;
    try {
      await setDoc(doc(db, 'goals', id), newG);
      triggerToast('Objetivo ativado com sucesso!', 'success');
    } catch (e) {
      handleFirestoreError(e, OperationType.WRITE, path);
    }
  };

  const handleUpdateGoalProgress = async (goalId: string, delta: number) => {
    if (!user) return;
    const targetGoal = goals.find(g => g.id === goalId);
    if (!targetGoal) return;

    const upcomingAmount = Math.max(0, targetGoal.currentAmount + delta);
    const updatedGoal: Goal = {
      ...targetGoal,
      currentAmount: upcomingAmount
    };

    const path = `goals/${goalId}`;
    try {
      await setDoc(doc(db, 'goals', goalId), updatedGoal);
      triggerToast(delta > 0 ? 'Depósito adicionado!' : 'Fundos resgatados!', 'success');
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, path);
    }
  };

  const handleDeleteGoal = (goalId: string) => {
    setConfirmModal({
      isOpen: true,
      title: 'Remover Meta Poupança',
      message: 'Você tem certeza definitiva? Esta ação removerá eternamente este planejamento de metas do sistema.',
      confirmText: 'Remover Meta',
      cancelText: 'Manter Planejamento',
      classNameConfirm: 'bg-rose-600 hover:bg-rose-700 text-white font-bold',
      onConfirm: async () => {
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
        const path = `goals/${goalId}`;
        try {
          await deleteDoc(doc(db, 'goals', goalId));
          triggerToast('Plano de meta excluído.', 'success');
        } catch (e) {
          handleFirestoreError(e, OperationType.DELETE, path);
        }
      }
    });
  };

  // Settings pane customization changes
  const handleThemeModify = async (newTheme: 'dark' | 'light') => {
    if (!user || !settings) return;
    setTheme(newTheme);
    const path = `settings/${user.uid}`;
    try {
      await updateDoc(doc(db, 'settings', user.uid), { theme: newTheme });
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, path);
    }
  };

  const handleCurrencyModify = async (newCurrency: 'BRL' | 'USD' | 'EUR') => {
    if (!user || !settings) return;
    setCurrency(newCurrency);
    const path = `settings/${user.uid}`;
    try {
      await updateDoc(doc(db, 'settings', user.uid), { currency: newCurrency });
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, path);
    }
  };

  const handlePresetConfigsSave = async (inc: number, bal: number, alertDays?: number) => {
    if (!user || !settings) return;
    const path = `settings/${user.uid}`;
    try {
      const updates: any = { income: inc, balance: bal };
      if (alertDays !== undefined) {
        updates.alertThresholdDays = alertDays;
      }
      await updateDoc(doc(db, 'settings', user.uid), updates);
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, path);
    }
  };

  const handleUpdateAlertSettings = async (
    emailAlerts: boolean,
    whatsappAlerts: boolean,
    alertEmail: string,
    alertPhone: string
  ) => {
    if (!user || !settings) return;
    const path = `settings/${user.uid}`;
    try {
      await updateDoc(doc(db, 'settings', user.uid), {
        emailAlerts,
        whatsappAlerts,
        alertEmail,
        alertPhone
      });
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, path);
    }
  };

  // Pull to refresh gestures events
  const handleTouchStart = (e: React.TouchEvent) => {
    const container = document.getElementById('main-scroller-view');
    if (container && container.scrollTop === 0) {
      setStartY(e.touches[0].pageY);
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const container = document.getElementById('main-scroller-view');
    if (startY > 0 && container && container.scrollTop === 0) {
      const currentY = e.touches[0].pageY;
      const progress = Math.max(0, currentY - startY);
      setPullProgress(Math.min(progress * 0.35, 60));
    }
  };

  const handleTouchEnd = () => {
    if (pullProgress > 38) {
      triggerToast('Atualizando dados do Caixa...', 'success');
      setTimeout(() => {
        window.location.reload();
      }, 500);
    }
    setPullProgress(0);
    setStartY(0);
  };

  // Logout trigger user friendly
  const handleUserLogout = () => {
    setIsLogoutOpen(true);
  };

  const executeLogout = async () => {
    setIsLogoutOpen(false);
    try {
      try {
        localStorage.removeItem('finpro_last_username');
      } catch (e) {}
      await signOut(auth);
      setUserProfile(null);
      triggerToast('Sessão encerrada com sucesso.', 'success');
    } catch (e) {
      triggerToast('Ocorreu uma falha ao desconectar.', 'error');
    }
  };

  const handleDynamicMercadoPagoCheckout = async (planOrEvent?: '1_month' | '3_months' | '6_months' | React.MouseEvent) => {
    let chosenPlan: '1_month' | '3_months' | '6_months' = selectedPaymentPlan;
    if (planOrEvent === '1_month' || planOrEvent === '3_months' || planOrEvent === '6_months') {
      chosenPlan = planOrEvent;
    } else if (planOrEvent && typeof (planOrEvent as any).preventDefault === 'function') {
      (planOrEvent as React.MouseEvent).preventDefault();
      (planOrEvent as React.MouseEvent).stopPropagation();
    }

    setShowPaymentInfoModal(false);
    setCheckoutLoading(true);
    checkoutStartedAtRef.current = Date.now();

    const fallbackDirectUrl =
      chosenPlan === '1_month' ? 'https://mpago.la/1SfRUJ2' : 'https://mpago.la/2VEfdNP';

    // Open blank window synchronously inside user click handler to prevent popup blocking
    const checkoutWindow = window.open('about:blank', '_blank');

    try {
      const response = await fetch('/api/mercadopago/create-preference', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: user?.email || '',
          userId: user?.uid || '',
          plan: chosenPlan,
        }),
      });

      let targetUrl = fallbackDirectUrl;
      if (response.ok) {
        const data = await response.json();
        if (data && data.url) {
          targetUrl = data.url;
        }
      }

      if (checkoutWindow && !checkoutWindow.closed) {
        checkoutWindow.location.href = targetUrl;
      } else {
        window.open(targetUrl, '_blank');
      }
    } catch (err) {
      console.error("Erro ao gerar link de pagamento dinâmico:", err);
      if (checkoutWindow && !checkoutWindow.closed) {
        checkoutWindow.location.href = fallbackDirectUrl;
      } else {
        window.open(fallbackDirectUrl, "_blank");
      }
    } finally {
      setCheckoutLoading(false);
    }
  };

  const handleManualPaymentVerification = async (customId?: string) => {
    const payId = (customId || manualPaymentId || '').trim().replace(/^#/, '');
    if (!payId) {
      triggerToast('Por favor, informe o ID do pagamento.', 'error');
      return;
    }

    if (!user) {
      triggerToast('Você precisa estar logado para ativar sua conta.', 'error');
      return;
    }

    setVerifyingManual(true);
    try {
      const idToken = await user.getIdToken().catch(() => '');
      const response = await fetch('/api/mercadopago/verify-payment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(idToken ? { Authorization: `Bearer ${idToken}` } : {})
        },
        body: JSON.stringify({
          paymentId: payId,
          userId: user.uid,
          currentPaymentId: userProfile?.paymentId || '',
          knownAppliedIds: Array.isArray(userProfile?.appliedPaymentIds) ? userProfile.appliedPaymentIds : []
        }),
      });

      const data = await response.json();
      if (response.ok && data.success && data.status === 'approved') {
        await applyVerifiedPaymentToProfile(
          user,
          {
            paymentId: String(data.paymentId || payId),
            daysToAdd: Number(data.daysToAdd) || 30,
            planKey: data.planKey,
            planLabel: data.planLabel,
            dateApproved: data.dateApproved
          },
          userProfile
        );
        checkoutStartedAtRef.current = 0;
        setShowPaymentInfoModal(false);
        setManualPaymentId('');
      } else {
        triggerToast(data.error || data.message || 'Seu pagamento ainda não consta como aprovado no Mercado Pago. Verifique o ID e tente novamente.', 'error');
      }
    } catch (err) {
      console.error('Erro ao verificar pagamento:', err);
      triggerToast('Erro de rede ao validar pagamento. Verifique sua conexão.', 'error');
    } finally {
      setVerifyingManual(false);
    }
  };

  // Math ledger computation definitions
  const activeMonthCategoryList = useMemo(() => {
    const hidden = settings?.hiddenCategories || [];
    const all = [...defaultCategories, ...categories];
    return all.filter(c => !hidden.includes(c.value));
  }, [categories, settings?.hiddenCategories]);
  const activeMonthTransactions = useMemo(() => {
    const getTxMonth = (t: Transaction): string => {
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
    };

    // 1. Get real transactions for this month (matches monthKey or due/createdAt month)
    const realTransactionsThisMonth = transactions.filter(t => {
      const m = getTxMonth(t);
      return m === currentMonthKey || t.monthKey === currentMonthKey;
    });

    // Normalize real transactions of the current month to correctly use their single-month installment value
    const normalizedRealTransactions = realTransactionsThisMonth.map(t => {
      const adjustedDue = (t.type === 'fixos' || (t.type as string) === 'contas' || t.type === 'parcelas') 
        ? adjustDueToMonthKey(t.due, currentMonthKey) 
        : t.due;

      if (t.type === 'parcelas') {
        const masterId = t.masterId || t.id;
        const masterTx = transactions.find(m => m.id === masterId) || t;
        const extraGasto = masterTx.extra_gasto || 0;

        const totalOriginalBase = Number(masterTx.total_parcelado) || Number(masterTx.amount) || 0;
        const totalVal = totalOriginalBase + extraGasto;
        const count = Number(masterTx.installmentsCount) || 1;
        
        const isTotalPlanAmount = t.amount === totalOriginalBase;
        const hasCustomInstallmentAmount = typeof t.amount === 'number' && t.amount > 0 && !isTotalPlanAmount;

        const baseInstallment = (typeof masterTx.amount === 'number' && masterTx.amount > 0 && masterTx.amount !== (masterTx.total_parcelado || 0))
          ? masterTx.amount
          : (count > 0 ? totalOriginalBase / count : totalOriginalBase);

        const installmentValue = hasCustomInstallmentAmount
          ? t.amount
          : baseInstallment + (extraGasto / count);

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

    // Find the absolute earliest month key where the user actually created/wrote a real transaction
    const nonVirtualUserTxs = transactions.filter(t => t && !String(t.id || '').startsWith('v_') && !t.is_skipped && getTxMonth(t));
    const earliestRealMonthKey = nonVirtualUserTxs.length > 0 
      ? nonVirtualUserTxs.reduce((min, t) => {
          const m = getTxMonth(t);
          return (m && m < min) ? m : min;
        }, getTxMonth(nonVirtualUserTxs[0]) || currentMonthKey) 
      : currentMonthKey;

    // If the currently viewed month is strictly before the earliest month they started adding data, show nothing
    if (currentMonthKey < earliestRealMonthKey) {
      return normalizedRealTransactions;
    }

    // 2. Find all unique master transaction templates (fixed and installments) in database
    const masterTransactions = transactions.filter(t => t && (t.type === 'fixos' || (t.type as string) === 'contas' || t.type === 'parcelas') && !String(t.id || '').startsWith('v_'));
    
    // Group them uniquely by recurring identity to avoid duplicates.
    const mastersMap = new Map<string, Transaction>();
    
    // Sort so the latest updated templates come first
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

    mastersMap.forEach((masterTx) => {
      // Check if there is already a transaction for this month that matches this master
      const exists = normalizedRealTransactions.some(t => {
        if (t.id === masterTx.id) return true;
        if (masterTx.masterId && t.masterId === masterTx.masterId) return true;
        if (t.masterId === masterTx.id) return true;
        if (t.type === masterTx.type && String(t.name || '').trim().toLowerCase() === String(masterTx.name || '').trim().toLowerCase()) return true;
        return false;
      });

      if (!exists) {
        const startMonthKey = masterTx.monthKey || (masterTx.createdAt ? masterTx.createdAt.substring(0, 7) : currentMonthKey);
        const monthsDiff = getMonthsDiff(startMonthKey, currentMonthKey);
        
        // Months before the transaction started: do not project
        if (monthsDiff < 0) {
          return;
        }

        // Verify installments bounds for type 'parcelas'
        if (masterTx.type === 'parcelas') {
          const masterId = masterTx.masterId || masterTx.id;
          
          const totalOriginalBase = masterTx.total_parcelado || masterTx.amount || 0;
          const totalExtraGasto = masterTx.extra_gasto || 0;
          const totalOriginal = totalOriginalBase + totalExtraGasto;
          
          const totalPaidAcrossMonths = transactions
            .filter(t => !t.is_skipped && t.type === 'parcelas' && (t.id === masterId || t.masterId === masterId))
            .reduce((sum, t) => sum + (t.paid_amount || 0), 0);
            
          const totalDevedorRestante = Math.max(0, totalOriginal - totalPaidAcrossMonths);

          // 1. Find standard end month key
          let standardEndMonthKey = startMonthKey;
          if (masterTx.installmentsCount) {
            standardEndMonthKey = addMonthsToKey(startMonthKey, masterTx.installmentsCount - 1);
          } else {
            standardEndMonthKey = masterTx.target_payoff_month || (masterTx.target_payoff_date ? masterTx.target_payoff_date.substring(0, 7) : currentMonthKey);
          }

          // 2. Find extended end month key
          const extendedEndMonthKey = addMonthsToKey(standardEndMonthKey, masterTx.extension_months || 0);

          // 3. Is current viewed month within active timeline?
          const isWithinTimeline = currentMonthKey <= extendedEndMonthKey;

          if (totalDevedorRestante <= 0.05) {
            // All installments are already paid and debt is fully settled!
            if (!isWithinTimeline) {
              return; // Outside timeline and paid off: do NOT project more.
            }
          }
        }

        // Create virtual projection
        const virtualId = `v_${masterTx.masterId || masterTx.id}_${currentMonthKey}`;
        
        let defaultAmount = 0;
        if (masterTx.type === 'parcelas') {
          const totalOriginalBase = masterTx.total_parcelado || masterTx.amount || 0;
          const history = masterTx.extra_gastos_history || [];
          
          const unassignedExtraGasto = history.length > 0 
            ? history.filter(h => !h.assignedMonthKey).reduce((sum, h) => sum + (h.amount || 0), 0)
            : (masterTx.extra_gasto || 0);
            
          const monthAssignedExtraGasto = history
            .filter(h => h.assignedMonthKey === currentMonthKey)
            .reduce((sum, h) => sum + (h.amount || 0), 0);
          
          let count = masterTx.installmentsCount || 1;
          if (!masterTx.installmentsCount) {
            const standardEndMonthKey = masterTx.target_payoff_month || (masterTx.target_payoff_date ? masterTx.target_payoff_date.substring(0, 7) : currentMonthKey);
            count = Math.max(1, getMonthsDiff(startMonthKey, standardEndMonthKey) + 1);
          }
          
          const baseInstallment = (masterTx.amount && masterTx.amount > 0 && masterTx.amount !== (masterTx.total_parcelado || 0))
            ? masterTx.amount
            : (totalOriginalBase / count);
            
          defaultAmount = baseInstallment + (unassignedExtraGasto / count) + monthAssignedExtraGasto;
        } else {
          defaultAmount = masterTx.amount;
        }

        const virtualTx: Transaction = {
          id: virtualId,
          userId: masterTx.userId,
          name: masterTx.name,
          amount: defaultAmount,
          type: masterTx.type, // Keeps original type: 'fixos' or 'parcelas'
          cat: masterTx.cat,
          due: adjustDueToMonthKey(masterTx.due, currentMonthKey),
          paid_amount: 0,
          paid_at: '',
          masterId: masterTx.masterId || masterTx.id,
          monthKey: currentMonthKey,
          total_parcelado: masterTx.type === 'parcelas' ? (masterTx.total_parcelado || masterTx.amount || 0) : undefined,
          establishment: masterTx.establishment,
          installmentsCount: masterTx.installmentsCount,
          createdAt: masterTx.createdAt || new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          keep_showing: masterTx.keep_showing,
          extension_months: masterTx.extension_months,
          target_payoff_month: masterTx.target_payoff_month,
          target_payoff_date: masterTx.target_payoff_date
        };
        enrichedTransactions.push(virtualTx);
      }
    });

    return enrichedTransactions.filter(t => !t.is_skipped);
  }, [transactions, currentMonthKey]);

  const nowLocalForRadar = new Date();
  const todayLocalIso = `${nowLocalForRadar.getFullYear()}-${String(nowLocalForRadar.getMonth() + 1).padStart(2, '0')}-${String(nowLocalForRadar.getDate()).padStart(2, '0')}`;

  const realTodayRadar = useMemo(
    () =>
      computeRadarSnapshot({
        transactions,
        cobrancas: Array.isArray(settings?.cobrancas) ? settings.cobrancas : [],
        goals,
        settingsSummary: settings
          ? {
              income: settings.income,
              balance: settings.balance,
              monthlyIncome: settings.monthlyIncome,
              monthlyBalance: settings.monthlyBalance,
              extras: settings.extras
            }
          : null,
        todayDateStr: todayLocalIso,
        alertThresholdDays: settings?.alertThresholdDays !== undefined ? settings.alertThresholdDays : 3
      }),
    [transactions, settings, goals, todayLocalIso]
  );

  // Sync full transactions, cobrancas, goals & settings to Express backend for accurate 08:00 / 20:00 background push
  useEffect(() => {
    if (user) {
      syncBillsToPushServer(user.uid, transactions, settings, goals);
    }
  }, [user?.uid, transactions, settings, goals]);

  // Alert triggers: Monitor upcoming / overdue bills + pending cobrancas in month
  useEffect(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const expiring: { item: Transaction; diffInDays: number; isOverdue: boolean }[] = [];

    const thresholdDays = settings?.alertThresholdDays !== undefined ? settings.alertThresholdDays : 3;

    activeMonthTransactions.forEach(item => {
      if (!item) return;
      const itemId = String(item.id || '');
      // Avoid alerting if already dismissed by user
      if (itemId && dismissedAlerts[itemId]) return;

      const itemAmount = Number(item.amount) || 0;
      const remainingDeficit = itemAmount - (Number(item.paid_amount) || 0);
      const safeDue = typeof item.due === 'string' ? item.due.trim() : String(item.due || '').trim();

      if (remainingDeficit > 0.01 && safeDue) {
        let diffInDays = 0;
        let isOverdue = false;
        let isWithinUpcomingThreshold = false;

        if (/^\d{4}-\d{2}-\d{2}$/.test(safeDue)) {
          const parts = safeDue.split('-');
          const dueYear = parseInt(parts[0], 10);
          const dueMonth = parseInt(parts[1], 10) - 1;
          const dueDay = parseInt(parts[2], 10);
          const dueDate = new Date(dueYear, dueMonth, dueDay);
          dueDate.setHours(0, 0, 0, 0);

          const diffInMs = dueDate.getTime() - today.getTime();
          diffInDays = Math.ceil(diffInMs / (1000 * 60 * 60 * 24));
          isOverdue = diffInDays < 0;
          isWithinUpcomingThreshold = diffInDays >= 0 && diffInDays <= thresholdDays;
        } else {
          const dayMatch = safeDue.match(/\d+/);
          if (dayMatch) {
            const dueDay = parseInt(dayMatch[0], 10);
            const currentYear = calendarDate.getFullYear();
            const currentMonth = calendarDate.getMonth();
            const maxDays = new Date(currentYear, currentMonth + 1, 0).getDate();
            const safeDueDay = Math.min(Math.max(1, dueDay), maxDays);

            const dueDate = new Date(currentYear, currentMonth, safeDueDay);
            dueDate.setHours(0, 0, 0, 0);

            const diffInMs = dueDate.getTime() - today.getTime();
            diffInDays = Math.ceil(diffInMs / (1000 * 60 * 60 * 24));
            isOverdue = diffInDays < 0;
            isWithinUpcomingThreshold = diffInDays >= 0 && diffInDays <= thresholdDays;
          }
        }

        if (isOverdue || isWithinUpcomingThreshold) {
          expiring.push({ item, diffInDays, isOverdue });
        }
      }
    });

    // Sort: Overdue first (oldest first), then upcoming (closest first)
    expiring.sort((a, b) => {
      if (a.isOverdue !== b.isOverdue) {
        return a.isOverdue ? -1 : 1;
      }
      return a.diffInDays - b.diffInDays;
    });

    setExpiringBillsList(expiring);

    // Sync real-today bills/cobrancas with Service Worker cache
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready.then((reg) => {
        if (reg.active) {
          reg.active.postMessage({
            type: 'SET_REMINDERS',
            bills: realTodayRadar.expiringBills.map(e => ({
              id: e.id,
              name: e.name,
              due: e.due,
              amount: e.remaining,
              isOverdue: e.isOverdue
            })),
            cobrancas: realTodayRadar.pendingCobrancas
          });
        }
      }).catch(e => console.warn('SW Ready check failed:', e));
    }

    const pendingCobrancasList = realTodayRadar.pendingCobrancas;
    const hasBillsAlert = expiring.length > 0;
    const hasCobrancasAlert = pendingCobrancasList.length > 0;

    if (hasBillsAlert || hasCobrancasAlert) {
      // Auto-display prominent modal on load/sync if not snoozed or disabled
      const neverShowStr = localStorage.getItem('financaspro_bills_never_show');
      const snoozeUntilStr = localStorage.getItem('financaspro_bills_snooze_until');
      const sessionDismissed = sessionStorage.getItem('financaspro_bills_modal_dismissed_session') === 'true';

      const isNeverShow = neverShowStr === 'true';
      const isSnoozed = snoozeUntilStr ? Date.now() < parseInt(snoozeUntilStr, 10) : false;

      if (!isNeverShow && !isSnoozed && !sessionDismissed) {
        setIsExpiringBillsModalOpen(true);
      }

      if (hasBillsAlert) {
        const { item, isOverdue } = expiring[0];
        const formattedDue = formatDisplayDueDate(item.due);
        const title = isOverdue ? '🚨 CONTA ATRASADA' : '⚠️ ATENÇÃO - VENCIMENTO';
        const desc = isOverdue
          ? `A despesa "${item.name}" está em ATRASO desde ${formattedDue}. Regularize para evitar multas!`
          : `A despesa "${item.name}" está agendada para ${formattedDue}. Regularize para manter em dia o seu índice de sobras estimadas!`;

        setFloatingAlert({
          id: item.id,
          title,
          desc,
          type: 'vencimento'
        });
      } else if (hasCobrancasAlert) {
        const firstCob = pendingCobrancasList[0];
        setFloatingAlert({
          id: `cob_${firstCob.id}`,
          title: firstCob.isOverdue ? '🚨 COBRANÇA VENCIDA' : '💰 COBRANÇA PENDENTE NO MÊS',
          desc: `${firstCob.debtorName} tem R$ ${firstCob.amountDueThisMonth.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} pendente neste mês.`,
          type: 'cobranca'
        });
      }

      // Browser Web Notifications integration using accurate realTodayRadar
      const radarBills = realTodayRadar.expiringBills;
      if ('Notification' in window && Notification.permission === 'granted' && (radarBills.length > 0 || pendingCobrancasList.length > 0)) {
        const signatureKey = [
          ...radarBills.map(b => `${b.id}_${b.remaining.toFixed(2)}`),
          ...pendingCobrancasList.map(c => `cob_${c.id}_${c.amountDueThisMonth.toFixed(2)}`)
        ].sort().join('_');
        const sessionKey = `financaspro_notified_batch_${signatureKey}`;
        if (!sessionStorage.getItem(sessionKey)) {
          try {
            const hasServiceWorker = 'serviceWorker' in navigator;
            let notificationTitle = '';
            const bodySections: string[] = [];

            const overdueCount = radarBills.filter(e => e.isOverdue).length;
            if (overdueCount > 0) {
              notificationTitle = `🚨 RADAR DO DIA: ${overdueCount} Conta(s) em Atraso`;
            } else if (radarBills.length > 0) {
              notificationTitle = `⚠️ RADAR DO DIA: ${radarBills.length} Conta(s) a Pagar`;
            } else {
              notificationTitle = `💰 RADAR DO DIA: ${pendingCobrancasList.length} Cobrança(s) no Mês`;
            }

            if (radarBills.length > 0) {
              const listSummary = radarBills.slice(0, 4).map(b => {
                const valStr = b.remaining > 0 ? ` - R$ ${b.remaining.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : '';
                const st = b.isOverdue ? ' [ATRASADA]' : b.isDueToday ? ' [VENCE HOJE]' : ` (${formatDisplayDueDate(b.due)})`;
                return `• ${b.name}${valStr}${st}`;
              });
              if (radarBills.length > 4) listSummary.push(`... e mais ${radarBills.length - 4} conta(s).`);
              bodySections.push(`Contas a pagar (${radarBills.length}):\n${listSummary.join('\n')}`);
            }

            if (pendingCobrancasList.length > 0) {
              const cobSummary = pendingCobrancasList.slice(0, 3).map(c => {
                const st = c.isOverdue ? ' [VENCIDA]' : c.isDueToday ? ' [HOJE]' : ' [Pendente]';
                return `• ${c.debtorName}: R$ ${c.amountDueThisMonth.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}${st}`;
              });
              if (pendingCobrancasList.length > 3) cobSummary.push(`... e mais ${pendingCobrancasList.length - 3} pessoa(s).`);
              bodySections.push(`Cobranças a receber no mês (${pendingCobrancasList.length}):\n${cobSummary.join('\n')}`);
            }

            const notificationOptions = {
              body: bodySections.join('\n\n'),
              icon: '/app_icon.png',
              badge: '/app_icon.png',
              vibrate: [200, 100, 200, 100, 200],
              tag: 'financaspro-vencimentos-resumo',
              renotify: true,
              data: { url: '/', action: 'OPEN_APP' }
            };

            if (hasServiceWorker) {
              navigator.serviceWorker.ready.then((reg) => {
                reg.showNotification(notificationTitle, notificationOptions);
              }).catch(() => {
                new Notification(notificationTitle, notificationOptions);
              });
            } else {
              new Notification(notificationTitle, notificationOptions);
            }
            sessionStorage.setItem(sessionKey, 'true');
          } catch (e) {
            console.warn('System browser notification list fallback: ', e);
          }
        }
      }
    } else {
      setFloatingAlert(null);
    }
  }, [activeMonthTransactions, calendarDate, settings?.alertThresholdDays, settings, dismissedAlerts, realTodayRadar]);

  const activeTabTransactions = useMemo(() => {
    let filtered: Transaction[] = [];
    if (activeTab === 'contas') {
      filtered = activeMonthTransactions.filter(t => t.type === 'fixos');
    } else {
      filtered = activeMonthTransactions.filter(t => t.type === activeTab);
    }

    const parseDueDay = (dueStr: string): number => {
      if (!dueStr) return 99;
      if (/^\d{4}-\d{2}-\d{2}$/.test(dueStr.trim())) {
        const parts = dueStr.trim().split('-');
        const day = parseInt(parts[2], 10);
        return isNaN(day) ? 99 : day;
      }
      const num = parseInt(dueStr.replace(/\D/g, ''), 10);
      return isNaN(num) ? 99 : num;
    };

    const sorted = [...filtered];
    if (tabSortBy === 'nome') {
      sorted.sort((a, b) => String(a?.name || '').localeCompare(String(b?.name || ''), 'pt-BR'));
    } else if (tabSortBy === 'valor') {
      sorted.sort((a, b) => (Number(b?.amount) || 0) - (Number(a?.amount) || 0));
    } else if (tabSortBy === 'vencimento') {
      sorted.sort((a, b) => parseDueDay(String(a?.due || '')) - parseDueDay(String(b?.due || '')));
    }
    return sorted;
  }, [activeMonthTransactions, activeTab, tabSortBy]);

  const parseDueDayHelper = (dueStr?: string): number => {
    if (!dueStr) return 99;
    const clean = String(dueStr).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
      const parts = clean.split('-');
      const day = parseInt(parts[2], 10);
      return isNaN(day) ? 99 : day;
    }
    const num = parseInt(clean.replace(/\D/g, ''), 10);
    return isNaN(num) ? 99 : num;
  };

  const displayTransactionsOrGroups = useMemo(() => {
    if (activeTab !== 'variaveis' || !isGroupVariableEnabled) {
      return activeTabTransactions.map(tx => ({
        key: tx.id,
        isGroup: false,
        tx,
        name: String(tx?.name || 'Despesa'),
        amount: Number(tx?.amount) || 0,
        paid_amount: Number(tx?.paid_amount) || 0,
        count: 1,
        transactions: [tx]
      }));
    }

    // Group activeTabTransactions by description (normalized lowercase trimmed)
    const nameGroups = new Map<string, Transaction[]>();
    for (const tx of activeTabTransactions) {
      const norm = String(tx?.name || 'Despesa').trim().toLowerCase();
      if (!nameGroups.has(norm)) {
        nameGroups.set(norm, []);
      }
      nameGroups.get(norm)!.push(tx);
    }

    const seen = new Set<string>();
    const result: Array<{
      key: string;
      isGroup: boolean;
      tx: Transaction;
      name: string;
      amount: number;
      paid_amount: number;
      count: number;
      transactions: Transaction[];
    }> = [];

    for (const tx of activeTabTransactions) {
      const norm = String(tx?.name || 'Despesa').trim().toLowerCase();
      if (seen.has(norm)) continue;
      seen.add(norm);

      const groupTxs = nameGroups.get(norm) || [tx];
      // Sort transactions inside the group by date
      const sortedGroupTxs = [...groupTxs].sort((a, b) => {
        const dueA = String(a?.due || '');
        const dueB = String(b?.due || '');
        if (dueA.length >= 10 && dueB.length >= 10) {
          return dueA.localeCompare(dueB);
        }
        return parseDueDayHelper(dueA) - parseDueDayHelper(dueB);
      });

      const isGroup = sortedGroupTxs.length > 1;
      const totalAmount = sortedGroupTxs.reduce((sum, t) => sum + (Number(t?.amount) || 0), 0);
      const totalPaid = sortedGroupTxs.reduce((sum, t) => sum + (Number(t?.paid_amount) || 0), 0);

      result.push({
        key: isGroup ? `group_${norm}` : tx.id,
        isGroup,
        tx: sortedGroupTxs[0],
        name: String(sortedGroupTxs[0]?.name || 'Despesa').trim(),
        amount: isGroup ? totalAmount : (Number(tx?.amount) || 0),
        paid_amount: isGroup ? totalPaid : (Number(tx?.paid_amount) || 0),
        count: sortedGroupTxs.length,
        transactions: sortedGroupTxs
      });
    }

    return result;
  }, [activeTab, activeTabTransactions, isGroupVariableEnabled]);

  const filteredDisplayTransactionsOrGroups = useMemo(() => {
    const q = tabSearchQuery.trim().toLowerCase();
    return displayTransactionsOrGroups.filter((item) => {
      const remDue = item.amount - (item.paid_amount || 0);
      const isPaid = remDue <= 0.009;
      if (tabStatusFilter === 'paid' && !isPaid) return false;
      if (tabStatusFilter === 'pending' && isPaid) return false;
      if (q) {
        const catObj = activeMonthCategoryList.find((c) => c.value === item.tx.cat);
        const catLabel = (catObj?.label || '').toLowerCase();
        const itemName = (item.name || '').toLowerCase();
        const est = (item.tx.establishment || '').toLowerCase();
        if (!itemName.includes(q) && !est.includes(q) && !catLabel.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [displayTransactionsOrGroups, tabStatusFilter, tabSearchQuery, activeMonthCategoryList]);

  const activeGroupTransactions = useMemo(() => {
    if (!selectedGroupedExpenseName) return [];
    const targetNorm = String(selectedGroupedExpenseName).trim().toLowerCase();
    return activeMonthTransactions
      .filter(t => t?.type === 'variaveis' && String(t?.name || '').trim().toLowerCase() === targetNorm)
      .sort((a, b) => {
        const dueA = String(a?.due || '');
        const dueB = String(b?.due || '');
        if (dueA.length >= 10 && dueB.length >= 10) {
          return dueA.localeCompare(dueB);
        }
        return parseDueDayHelper(dueA) - parseDueDayHelper(dueB);
      });
  }, [selectedGroupedExpenseName, activeMonthTransactions]);

  // Summaries Calculations
  const inc = Number(settings?.monthlyIncome?.[currentMonthKey] ?? settings?.income) || 0;
  const bal = Number(settings?.monthlyBalance?.[currentMonthKey] ?? settings?.balance) || 0;
  const ext = Number(settings?.extras?.[currentMonthKey]) || 0;

  // Cobranças pagas no mês corrente (somadas à renda deste mês)
  const cobrancasRecebidasNoMes = useMemo(() => {
    const list = Array.isArray(settings?.cobrancas) ? settings.cobrancas.filter(Boolean) : [];
    return list.reduce((sum, c) => {
      // If it has recorded payments (installments or partial payments)
      if (Array.isArray(c?.payments) && c.payments.length > 0) {
        const monthPayments = c.payments
          .filter(p => p?.monthKey === currentMonthKey)
          .reduce((pSum, p) => pSum + (Number(p?.amount) || 0), 0);
        return sum + monthPayments;
      }
      // Fallback for legacy single payment
      if (c?.status === 'pago' && (c.paidMonthKey === currentMonthKey || (!c.paidMonthKey && c.monthKey === currentMonthKey))) {
        return sum + (Number(c.paidAmount ?? c.amount) || 0);
      }
      return sum;
    }, 0);
  }, [settings?.cobrancas, currentMonthKey]);
  
  // Total funds active (Renda base + Reserva + Ganhos Extras + Cobranças Pagas)
  const totalInflowsSum = inc + bal + ext + cobrancasRecebidasNoMes;

  const totalSpentInMonth = activeMonthTransactions.reduce((sum, t) => sum + (Number(t?.amount) || 0), 0);
  const totalPaidInMonth = activeMonthTransactions.reduce((sum, t) => sum + (Number(t?.paid_amount) || 0), 0);
  const totalSpentFixoAndVariavel = activeMonthTransactions
    .filter(t => t?.type === 'fixos' || t?.type === 'variaveis')
    .reduce((sum, t) => sum + (Number(t?.amount) || 0), 0);
  const leftoverCash = totalInflowsSum - totalSpentInMonth;

  // Unpaid total estimate for fixed, variables, and installments of the month
  const activeMonthDebits = activeMonthTransactions.filter(
    t => !t.is_skipped && (t.type === 'fixos' || (t.type as string) === 'contas' || t.type === 'variaveis' || t.type === 'parcelas')
  );

  // Safe helper to obtain the monthly obligation amount of a transaction
  const getItemMonthlyAmount = (t: Transaction): number => {
    const rawAmt = typeof t.amount === 'number' ? t.amount : Number(t.amount);
    if (!isNaN(rawAmt) && rawAmt > 0) {
      if (t.type === 'parcelas') {
        const totalParc = Number(t.total_parcelado) || 0;
        const count = Number(t.installmentsCount) || 1;
        // If rawAmt was saved as the total debt instead of the monthly installment, compute monthly installment
        if (totalParc > 0 && count > 1 && Math.abs(rawAmt - totalParc) < 0.01) {
          return totalParc / count;
        }
      }
      return rawAmt;
    }
    if (t.type === 'parcelas') {
      const totalParc = Number(t.total_parcelado) || 0;
      const count = Number(t.installmentsCount) || 1;
      if (totalParc > 0 && count > 0) {
        return totalParc / count;
      }
      return totalParc;
    }
    return 0;
  };

  // Safe helper to obtain paid amount
  const getItemPaidAmount = (t: Transaction): number => {
    if (typeof t.paid_amount === 'number' && !isNaN(t.paid_amount)) {
      return Math.max(0, t.paid_amount);
    }
    const parsedPaid = Number(t.paid_amount);
    return !isNaN(parsedPaid) ? Math.max(0, parsedPaid) : 0;
  };

  // Individual pending deficits for each category: fixos, variáveis, and parcelas
  // Each item's remaining deficit is Math.max(0, itemAmount - itemPaid) so that
  // any overpaid or already settled item NEVER cancels out or zeroes out another unpaid debt!
  const pendingFixos = activeMonthDebits
    .filter(t => t.type === 'fixos' || (t.type as string) === 'contas')
    .reduce((sum, t) => sum + Math.max(0, getItemMonthlyAmount(t) - getItemPaidAmount(t)), 0);

  const pendingVariaveis = activeMonthDebits
    .filter(t => t.type === 'variaveis')
    .reduce((sum, t) => sum + Math.max(0, getItemMonthlyAmount(t) - getItemPaidAmount(t)), 0);

  const pendingParcelas = activeMonthDebits
    .filter(t => t.type === 'parcelas')
    .reduce((sum, t) => sum + Math.max(0, getItemMonthlyAmount(t) - getItemPaidAmount(t)), 0);

  // Total a Pagar Pendente (soma exata de parcelas + fixos + variáveis pendentes do mês)
  const pendingTotalDebt = pendingFixos + pendingVariaveis + pendingParcelas;

  // Categorical summaries for quick widgets
  const fixosSum = activeMonthTransactions.filter(t => t?.type === 'fixos' || (t?.type as string) === 'contas').reduce((sum, t) => sum + (Number(t?.amount) || 0), 0);
  const variableSum = activeMonthTransactions.filter(t => t?.type === 'variaveis').reduce((sum, t) => sum + (Number(t?.amount) || 0), 0);
  const parcelasSum = activeMonthTransactions.filter(t => t?.type === 'parcelas').reduce((sum, t) => sum + (Number(t?.amount) || 0), 0);
  const renderSummaryCardsMobile = () => {
    if (activeTab === 'goals' || activeTab === 'settings' || activeTab === 'admin') {
      return null;
    }
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:hidden">
        {/* Core card leftover surplus */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          whileHover={{ scale: 1.015, y: -1 }}
          whileTap={{ scale: 0.98 }}
          onClick={handleOpenIncome}
          role="button"
          tabIndex={0}
          aria-label="Abrir entradas e configuração de renda"
          className={`p-6 rounded-3xl ${
            theme === 'light' 
              ? 'bg-gradient-to-br from-[#effaf3] to-white border-[#b7ebd1] text-slate-900 shadow-sm shadow-emerald-100/30 hover:border-emerald-400 hover:shadow-lg hover:shadow-emerald-200/40' 
              : 'bg-gradient-to-br from-emerald-950/70 to-teal-950/15 border-emerald-500/30 text-white shadow-xl shadow-black/20 hover:border-emerald-400/60 hover:shadow-2xl hover:shadow-emerald-950/40'
          } border glow-emerald relative overflow-hidden flex flex-col justify-between cursor-pointer group select-none transition-all duration-200 ring-1 ring-emerald-500/10 hover:ring-emerald-500/30`}
        >
          <div className="absolute top-4 right-4 flex items-center gap-1.5 text-emerald-500">
            <div className={`w-8 h-8 rounded-xl border flex items-center justify-center transition-all shadow-xs ${
              theme === 'light'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
            }`}>
              <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </div>
          <div className="pr-10">
            <div className="flex items-center gap-2 mb-1.5">
              <span className={`text-[10px] font-bold ${theme === 'light' ? 'text-slate-600' : 'text-slate-400'} uppercase tracking-widest`}>
                {t('sobraEstimadaCaixa', 'Saldo disponível')}
              </span>
            </div>
            <h3 className={`font-mono tabular-nums text-3xl font-extrabold ${theme === 'light' ? 'text-emerald-700' : 'text-white'} tracking-tight leading-none mb-2`}>
              <AnimatedCurrency value={leftoverCash} format={formatCurrency} hideValues={hideValues} />
            </h3>
          </div>
          <div className={`text-[11px] ${theme === 'light' ? 'text-emerald-700' : 'text-emerald-400/90'} font-bold tracking-wide mt-4 pt-3 border-t ${theme === 'light' ? 'border-emerald-200/70' : 'border-emerald-500/15'} flex items-center justify-between gap-2`}>
            <span className="tabular-nums truncate">Total de entrada: {displayCurrency(totalInflowsSum)}</span>
            <span className="text-[11px] text-emerald-500 font-extrabold inline-flex items-center gap-0.5 whitespace-nowrap shrink-0">
              Ver entradas
              <ChevronRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </motion.div>

        {/* Core card liabilities total */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
          whileHover={{ scale: 1.015, y: -1 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => setIsPendingDebtListOpen(true)}
          role="button"
          tabIndex={0}
          aria-label="Abrir lista de contas pendentes a pagar"
          className={`p-6 rounded-3xl ${
            theme === 'light' 
              ? 'bg-white border-slate-200 shadow-sm shadow-slate-100/30 text-slate-900 hover:border-rose-400 hover:shadow-lg hover:shadow-rose-100/40' 
              : 'bg-slate-950/40 border-white/5 text-white shadow-xl hover:border-rose-500/50 hover:shadow-2xl hover:shadow-rose-950/40'
          } border flex flex-col justify-between cursor-pointer group select-none transition-all duration-200 relative overflow-hidden ring-1 ring-rose-500/10 hover:ring-rose-500/30`}
        >
          <div className="absolute top-4 right-4 flex items-center gap-1.5 text-rose-500">
            <div className={`w-8 h-8 rounded-xl border flex items-center justify-center transition-all shadow-xs ${
              theme === 'light'
                ? 'bg-rose-50 border-rose-200 text-rose-600'
                : 'bg-rose-500/15 border-rose-500/30 text-rose-400'
            }`}>
              <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </div>
          <div className="pr-10">
            <div className="flex items-center gap-2 mb-1.5">
              <span className={`text-[10px] font-bold ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'} uppercase tracking-widest`}>
                {t('totalPagarPendente', 'Total a Pagar Pendente')}
              </span>
            </div>
            <h3 className="font-mono tabular-nums text-3xl font-extrabold text-rose-450 tracking-tight leading-none mb-2">
              <AnimatedCurrency value={pendingTotalDebt} format={formatCurrency} hideValues={hideValues} />
            </h3>
          </div>
          <div className={`text-[11px] font-bold tracking-wide mt-4 pt-3 border-t ${theme === 'light' ? 'border-slate-200/80 text-slate-600' : 'border-white/10 text-slate-400'} flex items-center justify-between gap-2`}>
            <span className="tabular-nums truncate">{t('comprometidoDoMes', 'Comprometido do mês:')} {displayCurrency(totalSpentInMonth)}</span>
            <span className="text-[11px] text-rose-400 font-extrabold inline-flex items-center gap-0.5 whitespace-nowrap shrink-0">
              Ver contas
              <ChevronRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </motion.div>
      </div>
    );
  };

  const renderSummaryCardsPC = () => {
    return (
      <div className="space-y-4 hidden lg:flex flex-col">
        {/* PC Stacked Leftover Card */}
        <motion.div
          whileHover={{ scale: 1.015, y: -1 }}
          whileTap={{ scale: 0.98 }}
          onClick={handleOpenIncome}
          role="button"
          tabIndex={0}
          aria-label="Abrir entradas e configuração de renda"
          className={`p-6 rounded-3xl ${
            theme === 'light' 
              ? 'bg-gradient-to-br from-[#f0fdf4] to-white border-emerald-200 text-slate-900 shadow-md shadow-emerald-100/10 hover:border-emerald-400 hover:shadow-lg hover:shadow-emerald-100/30' 
              : 'bg-gradient-to-br from-emerald-950/40 to-teal-950/15 border border-emerald-500/20 text-white shadow-xl shadow-black/20 hover:border-emerald-400/60 hover:shadow-2xl hover:shadow-emerald-950/40'
          } border glow-emerald relative overflow-hidden flex flex-col h-32 justify-between cursor-pointer group select-none transition-all duration-200 ring-1 ring-emerald-500/10 hover:ring-emerald-500/30`}
        >
          <div className="absolute top-4 right-4 flex items-center gap-1.5 text-emerald-400/70 group-hover:text-emerald-400 transition-all">
            <span className="text-[9px] font-bold opacity-0 group-hover:opacity-100 transition-opacity">Ver Detalhes</span>
            <div className="w-6 h-6 rounded-full bg-emerald-500/10 flex items-center justify-center group-hover:bg-emerald-500/20 group-hover:scale-105 transition-all">
              <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-1.5 mb-1">
              <span className={`text-[9px] font-bold ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'} uppercase tracking-widest`}>
                {t('sobraEstimadaCaixa', 'Saldo disponível')}
              </span>
            </div>
            <h3 className={`font-mono tabular-nums text-2xl font-black ${theme === 'light' ? 'text-emerald-700' : 'text-white'} tracking-tight leading-none`}>
              <AnimatedCurrency value={leftoverCash} format={formatCurrency} hideValues={hideValues} />
            </h3>
          </div>
          <div className={`text-[10px] ${theme === 'light' ? 'text-emerald-650' : 'text-emerald-400/80'} font-extrabold tracking-wide flex items-center justify-between`}>
            <span className="tabular-nums">Total de entrada: {displayCurrency(totalInflowsSum)}</span>
            <span className="text-[9.5px] text-emerald-400 font-bold group-hover:underline">Abrir ➔</span>
          </div>
        </motion.div>

        {/* PC Stacked Liabilities Card */}
        <motion.div
          whileHover={{ scale: 1.015, y: -1 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => setIsPendingDebtListOpen(true)}
          role="button"
          tabIndex={0}
          aria-label="Abrir lista de contas pendentes a pagar"
          className={`p-6 rounded-3xl ${
            theme === 'light' 
              ? 'bg-white border-slate-205 shadow-md shadow-slate-100/10 text-slate-900 hover:border-rose-400 hover:shadow-lg hover:shadow-rose-100/30' 
              : 'bg-slate-950/40 border-white/5 text-white shadow-xl shadow-black/20 hover:border-rose-500/50 hover:shadow-2xl hover:shadow-rose-950/40'
          } border flex flex-col h-32 justify-between cursor-pointer group select-none transition-all duration-200 relative overflow-hidden ring-1 ring-rose-500/10 hover:ring-rose-500/30`}
        >
          <div className="absolute top-4 right-4 flex items-center gap-1.5 text-rose-400/70 group-hover:text-rose-400 transition-all">
            <span className="text-[9px] font-bold opacity-0 group-hover:opacity-100 transition-opacity">Ver Contas</span>
            <div className="w-6 h-6 rounded-full bg-rose-500/10 flex items-center justify-center group-hover:bg-rose-500/20 group-hover:scale-105 transition-all">
              <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-1.5 mb-1">
              <span className={`text-[9px] font-bold ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'} uppercase tracking-widest`}>
                Total a Pagar Pendente
              </span>
            </div>
            <h3 className="font-mono tabular-nums text-2xl font-black text-rose-400 tracking-tight leading-none">
              <AnimatedCurrency value={pendingTotalDebt} format={formatCurrency} hideValues={hideValues} />
            </h3>
          </div>
          <div className={`text-[10px] ${theme === 'light' ? 'text-slate-450' : 'text-slate-500'} font-extrabold tracking-wide flex items-center justify-between`}>
            <span className="tabular-nums">Comprometido: {displayCurrency(totalSpentInMonth)}</span>
            <span className="text-[9.5px] text-rose-400 font-bold group-hover:underline">Ver contas ➔</span>
          </div>
        </motion.div>
      </div>
    );
  };

  const getSupportWhatsappUrl = (type: 'payment_release' | 'general_doubt' | 'tech_support') => {
    const phone = "5563992092699";
    let text = "";
    if (type === 'payment_release') {
      text = `Olá! Realizei o pagamento do plano premium do FinançasPro${user?.email ? ` com o e-mail: ${user.email}` : ''}. Poderia realizar a conferência e liberação do meu acesso?`;
    } else if (type === 'general_doubt') {
      text = "Olá! Tenho algumas dúvidas sobre o funcionamento do FinançasPro e gostaria de esclarecê-las.";
    } else {
      text = `Olá! Necessito de suporte técnico na plataforma FinançasPro${user?.email ? ` para o usuário: ${user.email}` : ''}.`;
    }
    return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
  };

  const renderSupportWidget = () => {
    return (
      <div className="fixed bottom-24 lg:bottom-6 right-4 md:right-6 z-[60] flex flex-col items-end gap-3 font-sans">
        <AnimatePresence>
          {isSupportOpen && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 15 }}
              className={`w-72 rounded-3xl p-4 shadow-[0_20px_50px_rgba(0,0,0,0.35)] border backdrop-blur-xl mb-1 text-left ${
                theme === 'light'
                  ? 'bg-white/95 border-slate-200/80 text-slate-900 shadow-slate-200/40'
                  : 'bg-[#0b101f]/95 border-white/10 text-slate-100 shadow-emerald-500/5'
              }`}
            >
              {/* Header */}
              <div className="flex items-center gap-2 border-b border-white/5 pb-2.5 mb-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-400">
                  <MessageCircle className="w-5 h-5" />
                </div>
                <div>
                  <h4 className={`text-xs font-black uppercase tracking-wider ${theme === 'light' ? 'text-slate-800' : 'text-white'}`}>Suporte FinançasPro</h4>
                  <p className="text-[9.5px] text-slate-400 mt-0.5">Atendimento imediato via WhatsApp</p>
                </div>
              </div>

              <p className={`text-[10.5px] leading-normal mb-3 ${theme === 'light' ? 'text-slate-600' : 'text-slate-450'}`}>
                Seja bem-vindo! Tem alguma dúvida ou realizou seu pagamento e ainda não está liberado? Toque na opção abaixo:
              </p>

              <div className="space-y-2">
                <a
                  href={getSupportWhatsappUrl('payment_release')}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setIsSupportOpen(false)}
                  className="w-full p-2.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/15 flex items-center justify-between text-[11.5px] font-extrabold tracking-tight transition-all no-underline cursor-pointer group"
                >
                  <span className="flex items-center gap-1.5">
                    <span>💳</span>
                    <span className="text-left leading-tight">Já paguei, liberar meu acesso</span>
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </a>

                <a
                  href={getSupportWhatsappUrl('general_doubt')}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setIsSupportOpen(false)}
                  className={`w-full p-2.5 rounded-xl border flex items-center justify-between text-[11.5px] font-extrabold tracking-tight transition-all no-underline cursor-pointer group ${
                    theme === 'light'
                      ? 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
                      : 'bg-white/5 hover:bg-white/10 text-white border-white/5'
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <span>❓</span>
                    <span>Tirar dúvidas gerais</span>
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </a>

                <a
                  href={getSupportWhatsappUrl('tech_support')}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setIsSupportOpen(false)}
                  className={`w-full p-2.5 rounded-xl border flex items-center justify-between text-[11.5px] font-extrabold tracking-tight transition-all no-underline cursor-pointer group ${
                    theme === 'light'
                      ? 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
                      : 'bg-white/5 hover:bg-white/10 text-white border-white/5'
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <span>🛠️</span>
                    <span>Ajuda com suporte técnico</span>
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </a>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => setIsSupportOpen(!isSupportOpen)}
          className="w-12 h-12 rounded-full flex items-center justify-center bg-gradient-to-r from-emerald-600 to-emerald-500 text-white shadow-xl cursor-pointer border-none z-[60] focus:outline-none select-none"
          style={{
            boxShadow: "0 10px 25px -5px rgba(16, 185, 129, 0.45)"
          }}
          title={t('suporteCentralAjuda', 'Suporte & Central de Ajuda')}
          aria-label={t('suporteCentralAjuda', 'Suporte & Central de Ajuda')}
        >
          <div className="relative flex items-center justify-center">
            <span className="absolute w-2 h-2 bg-white rounded-full animate-ping opacity-75 -top-0.5 -right-0.5" />
            <MessageCircle className="w-5 h-5 shrink-0" />
          </div>
        </motion.button>
      </div>
    );
  };

  const isLoadingAll = loadingUser || (user ? loadingProfile : false) || minSplashLoading;

  if (isLoadingAll) {
    return (
      <SplashLoader
        isLoggedIn={Boolean(user)}
        userName={user ? formattedUserName : undefined}
      />
    );
  }

  if (!user) {
    return (
      <>
        <AuthScreen onSuccess={() => window.location.reload()} showToast={triggerToast} />
        {renderSupportWidget()}
      </>
    );
  }

  if (user && isBlocked) {
    return (
      <div 
        data-theme={theme}
        className={`min-h-screen w-full flex flex-col justify-between p-4 md:p-8 bg-[#070a13] bg-[radial-gradient(circle_at_50%_0%,#152039_0%,#070a13_100%)] overflow-y-auto ${
          theme === 'light' ? 'theme-light bg-[#f4f7fa] text-slate-900' : 'theme-dark bg-[#070a13] text-slate-100'
        }`}
      >
        
        {/* Header bar across the access screen */}
        <div className="w-full max-w-4xl mx-auto flex items-center justify-between py-4 border-b border-white/5 mb-6 select-none">
          <div className="flex items-center gap-2.5">
            <img 
              src="/app_icon.png" 
              alt="FinançasPro Logo" 
              className="w-9 h-9 rounded-xl object-cover border border-white/10 shrink-0 shadow-lg shadow-emerald-500/5 glow-emerald"
              referrerPolicy="no-referrer"
            />
            <div>
              <span className="font-display font-extrabold text-[17px] tracking-tight text-white leading-none">
                FINANÇAS<span className="text-emerald-400 font-black ml-0.5">PRO</span>
              </span>
              <span className="text-[8.5px] text-slate-500 font-extrabold uppercase tracking-widest block leading-tight mt-0.5">Gestão de Caixa Seguro</span>
            </div>
          </div>

          <button
            onClick={executeLogout}
            className="px-4 py-2 rounded-xl text-[11px] md:text-xs font-bold uppercase tracking-wider text-rose-450 hover:text-rose-400 bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500/20 transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sair da Conta
          </button>
        </div>

        {/* Blocker Main Content */}
        <div className="w-full max-w-xl mx-auto py-4 flex-1 flex flex-col justify-center animate-fade-in">
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="p-6 md:p-8 rounded-3xl bg-[#090e1b] border border-white/5 shadow-2xl relative overflow-hidden"
          >
            {/* Background absolute glowing effect */}
            <div className="absolute -top-12 -left-12 w-32 h-32 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-12 -right-12 w-32 h-32 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

            <div className="text-center mb-6">
              <span className="text-[10px] text-amber-450 font-extrabold uppercase tracking-widest bg-amber-500/10 border border-amber-500/20 px-3 py-1 rounded-full inline-flex items-center gap-1.5 mb-4 animate-pulse">
                <AlertCircle className="w-4 h-4 text-amber-450" /> Período de Teste Encerrado
              </span>
              
              <h2 className="font-display font-black text-2xl md:text-3xl text-white tracking-tight leading-snug">
                Seu período de acesso terminou. Deseja continuar usando o sistema?
              </h2>
              
              <p className="text-xs text-slate-400 mt-2.5 font-light leading-relaxed max-w-md mx-auto">
                Não perca a organização e as projeções automatizadas de fluxo do seu caixa. Ative sua assinatura corporativa premium e garanta seu acesso contínuo.
              </p>
            </div>

            {/* Urgency batch section */}
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 mb-6 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-500/20 flex items-center justify-center shrink-0 text-amber-400">
                <Zap className="w-5 h-5" />
              </div>
              <div className="text-left">
                <h4 className="text-xs font-black uppercase tracking-wider text-amber-300">
                  Lote Promocional: Apenas 8 vagas totais!
                </h4>
                <p className="text-[10.5px] text-amber-450 leading-relaxed font-semibold">
                  Restam apenas 2 vagas promocionais! Garanta já seu desconto definitivo.
                </p>
              </div>
            </div>

            {/* Pricing Card */}
            <div className="py-6 px-4 md:px-8 rounded-2xl bg-slate-950/40 border border-white/5 text-center mb-6 relative">
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-emerald-500 text-slate-950 text-[9px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full">
                Melhor Custo-Benefício
              </div>
              
              <div className="flex justify-center items-baseline gap-2 mt-2">
                <span className="text-xs text-slate-500 line-through font-bold">R$ 28,99/mês</span>
                <span className="text-[11px] text-slate-400 font-bold">por apenas</span>
              </div>
              
              <div className="flex justify-center items-baseline gap-1 mt-1">
                <span className="text-emerald-450 font-black text-lg">R$</span>
                <span className="text-4xl font-extrabold text-white tracking-tight leading-none">11,99</span>
                <span className="text-slate-400 text-xs font-bold">/ mês</span>
              </div>

              <p className="text-[10.5px] mt-2.5 text-slate-550 font-medium uppercase tracking-wider">
                Recorrente mensal • Sem fidelidade ou taxas de cancelamento
              </p>
            </div>

            {/* CTA action buttons */}
            <div className="space-y-3">
              <button
                onClick={() => setShowPaymentInfoModal(true)}
                className="w-full bg-gradient-to-r from-emerald-600 to-emerald-750 hover:from-emerald-500 hover:to-emerald-650 text-white font-extrabold py-4 px-4 rounded-xl text-xs uppercase tracking-widest shadow-lg shadow-emerald-500/15 transform hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2 cursor-pointer border-none"
              >
                Ativar Meu Acesso Premium
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={executeLogout}
                className="w-full text-xs text-slate-500 hover:text-white font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer bg-transparent border-none mt-2"
              >
                ← Voltar para login com outra conta
              </button>
            </div>

            {/* Seção de Ativação Automática e Manual de Pagamento */}
            <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-3 mt-4 text-left">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[10px] text-slate-300 font-extrabold uppercase tracking-wider">
                  Já efetuou o pagamento e não liberou?
                </div>
              </div>

              <button
                type="button"
                disabled={autoSyncingPayment}
                onClick={() => syncMercadoPagoPaymentNow(true)}
                className="w-full py-2.5 px-3 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/35 border border-indigo-500/40 text-indigo-200 font-bold text-[11px] flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${autoSyncingPayment ? 'animate-spin' : ''}`} />
                <span>{autoSyncingPayment ? 'Consultando Mercado Pago...' : 'Já paguei • Liberar Automaticamente'}</span>
              </button>

              <p className="text-[9.5px] text-slate-400 font-light leading-relaxed">
                Ou informe o <strong>ID do Pagamento</strong> do comprovante Pix/Cartão (funciona para 1 mês, 3 meses ou 6 meses):
              </p>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={manualPaymentId}
                  onChange={(e) => setManualPaymentId(e.target.value)}
                  placeholder="ID ex: 167819930775"
                  className="flex-1 bg-slate-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-white placeholder-slate-650 focus:outline-none focus:border-emerald-500 font-mono"
                />
                <button
                  type="button"
                  disabled={verifyingManual}
                  onClick={() => handleManualPaymentVerification()}
                  className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-extrabold px-3.5 py-1.5 rounded-lg text-[10px] uppercase tracking-wider cursor-pointer border-none transition-colors shrink-0 flex items-center justify-center min-w-[65px]"
                >
                  {verifyingManual ? "Ativando..." : "Ativar"}
                </button>
              </div>
            </div>

            {/* Trust Footer Badges */}
            <div className="flex items-center justify-center gap-1.5 mt-6 pt-4 border-t border-white/5 text-[10px] text-slate-500 font-bold uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4 text-emerald-400" /> Pagamento 100% Protegido pelo Mercado Pago
            </div>
          </motion.div>
        </div>

        {/* Floating high-converting footer credit note */}
        <div className="mt-8 text-center select-none text-[9px] text-slate-500 hover:text-slate-400 uppercase tracking-widest font-black transition-all">
          BJC DESENVOLVIMENTOS • FINANÇASPRO premium
        </div>

        {showPaymentInfoModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-45"
              onClick={() => setShowPaymentInfoModal(false)}
            />
            
            <motion.div
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="bg-[#0f1524] border border-emerald-500/20 w-full max-w-md rounded-3xl p-5 sm:p-6 shadow-2xl relative z-50 flex flex-col space-y-4 text-left max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                    <Sparkles className="w-5 h-5 text-emerald-400" />
                  </div>
                  <div>
                    <h4 className="font-display font-black text-base text-white tracking-tight leading-snug">
                      Planos de Acesso Premium
                    </h4>
                    <p className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider">
                      Escolha o plano ideal para liberar seu acesso
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowPaymentInfoModal(false)}
                  className="p-1 px-2 rounded-lg bg-slate-900 border border-white/10 text-slate-400 hover:text-white text-xs cursor-pointer transition-colors"
                >
                  ✕
                </button>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed font-medium">
                Selecione o plano desejado para desbloquear ou renovar seu acesso completo ao FinançasPro sem interrupções:
              </p>

              {/* Plan Cards */}
              <div className="space-y-3">
                {/* Plano 1 Mês: R$ 11,99 */}
                <button
                  type="button"
                  onClick={() => setSelectedPaymentPlan('1_month')}
                  className={`w-full p-3.5 rounded-2xl border text-left transition-all cursor-pointer relative ${
                    selectedPaymentPlan === '1_month'
                      ? 'bg-emerald-500/10 border-emerald-500/60 shadow-lg shadow-emerald-500/10'
                      : 'bg-slate-950/60 border-white/10 hover:border-emerald-500/30'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <div className={`w-4 h-4 rounded-full border mt-0.5 flex items-center justify-center transition-colors shrink-0 ${
                        selectedPaymentPlan === '1_month'
                          ? 'border-emerald-500 bg-emerald-500'
                          : 'border-slate-600 bg-transparent'
                      }`}>
                        {selectedPaymentPlan === '1_month' && <div className="w-1.5 h-1.5 rounded-full bg-slate-950" />}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-white">Plano 1 Mês</span>
                          <span className="text-[9px] bg-slate-800 text-slate-300 font-bold px-2 py-0.5 rounded-full border border-white/10">30 Dias</span>
                        </div>
                        <p className="text-[11px] text-slate-300 mt-0.5">
                          Acesso Premium por 30 dias
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-lg font-black text-emerald-400">R$ 11,99</span>
                      <span className="text-[10px] text-slate-400 font-semibold block">/ 1 mês</span>
                    </div>
                  </div>
                </button>

                {/* Plano 3 Meses: R$ 35,97 */}
                <button
                  type="button"
                  onClick={() => setSelectedPaymentPlan('3_months')}
                  className={`w-full p-3.5 rounded-2xl border text-left transition-all cursor-pointer relative ${
                    selectedPaymentPlan === '3_months'
                      ? 'bg-sky-500/10 border-sky-500/70 shadow-lg shadow-sky-500/10'
                      : 'bg-slate-950/60 border-white/10 hover:border-sky-500/30'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <div className={`w-4 h-4 rounded-full border mt-0.5 flex items-center justify-center transition-colors shrink-0 ${
                        selectedPaymentPlan === '3_months'
                          ? 'border-sky-400 bg-sky-400'
                          : 'border-slate-600 bg-transparent'
                      }`}>
                        {selectedPaymentPlan === '3_months' && <div className="w-1.5 h-1.5 rounded-full bg-slate-950" />}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-white">Plano 3 Meses</span>
                          <span className="text-[9px] bg-sky-500/20 text-sky-300 font-bold px-2 py-0.5 rounded-full border border-sky-500/30">90 Dias</span>
                        </div>
                        <p className="text-[11px] text-slate-300 mt-0.5">
                          Acesso Premium por 90 dias (3 meses)
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-lg font-black text-sky-400">R$ 35,97</span>
                      <span className="text-[10px] text-slate-400 font-semibold block">/ 3 meses</span>
                    </div>
                  </div>
                </button>

                {/* Plano 6 Meses Promocional: R$ 71,94 */}
                <button
                  type="button"
                  onClick={() => setSelectedPaymentPlan('6_months')}
                  className={`w-full p-3.5 rounded-2xl border text-left transition-all cursor-pointer relative ${
                    selectedPaymentPlan === '6_months'
                      ? 'bg-amber-500/10 border-amber-500/70 shadow-lg shadow-amber-500/10'
                      : 'bg-slate-950/60 border-white/10 hover:border-amber-500/30'
                  }`}
                >
                  <div className="absolute -top-2.5 right-4 bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full shadow-md">
                    🔥 Promocional
                  </div>

                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <div className={`w-4 h-4 rounded-full border mt-0.5 flex items-center justify-center transition-colors shrink-0 ${
                        selectedPaymentPlan === '6_months'
                          ? 'border-amber-400 bg-amber-400'
                          : 'border-slate-600 bg-transparent'
                      }`}>
                        {selectedPaymentPlan === '6_months' && <div className="w-1.5 h-1.5 rounded-full bg-slate-950" />}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-white">Plano 6 Meses Promocional</span>
                          <span className="text-[9px] bg-amber-500/20 text-amber-300 font-bold px-2 py-0.5 rounded-full border border-amber-500/30">180 Dias</span>
                        </div>
                        <p className="text-[11px] text-slate-300 mt-0.5">
                          Acesso Premium por 180 dias (6 meses)
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-lg font-black text-amber-400">R$ 71,94</span>
                      <span className="text-[10px] text-slate-400 font-semibold block">/ 6 meses</span>
                    </div>
                  </div>
                </button>
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="flex items-center gap-2 text-[10.5px] text-slate-200">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Acesso imediato e completo liberado automaticamente</span>
                </div>
                <div className="flex items-center gap-2 text-[10.5px] text-slate-200">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Pagamento 100% seguro via Mercado Pago (Pix, Cartão ou Boleto)</span>
                </div>
              </div>

              <div className="flex gap-2.5 text-center text-xs pt-1">
                <button
                  type="button"
                  onClick={() => setShowPaymentInfoModal(false)}
                  className="flex-1 py-3 rounded-xl bg-slate-900 hover:bg-slate-850 border border-white/10 text-slate-400 font-bold uppercase tracking-wider transition-colors cursor-pointer text-[10px]"
                >
                  Voltar
                </button>
                <button
                  type="button"
                  disabled={checkoutLoading}
                  onClick={() => handleDynamicMercadoPagoCheckout(selectedPaymentPlan)}
                  className={`flex-2 font-black py-3 px-3 rounded-xl uppercase tracking-wider shadow-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer border-none text-[10px] disabled:opacity-60 disabled:cursor-not-allowed ${
                    selectedPaymentPlan === '6_months'
                      ? 'bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-300 hover:to-orange-300 shadow-amber-500/25 text-slate-950'
                      : selectedPaymentPlan === '3_months'
                        ? 'bg-gradient-to-r from-sky-400 to-cyan-400 hover:from-sky-300 hover:to-cyan-300 shadow-sky-500/25 text-slate-950'
                        : 'bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 shadow-emerald-500/25 text-slate-950'
                  }`}
                >
                  <span>
                    {checkoutLoading
                      ? "Carregando..."
                      : selectedPaymentPlan === '6_months'
                        ? "Ir para o Pagamento • R$ 71,94 (6 Meses)"
                        : selectedPaymentPlan === '3_months'
                          ? "Ir para o Pagamento • R$ 35,97 (3 Meses)"
                          : "Ir para o Pagamento • R$ 11,99 (1 Mês)"}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div 
      data-theme={theme}
      className={`h-screen h-[100dvh] w-full flex flex-col lg:flex-row overflow-hidden transition-colors duration-300 ${
        theme === 'light' ? 'theme-light bg-[#f4f7fa] text-slate-900 font-sans' : 'theme-dark bg-[#070a13] text-slate-100 font-sans'
      }`}
    >
      {/* Automatic subtle holiday lights along the top edge (disappears after Christmas/New Year) */}
      {seasonalConfig && (
        <SeasonalLightsGarland season={seasonalConfig.kind} className="z-50 opacity-75" />
      )}

      {/* PROFESSIONAL DESKTOP SIDEBAR PANEL (SITE VIEW) */}
      <aside className={`hidden lg:flex w-60 h-full flex-col justify-between border-r shrink-0 transition-colors duration-300 ${
        theme === 'light' 
          ? 'bg-white border-slate-200/85 text-slate-900' 
          : 'bg-[#0b0f1a] border-white/5 text-slate-100'
      } p-4 select-none z-30`}>
        
        {/* Top: Branding */}
        <div className="space-y-4">
          <div className="flex items-center gap-2.5 px-1 pt-0.5">
            <div className="relative shrink-0">
              {seasonalConfig && (
                <SeasonalLogoAccent season={seasonalConfig.kind} size="sm" />
              )}
              <img 
                src="/app_icon.png" 
                alt="FinançasPro Logo" 
                className="w-8.5 h-8.5 rounded-xl object-cover border border-white/5 shrink-0 shadow-md"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="min-w-0">
              <h1 className="font-display font-black text-sm tracking-tight leading-none">
                FINANÇAS<span className="text-emerald-400 font-extrabold ml-0.5">PRO</span>
              </h1>
              {isVIP ? (
                <span className="inline-flex items-center gap-1 text-[8.5px] text-emerald-400 font-bold tracking-normal mt-1">
                  ★ Membro VIP
                </span>
              ) : hasActiveSubscription ? (
                <span className="inline-flex items-center gap-1 text-[8.5px] text-indigo-400 font-bold tracking-normal mt-1">
                  ★ Assinante PRO
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[8.5px] text-amber-500 font-bold tracking-normal mt-1">
                  ⚡ Conta Grátis
                </span>
              )}
            </div>
          </div>

          {/* Web Navigation Menu */}
          <nav className="space-y-1 pt-1.5">
            {( () => {
              const menuItems = [
                { id: 'dashboard', label: t('dashboard'), icon: LayoutDashboard },
                { id: 'contas', label: t('contasFixas'), icon: Receipt },
                { id: 'variaveis', label: t('gastoVariavel'), icon: Coins },
                { id: 'parcelas', label: t('parcelados'), icon: CreditCard },
                { id: 'cobrancas', label: 'Cobranças', icon: HandCoins },
                { id: 'goals', label: t('metas'), icon: Target },
                { id: 'settings', label: t('configuracoes'), icon: Settings },
                ...(isAdmin ? [{ id: 'admin', label: 'Admin', icon: Crown }] : [])
              ];
              return menuItems;
            })().map((item) => {
              const isSelected = item.id === 'cobrancas' ? isCobrancasOpen : (!isCobrancasOpen && activeTab === item.id);
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    if (item.id === 'cobrancas') {
                      handleOpenCobrancas();
                    } else {
                      setIsCobrancasOpen(false);
                      setActiveTab(item.id as any);
                    }
                  }}
                  className={`relative overflow-hidden w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[12px] font-bold tracking-tight transition-colors border text-left cursor-pointer ${
                    isSelected
                      ? theme === 'light'
                        ? 'text-white border-indigo-600 shadow-sm shadow-indigo-600/20'
                        : 'text-indigo-200 border-indigo-500/30 shadow-sm shadow-indigo-500/10'
                      : theme === 'light'
                        ? 'text-slate-600 border-transparent hover:bg-slate-100 hover:text-slate-900'
                        : 'text-slate-400 border-transparent hover:bg-white/5 hover:text-slate-200'
                  }`}
                >
                  {isSelected && (
                    <motion.div
                      layoutId="desktop-nav-active"
                      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                      className={`absolute inset-0 rounded-xl ${
                        theme === 'light' ? 'bg-indigo-600' : 'bg-indigo-500/20'
                      }`}
                    />
                  )}
                  <Icon className={`w-4 h-4 shrink-0 relative z-10 transition-colors ${isSelected ? (theme === 'light' ? 'text-white' : 'text-indigo-400') : item.id === 'cobrancas' ? 'text-amber-500' : 'text-slate-400'}`} />
                  <span className="truncate relative z-10 flex-1">{item.label}</span>
                  {item.id === 'cobrancas' && pendingCobrancasCount > 0 && (
                    <span className="relative z-10 px-1.5 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[9px] font-black leading-none shadow-sm font-mono tabular-nums">
                      {pendingCobrancasCount > 99 ? '99+' : pendingCobrancasCount}
                    </span>
                  )}
                  {item.id === 'admin' && adminUnreadNewUsersCount > 0 && (
                    <span className="relative z-10 px-1.5 py-0.5 rounded-full bg-emerald-500 text-white text-[9px] font-black leading-none shadow-sm animate-pulse">
                      {adminUnreadNewUsersCount > 99 ? '99+' : adminUnreadNewUsersCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Section */}
        <div className="space-y-2.5 pt-2">
          
          {/* Theme switcher */}
          <div className={`p-0.5 rounded-xl border flex items-center transition-all ${
            theme === 'light' ? 'bg-slate-100 border-slate-200' : 'bg-white/5 border-white/5'
          }`}>
            <button
              onClick={() => handleThemeModify('light')}
              className={`flex-1 py-1 rounded-lg text-[9.5px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                theme === 'light'
                  ? 'bg-white text-indigo-600 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              ☀️ Claro
            </button>
            <button
              onClick={() => handleThemeModify('dark')}
              className={`flex-1 py-1 rounded-lg text-[9.5px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                theme === 'dark'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-500 hover:text-indigo-400'
              }`}
            >
              🌙 Escuro
            </button>
          </div>

          {/* Active User Level Info */}
          <div className={`p-2 rounded-xl border flex items-center justify-between gap-2 ${
            theme === 'light' ? 'bg-slate-50 border-slate-200/60' : 'bg-white/5 border-white/5'
          }`}>
            <div className="flex items-center gap-2 min-w-0">
              <div className={`w-7.5 h-7.5 rounded-lg flex items-center justify-center font-bold text-[10px] shrink-0 select-none ${
                isVIP 
                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                  : hasActiveSubscription
                  ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
                  : 'bg-amber-500/10 text-amber-500 border border-amber-500/20'
              }`}>
                {user.email ? user.email.substring(0, 2).toUpperCase() : 'US'}
              </div>
              <div className="min-w-0 text-left">
                <span className={`text-[8px] font-bold tracking-tight block leading-tight ${
                  isVIP ? 'text-emerald-400' : hasActiveSubscription ? 'text-indigo-400' : 'text-amber-500'
                }`}>
                  {isVIP ? 'Membro VIP' : hasActiveSubscription ? 'Assinante' : 'Grátis'}
                </span>
                <p className="text-[9.5px] font-bold truncate leading-tight text-slate-400 max-w-[105px]" title={user.email || ''}>
                  {user.email || 'Usuário'}
                </p>
              </div>
            </div>

            <button
              onClick={handleUserLogout}
              className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer border ${
                theme === 'light'
                  ? 'bg-rose-50 border-rose-200 hover:bg-rose-100 text-rose-700'
                  : 'bg-rose-500/5 hover:bg-rose-500/15 border-rose-500/10 text-rose-450'
              }`}
              title="Sair"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>

        </div>
      </aside>

      {/* Right Content Container */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden relative">

      {/* Animated Launch Confirmation Card (New expense, Extra expense summed, or Installment launched) */}
      <AnimatePresence>
        {launchNotice && (
          <motion.div
            key={launchNotice.id}
            initial={{ opacity: 0, y: -28, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28, mass: 0.85 }}
            className="fixed top-3 inset-x-0 z-[125] px-3 flex justify-center pointer-events-none"
          >
            <div
              className={`pointer-events-auto w-full max-w-[420px] rounded-2xl border shadow-2xl overflow-hidden backdrop-blur-xl ${
                theme === 'light'
                  ? 'bg-white/95 border-emerald-200 text-slate-900 shadow-emerald-900/15'
                  : 'bg-[#0f172a]/95 border-emerald-500/35 text-white shadow-black/60'
              }`}
            >
            <div className="p-3.5 sm:p-4 flex items-center gap-3">
              <div className="relative shrink-0">
                <motion.div
                  initial={{ scale: 0.4, rotate: -25 }}
                  animate={{ scale: [0.4, 1.18, 1], rotate: 0 }}
                  transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                  className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white flex items-center justify-center shadow-lg shadow-emerald-500/30"
                >
                  <CheckCircle2 className="w-6 h-6" />
                </motion.div>
                <motion.span
                  initial={{ scale: 0.8, opacity: 0.8 }}
                  animate={{ scale: 1.7, opacity: 0 }}
                  transition={{ duration: 0.85, ease: 'easeOut' }}
                  className="absolute inset-0 rounded-2xl border-2 border-emerald-400 pointer-events-none"
                />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 mb-0.5">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-emerald-500/15 text-emerald-500 border border-emerald-500/25">
                    <Sparkles className="w-2.5 h-2.5" />
                    {launchNotice.badge}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <p className="font-display font-extrabold text-sm truncate leading-tight">
                    {launchNotice.title}
                  </p>
                  <span className="font-mono tabular-nums font-black text-sm text-emerald-500 shrink-0">
                    {displayCurrency(launchNotice.amount)}
                  </span>
                </div>
                <p className={`text-[11px] truncate mt-0.5 ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>
                  {launchNotice.subtitle}
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {launchNotice.txId && activeMonthTransactions.some(t => t.id === launchNotice.txId) && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = activeMonthTransactions.find(t => t.id === launchNotice.txId);
                      setLaunchNotice(null);
                      if (target) handleOpenDetail(target);
                    }}
                    className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider cursor-pointer border transition-colors ${
                      theme === 'light'
                        ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                        : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/25'
                    }`}
                  >
                    Ver
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setLaunchNotice(null)}
                  aria-label="Fechar aviso de lançamento"
                  className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
                    theme === 'light' ? 'hover:bg-slate-100 text-slate-400' : 'hover:bg-white/10 text-slate-400'
                  }`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className={`h-1 w-full ${theme === 'light' ? 'bg-slate-100' : 'bg-white/5'}`}>
              <motion.div
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: 4.2, ease: 'linear' }}
                style={{ transformOrigin: 'left' }}
                className="h-full w-full bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-500"
              />
            </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dynamic Animated Toast with Optional Undo (Perfectly centered on mobile & desktop) */}
      <AnimatePresence>
        {showToast && (
          <motion.div
            key="app-toast"
            initial={{ opacity: 0, y: -20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.96 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="fixed top-3 inset-x-0 z-[120] px-3 flex justify-center pointer-events-none"
          >
            <div
              className={`pointer-events-auto max-w-[420px] w-auto text-xs font-bold px-3.5 py-2.5 rounded-2xl flex items-center gap-2.5 shadow-2xl leading-snug ${
                toastType === 'error' 
                  ? 'bg-rose-600 text-white border border-rose-400/20' 
                  : toastType === 'warning' 
                  ? 'bg-amber-500 text-slate-950 border border-amber-300/30' 
                  : 'bg-emerald-600 text-white shadow-emerald-600/20 border border-emerald-400/25'
              }`}
            >
              {toastType === 'error' ? <AlertCircle className="w-4 h-4 shrink-0" /> : <CheckCircle className="w-4 h-4 shrink-0" />}
              <span className="min-w-0 break-words">{toastMessage}</span>
              {toastAction && (
                <button
                  type="button"
                  onClick={() => {
                    const act = toastAction.onClick;
                    setShowToast(false);
                    setToastAction(null);
                    act();
                  }}
                  className="ml-1 px-2.5 py-1 rounded-xl bg-black/25 hover:bg-black/40 text-white text-[11px] font-black uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-colors shrink-0 border border-white/20"
                >
                  <RotateCcw className="w-3 h-3" />
                  {toastAction.label}
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>



      {/* Modal Listing Radar do Dia: Overdue/Upcoming Bills, Pending Cobranças in Month, Goals & Budget */}
      {isExpiringBillsModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-5 bg-slate-950/80 backdrop-blur-md animate-fade-in overflow-y-auto">
          <motion.div
            initial={{ scale: 0.96, opacity: 0, y: 24 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.96, opacity: 0, y: 24 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className={`w-full max-w-xl rounded-t-3xl sm:rounded-3xl shadow-2xl border flex flex-col max-h-[90vh] overflow-hidden sm:my-auto ${
              theme === 'light'
                ? 'bg-white border-rose-300/80 text-slate-900 shadow-rose-900/10'
                : 'bg-slate-900 border-rose-500/40 text-slate-100 shadow-black/90'
            }`}
          >
            {/* Mobile bottom-sheet grab handle */}
            <div className="bg-rose-600 flex justify-center pt-2 pb-0.5 sm:hidden shrink-0">
              <div className="w-10 h-1 rounded-full bg-white/35" />
            </div>

            {/* Modal Header Banner */}
            <div className="bg-gradient-to-r from-rose-600 via-rose-500 to-amber-500 p-4 sm:p-5 text-white shadow-lg relative shrink-0">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center text-white border border-white/30 shadow-inner shrink-0">
                    <Bell className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-950/40 text-amber-300 text-[10px] font-black uppercase tracking-wider border border-white/20">
                        📡 RADAR DO DIA
                      </span>
                      {expiringBillsList.length > 0 && (
                        <span className="px-2 py-0.5 text-[11px] font-black rounded-full bg-white text-rose-600 shadow-xs">
                          {expiringBillsList.length} {expiringBillsList.length === 1 ? 'conta' : 'contas'}
                        </span>
                      )}
                      {realTodayRadar.cobrancasTotals.pendingCount > 0 && (
                        <span className="px-2 py-0.5 text-[11px] font-black rounded-full bg-amber-300 text-slate-950 shadow-xs">
                          {realTodayRadar.cobrancasTotals.pendingCount}{' '}
                          {realTodayRadar.cobrancasTotals.pendingCount === 1 ? 'cobrança' : 'cobranças'}
                        </span>
                      )}
                    </div>
                    <h3 className="text-lg font-black tracking-tight text-white mt-1">
                      Vencimentos, Cobranças & Resumo
                    </h3>
                  </div>
                </div>
                <button
                  onClick={handleCloseModalSession}
                  className="p-2 rounded-xl bg-slate-950/20 hover:bg-slate-950/40 text-white transition-all cursor-pointer shrink-0 border border-white/10"
                  title="Fechar"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Financial Summary Box */}
              {(expiringBillsList.length > 0 || realTodayRadar.cobrancasTotals.pendingCount > 0) && (() => {
                const overdueItems = expiringBillsList.filter(b => b.isOverdue);
                const upcomingItems = expiringBillsList.filter(b => !b.isOverdue);
                const totalOverdue = overdueItems.reduce((acc, b) => acc + Math.max(0, (Number(b.item.amount) || 0) - (Number(b.item.paid_amount) || 0)), 0);
                const totalUpcoming = upcomingItems.reduce((acc, b) => acc + Math.max(0, (Number(b.item.amount) || 0) - (Number(b.item.paid_amount) || 0)), 0);
                const totalPending = totalOverdue + totalUpcoming;

                return (
                  <div className="mt-4 p-3 rounded-2xl bg-slate-950/40 backdrop-blur-md border border-white/20 grid grid-cols-2 sm:grid-cols-3 gap-2 text-white">
                    <div className="p-2 rounded-xl bg-rose-950/50 border border-rose-400/30">
                      <span className="text-[10px] text-rose-200 uppercase font-black block">🚨 Em Atraso</span>
                      <span className="text-sm font-black font-mono tabular-nums text-rose-300 block">
                        {overdueItems.length} ({displayCurrency(totalOverdue)})
                      </span>
                    </div>
                    <div className="p-2 rounded-xl bg-amber-950/50 border border-amber-400/30">
                      <span className="text-[10px] text-amber-200 uppercase font-black block">⚠️ A Pagar (Próx.)</span>
                      <span className="text-sm font-black font-mono tabular-nums text-amber-300 block">
                        {expiringBillsList.length} ({displayCurrency(totalPending)})
                      </span>
                    </div>
                    <div className="p-2 rounded-xl bg-emerald-950/50 border border-emerald-400/30 col-span-2 sm:col-span-1">
                      <span className="text-[10px] text-emerald-200 uppercase font-black block">💰 A Receber (Mês)</span>
                      <span className="text-sm font-black font-mono tabular-nums text-emerald-300 block">
                        {realTodayRadar.cobrancasTotals.pendingCount} ({displayCurrency(realTodayRadar.cobrancasTotals.totalMonthToReceive)})
                      </span>
                    </div>
                  </div>
                );
              })()}

              {/* Smooth Monthly Settlement Progress Bar */}
              {realTodayRadar.insights.expensesCount > 0 && (() => {
                const paidRatio = Math.min(100, Math.round((realTodayRadar.insights.paidCount / realTodayRadar.insights.expensesCount) * 100));
                return (
                  <div className="mt-3 pt-2.5 border-t border-white/15">
                    <div className="flex items-center justify-between text-[11px] font-bold text-white/90 mb-1">
                      <span>Progresso de quitação do mês ({realTodayRadar.insights.paidCount}/{realTodayRadar.insights.expensesCount})</span>
                      <span className="font-mono tabular-nums">{paidRatio}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-950/40 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${paidRatio}%` }}
                        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                        className="h-full rounded-full bg-emerald-300"
                      />
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* List of Expiring / Overdue Bills + Pending Cobranças + Goals/Budget */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {/* Budget / Goal Insights */}
              {(realTodayRadar.budgetAlert.isOverBudget || realTodayRadar.goalAlerts.length > 0) && (
                <div className="space-y-2">
                  {realTodayRadar.budgetAlert.isOverBudget && (
                    <div className={`p-3 rounded-2xl border flex items-start gap-2.5 text-xs ${
                      theme === 'light' ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-amber-500/10 border-amber-500/25 text-amber-200'
                    }`}>
                      <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                      <span>
                        <strong>Atenção ao Orçamento:</strong> suas despesas previstas do mês superam a renda informada em{' '}
                        <strong className="font-mono tabular-nums">{displayCurrency(realTodayRadar.budgetAlert.deficit)}</strong>.
                      </span>
                    </div>
                  )}
                  {realTodayRadar.goalAlerts.slice(0, 2).map(g => (
                    <div
                      key={g.id}
                      className={`p-3 rounded-2xl border flex items-start gap-2.5 text-xs ${
                        theme === 'light' ? 'bg-indigo-50 border-indigo-200 text-indigo-900' : 'bg-indigo-500/10 border-indigo-500/25 text-indigo-200'
                      }`}
                    >
                      <Target className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                      <span>
                        <strong>Meta "{g.title}":</strong>{' '}
                        {g.kind === 'overdue'
                          ? `prazo vencido (${g.progressPct}% atingido, faltam ${displayCurrency(g.remaining)}).`
                          : g.kind === 'due_soon'
                          ? `vence ${g.diffDays === 0 ? 'hoje' : `em ${g.diffDays} dia(s)`} (${g.progressPct}% atingido).`
                          : `já atingiu ${g.progressPct}%! Faltam apenas ${displayCurrency(g.remaining)}.`}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Section 1: Contas a Pagar */}
              {expiringBillsList.length === 0 && realTodayRadar.pendingCobrancas.length === 0 ? (
                <div className="text-center py-8 text-slate-500">
                  <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-2 opacity-80" />
                  <p className="text-sm font-bold">Tudo em dia no Radar do Dia!</p>
                  <p className="text-xs text-slate-400 mt-1">Nenhuma conta a vencer ou cobrança pendente neste mês.</p>
                </div>
              ) : (
                <>
                  {expiringBillsList.length > 0 && (
                    <div className="space-y-3">
                      <div className="text-[11px] font-black uppercase tracking-wider text-slate-400 flex items-center justify-between">
                        <span>Contas a Pagar ({expiringBillsList.length})</span>
                      </div>
                      {expiringBillsList.map(({ item, diffInDays, isOverdue }) => {
                        const pendingAmount = item.amount - (item.paid_amount || 0);

                        return (
                          <div
                            key={item.id}
                            className={`p-4 rounded-2xl border transition-all flex flex-col gap-3 shadow-xs ${
                              isOverdue
                                ? theme === 'light'
                                  ? 'bg-rose-50/90 border-rose-300'
                                  : 'bg-rose-950/40 border-rose-500/50 text-slate-100'
                                : theme === 'light'
                                  ? 'bg-slate-50 border-slate-200'
                                  : 'bg-slate-800/80 border-slate-700/80 text-slate-100'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="space-y-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className={`px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider ${
                                    isOverdue
                                      ? 'bg-rose-600 text-white shadow-xs'
                                      : diffInDays === 0
                                        ? 'bg-amber-500 text-slate-950 font-black'
                                        : 'bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                                  }`}>
                                    {isOverdue 
                                      ? '🚨 ATRASADA' 
                                      : diffInDays === 0 
                                        ? '⚠️ VENCE HOJE' 
                                        : `⚠️ VENCE EM ${diffInDays} DIA(S)`}
                                  </span>
                                  {item.cat && (
                                    <span className="text-[10px] font-bold text-slate-500 uppercase truncate">
                                      • {item.cat}
                                    </span>
                                  )}
                                </div>
                                <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                                  {item.name}
                                </h4>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                  Vencimento: <strong className="text-slate-800 dark:text-slate-200">{formatDisplayDueDate(item.due)}</strong>
                                </p>
                              </div>

                              <div className="text-right shrink-0">
                                <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-medium uppercase tracking-wider">A Pagar</span>
                                <span className={`text-base sm:text-lg font-black font-mono tabular-nums ${isOverdue ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-slate-100'}`}>
                                  {displayCurrency(pendingAmount > 0 ? pendingAmount : item.amount)}
                                </span>
                              </div>
                            </div>

                            {/* Card Action Buttons */}
                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
                              <button
                                onClick={() => {
                                  setDismissedAlerts(prev => ({ ...prev, [item.id]: true }));
                                }}
                                className={`text-xs font-bold px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                                  theme === 'light'
                                    ? 'text-slate-500 hover:text-slate-800 hover:bg-slate-200/60'
                                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/60'
                                }`}
                              >
                                Dispensar esta
                              </button>

                              <button
                                onClick={() => {
                                  const targetTab = item.type === 'parcelas' ? 'parcelas' : item.type === 'variaveis' ? 'variaveis' : 'fixos';
                                  setActiveTab(targetTab);
                                  handleOpenPay(item.id);
                                  setIsExpiringBillsModalOpen(false);
                                }}
                                className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-black uppercase tracking-wider rounded-xl transition-all cursor-pointer shadow-md shadow-emerald-600/20 active:scale-95 flex items-center gap-1.5"
                              >
                                <CheckCircle className="w-3.5 h-3.5" />
                                <span>Marcar como Pago</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Section 2: Cobranças Pendentes no Mês (Pessoas que devem ao usuário) */}
                  {realTodayRadar.pendingCobrancas.length > 0 && (
                    <div className="space-y-3 pt-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-black uppercase tracking-wider text-amber-500 flex items-center gap-1.5">
                          <HandCoins className="w-3.5 h-3.5" />
                          Cobranças Pendentes no Mês ({realTodayRadar.pendingCobrancas.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setIsExpiringBillsModalOpen(false);
                            setIsCobrancasOpen(true);
                          }}
                          className="text-[11px] font-black text-amber-400 hover:text-amber-300 underline cursor-pointer bg-transparent border-none p-0"
                        >
                          Abrir Cobranças
                        </button>
                      </div>

                      {realTodayRadar.pendingCobrancas.map(cob => (
                        <div
                          key={cob.id}
                          className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                            cob.isOverdue
                              ? theme === 'light'
                                ? 'bg-rose-50/70 border-rose-200'
                                : 'bg-rose-950/30 border-rose-500/35'
                              : theme === 'light'
                              ? 'bg-amber-50/70 border-amber-200'
                              : 'bg-amber-500/5 border-amber-500/25'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                                  cob.isOverdue
                                    ? 'bg-rose-500/20 text-rose-400'
                                    : cob.isDueToday
                                    ? 'bg-amber-500 text-slate-950'
                                    : 'bg-amber-500/15 text-amber-400'
                                }`}
                              >
                                {cob.isOverdue
                                  ? 'Vencida'
                                  : cob.isDueToday
                                  ? 'Vence hoje'
                                  : cob.isUpcoming && cob.diffDays !== null
                                  ? `Vence em ${cob.diffDays}d`
                                  : 'Pendente no mês'}
                              </span>
                              {cob.dueDate && (
                                <span className="text-[10px] text-slate-400">
                                  Venc.: {formatDisplayDueDate(cob.dueDate)}
                                </span>
                              )}
                            </div>
                            <h4 className="text-sm font-bold truncate mt-1">{cob.debtorName}</h4>
                            {cob.totalRemaining > cob.amountDueThisMonth + 0.01 && (
                              <span className="text-[11px] text-slate-400 block tabular-nums">
                                Total em aberto: {displayCurrency(cob.totalRemaining)}
                              </span>
                            )}
                          </div>

                          <div className="text-right shrink-0">
                            <span className="text-[10px] uppercase font-bold text-slate-400 block">Valor do Mês</span>
                            <span className="text-sm sm:text-base font-black font-mono tabular-nums text-amber-400">
                              {displayCurrency(cob.amountDueThisMonth)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Silence / Frequency Control Box (Explicit user request) */}
            <div className={`p-4 border-t shrink-0 ${
              theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/70 border-slate-800'
            }`}>
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-500" />
                    Controle de Frequência do Alerta
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                    Escolha quando deseja voltar a receber este aviso automático:
                  </span>
                </div>
              </div>

              {/* 3 Snooze Options Buttons */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => handleSnoozeAlerts(1)}
                  className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 group active:scale-95 ${
                    theme === 'light'
                      ? 'bg-white hover:bg-amber-50 border-slate-200 hover:border-amber-300 text-slate-700 hover:text-amber-700'
                      : 'bg-slate-800/80 hover:bg-amber-950/30 border-slate-700 hover:border-amber-500/40 text-slate-300 hover:text-amber-300'
                  }`}
                  title="Silenciar o pop-up automático por 24 horas"
                >
                  <Clock className="w-4 h-4 text-amber-500 group-hover:scale-110 transition-transform" />
                  <span className="text-[11px] font-extrabold leading-tight">Silenciar 1 dia</span>
                </button>

                <button
                  onClick={() => handleSnoozeAlerts(2)}
                  className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 group active:scale-95 ${
                    theme === 'light'
                      ? 'bg-white hover:bg-amber-50 border-slate-200 hover:border-amber-300 text-slate-700 hover:text-amber-700'
                      : 'bg-slate-800/80 hover:bg-amber-950/30 border-slate-700 hover:border-amber-500/40 text-slate-300 hover:text-amber-300'
                  }`}
                  title="Silenciar o pop-up automático por 48 horas"
                >
                  <Clock className="w-4 h-4 text-amber-500 group-hover:scale-110 transition-transform" />
                  <span className="text-[11px] font-extrabold leading-tight">Silenciar 2 dias</span>
                </button>

                <button
                  onClick={handleNeverShowAlerts}
                  className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 group active:scale-95 ${
                    theme === 'light'
                      ? 'bg-white hover:bg-rose-50 border-slate-200 hover:border-rose-300 text-slate-700 hover:text-rose-700'
                      : 'bg-slate-800/80 hover:bg-rose-950/30 border-slate-700 hover:border-rose-500/40 text-slate-300 hover:text-rose-300'
                  }`}
                  title="Desativar a exibição automática. Você pode reabrir a qualquer momento pelo sino."
                >
                  <BellOff className="w-4 h-4 text-rose-500 group-hover:scale-110 transition-transform" />
                  <span className="text-[11px] font-extrabold leading-tight">Não mostrar</span>
                </button>
              </div>

              {/* Bottom dismissal link */}
              <div className="mt-3 pt-2.5 border-t border-slate-200/50 dark:border-slate-800 flex items-center justify-between gap-2">
                {expiringBillsList.length > 0 && (
                  <button
                    onClick={() => {
                      const newDismissed: Record<string, boolean> = { ...dismissedAlerts };
                      expiringBillsList.forEach(b => {
                        newDismissed[b.item.id] = true;
                      });
                      setDismissedAlerts(newDismissed);
                      setIsExpiringBillsModalOpen(false);
                    }}
                    className="text-xs font-bold text-slate-500 hover:text-rose-500 transition-colors cursor-pointer"
                  >
                    Dispensar alertas da sessão
                  </button>
                )}

                <button
                  onClick={handleCloseModalSession}
                  className={`ml-auto px-5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    theme === 'light'
                      ? 'bg-slate-200 hover:bg-slate-300 text-slate-800'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                  }`}
                >
                  Entendido, Fechar
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* Unified Fixed Top Header Block (Stays completely fixed when scrolling) */}
      <header className={`z-40 flex items-center justify-between px-3 sm:px-6 lg:px-8 py-2.5 sm:py-3 border-b transition-colors duration-300 shrink-0 backdrop-blur-md ${
        theme === 'light' 
          ? 'bg-white/95 border-slate-200/80 shadow-xs' 
          : 'bg-[#0b0f1a]/95 border-white/5 shadow-xs'
      }`}>
        {/* Left Side: Greeting & User Name & Membership Badge */}
        <div className="flex items-center gap-3 min-w-0 flex-1 pr-2">
          <div className="min-w-0 flex flex-col justify-center">
            {/* Line 1: Time Greeting */}
            <span className={`text-xs xs:text-sm font-medium tracking-wide ${
              theme === 'light' ? 'text-slate-500' : 'text-slate-400'
            }`}>
              {timeGreeting},
            </span>

            {/* Line 2: User Name */}
            <h2 className={`font-display font-black text-sm xs:text-base sm:text-lg lg:text-xl tracking-tight leading-snug truncate max-w-[180px] xs:max-w-[240px] sm:max-w-md ${
              theme === 'light' ? 'text-slate-900' : 'text-white'
            }`} title={formattedUserName}>
              <span className="text-emerald-400 font-extrabold">
                {formattedUserName}
              </span>
            </h2>
            
            {/* Line 3: Membership Status Badge */}
            <div className="mt-1 flex items-center">
              {isVIP ? (
                <span className="inline-flex items-center gap-1 text-[9px] xs:text-[9.5px] text-emerald-400 font-extrabold uppercase tracking-wider bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-md">
                  <Sparkles className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
                  <span>👑 {t('membroVIP')}</span>
                </span>
              ) : hasActiveSubscription ? (
                <span className="inline-flex items-center gap-1 text-[9px] xs:text-[9.5px] text-indigo-400 font-extrabold uppercase tracking-wider bg-indigo-500/10 border border-indigo-500/20 px-2 py-0.5 rounded-md">
                  <CheckCircle className="w-2.5 h-2.5 text-indigo-400 shrink-0" />
                  <span>⭐ {t('assinantePRO')}</span>
                </span>
              ) : (
                <div className="inline-flex items-center gap-1.5 flex-wrap">
                  <span className="text-[9px] xs:text-[9.5px] text-amber-400 font-extrabold uppercase tracking-wider inline-flex items-center gap-1 bg-amber-500/10 border border-amber-500/20 px-1.5 py-0.5 rounded-md">
                    <Zap className="w-2.5 h-2.5 text-amber-400 shrink-0" /> {t('contaGratis')}
                  </span>
                  <button
                    onClick={() => setShowPaymentInfoModal(true)}
                    className="text-[8.5px] xs:text-[9px] bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border border-emerald-500/30 font-bold px-1.5 py-0.5 rounded-md uppercase tracking-wider transition-all cursor-pointer inline-flex items-center gap-0.5"
                  >
                    {t('assinar')}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Top Right Controls - Clean, focused header */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Hot button to subscribe for desktop trial accounts */}
          {isWithinFiveDaysTrial && !isVIP && !hasActiveSubscription && (
            <button
              onClick={() => setShowPaymentInfoModal(true)}
              className="hidden lg:flex h-9.5 px-3.5 rounded-xl text-xs font-black bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white items-center gap-2 cursor-pointer border border-emerald-500/25 shadow-md hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 shrink-0 whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 text-amber-300" /> {t('ativarPremium')}
            </button>
          )}

          {/* Button: Novo Ganho / Renda (Compact square matching eye button) */}
          <button
            type="button"
            onClick={handleOpenIncome}
            className={`relative w-9.5 h-9.5 rounded-xl flex items-center justify-center transition-all cursor-pointer border shrink-0 hover:scale-[1.03] active:scale-[0.97] ${
              theme === 'light'
                ? 'bg-emerald-50 border-emerald-200 hover:bg-emerald-100 text-emerald-700 shadow-2xs'
                : 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/30 text-emerald-400'
            }`}
            title="Adicionar Ganho / Renda"
            aria-label="Adicionar Ganho ou Renda"
          >
            <Wallet className="w-4 h-4 shrink-0" />
            <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center shadow-sm ring-1 ring-slate-950/30">
              <Plus className="w-2.5 h-2.5 stroke-[3.2]" />
            </span>
          </button>

          {/* Button: Modo Privacidade (Olhinho - Ocultar Valores) */}
          <button
            type="button"
            onClick={togglePrivacyMode}
            className={`w-9.5 h-9.5 rounded-xl flex items-center justify-center transition-all cursor-pointer border shrink-0 hover:scale-[1.03] active:scale-[0.97] ${
              hideValues
                ? theme === 'light'
                  ? 'bg-indigo-50 border-indigo-200 text-indigo-600 shadow-2xs'
                  : 'bg-indigo-500/15 border-indigo-500/30 text-indigo-400'
                : theme === 'light'
                ? 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700 shadow-2xs'
                : 'bg-white/5 hover:bg-white/10 text-slate-200 border-white/10'
            }`}
            title={hideValues ? 'Mostrar valores financeiros' : 'Ocultar valores (Modo Privacidade)'}
            aria-label={hideValues ? 'Mostrar valores financeiros' : 'Ocultar valores financeiros'}
          >
            {hideValues ? <EyeOff className="w-4 h-4 shrink-0" /> : <Eye className="w-4 h-4 shrink-0" />}
          </button>

          {/* 3-dots Menu Button */}
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(true)}
            className={`relative w-9.5 h-9.5 rounded-xl flex items-center justify-center transition-all cursor-pointer border shrink-0 hover:scale-[1.03] active:scale-[0.97] ${
              theme === 'light'
                ? 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700 shadow-2xs'
                : 'bg-white/5 hover:bg-white/10 text-slate-200 border-white/10'
            }`}
            title="Menu de Opções"
            aria-label="Menu de Opções"
          >
            <MoreVertical className="w-4.5 h-4.5 text-slate-400 group-hover:text-white" />
            {isAdmin && adminUnreadNewUsersCount > 0 && (
              <span
                className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-emerald-500 text-white text-[9px] font-black flex items-center justify-center shadow-md ring-2 ring-slate-950 animate-pulse"
                title={`${adminUnreadNewUsersCount} novo(s) cadastro(s)`}
              >
                {adminUnreadNewUsersCount > 9 ? '9+' : adminUnreadNewUsersCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Pull down visual indicator block layout */}
      {pullProgress > 0 && (
        <div 
          style={{ height: `${pullProgress}px` }} 
          className="bg-indigo-500/15 flex items-center justify-center text-[10px] font-bold text-indigo-400 tracking-widest uppercase transition-all overflow-hidden select-none"
        >
          {pullProgress > 38 ? 'Solte para Atualizar...' : 'Puxe para Atualizar'}
        </div>
      )}

      {/* Main scrolling wrapper */}
      <div 
        id="main-scroller-view"
        onScroll={handleMainScroll}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className="flex-1 overflow-y-auto pb-28 lg:pb-12 scroll-smooth"
      >
        <div className="max-w-7xl mx-auto px-4 lg:px-8 py-6 md:py-8 space-y-6">
          {isFirebaseOffline && (
            <div className="p-5 rounded-3xl bg-amber-955/20 border border-amber-500/20 text-text-amber-200 text-xs space-y-3 shadow-xl relative overflow-hidden">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-400 shrink-0">
                  <AlertCircle className="w-4 h-4 text-amber-400 animate-pulse" />
                </div>
                <div>
                  <h4 className="font-display font-extrabold text-[12px] uppercase tracking-wide text-white leading-tight">
                    Aviso de Sincronização / Modo Offline
                  </h4>
                  <p className="text-slate-350 text-[11px] font-light leading-relaxed mt-1">
                    Detectamos que o Firestore está inacessível ou operando offline. Isso geralmente ocorre por dois motivos:
                  </p>
                  <ul className="list-disc pl-4 space-y-1 text-slate-300 text-[11px] font-light mt-2">
                    <li>
                      <strong className="text-slate-100">Restrição de Iframe:</strong> Navegadores modernos (como Chrome, Safari ou Brave) de forma inteligente bloqueiam cookies de terceiros e conexões de sockets dentro de frames de visualização prévia.
                    </li>
                    <li>
                      <strong className="text-slate-100">Banco de Dados não Criado:</strong> Certifique-se de ter ativado o <strong className="text-amber-400">Cloud Firestore</strong> no console do seu Firebase para o projeto <code className="bg-amber-950/40 px-1.5 py-0.5 rounded text-amber-300 font-mono text-[10px]">financaspro-bcbb4</code>.
                    </li>
                  </ul>
                </div>
              </div>
              <div className="flex gap-2 justify-end pt-1">
                <button
                  type="button"
                  onClick={() => window.open(window.location.href, '_blank')}
                  className="bg-amber-600 hover:bg-amber-500 text-white font-bold px-3 py-1.5 rounded-xl text-[10px] tracking-wider uppercase cursor-pointer transition-colors"
                >
                  Abrir em Nova Aba ↗
                </button>
                <button
                  type="button"
                  onClick={() => setIsFirebaseOffline(false)}
                  className="bg-white/5 hover:bg-white/10 text-slate-300 font-bold px-3 py-1.5 rounded-xl text-[10px] tracking-wider uppercase cursor-pointer border border-white/10 transition-colors"
                >
                  Entendi, Continuar
                </button>
              </div>
            </div>
          )}

          {/* Admin Broadcast Notifications / Feedback Request Banner */}
          <AnimatePresence>
            {visibleBroadcasts.length > 0 && (
              <UserBroadcastBanner
                broadcasts={visibleBroadcasts}
                theme={theme}
                onDismiss={handleDismissBroadcast}
                onReplyFeedback={(bc) => setFeedbackModalBroadcast(bc)}
              />
            )}
          </AnimatePresence>

          {/* Alerta de Expiração Próxima do Plano Premium (Gentle, friendly & soft) */}
          {isSubscriptionEndingSoon && !isPremiumAlertDismissed && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`p-5 rounded-3xl border transition-all relative overflow-hidden ${
                theme === 'light'
                  ? 'bg-gradient-to-r from-indigo-50/75 to-indigo-100/30 border-indigo-200/60 shadow-md shadow-indigo-150/10 text-slate-800'
                  : 'bg-gradient-to-r from-[#171b30] to-slate-950/20 border border-indigo-500/15 text-white shadow-xl shadow-indigo-950/5'
              }`}
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 rounded-full blur-2xl pointer-events-none" />
              
              <button
                onClick={() => {
                  if (user) {
                    const dayKey = subExpiryDetails?.diffDays ?? 'general';
                    localStorage.setItem(`dismiss_premium_alert_${user.uid}_day_${dayKey}`, 'true');
                    localStorage.setItem(`dismiss_premium_alert_${user.uid}`, 'true');
                  }
                  setIsPremiumAlertDismissed(true);
                }}
                className={`absolute top-4 right-4 w-7 h-7 rounded-full flex items-center justify-center transition-colors cursor-pointer border-none bg-transparent ${
                  theme === 'light' ? 'hover:bg-indigo-100 text-indigo-700' : 'hover:bg-white/5 text-indigo-300'
                }`}
                title="Fechar alerta"
              >
                ✕
              </button>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10 pr-6">
                <div className="flex items-start gap-3.5">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                    theme === 'light'
                      ? 'bg-indigo-100/50 border-indigo-200 text-indigo-600'
                      : 'bg-indigo-500/10 border-indigo-500/25 text-indigo-400'
                  }`}>
                    <Sparkles className="w-5 h-5 text-indigo-400 animate-pulse" />
                  </div>
                  <div className="space-y-1 text-left">
                    <h4 className={`font-display font-black text-sm uppercase tracking-wide ${
                      theme === 'light' ? 'text-indigo-800' : 'text-indigo-400'
                    }`}>
                      {subExpiryDetails?.diffHours && subExpiryDetails.diffHours <= 24
                        ? 'Seu Plano Premium vence HOJE / amanhã! ⏳'
                        : 'Seu Plano Premium vence em breve! ✨'}
                    </h4>
                    <p className={`text-xs font-light leading-relaxed ${
                      theme === 'light' ? 'text-slate-650' : 'text-slate-350'
                    }`}>
                      Olá! Percebemos que {subExpiryDetails?.diffHours && subExpiryDetails.diffHours <= 24 ? 'falta' : 'faltam'} apenas <strong className="font-bold">{subExpiryDetails?.daysText || 'pouco tempo'}</strong> para a data de vencimento do seu plano Premium (dia {subExpiryDetails?.expiryFormatted || (userProfile?.dataVencimento ? new Date(userProfile.dataVencimento).toLocaleDateString('pt-BR') : '')}). Se você quiser continuar aproveitando o controle total das suas finanças sem qualquer interrupção, você já pode renovar seu mês de uso de forma simples e suave antes do vencimento. Obrigado por caminhar conosco!
                    </p>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row items-center gap-2 sm:self-center shrink-0 w-full sm:w-auto mt-2 sm:mt-0">
                  <button
                    type="button"
                    onClick={() => setShowPaymentInfoModal(true)}
                    className="w-full sm:w-auto text-center bg-gradient-to-r from-amber-500 via-emerald-500 to-teal-500 hover:from-amber-400 hover:to-teal-400 text-slate-950 font-black px-4 py-2.5 rounded-xl text-xs uppercase tracking-wider shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer border-none hover:scale-[1.02] active:scale-95"
                  >
                    <Sparkles className="w-4 h-4 fill-slate-950" />
                    <span>Opções de Pagamento</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPaymentInfoModal(true)}
                    className="w-full sm:w-auto text-center bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold px-4 py-2.5 rounded-xl text-xs uppercase tracking-wider shadow-md shadow-indigo-600/10 transition-all flex items-center justify-center gap-1.5 cursor-pointer border-none hover:scale-[1.02] active:scale-95"
                  >
                    <span>Renovar Assinatura</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {/* Alerta de Expiração Próxima do Período de Teste Gratuito (Apenas para usuários Free / Trial) */}
          {freeTrialExpiryDetails && !isVIP && !hasActiveSubscription && !isTrialAlertDismissed && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`p-5 rounded-3xl border transition-all relative overflow-hidden ${
                theme === 'light'
                  ? 'bg-gradient-to-r from-amber-50/90 via-amber-100/50 to-orange-50/80 border-amber-200 shadow-md text-slate-800'
                  : 'bg-gradient-to-r from-[#2c1e10] via-slate-900 to-[#1e1710] border border-amber-500/25 text-white shadow-xl shadow-amber-950/10'
              }`}
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/10 rounded-full blur-2xl pointer-events-none" />
              
              <button
                onClick={() => {
                  if (user && freeTrialExpiryDetails) {
                    localStorage.setItem(`dismiss_trial_alert_${user.uid}_day_${freeTrialExpiryDetails.diffDays}`, 'true');
                    localStorage.setItem(`dismiss_trial_alert_${user.uid}`, 'true');
                  }
                  setIsTrialAlertDismissed(true);
                }}
                className={`absolute top-4 right-4 w-7 h-7 rounded-full flex items-center justify-center transition-colors cursor-pointer border-none bg-transparent ${
                  theme === 'light' ? 'hover:bg-amber-200/60 text-amber-800' : 'hover:bg-white/10 text-amber-300'
                }`}
                title="Fechar alerta de teste"
              >
                ✕
              </button>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10 pr-6">
                <div className="flex items-start gap-3.5">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                    theme === 'light'
                      ? 'bg-amber-100 border-amber-200 text-amber-700'
                      : 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                  }`}>
                    <Clock className="w-5 h-5 text-amber-400 animate-pulse" />
                  </div>
                  <div className="space-y-1 text-left">
                    <h4 className={`font-display font-black text-sm uppercase tracking-wide ${
                      theme === 'light' ? 'text-amber-900' : 'text-amber-300'
                    }`}>
                      {freeTrialExpiryDetails.diffHours <= 24
                        ? 'Seu Período de Teste Gratuito vence HOJE / amanhã! ⏳'
                        : `Seu Período de Teste Gratuito vence em ${freeTrialExpiryDetails.daysText}! ⏳`}
                    </h4>
                    <p className={`text-xs font-light leading-relaxed ${
                      theme === 'light' ? 'text-slate-700' : 'text-slate-300'
                    }`}>
                      Olá! Percebemos que {freeTrialExpiryDetails.diffHours <= 24 ? 'falta' : 'faltam'} apenas <strong className="font-bold text-amber-400">{freeTrialExpiryDetails.daysText}</strong> para o término do seu período de teste gratuito (dia <strong className="font-bold">{freeTrialExpiryDetails.expiryFormatted}</strong>). Para garantir a continuidade do seu controle financeiro sem nenhuma interrupção, você já pode ativar seu Plano Premium a qualquer momento!
                    </p>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row items-center gap-2 sm:self-center shrink-0 w-full sm:w-auto mt-2 sm:mt-0">
                  <button
                    type="button"
                    onClick={() => setShowPaymentInfoModal(true)}
                    className="w-full sm:w-auto text-center bg-gradient-to-r from-amber-500 via-emerald-500 to-teal-500 hover:from-amber-400 hover:to-teal-400 text-slate-950 font-black px-4 py-2.5 rounded-xl text-xs uppercase tracking-wider shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer border-none hover:scale-[1.02] active:scale-95"
                  >
                    <Sparkles className="w-4 h-4 fill-slate-950" />
                    <span>Planos de Pagamento</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPaymentInfoModal(true)}
                    className="w-full sm:w-auto text-center bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold px-3.5 py-2.5 rounded-xl text-xs uppercase tracking-wider shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer border-none hover:scale-[1.02] active:scale-95"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                    <span>Ativar Premium</span>
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {/* Render Mobile summary cards */}
          {/* Alerta / Banner Interativo: Notificações no Celular mesmo com App Fechado */}
          {user && pushPermissionStatus !== 'granted' && !isPushBannerDismissed && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`p-5 rounded-3xl border transition-all relative overflow-hidden ${
                theme === 'light'
                  ? 'bg-gradient-to-r from-emerald-50 to-teal-50/70 border-emerald-200 text-slate-800 shadow-sm'
                  : 'bg-gradient-to-r from-emerald-950/40 via-teal-950/25 to-slate-900 border border-emerald-500/20 text-white shadow-lg'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  localStorage.setItem('financaspro_push_banner_dismissed', 'true');
                  setIsPushBannerDismissed(true);
                }}
                className={`absolute top-4 right-4 w-7 h-7 rounded-full flex items-center justify-center transition-colors cursor-pointer border-none bg-transparent ${
                  theme === 'light' ? 'hover:bg-emerald-100 text-emerald-800' : 'hover:bg-white/10 text-emerald-300'
                }`}
                title="Fechar"
              >
                ✕
              </button>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10 pr-6">
                <div className="flex items-start gap-3.5">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                    theme === 'light'
                      ? 'bg-emerald-100 border-emerald-200 text-emerald-700'
                      : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                  }`}>
                    <Bell className="w-5 h-5 text-emerald-400 animate-bounce" />
                  </div>
                  <div className="space-y-1 text-left">
                    <h4 className={`font-display font-black text-sm uppercase tracking-wide ${
                      theme === 'light' ? 'text-emerald-950' : 'text-emerald-300'
                    }`}>
                      Alertas no Celular (Mesmo com App Fechado) 🔔
                    </h4>
                    <p className={`text-xs font-light leading-relaxed max-w-2xl ${
                      theme === 'light' ? 'text-slate-700' : 'text-slate-300'
                    }`}>
                      Receba avisos sonoros e na barra de notificações do seu celular sobre <strong>próximos vencimentos e contas atrasadas</strong> automaticamente, sem precisar estar com o sistema ou navegador aberto!
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleRequestPushPermission}
                    className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-500 text-white font-black px-4 py-2.5 rounded-xl text-xs uppercase tracking-wider shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer border-none hover:scale-[1.02] active:scale-95"
                  >
                    <Smartphone className="w-4 h-4" />
                    <span>Ativar Alertas no Celular</span>
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {/* Banner de Teste com Contagem Regressiva (Permite ao usuário bloquear a tela) */}
          {testPushCountdown !== null && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="p-5 rounded-3xl bg-amber-500/20 border-2 border-amber-500/50 text-white shadow-2xl relative overflow-hidden"
            >
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-amber-500 flex items-center justify-center text-slate-950 font-black text-xl shrink-0 animate-pulse">
                    {testPushCountdown}s
                  </div>
                  <div>
                    <h4 className="font-display font-black text-base text-amber-300 uppercase tracking-wide">
                      Bloqueie o celular ou feche o app agora! 📱
                    </h4>
                    <p className="text-xs text-slate-200 mt-0.5">
                      O servidor enviará a notificação em segundo plano em <strong>{testPushCountdown} segundos</strong>. Observe o alerta sonoro e vibratório chegar na tela bloqueada.
                    </p>
                  </div>
                </div>
                <div className="text-xs text-amber-200 font-mono bg-black/40 px-3 py-1.5 rounded-lg border border-amber-500/30">
                  Aguardando disparo do servidor...
                </div>
              </div>
            </motion.div>
          )}

          {activeTab !== 'dashboard' && activeTab !== 'contas' && activeTab !== 'variaveis' && activeTab !== 'parcelas' && activeTab !== 'fixos' && renderSummaryCardsMobile()}

          {/* Search bar + Summary cards above the month selector */}
          {(activeTab === 'dashboard' || activeTab === 'contas' || activeTab === 'variaveis' || activeTab === 'parcelas' || activeTab === 'fixos') && (
            <div className="space-y-3 mb-4">
              {/* Quick Search Bar positioned cleanly above Sobra Estimada de Caixa */}
              <button
                type="button"
                onClick={() => setIsQuickSearchOpen(true)}
                className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl border text-left transition-all cursor-pointer group ${
                  theme === 'light'
                    ? 'bg-white hover:bg-slate-50 border-slate-200/90 hover:border-indigo-300 text-slate-500 shadow-2xs'
                    : 'bg-white/[0.03] hover:bg-white/[0.06] border-white/10 hover:border-indigo-500/40 text-slate-400'
                }`}
                aria-label="Pesquisar gastos, cobranças ou metas"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Search className="w-4 h-4 text-indigo-400 shrink-0 group-hover:scale-110 transition-transform" />
                  <span className={`text-xs sm:text-[13px] truncate ${
                    theme === 'light' ? 'text-slate-500 group-hover:text-slate-700' : 'text-slate-400 group-hover:text-slate-200'
                  }`}>
                    Pesquisar gastos, contas, cobranças ou metas...
                  </span>
                </div>
                <span className={`hidden sm:inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-lg border shrink-0 ${
                  theme === 'light'
                    ? 'bg-slate-100 border-slate-200 text-slate-500'
                    : 'bg-slate-900/80 border-white/10 text-slate-400'
                }`}>
                  Ctrl + K
                </span>
              </button>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Card 1: Sobra Estimada de Caixa */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                whileHover={{ scale: 1.015, y: -1 }}
                whileTap={{ scale: 0.98 }}
                onClick={handleOpenIncome}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleOpenIncome();
                  }
                }}
                role="button"
                tabIndex={0}
                aria-label="Abrir entradas e configuração de renda"
                className={`p-4 sm:p-5 rounded-3xl ${
                  theme === 'light' 
                    ? 'bg-gradient-to-br from-[#f0fdf4] to-white border-emerald-200/90 text-slate-900 shadow-sm shadow-emerald-100/20 hover:border-emerald-400 active:bg-emerald-50/70' 
                    : 'bg-gradient-to-br from-[#0c2617]/55 to-slate-950/25 border-emerald-500/25 text-white shadow-xl hover:border-emerald-500/55 active:bg-emerald-950/40'
                } border flex flex-col gap-3 cursor-pointer transition-all group select-none relative overflow-hidden`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className={`text-[10px] font-black ${theme === 'light' ? 'text-slate-600' : 'text-slate-400'} uppercase tracking-widest block mb-1`}>
                      💎 {t('sobraEstimada')}
                    </span>
                    <h3 className={`font-mono tabular-nums text-2xl font-black ${theme === 'light' ? 'text-emerald-700' : 'text-emerald-450'} tracking-tight leading-none`}>
                      <AnimatedCurrency value={leftoverCash} format={formatCurrency} hideValues={hideValues} />
                    </h3>
                  </div>

                  <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border transition-all duration-200 group-hover:scale-105 ${
                    theme === 'light'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-600 group-hover:bg-emerald-100'
                      : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400 group-hover:bg-emerald-500/25'
                  }`}>
                    <ChevronRight className="w-5 h-5 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </div>

                <div className={`pt-2.5 border-t flex items-center justify-between gap-2 text-[10.5px] font-bold ${
                  theme === 'light'
                    ? 'border-emerald-200/70 text-emerald-700'
                    : 'border-emerald-500/15 text-emerald-400/90'
                }`}>
                  <span className="tabular-nums truncate">
                    Total de entrada: {displayCurrency(totalInflowsSum)}
                  </span>
                  <span className="inline-flex items-center gap-0.5 font-extrabold whitespace-nowrap shrink-0 text-emerald-500">
                    Ver entradas
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </motion.div>

              {/* Card 2: Total a Pagar Pendente */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
                whileHover={{ scale: 1.015, y: -1 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setIsPendingDebtListOpen(true)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setIsPendingDebtListOpen(true);
                  }
                }}
                role="button"
                tabIndex={0}
                aria-label="Abrir lista de contas pendentes a pagar"
                className={`p-4 sm:p-5 rounded-3xl ${
                  theme === 'light' 
                    ? 'bg-white border-rose-200/80 shadow-sm shadow-slate-100/20 text-slate-900 hover:border-rose-400 active:bg-rose-50/50' 
                    : 'bg-slate-950/45 border-rose-500/20 text-white shadow-xl hover:border-rose-500/50 active:bg-rose-950/30'
                } border flex flex-col gap-3 cursor-pointer transition-all group select-none relative overflow-hidden`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className={`text-[10px] font-black ${theme === 'light' ? 'text-slate-600' : 'text-slate-400'} uppercase tracking-widest block mb-1`}>
                      💸 {t('totalPendente')}
                    </span>
                    <h3 className="font-mono tabular-nums text-2xl font-black text-rose-450 tracking-tight leading-none">
                      <AnimatedCurrency value={pendingTotalDebt} format={formatCurrency} hideValues={hideValues} />
                    </h3>
                  </div>

                  <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border transition-all duration-200 group-hover:scale-105 ${
                    theme === 'light'
                      ? 'bg-rose-50 border-rose-200 text-rose-600 group-hover:bg-rose-100'
                      : 'bg-rose-500/15 border-rose-500/30 text-rose-400 group-hover:bg-rose-500/25'
                  }`}>
                    <ChevronRight className="w-5 h-5 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </div>

                <div className={`pt-2.5 border-t flex items-center justify-between gap-2 text-[10.5px] font-bold ${
                  theme === 'light'
                    ? 'border-slate-200/80 text-slate-600'
                    : 'border-white/10 text-slate-400'
                }`}>
                  <span className="tabular-nums truncate">
                    {t('comprometidoMes')}: {displayCurrency(totalSpentInMonth)}
                  </span>
                  <span className="inline-flex items-center gap-0.5 font-extrabold whitespace-nowrap shrink-0 text-rose-400">
                    Ver contas
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </motion.div>
              </div>
            </div>
          )}

          {/* Ledger Calendar Month Navigator */}
          <div className={`flex items-center justify-center p-3.5 rounded-2xl border ${
            theme === 'light' ? 'bg-white border-slate-205 shadow-sm text-slate-900' : 'bg-white/3 border-white/5 text-white'
          } mb-4`}>
            {/* Centered Month Navigator alignment */}
            <div className="flex items-center gap-3">
              <button
                onClick={() => handleMonthTurn(-1)}
                className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
                  theme === 'light' 
                    ? 'bg-slate-50 border-slate-200 hover:bg-slate-100/70 text-slate-800' 
                    : 'bg-slate-900 border-white/5 hover:border-white/10 text-white'
                }`}
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <h4 className={`font-display font-black text-sm uppercase tracking-widest select-none min-w-[200px] text-center ${
                theme === 'light' ? 'text-slate-800' : 'text-white'
              }`}>
                {monthsPortuguese[calendarDate.getMonth()].toUpperCase()} {calendarDate.getFullYear()}
              </h4>
              <button
                onClick={() => handleMonthTurn(1)}
                className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
                  theme === 'light' 
                    ? 'bg-slate-50 border-slate-200 hover:bg-slate-100/70 text-slate-800' 
                    : 'bg-slate-900 border-white/5 hover:border-white/10 text-white'
                }`}
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>


          {/* Animated Tab View Switch Container */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="w-full"
            >
              {activeTab !== 'dashboard' && activeTab !== 'goals' && activeTab !== 'settings' && activeTab !== 'admin' ? (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Main lists column */}
              <div className="lg:col-span-8 space-y-4">
                <main className="space-y-3.5 pt-1">
                  {/* Inline Action Bar: Title + Parcela do Mês + Novo Lançamento (never overlaps list cards) */}
                  <div className={`flex flex-wrap items-center justify-between gap-2.5 p-3 rounded-2xl border ${
                    theme === 'light'
                      ? 'bg-white border-slate-200/80 shadow-xs'
                      : 'bg-white/[0.025] border-white/10'
                  }`}>
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${
                        activeTab === 'fixos'
                          ? 'bg-indigo-500'
                          : activeTab === 'variaveis'
                            ? 'bg-amber-500'
                            : activeTab === 'parcelas'
                              ? 'bg-pink-500'
                              : 'bg-emerald-500'
                      }`} />
                      <h3 className={`font-display font-extrabold text-xs sm:text-sm uppercase tracking-wider truncate ${
                        theme === 'light' ? 'text-slate-800' : 'text-white'
                      }`}>
                        {activeTab === 'contas'
                          ? 'Todos os Lançamentos'
                          : activeTab === 'fixos'
                            ? 'Contas Fixas'
                            : activeTab === 'variaveis'
                              ? 'Gastos Variáveis'
                              : 'Compras Parceladas'}
                      </h3>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full tabular-nums shrink-0 ${
                        theme === 'light' ? 'bg-slate-100 text-slate-600' : 'bg-white/5 text-slate-400'
                      }`}>
                        {filteredDisplayTransactionsOrGroups.length}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      {activeTab === 'parcelas' && (
                        <button
                          type="button"
                          id="btn-quick-installment-trigger"
                          onClick={() => {
                            setIsQuickInstallmentOpen(true);
                            const firstParcela = activeMonthTransactions.find(t => t.type === 'parcelas');
                            if (firstParcela) {
                              setQuickInstallmentTxId(firstParcela.id);
                              setQuickInstallmentValueStr(formatCurrency(firstParcela.amount));
                            } else {
                              setQuickInstallmentTxId('');
                              setQuickInstallmentValueStr('');
                            }
                          }}
                          title="Definir Valor da Parcela do Mês"
                          className="px-3 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold text-[11px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-all shadow-sm active:scale-95 whitespace-nowrap shrink-0 border-none"
                        >
                          <span className="text-xs leading-none">💸</span>
                          <span>Parcela do Mês</span>
                        </button>
                      )}

                      <button
                        type="button"
                        id="floating-add-btn"
                        onClick={() => {
                          setEditingTransaction(null);
                          setIsAddOpen(true);
                        }}
                        title="Novo Gasto"
                        className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-[11px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-all shadow-sm shadow-indigo-600/20 active:scale-95 whitespace-nowrap shrink-0 border-none"
                      >
                        <Plus className="w-4 h-4 shrink-0 text-white" />
                        <span className="hidden sm:inline">{t('novoLancamento', 'Novo Lançamento')}</span>
                        <span className="sm:hidden">{t('novo', 'Novo')}</span>
                      </button>
                    </div>
                  </div>

                  {/* Controls Bar: Row 1 (Status + Search), Row 2 (Centered Ordenar por + Layout) */}
                  <div className={`p-3 sm:p-3.5 rounded-2xl border space-y-3 ${
                    theme === 'light' 
                      ? 'bg-slate-50/80 border-slate-200/80 shadow-xs' 
                      : 'bg-white/[0.025] border-white/10'
                  }`}>
                    {/* Row 1: Status Filter + Fast Search */}
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                      <div className={`grid grid-cols-3 sm:inline-flex p-1 rounded-xl border ${
                        theme === 'light' ? 'bg-white border-slate-200' : 'bg-slate-950/50 border-white/10'
                      }`}>
                        {([
                          { id: 'all', label: 'Todos' },
                          { id: 'pending', label: 'Pendentes' },
                          { id: 'paid', label: 'Pagos' }
                        ] as const).map((st) => {
                          const active = tabStatusFilter === st.id;
                          return (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => setTabStatusFilter(st.id)}
                              className={`px-3 py-1.5 rounded-lg text-[10.5px] font-bold transition-all cursor-pointer text-center whitespace-nowrap ${
                                active
                                  ? theme === 'light'
                                    ? 'bg-indigo-600 text-white shadow-2xs'
                                    : 'bg-indigo-500/25 text-indigo-200'
                                  : theme === 'light'
                                    ? 'text-slate-600 hover:text-slate-900'
                                    : 'text-slate-400 hover:text-white'
                              }`}
                            >
                              {st.label}
                            </button>
                          );
                        })}
                      </div>

                      <div className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border flex-1 sm:max-w-xs ${
                        theme === 'light'
                          ? 'bg-white border-slate-200 focus-within:border-indigo-400'
                          : 'bg-slate-950/50 border-white/10 focus-within:border-indigo-500'
                      }`}>
                        <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <input
                          type="text"
                          value={tabSearchQuery}
                          onChange={(e) => setTabSearchQuery(e.target.value)}
                          placeholder="Filtrar nesta aba..."
                          className={`w-full bg-transparent text-xs focus:outline-none ${
                            theme === 'light' ? 'text-slate-800 placeholder:text-slate-400' : 'text-slate-100 placeholder:text-slate-500'
                          }`}
                        />
                        {tabSearchQuery && (
                          <button
                            type="button"
                            onClick={() => setTabSearchQuery('')}
                            className="text-[10px] font-bold text-slate-400 hover:text-slate-200 cursor-pointer"
                            aria-label="Limpar filtro"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Row 2: Clean Aligned Ordenar por + Layout Switcher */}
                    <div className={`pt-2.5 border-t flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5 ${
                      theme === 'light' ? 'border-slate-200/70' : 'border-white/5'
                    }`}>
                      <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2">
                        <span className={`text-[10px] font-black uppercase tracking-wider shrink-0 ${
                          theme === 'light' ? 'text-slate-500' : 'text-slate-400'
                        }`}>
                          Ordenar por:
                        </span>
                        <div className={`grid grid-cols-4 sm:inline-flex p-1 rounded-xl border ${
                          theme === 'light' ? 'bg-white border-slate-200' : 'bg-slate-950/50 border-white/10'
                        }`}>
                          {([
                            { id: 'cadastro', label: 'Padrão' },
                            { id: 'nome', label: 'Nome' },
                            { id: 'valor', label: 'Valor' },
                            { id: 'vencimento', label: 'Dia' }
                          ] as const).map((opt) => {
                            const active = tabSortBy === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => setTabSortBy(opt.id)}
                                className={`px-2.5 py-1.5 rounded-lg text-[10.5px] font-bold transition-all cursor-pointer text-center whitespace-nowrap ${
                                  active
                                    ? theme === 'light'
                                      ? 'bg-indigo-600 text-white shadow-2xs'
                                      : 'bg-indigo-500/25 text-indigo-200'
                                    : theme === 'light'
                                      ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                                      : 'text-slate-400 hover:text-white hover:bg-white/5'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-2 flex-wrap">
                        <div className={`grid grid-cols-2 sm:inline-flex flex-1 sm:flex-initial p-1 rounded-xl border ${
                          theme === 'light' ? 'bg-white border-slate-200' : 'bg-slate-950/50 border-white/10'
                        }`}>
                          <button
                            type="button"
                            onClick={() => setTabLayout('lista')}
                            className={`px-2.5 py-1.5 rounded-lg text-[10.5px] font-bold transition-all cursor-pointer text-center whitespace-nowrap ${
                              tabLayout === 'lista'
                                ? theme === 'light'
                                  ? 'bg-indigo-600 text-white shadow-2xs'
                                  : 'bg-indigo-500/25 text-indigo-200'
                                : theme === 'light'
                                  ? 'text-slate-600 hover:text-slate-900'
                                  : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            Lista Simples
                          </button>
                          <button
                            type="button"
                            onClick={() => setTabLayout('detalhado')}
                            className={`px-2.5 py-1.5 rounded-lg text-[10.5px] font-bold transition-all cursor-pointer text-center whitespace-nowrap ${
                              tabLayout === 'detalhado'
                                ? theme === 'light'
                                  ? 'bg-indigo-600 text-white shadow-2xs'
                                  : 'bg-indigo-500/25 text-indigo-200'
                                : theme === 'light'
                                  ? 'text-slate-600 hover:text-slate-900'
                                  : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            Detalhado
                          </button>
                        </div>

                        {activeTab === 'variaveis' && (
                          <button
                            type="button"
                            onClick={() => setIsGroupVariableEnabled(!isGroupVariableEnabled)}
                            className={`px-3 py-2 rounded-xl text-[10.5px] font-bold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 border ${
                              isGroupVariableEnabled
                                ? theme === 'light'
                                  ? 'bg-amber-100 text-amber-900 border-amber-300 shadow-2xs'
                                  : 'bg-amber-500/20 text-amber-300 border-amber-500/40 shadow-2xs'
                                : theme === 'light'
                                  ? 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
                                  : 'bg-slate-950/50 hover:bg-white/8 text-slate-400 border-white/10'
                            }`}
                            title="Agrupar despesas com a mesma descrição"
                          >
                            <span>👥</span>
                            <span>{isGroupVariableEnabled ? 'Agrupado' : 'Individual'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {filteredDisplayTransactionsOrGroups.length === 0 ? (
                      <div className={`p-10 text-center border border-dashed rounded-3xl select-none space-y-3 ${
                        theme === 'light' ? 'border-slate-300 text-slate-600 bg-white' : 'border-white/10 text-slate-400 bg-white/[0.01]'
                      }`}>
                        {activeTabTransactions.length === 0 ? (
                          <>
                            <p className="text-sm font-bold">
                              {t('semLancamentos')} ({activeTab.toUpperCase()}) {t('paraOMesSelecionado')}
                            </p>
                            <p className="text-xs opacity-75 max-w-sm mx-auto">
                              Adicione seu primeiro lançamento deste mês para acompanhar vencimentos e saldo em tempo real.
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTransaction(null);
                                setIsAddOpen(true);
                              }}
                              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer transition-colors"
                            >
                              <Plus className="w-4 h-4" />
                              Novo Lançamento
                            </button>
                          </>
                        ) : (
                          <>
                            <p className="text-sm font-bold">Nenhum lançamento corresponde ao filtro aplicado.</p>
                            <button
                              type="button"
                              onClick={() => {
                                setTabStatusFilter('all');
                                setTabSearchQuery('');
                              }}
                              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                                theme === 'light'
                                  ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
                                  : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-200'
                              }`}
                            >
                              Limpar filtros
                            </button>
                          </>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {filteredDisplayTransactionsOrGroups.map((item) => {
                          if (item.isGroup) {
                            const remDue = item.amount - (item.paid_amount || 0);
                            const isPaid = remDue <= 0.009;
                            const isPartial = (item.paid_amount || 0) > 0 && !isPaid;
                            const categoryObj = activeMonthCategoryList.find(c => c.value === item.tx.cat) || { icon: '📦', label: item.tx.cat || 'Outros' };

                            if (tabLayout === 'lista') {
                              return (
                                <motion.div
                                  key={item.key}
                                  initial={{ opacity: 0, y: 18 }}
                                  whileInView={{ opacity: 1, y: 0 }}
                                  viewport={{ once: true, margin: '-10px' }}
                                  transition={{ duration: 0.3 }}
                                  onClick={() => setSelectedGroupedExpenseName(item.name)}
                                  className={`p-3 rounded-2xl border flex flex-col gap-2 transition-all cursor-pointer group ${
                                    theme === 'light' 
                                      ? 'bg-amber-50/40 border-amber-200/90 hover:border-amber-400 hover:shadow-xs' 
                                      : 'bg-amber-500/5 border border-amber-500/20 hover:border-amber-500/40'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-3 w-full animate-fadeIn">
                                    <div className="flex items-center gap-3 min-w-0">
                                      <div className={`w-8 h-8 rounded-lg border flex items-center justify-center text-base shadow-sm shrink-0 ${
                                        theme === 'light' ? 'bg-amber-100 border-amber-200 text-amber-800' : 'bg-amber-500/20 border border-amber-500/30 text-amber-300'
                                      }`}>
                                        👥
                                      </div>
                                      <div className="min-w-0">
                                        <h4 className={`font-display font-bold text-[13.5px] truncate flex items-center gap-1.5 leading-none ${
                                          theme === 'light' ? 'text-slate-800 group-hover:text-amber-800' : 'text-white group-hover:text-amber-300'
                                        }`}>
                                          {item.name} {isPaid && <span className="text-emerald-450 font-sans font-black">✓</span>}
                                          <span className="text-[8.5px] shrink-0 font-extrabold uppercase px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/30">
                                            {item.count} Lançamentos
                                          </span>
                                        </h4>
                                        <p className="text-[10px] text-slate-550/90 font-medium truncate mt-0.5 flex flex-wrap items-center gap-1">
                                          <span className="tabular-nums">{categoryObj.label} • {displayCurrency(item.amount)} acumulado</span>
                                          <span className="text-amber-600 dark:text-amber-400 font-bold ml-1">Toque p/ ver por data ➔</span>
                                        </p>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0">
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setSelectedGroupedExpenseName(item.name);
                                        }}
                                        className="px-2.5 py-1 rounded-md text-[9.5px] font-black tracking-wider uppercase cursor-pointer transition-all bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500/25"
                                      >
                                        VER LISTA ({item.count})
                                      </button>
                                    </div>
                                  </div>

                                  {/* Legend underneath grouped card */}
                                  <div className={`pt-1.5 border-t border-dashed ${
                                    theme === 'light' ? 'border-amber-200/60' : 'border-white/5'
                                  } flex items-center justify-between gap-1.5 text-[9.5px]`}>
                                    <div className="flex items-center gap-1">
                                      <span className="text-[10px]">{isPaid ? '🟢' : isPartial ? '🟡' : '⚪'}</span>
                                      <span className={`font-extrabold uppercase tracking-wider tabular-nums ${
                                        isPaid 
                                          ? theme === 'light' ? 'text-emerald-700/90' : 'text-emerald-400'
                                          : isPartial 
                                            ? theme === 'light' ? 'text-amber-600/90' : 'text-amber-500'
                                            : theme === 'light' ? 'text-slate-600' : 'text-slate-400'
                                      }`}>
                                        {isPaid 
                                          ? 'Todos quitados' 
                                          : isPartial 
                                            ? `Parcial: ${displayCurrency(item.paid_amount)} pago de ${displayCurrency(item.amount)}` 
                                            : `${item.count} gastos agrupados com mesma descrição`
                                        }
                                      </span>
                                    </div>
                                    <span className="text-amber-600 dark:text-amber-400 font-bold">
                                      Ver detalhes ➔
                                    </span>
                                  </div>
                                </motion.div>
                              );
                            }

                            // DETALHADO Group Card
                            return (
                              <motion.div
                                key={item.key}
                                initial={{ opacity: 0, y: 18 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true, margin: '-10px' }}
                                transition={{ duration: 0.3 }}
                                onClick={() => setSelectedGroupedExpenseName(item.name)}
                                className={`p-4 rounded-3xl border flex flex-col gap-3.5 transition-all cursor-pointer group ${
                                  theme === 'light' 
                                    ? 'bg-amber-50/40 border-amber-200/90 hover:border-amber-400 hover:shadow-md' 
                                    : 'bg-amber-500/5 border border-amber-500/20 hover:border-amber-500/40'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-4 w-full">
                                  <div className="flex items-center gap-3.5 min-w-0">
                                    <div className={`w-10 h-10 rounded-xl border flex items-center justify-center text-lg shadow-sm shrink-0 ${
                                      theme === 'light' ? 'bg-amber-100 border-amber-200 text-amber-800' : 'bg-amber-500/20 border border-amber-500/30 text-amber-300'
                                    }`}>
                                      👥
                                    </div>
                                    <div className="min-w-0">
                                      <h4 className={`font-display font-bold text-[14.5px] truncate flex items-center gap-1.5 leading-tight ${
                                        theme === 'light' ? 'text-slate-800 group-hover:text-amber-800' : 'text-white group-hover:text-amber-300'
                                      }`}>
                                        {item.name} {isPaid && <span className="text-emerald-450 font-sans">✓</span>}
                                        <span className="text-[9.5px] shrink-0 font-extrabold uppercase px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                                          👥 {item.count} Lançamentos Agrupados
                                        </span>
                                      </h4>
                                      <p className="text-[11.5px] text-slate-500 mt-1 uppercase font-semibold tracking-wider flex flex-wrap items-center gap-1.5">
                                        <span>{categoryObj.icon} {categoryObj.label}</span>
                                        <span>•</span>
                                        <span className="text-amber-600 dark:text-amber-400 font-bold">Clique para ver lista organizada por data</span>
                                      </p>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-3">
                                    <div className="text-right">
                                      <span className={`font-mono tabular-nums text-[15px] font-black shrink-0 block leading-tight ${
                                        theme === 'light' ? 'text-slate-900' : 'text-white'
                                      }`}>
                                        {displayCurrency(item.amount)}
                                      </span>
                                      <span className="text-[9px] text-amber-500 font-extrabold uppercase tracking-wider block mt-0.5">
                                        Soma do Grupo
                                      </span>
                                    </div>

                                    <div className="flex gap-1.5">
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setSelectedGroupedExpenseName(item.name);
                                        }}
                                        className="px-3 py-1.5 rounded-lg text-[10px] font-bold tracking-wider uppercase cursor-pointer transition-all bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500/25"
                                      >
                                        VER LISTA ({item.count})
                                      </button>
                                    </div>
                                  </div>
                                </div>

                                <div className={`pt-2 border-t border-dashed ${
                                  theme === 'light' ? 'border-amber-200/60' : 'border-white/5'
                                } flex flex-wrap items-center justify-between gap-2`}>
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-xs shrink-0">{isPaid ? '🟢' : isPartial ? '🟡' : '⚪'}</span>
                                    <span className={`text-[10.5px] font-bold uppercase tracking-wider tabular-nums ${
                                      isPaid 
                                        ? theme === 'light' ? 'text-emerald-700/95' : 'text-emerald-400'
                                        : isPartial 
                                          ? theme === 'light' ? 'text-amber-600/95' : 'text-amber-500/90'
                                          : theme === 'light' ? 'text-slate-600' : 'text-slate-400'
                                    }`}>
                                      {isPaid 
                                        ? 'Todos os lançamentos quitados' 
                                        : isPartial 
                                          ? `Parcialmente pago: ${displayCurrency(item.paid_amount)} de ${displayCurrency(item.amount)}` 
                                          : 'Lançamentos aguardando quitação'
                                      }
                                    </span>
                                  </div>
                                  <div className="text-[10px] font-black text-amber-600 dark:text-amber-400 uppercase tracking-wider flex items-center gap-1">
                                    <span>Ver histórico detalhado ({item.count})</span>
                                    <ArrowRight className="w-3 h-3" />
                                  </div>
                                </div>
                              </motion.div>
                            );
                          }

                          const tx = item.tx;
                          const categoryObj = activeMonthCategoryList.find(c => c.value === tx.cat) || { icon: '📦', label: tx.cat || 'Outros' };
                          const remDue = tx.amount - (tx.paid_amount || 0);
                          const isPaid = remDue <= 0.009;
                          const isRecentlyLaunched = recentlyLaunchedTxId === tx.id || recentlyLaunchedTxId === tx.masterId;

                          if (tabLayout === 'lista') {
                            return (
                              <motion.div
                                key={tx.id}
                                initial={{ opacity: 0, y: 18 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true, margin: '-10px' }}
                                transition={{ duration: 0.3 }}
                                onClick={() => handleOpenDetail(tx)}
                                className={`p-3 rounded-2xl border flex flex-col gap-2 transition-all cursor-pointer group ${
                                  isRecentlyLaunched
                                    ? theme === 'light'
                                      ? 'bg-emerald-50/70 border-emerald-400 ring-2 ring-emerald-500/25 shadow-md shadow-emerald-500/10'
                                      : 'bg-emerald-500/10 border-emerald-500/50 ring-2 ring-emerald-500/25 shadow-md shadow-emerald-500/10'
                                    : theme === 'light' 
                                      ? 'bg-white border-slate-200/80 hover:border-indigo-300 hover:shadow-xs' 
                                      : 'bg-white/2 border border-white/5 hover:border-indigo-500/30'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2.5 w-full animate-fadeIn">
                                  <div className="flex items-center gap-2.5 flex-1 min-w-0">
                                    <div className={`w-8 h-8 rounded-lg border flex items-center justify-center text-base shadow-sm shrink-0 ${
                                      theme === 'light' ? 'bg-slate-50 border-slate-100' : 'bg-slate-900 border border-white/5'
                                    }`}>
                                      {categoryObj.icon}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center gap-1.5 min-w-0">
                                        <h4 className={`font-display font-bold text-[13.5px] truncate leading-tight transition-colors ${
                                          theme === 'light' ? 'text-slate-800 group-hover:text-indigo-700' : 'text-white group-hover:text-indigo-300'
                                        }`}>
                                          {tx.name}
                                        </h4>
                                        {isRecentlyLaunched && (
                                          <span className="text-[8px] shrink-0 font-black uppercase px-1.5 py-0.5 rounded-full bg-emerald-500 text-white animate-pulse">
                                            Recente
                                          </span>
                                        )}
                                        {isPaid && <span className="text-emerald-450 font-sans font-black text-xs shrink-0">✓</span>}
                                        {tx.type === 'fixos' && (
                                          <span className="text-[8.5px] shrink-0 font-extrabold uppercase px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/10">Fixo</span>
                                        )}
                                        {tx.type === 'variaveis' && (
                                          <span className="text-[8.5px] shrink-0 font-extrabold uppercase px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-500 border border-amber-500/10">Variável</span>
                                        )}
                                        {tx.type === 'parcelas' && (
                                          <span className="text-[8.5px] shrink-0 font-extrabold uppercase px-1.5 py-0.5 rounded bg-pink-500/10 text-pink-500 border border-pink-500/10">
                                            Parcela {getInstallmentIndex(tx, currentMonthKey) || 'Ativa'}
                                          </span>
                                        )}
                                      </div>
                                      <p className="text-[10px] text-slate-550/90 font-medium truncate mt-0.5 flex flex-wrap items-center gap-1">
                                        <span className="tabular-nums font-semibold">{displayCurrency(tx.amount)}</span>
                                        <span>• {categoryObj.label}</span>
                                        {tx.establishment && (
                                          <span className="text-indigo-400 font-bold ml-1">🏢 {tx.establishment}</span>
                                        )}
                                      </p>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleOpenPay(tx.id);
                                      }}
                                      title={isPaid ? 'Pago — clique para ajustar ou estornar' : 'Clique para marcar como pago'}
                                      aria-label={isPaid ? 'Pago — clique para ajustar ou estornar' : 'Marcar como pago'}
                                      className={`h-8 px-2 sm:px-2.5 rounded-xl flex items-center justify-center gap-1 cursor-pointer transition-all border shrink-0 active:scale-95 ${
                                        isPaid
                                          ? theme === 'light'
                                            ? 'bg-emerald-500 text-white border-emerald-600 shadow-xs hover:bg-emerald-600'
                                            : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/35 hover:bg-emerald-500/30'
                                          : theme === 'light'
                                            ? 'bg-emerald-50/80 hover:bg-emerald-100 text-emerald-700 border-emerald-200/90'
                                            : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border-emerald-500/25'
                                      }`}
                                    >
                                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                                      <span className="hidden sm:inline text-[9.5px] font-black uppercase tracking-wider whitespace-nowrap">
                                        {isPaid ? 'Pago' : 'Pagar'}
                                      </span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleDeleteTransaction(tx.id);
                                      }}
                                      className="w-8 h-8 rounded-xl bg-rose-500/5 hover:bg-rose-500/15 border border-rose-500/10 text-rose-400 flex items-center justify-center cursor-pointer transition-colors text-[10px] shrink-0"
                                      title="Deletar lançamento"
                                      aria-label="Deletar lançamento"
                                    >
                                      ✕
                                    </button>
                                  </div>
                                </div>

                                {/* Legend underneath paid accounts */}
                                <div className={`pt-1.5 border-t border-dashed ${
                                  theme === 'light' ? 'border-slate-100' : 'border-white/5'
                                } flex items-center justify-between gap-1.5`}>
                                  <div className="flex items-center gap-1 min-w-0">
                                    <span className="text-[10px] shrink-0">{isPaid ? '🟢' : '🟡'}</span>
                                    <span className={`text-[9.5px] font-extrabold uppercase tracking-wider truncate ${
                                      isPaid 
                                        ? theme === 'light' ? 'text-emerald-700/90' : 'text-emerald-400'
                                        : theme === 'light' ? 'text-amber-600/90' : 'text-amber-500'
                                    }`}>
                                      {isPaid 
                                        ? tx.paid_at ? `Pago no dia ${tx.paid_at}` : 'Pago (Liquidado)'
                                        : `${tx.type === 'fixos' ? 'Venc.' : 'Dia'} ${formatDisplayDueDate(tx.due)}`
                                      }
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-2 shrink-0">
                                    {tx.paid_amount > 0 && !isPaid && (
                                      <span className="text-[9.5px] font-black uppercase text-amber-500 tabular-nums">
                                        Parcial: {displayCurrency(tx.paid_amount)}
                                      </span>
                                    )}
                                    <span className="text-[9.5px] font-bold text-indigo-400/90 group-hover:underline">
                                      Detalhes ➔
                                    </span>
                                  </div>
                                </div>
                              </motion.div>
                            );
                          }

                          // DETALHADO (Detailed style)
                          return (
                            <motion.div
                              key={tx.id}
                              initial={{ opacity: 0, y: 12 }}
                              whileInView={{ opacity: 1, y: 0 }}
                              viewport={{ once: true, margin: '-10px' }}
                              transition={{ duration: 0.18 }}
                              className={`p-4 rounded-3xl border flex flex-col gap-3.5 transition-all ${
                                isRecentlyLaunched
                                  ? theme === 'light'
                                    ? 'bg-emerald-50/60 border-emerald-400 ring-2 ring-emerald-500/25 shadow-md shadow-emerald-500/10'
                                    : 'bg-emerald-500/10 border-emerald-500/50 ring-2 ring-emerald-500/25 shadow-md shadow-emerald-500/10'
                                  : theme === 'light' 
                                    ? 'bg-white border-slate-200/80 hover:border-indigo-100 hover:shadow-sm' 
                                    : 'bg-white/2 border border-white/5 hover:border-white/10'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2.5 sm:gap-4 w-full">
                                <div className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer" onClick={() => handleOpenDetail(tx)}>
                                  <div className={`w-10 h-10 rounded-xl border flex items-center justify-center text-lg shadow-sm shrink-0 ${
                                    theme === 'light' ? 'bg-slate-50 border-slate-100' : 'bg-slate-900 border border-white/5'
                                  }`}>
                                    {categoryObj.icon}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <h4 className={`font-display font-bold text-[14.5px] line-clamp-2 sm:truncate leading-tight ${
                                        theme === 'light' ? 'text-slate-800' : 'text-white'
                                      }`}>
                                        {tx.name}
                                      </h4>
                                      {isRecentlyLaunched && (
                                        <span className="text-[8.5px] shrink-0 font-black uppercase px-2 py-0.5 rounded-full bg-emerald-500 text-white animate-pulse">
                                          Recente
                                        </span>
                                      )}
                                      {isPaid && <span className="text-emerald-450 font-sans text-xs font-black shrink-0">✓</span>}
                                      {tx.type === 'fixos' && (
                                        <span className="text-[9.5px] shrink-0 font-extrabold uppercase px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">Fixo</span>
                                      )}
                                      {tx.type === 'variaveis' && (
                                        <span className="text-[9.5px] shrink-0 font-extrabold uppercase px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-500 border border-amber-500/20">Variável</span>
                                      )}
                                      {tx.type === 'parcelas' && (
                                        <span className="text-[9.5px] shrink-0 font-extrabold uppercase px-1.5 py-0.5 rounded bg-pink-500/10 text-pink-500 border border-pink-500/20">
                                          Parcela {getInstallmentIndex(tx, currentMonthKey) || 'Ativa'}
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[11px] sm:text-[11.5px] text-slate-500 mt-1 uppercase font-semibold tracking-wider flex flex-wrap items-center gap-1 tabular-nums">
                                      <span>{formatDisplayDueDate(tx.due)} • {categoryObj.label}</span>
                                      {tx.establishment && (
                                        <span className="text-indigo-400 font-bold ml-1">🏢 {tx.establishment}</span>
                                      )}
                                      {tx.paid_amount > 0 && !isPaid && ` • Parcial: ${displayCurrency(tx.paid_amount)}`}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                                  <span className={`font-mono tabular-nums text-[13.5px] sm:text-[14.5px] font-black shrink-0 ${
                                    theme === 'light' ? 'text-slate-900' : 'text-white'
                                  }`}>
                                    {displayCurrency(tx.amount)}
                                  </span>
                                  
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => handleOpenPay(tx.id)}
                                      title={isPaid ? 'Pago — clique para ajustar ou estornar' : 'Clique para marcar como pago'}
                                      aria-label={isPaid ? 'Pago — clique para ajustar ou estornar' : 'Marcar como pago'}
                                      className={`h-8 px-2 sm:px-2.5 rounded-xl flex items-center justify-center gap-1 cursor-pointer transition-all border shrink-0 active:scale-95 ${
                                        isPaid
                                          ? theme === 'light'
                                            ? 'bg-emerald-500 text-white border-emerald-600 shadow-xs hover:bg-emerald-600'
                                            : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/35 hover:bg-emerald-500/30'
                                          : theme === 'light'
                                            ? 'bg-emerald-50/80 hover:bg-emerald-100 text-emerald-700 border-emerald-200/90'
                                            : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border-emerald-500/25'
                                      }`}
                                    >
                                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                                      <span className="hidden sm:inline text-[9.5px] font-black uppercase tracking-wider whitespace-nowrap">
                                        {isPaid ? 'Pago' : 'Pagar'}
                                      </span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => handleDeleteTransaction(tx.id)}
                                      className="w-8 h-8 rounded-xl bg-rose-500/5 hover:bg-rose-500/15 border border-rose-500/10 text-rose-400 flex items-center justify-center cursor-pointer transition-colors shrink-0"
                                      title="Deletar lançamento"
                                      aria-label="Deletar lançamento"
                                    >
                                      ✕
                                    </button>
                                  </div>
                                </div>
                              </div>

                              {/* Detailed payment status legend */}
                              <div className={`pt-2 border-t border-dashed ${
                                theme === 'light' ? 'border-slate-150' : 'border-white/5'
                              } flex flex-wrap items-center justify-between gap-2`}>
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs shrink-0">{isPaid ? '🟢' : '🟡'}</span>
                                  <span className={`text-[10.5px] font-bold uppercase tracking-wider ${
                                    isPaid 
                                      ? theme === 'light' ? 'text-emerald-700/95' : 'text-emerald-400'
                                      : theme === 'light' ? 'text-amber-600/95' : 'text-amber-500/90'
                                  }`}>
                                    {isPaid 
                                      ? tx.paid_at ? `Pago no dia ${tx.paid_at}` : 'Pago (Liquidado)'
                                      : `Aguardando Pagamento • ${tx.type === 'fixos' ? 'Vencimento' : 'Data'}: ${formatDisplayDueDate(tx.due)}`
                                    }
                                  </span>
                                </div>
                                {tx.paid_amount > 0 && !isPaid && (
                                  <span className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded uppercase tabular-nums ${
                                    theme === 'light' ? 'bg-amber-100 text-amber-800' : 'bg-amber-500/10 text-amber-400 border border-amber-500/10'
                                  }`}>
                                    Pago Parcial: {displayCurrency(tx.paid_amount)}
                                  </span>
                                )}
                              </div>

                              {/* Interactive installment planner p/ user escolher valor no mês */}
                              {tx.type === 'parcelas' && (() => {
                                // Calculate dynamic remaining debt
                                const masterId = tx.masterId || tx.id;
                                const masterTx = transactions.find(t => t.id === masterId) || tx;
                                const totalOriginalBase = masterTx.total_parcelado || masterTx.amount || 0;
                                const totalExtraGasto = masterTx.extra_gasto || 0;
                                const totalOriginal = totalOriginalBase + totalExtraGasto;
                                
                                // Sum all payments in type 'parcelas' that belong to this system
                                const totalPaidAcrossMonths = transactions
                                  .filter(t => t.type === 'parcelas' && (t.id === masterId || t.masterId === masterId))
                                  .reduce((sum, t) => sum + (t.paid_amount || 0), 0);
                                  
                                const totalDevedorRestante = Math.max(0, totalOriginal - totalPaidAcrossMonths);

                                const startMonthKey = masterTx.monthKey || (masterTx.createdAt ? masterTx.createdAt.substring(0, 7) : currentMonthKey);
                                const monthsDiff = getMonthsDiff(startMonthKey, currentMonthKey);

                                const handleLancarPagamento = async () => {
                                  const currentValStr = installmentInputs[tx.id] !== undefined
                                    ? installmentInputs[tx.id]
                                    : "R$ 0,00";
                                  const newVal = handleParseMoney(currentValStr);
                                  if (newVal <= 0) return;

                                  const idxStr = getInstallmentIndex(tx, currentMonthKey) || '';

                                  const executePayment = async () => {
                                    const finishedPaying = newVal > 0;
                                    const updatedTx = { 
                                      ...tx, 
                                      amount: newVal,
                                      paid_amount: newVal, 
                                      paid_at: finishedPaying ? new Date().toLocaleDateString('pt-BR') + ' às ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '',
                                      updatedAt: new Date().toISOString() 
                                    };
                                    const path = `transactions/${tx.id}`;
                                    try {
                                      await setDoc(doc(db, 'transactions', tx.id), updatedTx);
                                      setInstallmentInputs(prev => ({ ...prev, [tx.id]: "R$ 0,00" }));
                                      
                                      // Check if this was the last remaining installment of the plan!
                                      const finalRemaining = totalDevedorRestante - newVal;
                                      const isLastIdx = idxStr ? (idxStr.split('/')[0] === idxStr.split('/')[1] || idxStr.split('/')[0] === String(tx.installmentsCount)) : false;
                                      
                                      if (isLastIdx || finalRemaining <= 0.05) {
                                        setCelebratedTx({ name: tx.name, amount: totalOriginalBase });
                                        setShowCelebrationModal(true);
                                      } else {
                                        triggerLaunchNotice({
                                          txId: tx.id,
                                          kind: 'installment',
                                          badge: 'Parcela Lançada',
                                          title: tx.name,
                                          subtitle: idxStr ? `Parcela ${idxStr} lançada como paga` : 'Pagamento da parcela lançado',
                                          amount: newVal
                                        });
                                      }
                                    } catch (err) {
                                      handleFirestoreError(err, OperationType.UPDATE, path);
                                    }
                                    setConfirmModal(prev => ({ ...prev, isOpen: false }));
                                  };

                                  setConfirmModal({
                                    isOpen: true,
                                    title: '❓ Confirmar Parcela',
                                    message: `Este valor de ${formatCurrency(newVal)} é referente ao pagamento de uma das parcelas do parcelamento "${tx.name}" (${idxStr ? `Parcela ${idxStr}` : 'parcela'})? Ao confirmar, daremos baixa nesta parcela.`,
                                    confirmText: 'Sim, dar baixa na parcela',
                                    cancelText: 'Cancelar',
                                    classNameConfirm: 'bg-emerald-600 hover:bg-emerald-700 text-white',
                                    onConfirm: executePayment
                                  });
                                };

                                const handleManterMostrando = async () => {
                                  const path = `transactions/${masterId}`;
                                  try {
                                    const docRef = doc(db, 'transactions', masterId);
                                    await updateDoc(docRef, {
                                      keep_showing: true,
                                      updatedAt: new Date().toISOString()
                                    });
                                    triggerToast(`Gasto "${tx.name}" mantido ativo com sucesso e sem avisos!`, 'success');
                                  } catch (err) {
                                    handleFirestoreError(err, OperationType.UPDATE, path);
                                  }
                                };

                                const handleQuitarTudo = () => {
                                  const newVal = totalDevedorRestante;
                                  if (newVal <= 0) return;

                                  const executePayment = async () => {
                                    const updatedTx = { 
                                      ...tx, 
                                      amount: newVal,
                                      paid_amount: newVal, 
                                      paid_at: new Date().toLocaleDateString('pt-BR') + ' às ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
                                      updatedAt: new Date().toISOString() 
                                    };
                                    const path = `transactions/${tx.id}`;
                                    try {
                                      await setDoc(doc(db, 'transactions', tx.id), updatedTx);
                                      triggerToast(`Quitação efetuada! Pagamento de ${formatCurrency(newVal)} lançado com sucesso.`, 'success');
                                      
                                      setCelebratedTx({ name: tx.name, amount: totalOriginalBase });
                                      setShowCelebrationModal(true);
                                    } catch (err) {
                                      handleFirestoreError(err, OperationType.UPDATE, path);
                                    }
                                    setConfirmModal(prev => ({ ...prev, isOpen: false }));
                                  };

                                  setConfirmModal({
                                    isOpen: true,
                                    title: '💰 Quitar Lançamento',
                                    message: `Você deseja pagar todo o saldo devedor restante de ${formatCurrency(newVal)} para o parcelamento "${tx.name}"? Isso liquidará totalmente a dívida.`,
                                    confirmText: 'Sim, quitar valor total',
                                    cancelText: 'Cancelar',
                                    classNameConfirm: 'bg-emerald-600 hover:bg-emerald-700 text-white',
                                    onConfirm: executePayment
                                  });
                                };

                                const handleTriggerAddExtraGasto = () => {
                                  const valStr = extraGastoInputs[masterId];
                                  if (!valStr || valStr === 'R$ 0,00') return;
                                  const valueToAdd = handleParseMoney(valStr);
                                  if (valueToAdd <= 0) return;

                                  const currMonthKey = tx.monthKey || currentMonthKey;
                                  const nextMonthKey = addMonthsToKey(currMonthKey, 1);

                                  const getInstallmentAmountForMonthKey = (mKey: string): number => {
                                    const foundTx = transactions.find(t => 
                                      (t.masterId === masterId || t.id === masterId) && 
                                      t.monthKey === mKey &&
                                      !t.is_skipped
                                    );
                                    if (foundTx && typeof foundTx.amount === 'number' && foundTx.amount > 0) {
                                      return foundTx.amount;
                                    }

                                    const totalOriginalBase = masterTx.total_parcelado || masterTx.amount || 0;
                                    const history = masterTx.extra_gastos_history || [];
                                    const unassignedExtraGasto = history.length > 0 
                                      ? history.filter(h => !h.assignedMonthKey).reduce((sum, h) => sum + (h.amount || 0), 0)
                                      : (masterTx.extra_gasto || 0);
                                      
                                    const monthAssignedExtraGasto = history
                                      .filter(h => h.assignedMonthKey === mKey)
                                      .reduce((sum, h) => sum + (h.amount || 0), 0);

                                    let count = masterTx.installmentsCount || 1;
                                    if (!masterTx.installmentsCount) {
                                      const startMonthKey = masterTx.monthKey || (masterTx.createdAt ? masterTx.createdAt.substring(0, 7) : currentMonthKey);
                                      const standardEndMonthKey = masterTx.target_payoff_month || (masterTx.target_payoff_date ? masterTx.target_payoff_date.substring(0, 7) : currentMonthKey);
                                      count = Math.max(1, getMonthsDiff(startMonthKey, standardEndMonthKey) + 1);
                                    }

                                    const baseInstallment = (masterTx.amount && masterTx.amount > 0 && masterTx.amount !== (masterTx.total_parcelado || 0))
                                      ? masterTx.amount
                                      : (totalOriginalBase / count);

                                    return baseInstallment + (unassignedExtraGasto / count) + monthAssignedExtraGasto;
                                  };

                                  const currentMonthBaseAmount = getInstallmentAmountForMonthKey(currMonthKey);
                                  const nextMonthBaseAmount = getInstallmentAmountForMonthKey(nextMonthKey);

                                  const currentMonthNewAmount = currentMonthBaseAmount + valueToAdd;
                                  const nextMonthNewAmount = nextMonthBaseAmount + valueToAdd;

                                  const executeAddExtraGasto = async (mode: 'current' | 'next' | 'debt_only') => {
                                    const path = `transactions/${masterId}`;
                                    try {
                                      const docRef = doc(db, 'transactions', masterId);
                                      
                                      const assignedKey = mode === 'current' 
                                        ? currMonthKey 
                                        : mode === 'next' 
                                          ? nextMonthKey 
                                          : undefined;

                                      const newHistoryItem: ExtraGastoHistoryItem = {
                                        id: `eg-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
                                        amount: valueToAdd,
                                        createdAt: new Date().toISOString(),
                                        ...(assignedKey ? { assignedMonthKey: assignedKey } : {})
                                      };

                                      const updatedHistory = [
                                        ...(masterTx.extra_gastos_history || []),
                                        newHistoryItem
                                      ];

                                      // 1. Atualiza o saldo devedor e histórico no masterTx
                                      await updateDoc(docRef, {
                                        extra_gasto: totalExtraGasto + valueToAdd,
                                        extra_gastos_history: updatedHistory,
                                        updatedAt: new Date().toISOString()
                                      });

                                      // 2. Se o usuário escolheu somar na parcela do mês atual
                                      if (mode === 'current') {
                                        const existingCurrTx = transactions.find(t => 
                                          (t.masterId === masterId || t.id === masterId) && 
                                          t.monthKey === currMonthKey && 
                                          !t.is_skipped
                                        );
                                        const targetDocId = existingCurrTx ? existingCurrTx.id : (tx.id.startsWith('v_') ? tx.id : `v_${masterId}_${currMonthKey}`);

                                        await setDoc(doc(db, 'transactions', targetDocId), {
                                          userId: masterTx.userId || user?.uid,
                                          name: masterTx.name,
                                          amount: currentMonthNewAmount,
                                          type: masterTx.type,
                                          cat: masterTx.cat,
                                          due: adjustDueToMonthKey(masterTx.due, currMonthKey),
                                          paid_amount: existingCurrTx?.paid_amount || tx.paid_amount || 0,
                                          paid_at: existingCurrTx?.paid_at || tx.paid_at || '',
                                          masterId: masterId,
                                          monthKey: currMonthKey,
                                          total_parcelado: masterTx.total_parcelado,
                                          establishment: masterTx.establishment,
                                          installmentsCount: masterTx.installmentsCount,
                                          updatedAt: new Date().toISOString()
                                        }, { merge: true });

                                        triggerLaunchNotice({
                                          txId: targetDocId,
                                          kind: 'extra',
                                          badge: 'Gasto Somado',
                                          title: masterTx.name,
                                          subtitle: `Somado à parcela deste mês (Nova parcela: ${formatCurrency(currentMonthNewAmount)})`,
                                          amount: valueToAdd
                                        });
                                      } 
                                      // 3. Se o usuário escolheu somar na parcela do mês seguinte
                                      else if (mode === 'next') {
                                        const existingNextTx = transactions.find(t => 
                                          (t.masterId === masterId || t.id === masterId) && 
                                          t.monthKey === nextMonthKey && 
                                          !t.is_skipped
                                        );
                                        const targetDocId = existingNextTx ? existingNextTx.id : `v_${masterId}_${nextMonthKey}`;

                                        await setDoc(doc(db, 'transactions', targetDocId), {
                                          userId: masterTx.userId || user?.uid,
                                          name: masterTx.name,
                                          amount: nextMonthNewAmount,
                                          type: masterTx.type,
                                          cat: masterTx.cat,
                                          due: adjustDueToMonthKey(masterTx.due, nextMonthKey),
                                          paid_amount: existingNextTx?.paid_amount || 0,
                                          paid_at: existingNextTx?.paid_at || '',
                                          masterId: masterId,
                                          monthKey: nextMonthKey,
                                          total_parcelado: masterTx.total_parcelado,
                                          establishment: masterTx.establishment,
                                          installmentsCount: masterTx.installmentsCount,
                                          createdAt: new Date().toISOString(),
                                          updatedAt: new Date().toISOString()
                                        }, { merge: true });

                                        triggerLaunchNotice({
                                          txId: tx.id,
                                          kind: 'extra',
                                          badge: 'Gasto Somado',
                                          title: masterTx.name,
                                          subtitle: `Somado à parcela do próximo mês (${formatCurrency(nextMonthNewAmount)})`,
                                          amount: valueToAdd
                                        });
                                      } 
                                      // 4. Se escolheu apenas somar no saldo devedor
                                      else {
                                        triggerLaunchNotice({
                                          txId: tx.id,
                                          kind: 'extra',
                                          badge: 'Saldo Atualizado',
                                          title: masterTx.name,
                                          subtitle: 'Gasto extra somado ao saldo devedor total',
                                          amount: valueToAdd
                                        });
                                      }

                                      setExtraGastoInputs(prev => ({ ...prev, [masterId]: '' }));
                                    } catch (err) {
                                      handleFirestoreError(err, OperationType.UPDATE, path);
                                    }
                                    setConfirmModal(prev => ({ ...prev, isOpen: false }));
                                  };

                                  setConfirmModal({
                                    isOpen: true,
                                    title: '➕ Adicionar Novo Gasto ao Parcelamento',
                                    message: `Você está adicionando um novo gasto de ${formatCurrency(valueToAdd)} ao parcelamento "${tx.name}". Como deseja aplicar este valor?`,
                                    showThreeButtons: true,
                                    confirmText: `⚡ SIM, SOMAR NA PARCELA DO MÊS (${formatCurrency(currentMonthBaseAmount)} ➔ ${formatCurrency(currentMonthNewAmount)})`,
                                    classNameConfirm: 'bg-indigo-600 hover:bg-indigo-700 text-white font-bold',
                                    onConfirm: () => executeAddExtraGasto('current'),
                                    confirmText2: `📅 SIM, SOMAR NA PARCELA DO MÊS SEGUINTE (${formatCurrency(nextMonthBaseAmount)} ➔ ${formatCurrency(nextMonthNewAmount)})`,
                                    classNameConfirm2: 'bg-emerald-600 hover:bg-emerald-700 text-white font-bold',
                                    onConfirm2: () => executeAddExtraGasto('next'),
                                    confirmText3: '💳 NÃO, SOMAR APENAS NO SALDO DEVEDOR',
                                    classNameConfirm3: 'bg-amber-600 hover:bg-amber-700 text-white font-bold',
                                    onConfirm3: () => executeAddExtraGasto('debt_only'),
                                    cancelText: 'Cancelar'
                                  });
                                };
                                
                                const standardEndMonthKey = masterTx.installmentsCount 
                                  ? addMonthsToKey(startMonthKey, masterTx.installmentsCount - 1)
                                  : (masterTx.target_payoff_month || (masterTx.target_payoff_date ? masterTx.target_payoff_date.substring(0, 7) : currentMonthKey));
                                
                                const extendedEndMonthKey = addMonthsToKey(standardEndMonthKey, masterTx.extension_months || 0);
                                const isDeadlineEnded = currentMonthKey > extendedEndMonthKey;

                                return (
                                  <div className={`pt-3.5 border-t border-dashed ${theme === 'light' ? 'border-slate-150' : 'border-white/5'} flex flex-col gap-4 mt-1.5 p-4 rounded-2xl ${
                                    theme === 'light' ? 'bg-indigo-50/20 border border-slate-200' : 'bg-indigo-950/10 border border-white/5'
                                  }`}>
                                    {/* Warn end of installment count or payoff target period */}
                                    {isDeadlineEnded && totalDevedorRestante > 0.05 && !masterTx.keep_showing && (
                                      <div className={`p-4 rounded-2xl border ${
                                        theme === 'light' 
                                          ? 'bg-amber-50 border-amber-200 text-amber-900 shadow-md shadow-amber-100/30' 
                                          : 'bg-amber-500/10 border border-amber-500/20 text-amber-300'
                                      } flex flex-col gap-3.5 ml-0`}>
                                        <div className="flex items-start gap-2.5">
                                          <span className="text-base shrink-0">⚠️</span>
                                          <div className="space-y-1">
                                            <h5 className="font-display font-extrabold text-xs uppercase tracking-wider">
                                              Prazo de planejamento encerrado!
                                            </h5>
                                            <p className="text-[11.5px] leading-relaxed opacity-95">
                                              O prazo determinado para este controle ({masterTx.installmentsCount ? `${masterTx.installmentsCount} meses` : `Meta ${standardEndMonthKey}`}) finalizou, porém ainda resta um saldo pendente de <strong className="font-bold">{formatCurrency(totalDevedorRestante)}</strong>.
                                            </p>
                                          </div>
                                        </div>
                                        
                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-dashed border-amber-500/20">
                                          <div className="flex items-center gap-2 bg-black/10 p-1.5 rounded-xl border border-amber-500/5">
                                            <span className="text-[10px] font-bold uppercase tracking-wider opacity-80 pl-1">Mais meses:</span>
                                            <div className="flex items-center gap-1">
                                              <button 
                                                onClick={() => setExtensionInputs(prev => ({ ...prev, [tx.id]: Math.max(1, (prev[tx.id] || 3) - 1) }))}
                                                className={`w-6 h-6 rounded text-xs font-bold font-mono shrink-0 cursor-pointer border-none flex items-center justify-center ${
                                                  theme === 'light' ? 'bg-amber-100 hover:bg-amber-200 text-amber-955' : 'bg-slate-800 hover:bg-slate-705 text-slate-200'
                                                }`}
                                              >
                                                -
                                              </button>
                                              <span className="w-8 text-center text-xs font-extrabold font-mono text-amber-500">
                                                {extensionInputs[tx.id] || 3}
                                              </span>
                                              <button 
                                                onClick={() => setExtensionInputs(prev => ({ ...prev, [tx.id]: (prev[tx.id] || 3) + 1 }))}
                                                className={`w-6 h-6 rounded text-xs font-bold font-mono shrink-0 cursor-pointer border-none flex items-center justify-center ${
                                                  theme === 'light' ? 'bg-amber-100 hover:bg-amber-200 text-amber-955' : 'bg-slate-800 hover:bg-slate-705 text-slate-200'
                                                }`}
                                              >
                                                +
                                              </button>
                                            </div>
                                            <button
                                              onClick={async () => {
                                                const path = `transactions/${masterId}`;
                                                const countToAdd = extensionInputs[tx.id] || 3;
                                                try {
                                                  const currentExt = masterTx.extension_months || 0;
                                                  const newExt = currentExt + countToAdd;
                                                  const docRef = doc(db, 'transactions', masterId);
                                                  await updateDoc(docRef, {
                                                    extension_months: newExt,
                                                    updatedAt: new Date().toISOString()
                                                  });
                                                  triggerToast(`Planejamento de "${tx.name}" estendido por mais ${countToAdd} meses com sucesso!`, 'success');
                                                } catch (err) {
                                                  handleFirestoreError(err, OperationType.UPDATE, path);
                                                }
                                              }}
                                              className="px-2.5 py-1.5 bg-indigo-650 hover:bg-indigo-700 text-white font-extrabold text-[9px] uppercase tracking-wider rounded-lg transition-all cursor-pointer border-none"
                                            >
                                              🔄 Estender
                                            </button>
                                          </div>

                                          <div className="flex items-center gap-2">
                                            <button
                                              onClick={handleManterMostrando}
                                              className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer border ${
                                                theme === 'light' 
                                                  ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300' 
                                                  : 'bg-slate-950 hover:bg-slate-900 text-slate-200 border-white/5'
                                              }`}
                                            >
                                              📌 Manter Gasto
                                            </button>
                                            
                                            <button
                                              onClick={handleQuitarTudo}
                                              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[9px] font-black uppercase tracking-wider flex items-center gap-1 cursor-pointer border-none shadow-sm shadow-emerald-600/10 active:scale-95 transition-all"
                                            >
                                              💰 Quitar tudo
                                            </button>
                                          </div>
                                        </div>
                                      </div>
                                    )}

                                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                                      <div className="space-y-1">
                                        <span className={`text-[10px] font-extrabold uppercase tracking-wider block ${theme === 'light' ? 'text-indigo-600' : 'text-indigo-400'}`}>
                                          💳 Demonstrativo do Parcelamento
                                        </span>
                                        <div className="flex flex-col gap-1 text-[11.5px] leading-relaxed">
                                          <div className="text-slate-400">
                                            <span>Valor inicial devido: </span>
                                            <strong className={`tabular-nums ${theme === 'light' ? 'text-slate-700' : 'text-slate-205'}`}>
                                              {displayCurrency(totalOriginalBase)}
                                            </strong>
                                          </div>
                                          <div className="text-slate-400 flex items-center gap-1">
                                            <span>📉 Saldo devedor atual: </span>
                                            <strong className="text-rose-400 font-bold tabular-nums px-1.5 py-0.5 rounded bg-rose-500/10 border border-rose-500/10">
                                              {displayCurrency(totalDevedorRestante)}
                                            </strong>
                                          </div>
                                        </div>
                                      </div>

                                      {/* Input to add extra spending */}
                                      <div className={`p-3 rounded-2xl border flex flex-col gap-1.5 sm:min-w-[220px] ${
                                        theme === 'light' ? 'bg-slate-100 border-slate-200' : 'bg-slate-950/40 border-white/5'
                                      }`}>
                                        <span className={`text-[9.5px] uppercase tracking-wider font-extrabold block ${theme === 'light' ? 'text-amber-600' : 'text-amber-400'}`}>
                                          ➕ Adicionar Gasto Extra
                                        </span>
                                        <div className="flex items-center gap-2">
                                          <div className={`relative rounded-xl border ${
                                            theme === 'light' ? 'bg-white border-slate-300 focus-within:border-amber-400' : 'bg-slate-950/50 border-white/5 focus-within:border-amber-500'
                                          } transition-all px-2.5 py-1.5 flex items-center shadow-inner`}>
                                            <input
                                              type="text"
                                              inputMode="numeric"
                                              placeholder="R$ 0,00"
                                              value={extraGastoInputs[masterId] || ''}
                                              onChange={(e) => {
                                                const masked = handleMaskMoney(e.target.value);
                                                setExtraGastoInputs(prev => ({ ...prev, [masterId]: masked }));
                                              }}
                                              onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                  e.preventDefault();
                                                  handleTriggerAddExtraGasto();
                                                }
                                              }}
                                              className={`w-20 bg-transparent font-mono font-bold text-xs focus:outline-none p-0 leading-none ${
                                                theme === 'light' ? 'text-slate-800' : 'text-slate-150'
                                              }`}
                                            />
                                          </div>
                                          <button
                                            onClick={handleTriggerAddExtraGasto}
                                            className="px-2.5 py-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 text-[10px] font-black uppercase tracking-wider rounded-lg transition-all cursor-pointer shadow-md shadow-amber-500/10 active:scale-95 border-none shrink-0"
                                          >
                                            Somar
                                          </button>
                                        </div>
                                      </div>
                                    </div>
                                    
                                    {!isPaid && (
                                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 border-t border-dashed border-white/5 pt-3">
                                        <div className="space-y-0.5">
                                          <span className={`text-[10px] uppercase tracking-wider font-extrabold block ${theme === 'light' ? 'text-indigo-600' : 'text-indigo-400'}`}>
                                            {t('quantoDesejaPagar', 'Quanto deseja pagar este mês?')}
                                          </span>
                                          <span className="text-[9.5px] text-slate-500 leading-tight block">
                                            {t('digiteValorLancar', 'Digite o valor e clique no botão Lançar ou tecle Enter')}
                                          </span>
                                        </div>
                                        
                                        <div className="flex flex-wrap items-center gap-2">
                                          <div className={`relative rounded-xl border ${
                                            theme === 'light' ? 'bg-slate-50 border-slate-205 focus-within:border-indigo-400' : 'bg-slate-950/40 border-white/5 focus-within:border-indigo-500'
                                          } transition-all px-3.5 py-2 flex items-center shadow-inner`}>
                                            <input
                                              type="text"
                                              inputMode="numeric"
                                              placeholder="R$ 0,00"
                                              value={
                                                installmentInputs[tx.id] !== undefined
                                                  ? installmentInputs[tx.id]
                                                  : "R$ 0,00"
                                              }
                                              onChange={(e) => {
                                                const masked = handleMaskMoney(e.target.value);
                                                setInstallmentInputs(prev => ({ ...prev, [tx.id]: masked }));
                                              }}
                                              onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                  e.preventDefault();
                                                  handleLancarPagamento();
                                                }
                                              }}
                                              className={`w-32 bg-transparent text-right font-mono font-bold text-xs focus:outline-none p-0 leading-none ${
                                                theme === 'light' ? 'text-slate-800' : 'text-slate-150'
                                              }`}
                                            />
                                          </div>
                                          <button
                                            onClick={handleLancarPagamento}
                                            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-black uppercase tracking-wider rounded-xl transition-all cursor-pointer shadow-md shadow-indigo-600/15 active:scale-95 flex items-center gap-1.5 shrink-0 border-none"
                                          >
                                            <span>🚀</span>
                                            <span>{t('lancar', 'Lançar')}</span>
                                          </button>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                );
                              })()}
                            </motion.div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </main>
              </div>

              {/* Sidebar metrics persistent column for PC view */}
              <div className="hidden lg:flex flex-col gap-4 lg:col-span-4 sticky top-6">
                
                {/* Local Advisory / Quick guidance on PC */}
                <div className={`p-5 rounded-3xl border ${
                  theme === 'light' 
                    ? 'bg-slate-50 border-slate-200 text-slate-600' 
                    : 'bg-white/2 border-white/5 text-slate-400'
                } text-xs space-y-2`}>
                  <p className="font-bold text-indigo-400 uppercase tracking-wider text-[9px] flex items-center gap-1 leading-none">
                    <Sparkles className="w-3.5 h-3.5 text-indigo-400" /> {t('dificuldadesCaixa', 'Dificuldades de caixa?')}
                  </p>
                  <p className="font-light leading-relaxed text-[11px]">
                    {transactions.length === 0 
                      ? t('adicioneDespesasRecorrentesAuditar', 'Adicione despesas recorrentes e parcelas para auditar suas margens de sobrevivência líquidas.')
                      : leftoverCash < 0 
                        ? t('alertaCriticoExcederam', 'Alerta crítico: Suas despesas excederam seus ganhos. Tente parcializar faturas ou reduzir despesas variáveis.')
                        : t('organizacaoEmDia', 'Organização em dia! Seu caixa está limpo e suas obrigações orçamentárias estão controladas.')
                    }
                  </p>
                </div>
              </div>
            </div>
          ) : (
            /* Dashboard, Goals, Settings screens occupy the full 12 column grid */
            <div className="w-full">
              <main className="space-y-4 pt-1">
                {activeTab === 'dashboard' ? (
                  <DashboardAnalytics
                    transactions={activeMonthTransactions}
                    allTransactions={transactions}
                    currentMonthKey={currentMonthKey}
                    categoriesList={activeMonthCategoryList}
                    totalAvailable={totalInflowsSum}
                    leftover={leftoverCash}
                    income={inc}
                    balance={bal}
                    extra={ext}
                    currentTheme={theme}
                    settings={settings}
                    hideValues={hideValues}
                  />
                ) : activeTab === 'goals' ? (
                  <GoalsPanel
                    goals={goals}
                    onCreateGoal={handleCreateGoal}
                    onUpdateGoalProgress={handleUpdateGoalProgress}
                    onDeleteGoal={handleDeleteGoal}
                    hideValues={hideValues}
                  />
                ) : activeTab === 'admin' ? (
                  isAdmin ? (
                    <AdminPanel
                      currentTheme={theme}
                      showToast={triggerToast}
                      adminEmail={user?.email || ''}
                    />
                  ) : (
                    <div className={`p-8 sm:p-12 rounded-3xl border text-center space-y-4 my-8 max-w-xl mx-auto shadow-2xl ${
                      theme === 'light' ? 'bg-white border-slate-200 text-slate-800' : 'bg-slate-950 border-white/10 text-white'
                    }`}>
                      <div className="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 flex items-center justify-center mx-auto shadow-inner">
                        <ShieldCheck className="w-7 h-7 text-rose-500" />
                      </div>
                      <h3 className="font-display font-black text-xl tracking-tight">Acesso Restrito ao Administrador</h3>
                      <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed font-light">
                        Este painel é protegido por regras de segurança no servidor e exclusivo para o administrador. Seu usuário não possui autorização.
                      </p>
                    </div>
                  )
                ) : (
                  <SettingsPanel
                    currentTheme={theme}
                    onChangeTheme={handleThemeModify}
                    currentCurrency={currency}
                    onChangeCurrency={handleCurrencyModify}
                    baseIncome={settings?.income ?? 0}
                    baseBalance={settings?.balance ?? 0}
                    onSavePreferences={handlePresetConfigsSave}
                    onSaveAlertSettings={handleUpdateAlertSettings}
                    transactions={transactions}
                    showToast={triggerToast}
                    alertThresholdDays={settings?.alertThresholdDays !== undefined ? settings.alertThresholdDays : 3}
                    settings={settings}
                    goals={goals}
                    onOpenTutorial={() => setIsTutorialOpen(true)}
                  />
                )}
              </main>
            </div>
          )}
            </motion.div>
          </AnimatePresence>

          {/* Minimalist Visual Balance Spacing */}
          <div className="pt-8 pb-4 text-center text-[10px] text-slate-500 tracking-wide font-medium uppercase opacity-40 select-none">
            FinançasPro • BJC Desenvolvimentos
          </div>
        </div>
      </div>

      {/* Pending Transactions Selection Modal */}
      {isPendingDebtListOpen && (
        <AnimatePresence>
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsPendingDebtListOpen(false)}
              className="fixed inset-0 bg-slate-950/80 backdrop-blur-md"
            />
            
            <motion.div
              initial={{ scale: 0.96, y: 24 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.96, y: 24 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="bg-[#0f1524] border border-white/10 w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl relative z-10 flex flex-col max-h-[85vh] space-y-4"
            >
              <div className="flex justify-center pb-1 sm:hidden">
                <div className="w-10 h-1 rounded-full bg-white/15" />
              </div>

              <div className="flex items-start justify-between">
                <div>
                  <h4 className="font-display font-extrabold text-sm text-white uppercase tracking-wider mb-1 flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-rose-400" /> {t('contasPendentesDoMes', 'Contas Pendentes do Mês')}
                  </h4>
                  <p className="text-xs text-slate-400">
                    {t('selecioneLancamentoPendente', 'Selecione qualquer lançamento pendente de')} {monthsList[calendarDate.getMonth()]} {t('paraDarBaixaOuParcelar', 'para dar baixa ou parcelar.')}
                  </p>
                </div>
                <button
                  onClick={() => setIsPendingDebtListOpen(false)}
                  className="p-1.5 rounded-lg bg-slate-900 border border-white/10 text-slate-400 hover:text-white text-xs cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div className="overflow-y-auto flex-1 pr-1 space-y-3 max-h-[50vh] min-h-[200px]">
                {activeMonthTransactions.filter(
                  t => !t.is_skipped && (t.type === 'fixos' || t.type === 'variaveis' || t.type === 'parcelas') && (getItemMonthlyAmount(t) - getItemPaidAmount(t)) > 0.009
                ).length === 0 ? (
                  <div className="p-8 text-center border border-dashed border-white/5 rounded-2xl text-slate-400 text-xs py-12 flex flex-col items-center justify-center h-full">
                    <CheckCircle className="w-8 h-8 text-emerald-500 mb-3" />
                    🎉 {t('parabensNenhumaContaPendente', 'Parabéns! Nenhuma conta pendente para')} {monthsList[calendarDate.getMonth()]} {t('deText', 'de')} {calendarDate.getFullYear()}. 🎉
                  </div>
                ) : (
                  activeMonthTransactions
                    .filter(t => !t.is_skipped && (t.type === 'fixos' || t.type === 'variaveis' || t.type === 'parcelas') && (getItemMonthlyAmount(t) - getItemPaidAmount(t)) > 0.009)
                    .map((tx) => {
                      const categoryObj = activeMonthCategoryList.find(c => c.value === tx.cat) || { icon: '📦', label: tx.cat || 'Outros' };
                      const remDue = Math.max(0, getItemMonthlyAmount(tx) - getItemPaidAmount(tx));

                      return (
                        <div
                          key={tx.id}
                          onClick={() => {
                            setIsPendingDebtListOpen(false);
                            handleOpenPay(tx.id);
                          }}
                          className="p-3.5 rounded-2xl border border-white/5 bg-slate-900/40 hover:bg-slate-900 hover:border-indigo-500/40 flex items-center justify-between gap-3 cursor-pointer transition-all hover:scale-[1.01] group"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-slate-950 border border-white/5 flex items-center justify-center text-base shrink-0">
                              {categoryObj.icon}
                            </div>
                            <div className="min-w-0">
                              <h5 className="font-bold text-[13px] text-white truncate group-hover:text-indigo-400 transition-colors leading-tight">
                                {tx.name}
                              </h5>
                              <p className="text-[10px] text-slate-450 mt-1 uppercase font-semibold">
                                {tx.type === 'fixos' ? 'Vencimento' : 'Data'}: {formatDisplayDueDate(tx.due)} • {categoryObj.label}
                              </p>
                              {tx.paid_amount > 0 && (
                                <p className="text-[9.5px] text-amber-500 font-semibold mt-0.5 tabular-nums">
                                  Pago Parcial: {displayCurrency(tx.paid_amount)} (Resta {displayCurrency(remDue)})
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <span className="font-mono tabular-nums text-[13px] font-extrabold text-rose-400 block">
                              {displayCurrency(remDue)}
                            </span>
                            <span className="text-[9px] text-emerald-400 uppercase tracking-wider font-extrabold group-hover:underline mt-0.5 inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" /> Pagar ➔
                            </span>
                          </div>
                        </div>
                      );
                    })
                )}
              </div>

              <div className="pt-2">
                <button
                  onClick={() => setIsPendingDebtListOpen(false)}
                  className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-850 border border-white/15 text-slate-300 font-bold text-[11px] uppercase tracking-wider transition-colors cursor-pointer"
                >
                  Fechar Lista
                </button>
              </div>
            </motion.div>
          </div>
        </AnimatePresence>
      )}

      {/* Grouped Expenses Details Modal */}
      <GroupedExpensesModal
        isOpen={!!selectedGroupedExpenseName}
        onClose={() => setSelectedGroupedExpenseName(null)}
        groupName={selectedGroupedExpenseName || ''}
        transactions={activeGroupTransactions}
        theme={theme}
        onPay={(txId) => handleOpenPay(txId)}
        onEdit={(tx) => handleOpenEdit(tx)}
        onDelete={(txId) => handleDeleteTransaction(txId)}
        onAddAnother={(name, defaultCat) => {
          let defaultDue = new Date().toISOString().substring(0, 10);
          if (currentMonthKey && /^\d{4}-\d{2}$/.test(currentMonthKey.trim())) {
            const today = new Date();
            const [tYear, tMonth] = currentMonthKey.trim().split('-').map(Number);
            const maxDays = new Date(tYear, tMonth, 0).getDate();
            const targetDay = Math.min(Math.max(1, today.getDate()), maxDays);
            defaultDue = `${currentMonthKey.trim()}-${String(targetDay).padStart(2, '0')}`;
          }
          setEditingTransaction({
            name,
            cat: defaultCat || 'outros',
            type: 'variaveis',
            amount: 0,
            due: defaultDue
          } as any);
          setIsAddOpen(true);
        }}
        categoryList={activeMonthCategoryList}
        currentMonthName={monthsList[calendarDate.getMonth()]}
        formatCurrency={formatCurrency}
      />

      {/* Full-View Expense Detail Modal (opens when user clicks any expense) */}
      <AnimatePresence>
        {selectedDetailTxId && (() => {
          const tx = activeMonthTransactions.find(t => t.id === selectedDetailTxId);
          if (!tx) return null;

          const categoryObj = activeMonthCategoryList.find(c => c.value === tx.cat) || { icon: '📦', label: tx.cat || 'Outros' };
          const remDue = Math.max(0, tx.amount - (tx.paid_amount || 0));
          const isPaid = remDue <= 0.009;
          const isPartial = (tx.paid_amount || 0) > 0 && !isPaid;

          const handleDetailPaySubmit = async () => {
            if (!user) return;
            const payVal = handleParseMoney(detailPartialPayStr);
            if (payVal <= 0) {
              triggerToast('Digite um valor maior que zero para pagar.', 'error');
              return;
            }
            const targetPaidSum = (tx.paid_amount || 0) + payVal;
            const finishedPaying = targetPaidSum >= tx.amount - 0.009;
            const previousTxBackup = { ...tx };
            const updatedTx: Transaction = {
              ...tx,
              paid_amount: targetPaidSum,
              paid_at: finishedPaying ? new Date().toLocaleDateString('pt-BR') + ' às ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : tx.paid_at || '',
              updatedAt: new Date().toISOString()
            };
            const path = `transactions/${tx.id}`;
            try {
              await setDoc(doc(db, 'transactions', tx.id), updatedTx);
              const newRem = Math.max(0, tx.amount - targetPaidSum);
              setDetailPartialPayStr(newRem > 0.009 ? formatCurrency(newRem) : '');
              triggerToast(
                finishedPaying
                  ? 'Pagamento completo registrado!'
                  : `Pagamento parcial de ${formatCurrency(payVal)} registrado!`,
                'success',
                {
                  label: 'Desfazer',
                  onClick: async () => {
                    try {
                      await setDoc(doc(db, 'transactions', tx.id), previousTxBackup);
                      triggerToast('Pagamento desfeito!', 'success');
                    } catch (undoErr) {
                      handleFirestoreError(undoErr, OperationType.UPDATE, path);
                    }
                  }
                }
              );
            } catch (err) {
              handleFirestoreError(err, OperationType.UPDATE, path);
            }
          };

          const handleDetailResetPayment = async () => {
            if (!user) return;
            const previousTxBackup = { ...tx };
            const updatedTx: Transaction = {
              ...tx,
              paid_amount: 0,
              paid_at: '',
              updatedAt: new Date().toISOString()
            };
            const path = `transactions/${tx.id}`;
            try {
              await setDoc(doc(db, 'transactions', tx.id), updatedTx);
              setDetailPartialPayStr(formatCurrency(tx.amount));
              triggerToast('Pagamento estornado para pendente.', 'success', {
                label: 'Desfazer',
                onClick: async () => {
                  try {
                    await setDoc(doc(db, 'transactions', tx.id), previousTxBackup);
                  } catch (undoErr) {
                    handleFirestoreError(undoErr, OperationType.UPDATE, path);
                  }
                }
              });
            } catch (err) {
              handleFirestoreError(err, OperationType.UPDATE, path);
            }
          };

          const renderParcelasSection = () => {
            if (tx.type !== 'parcelas') return null;
            const masterId = tx.masterId || tx.id;
            const masterTx = transactions.find(t => t.id === masterId) || tx;
            const totalOriginalBase = masterTx.total_parcelado || masterTx.amount || 0;
            const totalExtraGasto = masterTx.extra_gasto || 0;
            const totalOriginal = totalOriginalBase + totalExtraGasto;
            const totalPaidAcrossMonths = transactions
              .filter(t => t.type === 'parcelas' && (t.id === masterId || t.masterId === masterId))
              .reduce((sum, t) => sum + (t.paid_amount || 0), 0);
            const totalDevedorRestante = Math.max(0, totalOriginal - totalPaidAcrossMonths);
            const startMonthKey = masterTx.monthKey || (masterTx.createdAt ? masterTx.createdAt.substring(0, 7) : currentMonthKey);
            const standardEndMonthKey = masterTx.installmentsCount
              ? addMonthsToKey(startMonthKey, masterTx.installmentsCount - 1)
              : (masterTx.target_payoff_month || (masterTx.target_payoff_date ? masterTx.target_payoff_date.substring(0, 7) : currentMonthKey));
            const extendedEndMonthKey = addMonthsToKey(standardEndMonthKey, masterTx.extension_months || 0);
            const isDeadlineEnded = currentMonthKey > extendedEndMonthKey;

            const handleLancarPagamento = async () => {
              const currentValStr = installmentInputs[tx.id] !== undefined ? installmentInputs[tx.id] : 'R$ 0,00';
              const newVal = handleParseMoney(currentValStr);
              if (newVal <= 0) return;
              const idxStr = getInstallmentIndex(tx, currentMonthKey) || '';

              const executePayment = async () => {
                const updatedTx = {
                  ...tx,
                  amount: newVal,
                  paid_amount: newVal,
                  paid_at: new Date().toLocaleDateString('pt-BR') + ' às ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
                  updatedAt: new Date().toISOString()
                };
                const path = `transactions/${tx.id}`;
                try {
                  await setDoc(doc(db, 'transactions', tx.id), updatedTx);
                  setInstallmentInputs(prev => ({ ...prev, [tx.id]: 'R$ 0,00' }));
                  const finalRemaining = totalDevedorRestante - newVal;
                  const isLastIdx = idxStr ? (idxStr.split('/')[0] === idxStr.split('/')[1] || idxStr.split('/')[0] === String(tx.installmentsCount)) : false;
                  if (isLastIdx || finalRemaining <= 0.05) {
                    setCelebratedTx({ name: tx.name, amount: totalOriginalBase });
                    setShowCelebrationModal(true);
                  } else {
                    triggerLaunchNotice({
                      txId: tx.id,
                      kind: 'installment',
                      badge: 'Parcela Lançada',
                      title: tx.name,
                      subtitle: idxStr ? `Parcela ${idxStr} lançada como paga` : 'Pagamento da parcela lançado',
                      amount: newVal
                    });
                  }
                } catch (err) {
                  handleFirestoreError(err, OperationType.UPDATE, path);
                }
                setConfirmModal(prev => ({ ...prev, isOpen: false }));
              };

              setConfirmModal({
                isOpen: true,
                title: '❓ Confirmar Parcela',
                message: `Este valor de ${formatCurrency(newVal)} é referente ao pagamento de uma das parcelas do parcelamento "${tx.name}" (${idxStr ? `Parcela ${idxStr}` : 'parcela'})? Ao confirmar, daremos baixa nesta parcela.`,
                confirmText: 'Sim, dar baixa na parcela',
                cancelText: 'Cancelar',
                classNameConfirm: 'bg-emerald-600 hover:bg-emerald-700 text-white',
                onConfirm: executePayment
              });
            };

            const handleManterMostrando = async () => {
              const path = `transactions/${masterId}`;
              try {
                await updateDoc(doc(db, 'transactions', masterId), {
                  keep_showing: true,
                  updatedAt: new Date().toISOString()
                });
                triggerToast(`Gasto "${tx.name}" mantido ativo com sucesso e sem avisos!`, 'success');
              } catch (err) {
                handleFirestoreError(err, OperationType.UPDATE, path);
              }
            };

            const handleQuitarTudo = () => {
              const newVal = totalDevedorRestante;
              if (newVal <= 0) return;

              const executePayment = async () => {
                const updatedTx = {
                  ...tx,
                  amount: newVal,
                  paid_amount: newVal,
                  paid_at: new Date().toLocaleDateString('pt-BR') + ' às ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
                  updatedAt: new Date().toISOString()
                };
                const path = `transactions/${tx.id}`;
                try {
                  await setDoc(doc(db, 'transactions', tx.id), updatedTx);
                  triggerToast(`Quitação efetuada! Pagamento de ${formatCurrency(newVal)} lançado com sucesso.`, 'success');
                  setCelebratedTx({ name: tx.name, amount: totalOriginalBase });
                  setShowCelebrationModal(true);
                } catch (err) {
                  handleFirestoreError(err, OperationType.UPDATE, path);
                }
                setConfirmModal(prev => ({ ...prev, isOpen: false }));
              };

              setConfirmModal({
                isOpen: true,
                title: '💰 Quitar Lançamento',
                message: `Você deseja pagar todo o saldo devedor restante de ${formatCurrency(newVal)} para o parcelamento "${tx.name}"? Isso liquidará totalmente a dívida.`,
                confirmText: 'Sim, quitar valor total',
                cancelText: 'Cancelar',
                classNameConfirm: 'bg-emerald-600 hover:bg-emerald-700 text-white',
                onConfirm: executePayment
              });
            };

            const handleTriggerAddExtraGasto = () => {
              const valStr = extraGastoInputs[masterId];
              if (!valStr || valStr === 'R$ 0,00') return;
              const valueToAdd = handleParseMoney(valStr);
              if (valueToAdd <= 0) return;

              const currMonthKey = tx.monthKey || currentMonthKey;
              const nextMonthKey = addMonthsToKey(currMonthKey, 1);

              const getInstallmentAmountForMonthKey = (mKey: string): number => {
                const foundTx = transactions.find(t =>
                  (t.masterId === masterId || t.id === masterId) &&
                  t.monthKey === mKey &&
                  !t.is_skipped
                );
                if (foundTx && typeof foundTx.amount === 'number' && foundTx.amount > 0) {
                  return foundTx.amount;
                }
                const history = masterTx.extra_gastos_history || [];
                const unassignedExtraGasto = history.length > 0
                  ? history.filter(h => !h.assignedMonthKey).reduce((sum, h) => sum + (h.amount || 0), 0)
                  : (masterTx.extra_gasto || 0);
                const monthAssignedExtraGasto = history
                  .filter(h => h.assignedMonthKey === mKey)
                  .reduce((sum, h) => sum + (h.amount || 0), 0);

                let count = masterTx.installmentsCount || 1;
                if (!masterTx.installmentsCount) {
                  const sMonthKey = masterTx.monthKey || (masterTx.createdAt ? masterTx.createdAt.substring(0, 7) : currentMonthKey);
                  const eMonthKey = masterTx.target_payoff_month || (masterTx.target_payoff_date ? masterTx.target_payoff_date.substring(0, 7) : currentMonthKey);
                  count = Math.max(1, getMonthsDiff(sMonthKey, eMonthKey) + 1);
                }
                const baseInstallment = (masterTx.amount && masterTx.amount > 0 && masterTx.amount !== (masterTx.total_parcelado || 0))
                  ? masterTx.amount
                  : (totalOriginalBase / count);
                return baseInstallment + (unassignedExtraGasto / count) + monthAssignedExtraGasto;
              };

              const currentMonthBaseAmount = getInstallmentAmountForMonthKey(currMonthKey);
              const nextMonthBaseAmount = getInstallmentAmountForMonthKey(nextMonthKey);
              const currentMonthNewAmount = currentMonthBaseAmount + valueToAdd;
              const nextMonthNewAmount = nextMonthBaseAmount + valueToAdd;

              const executeAddExtraGasto = async (mode: 'current' | 'next' | 'debt_only') => {
                const path = `transactions/${masterId}`;
                try {
                  const assignedKey = mode === 'current' ? currMonthKey : mode === 'next' ? nextMonthKey : undefined;
                  const newHistoryItem: ExtraGastoHistoryItem = {
                    id: `eg-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
                    amount: valueToAdd,
                    createdAt: new Date().toISOString(),
                    ...(assignedKey ? { assignedMonthKey: assignedKey } : {})
                  };
                  const updatedHistory = [...(masterTx.extra_gastos_history || []), newHistoryItem];

                  await updateDoc(doc(db, 'transactions', masterId), {
                    extra_gasto: totalExtraGasto + valueToAdd,
                    extra_gastos_history: updatedHistory,
                    updatedAt: new Date().toISOString()
                  });

                  if (mode === 'current') {
                    const existingCurrTx = transactions.find(t =>
                      (t.masterId === masterId || t.id === masterId) &&
                      t.monthKey === currMonthKey &&
                      !t.is_skipped
                    );
                    const targetDocId = existingCurrTx ? existingCurrTx.id : (tx.id.startsWith('v_') ? tx.id : `v_${masterId}_${currMonthKey}`);
                    await setDoc(doc(db, 'transactions', targetDocId), {
                      userId: masterTx.userId || user?.uid,
                      name: masterTx.name,
                      amount: currentMonthNewAmount,
                      type: masterTx.type,
                      cat: masterTx.cat,
                      due: adjustDueToMonthKey(masterTx.due, currMonthKey),
                      paid_amount: existingCurrTx?.paid_amount || tx.paid_amount || 0,
                      paid_at: existingCurrTx?.paid_at || tx.paid_at || '',
                      masterId: masterId,
                      monthKey: currMonthKey,
                      total_parcelado: masterTx.total_parcelado,
                      establishment: masterTx.establishment,
                      installmentsCount: masterTx.installmentsCount,
                      updatedAt: new Date().toISOString()
                    }, { merge: true });
                    triggerLaunchNotice({
                      txId: targetDocId,
                      kind: 'extra',
                      badge: 'Gasto Somado',
                      title: masterTx.name,
                      subtitle: `Somado à parcela deste mês (Nova parcela: ${formatCurrency(currentMonthNewAmount)})`,
                      amount: valueToAdd
                    });
                  } else if (mode === 'next') {
                    const existingNextTx = transactions.find(t =>
                      (t.masterId === masterId || t.id === masterId) &&
                      t.monthKey === nextMonthKey &&
                      !t.is_skipped
                    );
                    const targetDocId = existingNextTx ? existingNextTx.id : `v_${masterId}_${nextMonthKey}`;
                    await setDoc(doc(db, 'transactions', targetDocId), {
                      userId: masterTx.userId || user?.uid,
                      name: masterTx.name,
                      amount: nextMonthNewAmount,
                      type: masterTx.type,
                      cat: masterTx.cat,
                      due: adjustDueToMonthKey(masterTx.due, nextMonthKey),
                      paid_amount: existingNextTx?.paid_amount || 0,
                      paid_at: existingNextTx?.paid_at || '',
                      masterId: masterId,
                      monthKey: nextMonthKey,
                      total_parcelado: masterTx.total_parcelado,
                      establishment: masterTx.establishment,
                      installmentsCount: masterTx.installmentsCount,
                      createdAt: new Date().toISOString(),
                      updatedAt: new Date().toISOString()
                    }, { merge: true });
                    triggerLaunchNotice({
                      txId: tx.id,
                      kind: 'extra',
                      badge: 'Gasto Somado',
                      title: masterTx.name,
                      subtitle: `Somado à parcela do próximo mês (${formatCurrency(nextMonthNewAmount)})`,
                      amount: valueToAdd
                    });
                  } else {
                    triggerLaunchNotice({
                      txId: tx.id,
                      kind: 'extra',
                      badge: 'Saldo Atualizado',
                      title: masterTx.name,
                      subtitle: 'Gasto extra somado ao saldo devedor total',
                      amount: valueToAdd
                    });
                  }
                  setExtraGastoInputs(prev => ({ ...prev, [masterId]: '' }));
                } catch (err) {
                  handleFirestoreError(err, OperationType.UPDATE, path);
                }
                setConfirmModal(prev => ({ ...prev, isOpen: false }));
              };

              setConfirmModal({
                isOpen: true,
                title: '➕ Adicionar Novo Gasto ao Parcelamento',
                message: `Você está adicionando um novo gasto de ${formatCurrency(valueToAdd)} ao parcelamento "${tx.name}". Como deseja aplicar este valor?`,
                showThreeButtons: true,
                confirmText: `⚡ SIM, SOMAR NA PARCELA DO MÊS (${formatCurrency(currentMonthBaseAmount)} ➔ ${formatCurrency(currentMonthNewAmount)})`,
                classNameConfirm: 'bg-indigo-600 hover:bg-indigo-700 text-white font-bold',
                onConfirm: () => executeAddExtraGasto('current'),
                confirmText2: `📅 SIM, SOMAR NA PARCELA DO MÊS SEGUINTE (${formatCurrency(nextMonthBaseAmount)} ➔ ${formatCurrency(nextMonthNewAmount)})`,
                classNameConfirm2: 'bg-emerald-600 hover:bg-emerald-700 text-white font-bold',
                onConfirm2: () => executeAddExtraGasto('next'),
                confirmText3: '💳 NÃO, SOMAR APENAS NO SALDO DEVEDOR',
                classNameConfirm3: 'bg-amber-600 hover:bg-amber-700 text-white font-bold',
                onConfirm3: () => executeAddExtraGasto('debt_only'),
                cancelText: 'Cancelar'
              });
            };

            return (
              <div className={`p-4 rounded-2xl border space-y-4 ${
                theme === 'light' ? 'bg-indigo-50/40 border-indigo-200/80' : 'bg-indigo-950/20 border-indigo-500/20'
              }`}>
                {isDeadlineEnded && totalDevedorRestante > 0.05 && !masterTx.keep_showing && (
                  <div className={`p-3.5 rounded-2xl border space-y-3 ${
                    theme === 'light' ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-amber-500/10 border-amber-500/20 text-amber-300'
                  }`}>
                    <div className="flex items-start gap-2">
                      <span className="text-base shrink-0">⚠️</span>
                      <div>
                        <h5 className="font-display font-extrabold text-xs uppercase tracking-wider">Prazo de planejamento encerrado!</h5>
                        <p className="text-[11px] leading-relaxed mt-0.5">
                          Ainda resta um saldo pendente de <strong className="font-bold">{formatCurrency(totalDevedorRestante)}</strong>.
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-dashed border-amber-500/20">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setExtensionInputs(prev => ({ ...prev, [tx.id]: Math.max(1, (prev[tx.id] || 3) - 1) }))}
                          className="w-7 h-7 rounded-lg bg-amber-500/20 text-xs font-bold cursor-pointer"
                        >
                          -
                        </button>
                        <span className="w-6 text-center text-xs font-extrabold font-mono">{extensionInputs[tx.id] || 3}</span>
                        <button
                          type="button"
                          onClick={() => setExtensionInputs(prev => ({ ...prev, [tx.id]: (prev[tx.id] || 3) + 1 }))}
                          className="w-7 h-7 rounded-lg bg-amber-500/20 text-xs font-bold cursor-pointer"
                        >
                          +
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const countToAdd = extensionInputs[tx.id] || 3;
                            try {
                              await updateDoc(doc(db, 'transactions', masterId), {
                                extension_months: (masterTx.extension_months || 0) + countToAdd,
                                updatedAt: new Date().toISOString()
                              });
                              triggerToast(`Planejamento estendido por mais ${countToAdd} meses!`, 'success');
                            } catch (err) {
                              handleFirestoreError(err, OperationType.UPDATE, `transactions/${masterId}`);
                            }
                          }}
                          className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-[10px] uppercase rounded-lg cursor-pointer"
                        >
                          Estender
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleManterMostrando}
                          className="px-2.5 py-1.5 rounded-lg text-[10px] font-bold uppercase border border-amber-500/30 cursor-pointer"
                        >
                          Manter Gasto
                        </button>
                        <button
                          type="button"
                          onClick={handleQuitarTudo}
                          className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-[10px] font-bold uppercase cursor-pointer"
                        >
                          Quitar tudo
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <span className={`text-[10px] font-extrabold uppercase tracking-wider block ${theme === 'light' ? 'text-indigo-600' : 'text-indigo-400'}`}>
                      💳 Demonstrativo do Parcelamento
                    </span>
                    <div className="text-xs space-y-1">
                      <div className={theme === 'light' ? 'text-slate-600' : 'text-slate-300'}>
                        Valor inicial devido: <strong className="tabular-nums">{displayCurrency(totalOriginalBase)}</strong>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className={theme === 'light' ? 'text-slate-600' : 'text-slate-300'}>Saldo devedor atual:</span>
                        <strong className="text-rose-400 font-bold tabular-nums px-1.5 py-0.5 rounded bg-rose-500/10 border border-rose-500/15">
                          {displayCurrency(totalDevedorRestante)}
                        </strong>
                      </div>
                    </div>
                  </div>

                  {totalDevedorRestante > 0.05 && (
                    <button
                      type="button"
                      onClick={handleQuitarTudo}
                      className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[10.5px] font-black uppercase tracking-wider cursor-pointer transition-all shrink-0 border-none"
                    >
                      💰 Quitar Saldo Total
                    </button>
                  )}
                </div>

                {/* Add Extra Spending */}
                <div className={`p-3 rounded-xl border space-y-2 ${
                  theme === 'light' ? 'bg-white border-slate-200' : 'bg-slate-950/50 border-white/10'
                }`}>
                  <span className={`text-[10px] uppercase tracking-wider font-extrabold block ${theme === 'light' ? 'text-amber-600' : 'text-amber-400'}`}>
                    ➕ Adicionar Gasto Extra ao Parcelamento
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="R$ 0,00"
                      value={extraGastoInputs[masterId] || ''}
                      onChange={(e) => setExtraGastoInputs(prev => ({ ...prev, [masterId]: handleMaskMoney(e.target.value) }))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleTriggerAddExtraGasto();
                        }
                      }}
                      className={`flex-1 px-3 py-2 rounded-xl border font-mono font-bold text-xs focus:outline-none ${
                        theme === 'light'
                          ? 'bg-slate-50 border-slate-200 text-slate-800 focus:border-amber-400'
                          : 'bg-slate-900 border-white/10 text-slate-100 focus:border-amber-500'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={handleTriggerAddExtraGasto}
                      className="px-3.5 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 text-[10.5px] font-black uppercase tracking-wider rounded-xl transition-all cursor-pointer border-none shrink-0"
                    >
                      Somar
                    </button>
                  </div>
                </div>

                {/* Define Monthly Installment Payment (hidden when already paid) */}
                {!isPaid && (
                  <div className={`p-3 rounded-xl border space-y-2 ${
                    theme === 'light' ? 'bg-white border-slate-200' : 'bg-slate-950/50 border-white/10'
                  }`}>
                    <div>
                      <span className={`text-[10px] uppercase tracking-wider font-extrabold block ${theme === 'light' ? 'text-indigo-600' : 'text-indigo-400'}`}>
                        {t('quantoDesejaPagar', 'Definir valor da parcela este mês')}
                      </span>
                      <span className="text-[10px] text-slate-500 block">
                        Ajusta e liquida o valor da parcela somente deste mês.
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="R$ 0,00"
                        value={installmentInputs[tx.id] !== undefined ? installmentInputs[tx.id] : 'R$ 0,00'}
                        onChange={(e) => setInstallmentInputs(prev => ({ ...prev, [tx.id]: handleMaskMoney(e.target.value) }))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleLancarPagamento();
                          }
                        }}
                        className={`flex-1 px-3 py-2 rounded-xl border font-mono font-bold text-xs focus:outline-none ${
                          theme === 'light'
                            ? 'bg-slate-50 border-slate-200 text-slate-800 focus:border-indigo-400'
                            : 'bg-slate-900 border-white/10 text-slate-100 focus:border-indigo-500'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={handleLancarPagamento}
                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-[10.5px] font-black uppercase tracking-wider rounded-xl transition-all cursor-pointer border-none shrink-0"
                      >
                        🚀 {t('lancar', 'Lançar')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          };

          const isLight = theme === 'light';

          return (
            <div className="fixed inset-0 z-[65] flex items-end sm:items-center justify-center p-0 sm:p-4">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setSelectedDetailTxId(null)}
                className="fixed inset-0 bg-slate-950/80 backdrop-blur-md"
              />

              <motion.div
                initial={{ opacity: 0, y: 24, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 24, scale: 0.98 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className={`w-full h-[94dvh] sm:h-auto sm:max-h-[90vh] sm:max-w-2xl rounded-t-3xl sm:rounded-3xl shadow-2xl relative z-10 flex flex-col border overflow-hidden ${
                  isLight
                    ? 'bg-white border-slate-200 text-slate-900'
                    : 'bg-[#0f1524] border-white/10 text-white'
                }`}
              >
                {/* Header */}
                <div className={`px-5 py-4 border-b flex items-start justify-between gap-3 shrink-0 ${
                  isLight ? 'border-slate-200/80 bg-slate-50/70' : 'border-white/10 bg-white/[0.02]'
                }`}>
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center text-xl shadow-sm shrink-0 ${
                      isLight ? 'bg-white border-slate-200' : 'bg-slate-900 border-white/10'
                    }`}>
                      {categoryObj.icon}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-display font-black text-base sm:text-lg leading-tight break-words">
                          {tx.name}
                        </h3>
                        {tx.type === 'fixos' && (
                          <span className="text-[9.5px] shrink-0 font-extrabold uppercase px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-400 border border-indigo-500/25">
                            Conta Fixa
                          </span>
                        )}
                        {tx.type === 'variaveis' && (
                          <span className="text-[9.5px] shrink-0 font-extrabold uppercase px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-500 border border-amber-500/25">
                            Variável
                          </span>
                        )}
                        {tx.type === 'parcelas' && (
                          <span className="text-[9.5px] shrink-0 font-extrabold uppercase px-2 py-0.5 rounded-full bg-pink-500/15 text-pink-500 border border-pink-500/25">
                            Parcela {getInstallmentIndex(tx, currentMonthKey) || 'Ativa'}
                          </span>
                        )}
                      </div>
                      <p className={`text-xs mt-1 flex flex-wrap items-center gap-1.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                        <span>{categoryObj.label}</span>
                        <span>•</span>
                        <span>{tx.type === 'fixos' ? 'Vencimento' : 'Data'}: {formatDisplayDueDate(tx.due)}</span>
                        {tx.establishment && (
                          <>
                            <span>•</span>
                            <span className="text-indigo-400 font-bold">🏢 {tx.establishment}</span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedDetailTxId(null)}
                    className={`w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer shrink-0 transition-colors ${
                      isLight
                        ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-600'
                        : 'bg-slate-900 hover:bg-slate-800 border-white/10 text-slate-300'
                    }`}
                    title="Fechar detalhes"
                    aria-label="Fechar detalhes"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Scrollable Body */}
                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  {/* 3 Financial Metrics */}
                  <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                    <div className={`p-3 rounded-2xl border ${
                      isLight ? 'bg-slate-50 border-slate-200/80' : 'bg-slate-950/60 border-white/5'
                    }`}>
                      <span className={`text-[9.5px] font-bold uppercase tracking-wider block ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                        Valor do Mês
                      </span>
                      <span className="font-mono tabular-nums text-sm sm:text-base font-black mt-1 block">
                        {displayCurrency(tx.amount)}
                      </span>
                    </div>

                    <div className={`p-3 rounded-2xl border ${
                      isLight ? 'bg-emerald-50/70 border-emerald-200/80' : 'bg-emerald-500/5 border-emerald-500/20'
                    }`}>
                      <span className="text-[9.5px] font-bold uppercase tracking-wider text-emerald-500 block">
                        Já Pago
                      </span>
                      <span className="font-mono tabular-nums text-sm sm:text-base font-black text-emerald-500 mt-1 block">
                        {displayCurrency(tx.paid_amount || 0)}
                      </span>
                    </div>

                    <div className={`p-3 rounded-2xl border ${
                      isPaid
                        ? isLight ? 'bg-emerald-50/40 border-emerald-200/60' : 'bg-emerald-500/5 border-emerald-500/15'
                        : isLight ? 'bg-amber-50/70 border-amber-200/80' : 'bg-amber-500/5 border-amber-500/20'
                    }`}>
                      <span className={`text-[9.5px] font-bold uppercase tracking-wider block ${isPaid ? 'text-emerald-500' : 'text-amber-500'}`}>
                        Falta Pagar
                      </span>
                      <span className={`font-mono tabular-nums text-sm sm:text-base font-black mt-1 block ${isPaid ? 'text-emerald-500' : 'text-amber-500'}`}>
                        {displayCurrency(remDue)}
                      </span>
                    </div>
                  </div>

                  {/* Status & Expense Type Guidance */}
                  <div className={`p-3.5 rounded-2xl border flex flex-col gap-1.5 ${
                    isPaid
                      ? isLight ? 'bg-emerald-50/60 border-emerald-200 text-emerald-900' : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
                      : isLight ? 'bg-amber-50/60 border-amber-200 text-amber-900' : 'bg-amber-500/10 border-amber-500/20 text-amber-300'
                  }`}>
                    <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider">
                      <span>{isPaid ? '🟢' : isPartial ? '🟡' : '⚪'}</span>
                      <span>
                        {isPaid
                          ? tx.paid_at ? `Liquidado em ${tx.paid_at}` : 'Pago Integralmente'
                          : isPartial
                            ? `Pagamento Parcial Iniciado (${displayCurrency(tx.paid_amount || 0)} pagos)`
                            : 'Aguardando Pagamento'}
                      </span>
                    </div>
                    <p className="text-[11px] opacity-85 leading-relaxed">
                      {tx.type === 'fixos'
                        ? 'Conta fixa recorrente: repetida automaticamente nos próximos meses até você encerrar.'
                        : tx.type === 'variaveis'
                          ? 'Gasto variável do mês: você pode pagar o valor completo ou pagar um pouco por vez.'
                          : 'Compra parcelada: gerencie o pagamento deste mês, quite o saldo restante ou adicione gastos extras.'}
                    </p>
                  </div>

                  {/* Partial or Full Payment Action Box */}
                  <div className={`p-4 rounded-2xl border space-y-3 ${
                    isLight ? 'bg-slate-50/80 border-slate-200' : 'bg-slate-950/50 border-white/10'
                  }`}>
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div>
                        <h4 className="font-display font-extrabold text-xs uppercase tracking-wider">
                          {isPaid ? 'Pagamento Confirmado' : 'Pagar Total ou Pagar um Pouco'}
                        </h4>
                        <p className={`text-[11px] mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                          {isPaid
                            ? 'Este gasto já foi marcado como pago neste mês. Pagou ou marcou como pago por engano?'
                            : 'Informe o valor que deseja pagar agora (pode ser parcial ou o total restante).'}
                        </p>
                      </div>
                      {!isPaid && (tx.paid_amount || 0) > 0 && (
                        <button
                          type="button"
                          onClick={handleDetailResetPayment}
                          className={`px-3 py-1.5 rounded-xl text-[10.5px] font-bold flex items-center gap-1.5 cursor-pointer border transition-colors ${
                            isLight
                              ? 'bg-white hover:bg-rose-50 text-rose-600 border-rose-200'
                              : 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border-rose-500/25'
                          }`}
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Desfazer Pagamento</span>
                        </button>
                      )}
                    </div>

                    {isPaid && (
                      <button
                        type="button"
                        onClick={handleDetailResetPayment}
                        className={`w-full py-2.5 px-4 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer border transition-all active:scale-[0.99] ${
                          isLight
                            ? 'bg-white hover:bg-rose-50 text-rose-600 border-rose-200 shadow-xs'
                            : 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border-rose-500/30'
                        }`}
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>Desfazer Pagamento (Marcar como Pendente)</span>
                      </button>
                    )}

                    {!isPaid && (
                      <>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setDetailPartialPayStr(formatCurrency(remDue))}
                            className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold border cursor-pointer transition-colors ${
                              isLight
                                ? 'bg-white hover:bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border-emerald-500/25'
                            }`}
                          >
                            Total ({formatCurrency(remDue)})
                          </button>
                          {remDue >= 2 && (
                            <button
                              type="button"
                              onClick={() => setDetailPartialPayStr(formatCurrency(Number((remDue / 2).toFixed(2))))}
                              className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold border cursor-pointer transition-colors ${
                                isLight
                                  ? 'bg-white hover:bg-indigo-50 text-indigo-700 border-slate-200'
                                  : 'bg-white/5 hover:bg-white/10 text-slate-300 border-white/10'
                              }`}
                            >
                              Metade ({formatCurrency(remDue / 2)})
                            </button>
                          )}
                        </div>

                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                          <input
                            type="text"
                            inputMode="numeric"
                            placeholder="R$ 0,00"
                            value={detailPartialPayStr}
                            onChange={(e) => setDetailPartialPayStr(handleMaskMoney(e.target.value))}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleDetailPaySubmit();
                              }
                            }}
                            className={`flex-1 px-4 py-2.5 rounded-xl border font-mono tabular-nums font-bold text-sm focus:outline-none ${
                              isLight
                                ? 'bg-white border-slate-300 text-slate-900 focus:border-emerald-500'
                                : 'bg-slate-900 border-white/10 text-white focus:border-emerald-500'
                            }`}
                          />
                          <button
                            type="button"
                            onClick={handleDetailPaySubmit}
                            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer transition-all shadow-md shadow-emerald-600/20 active:scale-95 border-none shrink-0"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Confirmar Pagamento</span>
                          </button>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Specific controls for Installment expenses */}
                  {renderParcelasSection()}
                </div>

                {/* Footer Actions */}
                <div className={`px-5 py-3.5 border-t flex flex-wrap items-center justify-between gap-2.5 shrink-0 ${
                  isLight ? 'border-slate-200/80 bg-slate-50/70' : 'border-white/10 bg-white/[0.02]'
                }`}>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDetailTxId(null);
                        handleOpenEdit(tx);
                      }}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border cursor-pointer transition-colors ${
                        isLight
                          ? 'bg-white hover:bg-indigo-50 text-indigo-700 border-slate-200'
                          : 'bg-white/5 hover:bg-indigo-500/15 text-indigo-300 border-white/10'
                      }`}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Editar Dados</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteTransaction(tx.id)}
                      className="px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border-rose-500/20 cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Excluir</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedDetailTxId(null)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider border cursor-pointer transition-colors ${
                      isLight
                        ? 'bg-slate-200/70 hover:bg-slate-200 text-slate-800 border-slate-300'
                        : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-white/10'
                    }`}
                  >
                    Fechar
                  </button>
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

      {/* Transaction Add/Edit Form Overlay Modal */}
      <TransactionFormModal
        isOpen={isAddOpen}
        onClose={() => {
          setIsAddOpen(false);
          setEditingTransaction(null);
        }}
        onSave={handleSaveTransaction}
        initialData={editingTransaction}
        categoriesList={activeMonthCategoryList}
        onCreateCategory={handleCreateCustomCategory}
        onDeleteCategory={handleDeleteCategory}
        defaultType={(activeTab === 'fixos' || activeTab === 'variaveis' || activeTab === 'parcelas') ? activeTab : 'fixos'}
        theme={theme}
        currentMonthKey={currentMonthKey}
        recentTransactions={transactions}
      />

      {/* Sub-Modal confirmation download for Payments / Undo when already paid */}
      {isPayOpen && (() => {
        const payTx = activeMonthTransactions.find(t => t.id === payTransactionId);
        const payTxRem = payTx ? Math.max(0, payTx.amount - (payTx.paid_amount || 0)) : 0;
        const isPayTxAlreadyPaid = Boolean(payTx && payTxRem <= 0.009);

        const handleUndoPayTx = async () => {
          if (!payTx || !user) return;
          const previousTxBackup = { ...payTx };
          const path = `transactions/${payTx.id}`;
          try {
            await setDoc(doc(db, 'transactions', payTx.id), {
              ...payTx,
              paid_amount: 0,
              paid_at: '',
              updatedAt: new Date().toISOString()
            });
            setIsPayOpen(false);
            setPayTransactionId(null);
            triggerToast('Pagamento desfeito! O gasto voltou para pendente.', 'success', {
              label: 'Restaurar',
              onClick: async () => {
                try {
                  await setDoc(doc(db, 'transactions', payTx.id), previousTxBackup);
                } catch (undoErr) {
                  handleFirestoreError(undoErr, OperationType.UPDATE, path);
                }
              }
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, path);
          }
        };

        return (
          <AnimatePresence>
            <div className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center p-0 sm:p-4">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsPayOpen(false)}
                className="fixed inset-0 bg-slate-950/80 backdrop-blur-md"
              />
              
              <motion.div
                initial={{ scale: 0.96, y: 24 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.96, y: 24 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="bg-[#0f1524] border border-white/10 w-full max-w-sm rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl relative z-10 space-y-4"
              >
                <div className="flex justify-center pb-1 sm:hidden">
                  <div className="w-10 h-1 rounded-full bg-white/15" />
                </div>

                {isPayTxAlreadyPaid && payTx ? (
                  <>
                    <div>
                      <h4 className="font-display font-extrabold text-sm text-emerald-400 uppercase tracking-wider mb-1">
                        Gasto Já Marcado como Pago
                      </h4>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        <strong>{payTx.name}</strong> ({displayCurrency(payTx.amount)}) já está quitado neste mês. Marcou como pago por engano?
                      </p>
                    </div>

                    <div className="flex flex-col gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={handleUndoPayTx}
                        className="w-full py-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>Desfazer Pagamento</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsPayOpen(false)}
                        className="w-full py-2.5 rounded-xl bg-slate-900 border border-white/15 text-slate-400 hover:text-white text-[11px] font-bold cursor-pointer"
                      >
                        Voltar
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <h4 className="font-display font-extrabold text-sm text-white uppercase tracking-wider mb-1">Marcar como Pago</h4>
                      <p className="text-xs text-slate-400">Informe ou parcialize o pagamento de faturas.</p>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Valor do Pagamento (R$)</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={confirmValueStr}
                        onChange={(e) => setConfirmValueStr(handleMaskMoney(e.target.value))}
                        className="w-full bg-slate-950/60 border border-white/5 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-100 text-sm px-4 py-3 rounded-xl font-mono tabular-nums"
                      />
                    </div>

                    <div className="flex gap-3">
                      <button
                        id="modal-confirm-pay-btn"
                        onClick={handleApplyPayment}
                        className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-xl text-[11px] uppercase tracking-wider transition-colors cursor-pointer"
                      >
                        Marcar como Pago
                      </button>
                      <button
                        onClick={() => setIsPayOpen(false)}
                        className="px-4 py-3 rounded-xl bg-slate-900 border border-white/15 text-slate-400 hover:text-white text-[11px] font-bold cursor-pointer"
                      >
                        Voltar
                      </button>
                    </div>
                  </>
                )}
              </motion.div>
            </div>
          </AnimatePresence>
        );
      })()}

      {/* Central de Ganhos: Renda Mensal e Ganhos Extras */}
      <GanhosModal
        isOpen={isIncomeOpen}
        onClose={() => setIsIncomeOpen(false)}
        currentMonthKey={currentMonthKey}
        settings={settings}
        theme={theme}
        initialEnv={ganhosInitialEnv}
        onSaveMonthlyIncome={handleSaveMonthlyIncome}
        onSaveMonthlyIncomeForMonth={handleSaveMonthlyIncomeForMonth}
        onAddExtraEarning={handleAddExtraEarning}
        onDeleteExtraEarning={handleDeleteExtraEarning}
        showToast={triggerToast}
      />

      {/* Ambiente Completo em Tela Cheia: Cobranças & Valores a Receber */}
      <CobrancasWorkspace
        isOpen={isCobrancasOpen}
        onClose={() => setIsCobrancasOpen(false)}
        currentMonthKey={currentMonthKey}
        onChangeMonth={handleMonthTurn}
        settings={settings}
        theme={theme}
        onAddCobranca={handleAddCobranca}
        onEditCobranca={handleEditCobranca}
        onRegisterCobrancaPayment={handleRegisterCobrancaPayment}
        onDeleteCobrancaPayment={handleDeleteCobrancaPayment}
        onToggleCobrancaStatus={handleToggleCobrancaStatus}
        onDeleteCobranca={handleDeleteCobranca}
        showToast={triggerToast}
      />

      {/* Área do Usuário: Meu Perfil (Nome de usuário, dados da conta e senha) */}
      <UserProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        user={user}
        userProfile={userProfile}
        theme={theme}
        isVIP={isVIP}
        hasActiveSubscription={hasActiveSubscription}
        subExpiryFormatted={subExpiryDetails?.expiryFormatted || null}
        onProfileUpdated={(newUsername: string) => {
          setUserProfile((prev: any) => {
            const updated = {
              ...(prev || {}),
              uid: user?.uid || '',
              email: user?.email || '',
              username: newUsername,
              displayName: newUsername,
              username_configured: true,
              needs_username_prompt: false
            };
            if (user?.uid) {
              saveLocalUserCache(user.uid, 'profile', updated);
            }
            return updated;
          });
        }}
        showToast={triggerToast}
      />

      {/* Lateral Menu Drawer (Mobile & Responsive) */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <div className="fixed inset-0 z-[70] flex justify-end">
            {/* Backdrop overlay */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setIsMobileMenuOpen(false)}
              className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs cursor-pointer"
            />

            {/* Sliding Panel */}
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
              className={`relative z-10 w-72 sm:w-80 max-w-[85vw] h-full flex flex-col shadow-2xl border-l backdrop-blur-2xl ${
                theme === 'light'
                  ? 'bg-white/98 border-slate-200 text-slate-900 shadow-slate-900/20'
                  : 'bg-[#0b0f1a]/98 border-white/10 text-white shadow-black/80'
              }`}
            >
              {/* Drawer Header */}
              <div className="p-4 border-b border-slate-100 dark:border-white/5 flex items-center justify-between">
                <div className="flex items-center gap-2.5 truncate">
                  <div className="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/25 flex items-center justify-center text-indigo-400 font-black text-sm shrink-0">
                    {(userProfile?.username || userProfile?.name || user?.displayName || user?.email || 'F').charAt(0).toUpperCase()}
                  </div>
                  <div className="truncate text-left">
                    <p className="text-xs font-bold truncate leading-tight">
                      {userProfile?.username || userProfile?.name || user?.displayName || 'Minha Conta'}
                    </p>
                    <p className="text-[10px] text-slate-400 truncate mt-0.5">
                      {user?.email || ''}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`w-8 h-8 rounded-xl flex items-center justify-center transition-colors cursor-pointer border shrink-0 ${
                    theme === 'light'
                      ? 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200'
                      : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                  }`}
                  aria-label="Fechar menu"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Drawer Content / List of Options */}
              <div className="flex-1 p-3 space-y-2 overflow-y-auto">
                <div className="px-2 py-1 text-[10px] font-black uppercase tracking-widest text-slate-400 text-left">
                  Menu Principal
                </div>

                {/* Option: Meu Perfil */}
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    setIsProfileModalOpen(true);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-xs font-bold transition-all cursor-pointer text-left border ${
                    isProfileModalOpen
                      ? theme === 'light'
                        ? 'bg-indigo-50 text-indigo-700 border-indigo-200 shadow-xs'
                        : 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30'
                      : theme === 'light'
                      ? 'bg-slate-50/70 hover:bg-slate-100 text-slate-700 border-slate-200/60'
                      : 'bg-white/5 hover:bg-white/10 text-slate-200 border-white/5'
                  }`}
                >
                  <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                    <UserIcon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 truncate">
                    <span className="block text-xs font-extrabold">Meu Perfil</span>
                    <span className="block text-[10px] font-normal text-slate-400 truncate">
                      Nome de usuário, conta e senha
                    </span>
                  </div>
                </button>

                {/* Option: Ganhos & Renda Mensal */}
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    handleOpenIncome();
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-xs font-bold transition-all cursor-pointer text-left border ${
                    isIncomeOpen
                      ? theme === 'light'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 shadow-xs'
                        : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                      : theme === 'light'
                      ? 'bg-slate-50/70 hover:bg-slate-100 text-slate-700 border-slate-200/60'
                      : 'bg-white/5 hover:bg-white/10 text-slate-200 border-white/5'
                  }`}
                >
                  <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                    <DollarSign className="w-4 h-4" />
                  </div>
                  <div className="flex-1 truncate">
                    <span className="block text-xs font-extrabold">{t('ganhos', 'Ganhos & Renda')}</span>
                    <span className="block text-[10px] font-normal text-slate-400 truncate">
                      Salário, saldo inicial e ganhos extras
                    </span>
                  </div>
                </button>

                {/* Option: Radar do Dia & Alertas */}
                {(() => {
                  const radarAlertsCount = expiringBillsList.length + realTodayRadar.cobrancasTotals.pendingCount;
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        setIsMobileMenuOpen(false);
                        setIsExpiringBillsModalOpen(true);
                      }}
                      className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-xs font-bold transition-all cursor-pointer text-left border ${
                        theme === 'light'
                          ? 'bg-slate-50/70 hover:bg-slate-100 text-slate-700 border-slate-200/60'
                          : 'bg-white/5 hover:bg-white/10 text-slate-200 border-white/5'
                      }`}
                    >
                      <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                        <Bell className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-extrabold truncate">Radar do Dia & Alertas</span>
                          <span
                            className={`text-[9.5px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md shrink-0 font-mono ${
                              radarAlertsCount > 0
                                ? 'bg-amber-500/20 text-amber-400'
                                : 'bg-emerald-500/20 text-emerald-400'
                            }`}
                          >
                            {radarAlertsCount > 0 ? `${radarAlertsCount}` : 'Em dia'}
                          </span>
                        </div>
                        <span className="block text-[10px] font-normal text-slate-400 truncate mt-0.5">
                          Vencimentos, cobranças e metas
                        </span>
                      </div>
                    </button>
                  );
                })()}

                {/* Option: Status do Plano (Quantidade de dias a vencer + aviso para renovação antecipada) */}
                {(() => {
                  const daysLeft = hasActiveSubscription
                    ? (subExpiryDetails?.diffDays ?? 0)
                    : isWithinFiveDaysTrial
                    ? (freeTrialExpiryDetails?.diffDays ?? 0)
                    : 0;

                  const daysLabel = isVIP
                    ? 'VIP'
                    : hasActiveSubscription && subExpiryDetails
                    ? subExpiryDetails.diffHours <= 24
                      ? 'Vence hoje'
                      : subExpiryDetails.diffDays === 1
                      ? '1 dia'
                      : `${subExpiryDetails.diffDays} dias`
                    : isWithinFiveDaysTrial && freeTrialExpiryDetails
                    ? freeTrialExpiryDetails.diffHours <= 24
                      ? 'Últimas horas'
                      : freeTrialExpiryDetails.diffDays === 1
                      ? '1 dia'
                      : `${freeTrialExpiryDetails.diffDays} dias`
                    : 'Expirado';

                  const isUrgent = hasActiveSubscription && subExpiryDetails ? subExpiryDetails.diffDays <= 5 : !isVIP && !hasActiveSubscription;

                  const statusTitle = isVIP
                    ? 'Plano VIP Ativo'
                    : hasActiveSubscription
                    ? 'Plano Premium Ativo'
                    : isWithinFiveDaysTrial
                    ? 'Teste Gratuito'
                    : 'Plano Expirado';

                  const statusSubtitle = isVIP
                    ? 'Acesso ilimitado • Ver planos'
                    : hasActiveSubscription && subExpiryDetails
                    ? `Vence em ${subExpiryDetails.expiryFormatted} • ${
                        subExpiryDetails.diffDays <= 5 ? 'Renovar agora' : 'Clique para renovar'
                      }`
                    : isWithinFiveDaysTrial && freeTrialExpiryDetails
                    ? `Expira em ${freeTrialExpiryDetails.expiryFormatted} • Assinar plano`
                    : '0 dias restantes • Ativar plano';

                  const handlePlanCardClick = () => {
                    setIsMobileMenuOpen(false);

                    if (isVIP) {
                      setConfirmModal({
                        isOpen: true,
                        title: 'Você já possui acesso VIP',
                        message:
                          'Sua conta já tem acesso VIP liberado sem necessidade de renovação. Deseja mesmo visualizar os planos de pagamento?',
                        confirmText: 'Ver Planos',
                        cancelText: 'Voltar',
                        classNameConfirm: 'bg-amber-500 hover:bg-amber-600 text-slate-950',
                        onConfirm: () => {
                          setConfirmModal(prev => ({ ...prev, isOpen: false }));
                          setShowPaymentInfoModal(true);
                        }
                      });
                      return;
                    }

                    if (hasActiveSubscription && subExpiryDetails && subExpiryDetails.diffDays > 5) {
                      setConfirmModal({
                        isOpen: true,
                        title: `Ainda restam ${subExpiryDetails.diffDays} dias ativos`,
                        message: `Seu plano Premium ainda está ativo por ${subExpiryDetails.daysText} (válido até ${subExpiryDetails.expiryFormatted}). Tem certeza que deseja renovar antecipadamente ou escolher outro plano agora?`,
                        confirmText: 'Sim, Quero Renovar',
                        cancelText: 'Manter Atual',
                        classNameConfirm: 'bg-emerald-600 hover:bg-emerald-700 text-white',
                        onConfirm: () => {
                          setConfirmModal(prev => ({ ...prev, isOpen: false }));
                          setShowPaymentInfoModal(true);
                        }
                      });
                      return;
                    }

                    setShowPaymentInfoModal(true);
                  };

                  return (
                    <button
                      type="button"
                      onClick={handlePlanCardClick}
                      className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-xs font-bold transition-all cursor-pointer text-left border ${
                        isVIP
                          ? theme === 'light'
                            ? 'bg-amber-50/90 hover:bg-amber-100/80 text-amber-900 border-amber-200'
                            : 'bg-amber-500/10 hover:bg-amber-500/15 text-amber-200 border-amber-500/25'
                          : hasActiveSubscription
                          ? isUrgent
                            ? theme === 'light'
                              ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-200'
                              : 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-200 border-amber-500/30'
                            : theme === 'light'
                            ? 'bg-emerald-50/90 hover:bg-emerald-100/80 text-emerald-900 border-emerald-200'
                            : 'bg-emerald-500/10 hover:bg-emerald-500/15 text-emerald-200 border-emerald-500/25'
                          : isWithinFiveDaysTrial
                          ? theme === 'light'
                            ? 'bg-sky-50/80 hover:bg-sky-100/80 text-sky-900 border-sky-200'
                            : 'bg-sky-500/10 hover:bg-sky-500/15 text-sky-200 border-sky-500/25'
                          : theme === 'light'
                          ? 'bg-rose-50 hover:bg-rose-100 text-rose-900 border-rose-200'
                          : 'bg-rose-500/10 hover:bg-rose-500/15 text-rose-200 border-rose-500/25'
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                          isVIP
                            ? 'bg-amber-500/20 text-amber-400'
                            : hasActiveSubscription
                            ? isUrgent
                              ? 'bg-amber-500/20 text-amber-400'
                              : 'bg-emerald-500/20 text-emerald-400'
                            : isWithinFiveDaysTrial
                            ? 'bg-sky-500/15 text-sky-400'
                            : 'bg-rose-500/15 text-rose-400'
                        }`}
                      >
                        {isVIP ? (
                          <Crown className="w-4 h-4" />
                        ) : hasActiveSubscription ? (
                          <Sparkles className="w-4 h-4" />
                        ) : isWithinFiveDaysTrial ? (
                          <Clock className="w-4 h-4" />
                        ) : (
                          <AlertCircle className="w-4 h-4" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-extrabold truncate">{statusTitle}</span>
                          <span
                            className={`text-[9.5px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md shrink-0 font-mono ${
                              isVIP
                                ? 'bg-amber-500/20 text-amber-400'
                                : hasActiveSubscription
                                ? daysLeft <= 5
                                  ? 'bg-amber-500/20 text-amber-400'
                                  : 'bg-emerald-500/20 text-emerald-400'
                                : isWithinFiveDaysTrial
                                ? 'bg-sky-500/20 text-sky-400'
                                : 'bg-rose-500/20 text-rose-400'
                            }`}
                          >
                            {daysLabel}
                          </span>
                        </div>
                        <span className="block text-[10px] font-normal text-slate-400 truncate mt-0.5">
                          {statusSubtitle}
                        </span>
                      </div>
                    </button>
                  );
                })()}

                {/* Option: Instalar Sistema como App (Hidden automatically if already running as installed standalone app) */}
                {!isPWAInstalled && (
                  <button
                    type="button"
                    onClick={async () => {
                      setIsMobileMenuOpen(false);
                      if (isPWAInstallable) {
                        const result = await promptPWAInstall();
                        if (result === 'accepted') {
                          triggerToast('FinançasPro instalado com sucesso no seu aparelho!', 'success');
                        }
                        return;
                      }
                      setIsPWAInstallGuideOpen(true);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-xs font-bold transition-all cursor-pointer text-left border ${
                      theme === 'light'
                        ? 'bg-emerald-50/90 hover:bg-emerald-100 text-emerald-900 border-emerald-200 shadow-xs'
                        : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-200 border-emerald-500/25'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                      <Download className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-extrabold truncate">Instalar como App</span>
                        {isPWAInstallable && (
                          <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-emerald-500 text-slate-950 shrink-0">
                            1 Clique
                          </span>
                        )}
                      </div>
                      <span className="block text-[10px] font-normal text-slate-400 truncate mt-0.5">
                        {isPWAInstallable ? 'Instalação rápida na tela inicial' : 'Adicionar atalho direto no aparelho'}
                      </span>
                    </div>
                  </button>
                )}

                {/* Option: Ajustes (Configurações) */}
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('settings');
                    setIsMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-xs font-bold transition-all cursor-pointer text-left border ${
                    activeTab === 'settings'
                      ? theme === 'light'
                        ? 'bg-indigo-50 text-indigo-700 border-indigo-200 shadow-xs'
                        : 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30'
                      : theme === 'light'
                      ? 'bg-slate-50/70 hover:bg-slate-100 text-slate-700 border-slate-200/60'
                      : 'bg-white/5 hover:bg-white/10 text-slate-200 border-white/5'
                  }`}
                >
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                    activeTab === 'settings'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-indigo-500/15 text-indigo-400'
                  }`}>
                    <Settings className="w-4 h-4" />
                  </div>
                  <div className="flex-1 truncate">
                    <span className="block text-xs font-extrabold">{t('ajustes', 'Ajustes')}</span>
                    <span className="block text-[10px] font-normal text-slate-400 truncate">
                      Preferências, idioma, tema e alertas
                    </span>
                  </div>
                </button>

                {/* Option: Admin Panel (Authorized only) */}
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('admin');
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-xs font-bold transition-all cursor-pointer text-left border ${
                      activeTab === 'admin'
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                        : theme === 'light'
                        ? 'bg-slate-50/70 hover:bg-slate-100 text-slate-700 border-slate-200/60'
                        : 'bg-white/5 hover:bg-white/10 text-slate-200 border-white/5'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                      <Crown className="w-4 h-4" />
                    </div>
                    <div className="flex-1 truncate">
                      <span className="flex items-center gap-2 text-xs font-extrabold">
                        <span>Painel Admin</span>
                        {adminUnreadNewUsersCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-emerald-500 text-white text-[9px] font-black leading-none">
                            {adminUnreadNewUsersCount} novo{adminUnreadNewUsersCount > 1 ? 's' : ''}
                          </span>
                        )}
                      </span>
                      <span className="block text-[10px] font-normal text-slate-400 truncate">
                        Gerenciamento administrativo
                      </span>
                    </div>
                  </button>
                )}
              </div>

              {/* Drawer Footer - Option: Sair do Sistema (Listed Last) */}
              <div className="p-3 border-t border-slate-100 dark:border-white/5">
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    handleUserLogout();
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-xs font-bold transition-all cursor-pointer text-left border ${
                    theme === 'light'
                      ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
                      : 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border-rose-500/20'
                  }`}
                >
                  <div className="w-8 h-8 rounded-xl bg-rose-500/15 text-rose-400 flex items-center justify-center shrink-0">
                    <LogOut className="w-4 h-4" />
                  </div>
                  <div className="flex-1 truncate">
                    <span className="block text-xs font-black">{t('sair', 'Sair do Sistema')}</span>
                    <span className="block text-[10px] font-normal opacity-70 truncate">
                      Encerrar sessão com segurança
                    </span>
                  </div>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Guided PWA Install Fallback Modal (iOS Safari / Desktop / Preview) */}
      <AnimatePresence>
        {isPWAInstallGuideOpen && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsPWAInstallGuideOpen(false)}
              className="fixed inset-0 bg-slate-950/80 backdrop-blur-md"
            />

            <motion.div
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              transition={{ type: 'spring', duration: 0.35 }}
              className={`w-full max-w-sm rounded-3xl p-5 sm:p-6 shadow-2xl relative z-10 space-y-4 border ${
                theme === 'light'
                  ? 'bg-white border-slate-200 text-slate-900'
                  : 'bg-[#0f1524] border-emerald-500/25 text-white'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-display font-black text-sm tracking-tight">
                      Instalar FinançasPro como App
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      {isIOSDevice ? 'Passo rápido no iPhone / iPad' : 'Atalho direto na tela inicial'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsPWAInstallGuideOpen(false)}
                  className="p-1.5 rounded-xl bg-slate-800/70 hover:bg-slate-700 text-slate-400 hover:text-white cursor-pointer border-none"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {isIOSDevice ? (
                <div className={`p-3.5 rounded-2xl border space-y-2.5 text-xs ${
                  theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/70 border-white/10'
                }`}>
                  <div className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 font-black text-[11px] flex items-center justify-center shrink-0">1</span>
                    <p className="leading-relaxed">
                      Toque no botão <strong className="inline-flex items-center gap-1 text-indigo-400"><Share className="w-3.5 h-3.5 inline" /> Compartilhar</strong> na barra do Safari.
                    </p>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 font-black text-[11px] flex items-center justify-center shrink-0">2</span>
                    <p className="leading-relaxed">
                      Role para baixo e toque em <strong className="inline-flex items-center gap-1 text-emerald-400"><PlusSquare className="w-3.5 h-3.5 inline" /> Adicionar à Tela de Início</strong>.
                    </p>
                  </div>
                </div>
              ) : isAppInIframe ? (
                <div className={`p-3.5 rounded-2xl border space-y-3 text-xs ${
                  theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/70 border-white/10'
                }`}>
                  <p className="leading-relaxed text-slate-300">
                    Para ativar a instalação direta do app, abra o sistema diretamente no navegador fora desta pré-visualização:
                  </p>
                  <a
                    href={typeof window !== 'undefined' ? window.location.href : '/'}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setIsPWAInstallGuideOpen(false)}
                    className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 no-underline transition-all"
                  >
                    <span>Abrir no Navegador</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              ) : (
                <div className={`p-3.5 rounded-2xl border space-y-2.5 text-xs ${
                  theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/70 border-white/10'
                }`}>
                  <div className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 font-black text-[11px] flex items-center justify-center shrink-0">1</span>
                    <p className="leading-relaxed">
                      Abra o menu do navegador (<strong>⋮</strong>) ou toque no ícone de <strong>Instalar</strong> na barra de endereço.
                    </p>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 font-black text-[11px] flex items-center justify-center shrink-0">2</span>
                    <p className="leading-relaxed">
                      Selecione <strong className="text-emerald-400">Instalar FinançasPro</strong> ou <strong>Adicionar à tela inicial</strong>.
                    </p>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => setIsPWAInstallGuideOpen(false)}
                className={`w-full py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer border transition-colors ${
                  theme === 'light'
                    ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
                    : 'bg-slate-900 hover:bg-slate-800 border-white/10 text-slate-200'
                }`}
              >
                Entendi
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Logout Elegant Interactive Alert Modal */}
      {isLogoutOpen && (
        <AnimatePresence shadow-none="true">
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsLogoutOpen(false)}
              className="fixed inset-0 bg-slate-950/80 backdrop-blur-md"
            />
            
            <motion.div
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              transition={{ type: 'spring', duration: 0.4 }}
              className={`w-full max-w-sm rounded-3xl p-6 shadow-2xl relative z-10 text-center space-y-5 border transition-all ${
                theme === 'light' 
                  ? 'bg-white border-slate-200 text-slate-900 shadow-slate-100/30' 
                  : 'bg-[#0f1524] border-white/10 text-white'
              }`}
            >
              {/* Logout Icon Graphic */}
              <div className={`mx-auto w-12 h-12 rounded-2xl flex items-center justify-center border transition-all ${
                theme === 'light'
                  ? 'bg-rose-50 border-rose-100 text-rose-650'
                  : 'bg-rose-500/10 border-rose-500/20 text-rose-400'
              }`}>
                <LogOut className="w-5 h-5" />
              </div>

              <div className="space-y-2">
                <h4 className="font-display font-black text-sm uppercase tracking-wider">
                  {t('sairDoSistema', 'Sair do Sistema?')}
                </h4>
                <p className={`text-xs leading-relaxed ${
                  theme === 'light' ? 'text-slate-500' : 'text-slate-400'
                }`}>
                  {t('desconectarSessaoAviso', 'Ao desconectar, sua sessão segura será imediatamente finalizada e você precisará se autenticar novamente para visualizar o painel das suas economias.')}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2 pt-2">
                <button
                  id="confirm-logout-btn"
                  onClick={executeLogout}
                  className="w-full bg-rose-600 hover:bg-rose-700 text-white font-bold py-3 text-xs uppercase tracking-wider transition-all duration-200 cursor-pointer shadow-lg shadow-rose-600/10 active:scale-[0.98] rounded-xl"
                >
                  {t('simDesconectar', 'Sim, Desconectar')}
                </button>
                <button
                  onClick={() => setIsLogoutOpen(false)}
                  className={`w-full py-3 rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer border transition-all duration-200 ${
                    theme === 'light'
                      ? 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-700'
                      : 'bg-slate-900 border-white/10 hover:bg-slate-850 text-slate-400 hover:text-white'
                  }`}
                >
                  {t('cancelar', 'Cancelar')}
                </button>
              </div>
            </motion.div>
          </div>
        </AnimatePresence>
      )}

      {/* Global Confirmation Modal */}
      <AnimatePresence>
        {confirmModal.isOpen && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
              className="fixed inset-0 bg-slate-950/80 backdrop-blur-md"
            />
            
            <motion.div
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              transition={{ type: 'spring', duration: 0.4 }}
              className={`w-full max-w-sm rounded-3xl p-6 shadow-2xl relative z-10 text-center space-y-5 border transition-all ${
                theme === 'light' 
                  ? 'bg-white border-slate-200 text-slate-900 shadow-slate-100/30' 
                  : 'bg-[#0f1524] border-white/10 text-white'
              }`}
            >
              {/* Alert Warning Icon Graphic */}
              <div className={`mx-auto w-12 h-12 rounded-2xl flex items-center justify-center border transition-all ${
                theme === 'light'
                  ? 'bg-amber-50 border-amber-100 text-amber-600'
                  : 'bg-amber-500/10 border-amber-500/20 text-amber-400'
              }`}>
                <AlertCircle className="w-5 h-5 animate-pulse" />
              </div>

              <div className="space-y-2">
                <h4 className="font-display font-black text-sm uppercase tracking-wider">
                  {confirmModal.title}
                </h4>
                <p className={`text-xs leading-relaxed ${
                  theme === 'light' ? 'text-slate-500' : 'text-slate-400'
                }`}>
                  {confirmModal.message}
                </p>
              </div>

              <div className="flex flex-col gap-2 pt-2">
                {confirmModal.showThreeButtons ? (
                  <>
                    <button
                      onClick={confirmModal.onConfirm}
                      className={`w-full py-3 text-xs font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer shadow-lg active:scale-[0.98] rounded-xl ${
                        confirmModal.classNameConfirm || 'bg-indigo-600 hover:bg-indigo-700 text-white'
                      }`}
                    >
                      {confirmModal.confirmText || 'Apenas este mês'}
                    </button>
                    {confirmModal.onConfirm2 && (
                      <button
                        onClick={confirmModal.onConfirm2}
                        className={`w-full py-3 text-xs font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer shadow-lg active:scale-[0.98] rounded-xl ${
                          confirmModal.classNameConfirm2 || 'bg-rose-600 hover:bg-rose-700 text-white'
                        }`}
                      >
                        {confirmModal.confirmText2 || 'Toda a série'}
                      </button>
                    )}
                    {confirmModal.onConfirm3 && (
                      <button
                        onClick={confirmModal.onConfirm3}
                        className={`w-full py-3 text-xs font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer shadow-lg active:scale-[0.98] rounded-xl ${
                          confirmModal.classNameConfirm3 || 'bg-amber-600 hover:bg-amber-700 text-white'
                        }`}
                      >
                        {confirmModal.confirmText3 || 'Somar apenas no saldo devedor'}
                      </button>
                    )}
                    <button
                      onClick={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
                      className={`w-full py-3 rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer border transition-all duration-200 ${
                        theme === 'light'
                          ? 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-500'
                          : 'bg-slate-900 border-white/10 hover:bg-slate-850 text-slate-400 hover:text-white'
                      }`}
                    >
                      {confirmModal.cancelText || 'Cancelar'}
                    </button>
                  </>
                ) : (
                  <div className="flex flex-col sm:flex-row gap-2 w-full">
                    <button
                      id="confirm-modal-exec-btn"
                      onClick={confirmModal.onConfirm}
                      className={`w-full py-3 text-xs font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer shadow-lg active:scale-[0.98] rounded-xl ${
                        confirmModal.classNameConfirm || 'bg-indigo-600 hover:bg-indigo-700 text-white'
                      }`}
                    >
                      {confirmModal.confirmText || 'Confirmar'}
                    </button>
                    <button
                      onClick={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
                      className={`w-full py-3 rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer border transition-all duration-200 ${
                        theme === 'light'
                          ? 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-700'
                          : 'bg-slate-900 border-white/10 hover:bg-slate-850 text-slate-400 hover:text-white'
                      }`}
                    >
                      {confirmModal.cancelText || 'Cancelar'}
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* UNIFIED FULLY-RESPONSIVE DOCKED BOTTOM BAR (MOBILE) */}
      <div className={`fixed bottom-0 left-0 right-0 z-50 border-t backdrop-blur-xl transition-all duration-300 lg:hidden ${
        theme === 'light' 
          ? 'bg-white/95 border-slate-200/80 shadow-[0_-8px_30px_rgb(0,0,0,0.04)] text-slate-850' 
          : 'bg-[#090d1af5] border-white/5 shadow-[0_-8px_30px_rgb(0,0,0,0.4)] text-slate-100'
      } px-1 pb-safe pt-1.5 flex items-center justify-around h-16`}>
        <div className="max-w-4xl w-full mx-auto flex items-center justify-around h-full">
          {( () => {
            const tabs = [
              { id: 'dashboard', val: t('dashboard'), icon: LayoutDashboard },
              { id: 'contas', val: t('fixas'), icon: Receipt },
              { id: 'variaveis', val: t('variados'), icon: Coins },
              { id: 'parcelas', val: t('parcelados'), icon: CreditCard },
              { id: 'cobrancas', val: 'Cobranças', icon: HandCoins },
              { id: 'goals', val: t('metas'), icon: Target }
            ];
            return tabs;
          })().map((tab) => {
            const isSelected = tab.id === 'cobrancas' ? isCobrancasOpen : (!isCobrancasOpen && activeTab === tab.id);
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  if (tab.id === 'cobrancas') {
                    handleOpenCobrancas();
                  } else {
                    setIsCobrancasOpen(false);
                    setActiveTab(tab.id as any);
                  }
                }}
                className="flex flex-col items-center justify-center flex-1 min-w-0 min-h-[44px] h-full py-1 px-0.5 cursor-pointer relative group transition-colors"
              >
                <div className={`relative p-1.5 rounded-xl transition-colors duration-150 ${
                  isSelected 
                    ? theme === 'light'
                      ? 'text-indigo-600 font-bold' 
                      : 'text-indigo-300 font-bold'
                    : theme === 'light'
                      ? 'text-slate-500 group-hover:text-slate-800'
                      : 'text-slate-400 group-hover:text-white'
                }`}>
                  {isSelected && (
                    <motion.div
                      layoutId="mobile-nav-active"
                      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                      className={`absolute inset-0 rounded-xl ${
                        theme === 'light' ? 'bg-indigo-50' : 'bg-indigo-500/20'
                      }`}
                    />
                  )}
                  <Icon className={`w-5 h-5 relative z-10 ${tab.id === 'cobrancas' && !isSelected ? 'text-amber-500' : ''}`} />
                  {tab.id === 'cobrancas' && pendingCobrancasCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 z-20 min-w-[15px] h-3.5 px-1 rounded-full text-[8.5px] font-black bg-amber-500 text-slate-950 flex items-center justify-center font-mono tabular-nums leading-none shadow-xs ring-1 ring-white dark:ring-slate-950">
                      {pendingCobrancasCount > 9 ? '9+' : pendingCobrancasCount}
                    </span>
                  )}
                </div>
                <span className={`text-[8.5px] xs:text-[9px] font-black tracking-tight mt-0.5 transition-colors truncate max-w-full ${
                  isSelected 
                    ? theme === 'light' ? 'text-indigo-600 font-extrabold' : 'text-indigo-300 font-extrabold'
                    : theme === 'light' ? 'text-slate-500 font-semibold' : 'text-slate-400 font-semibold'
                }`}>
                  {tab.val}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      {showPaymentInfoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-45"
            onClick={() => setShowPaymentInfoModal(false)}
          />
          
          <motion.div
            initial={{ scale: 0.95, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            className="bg-[#0f1524] border border-emerald-500/20 w-full max-w-md rounded-3xl p-5 sm:p-6 shadow-2xl relative z-50 flex flex-col space-y-4 text-left max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                  <Sparkles className="w-5 h-5 text-emerald-400" />
                </div>
                <div>
                  <h4 className="font-display font-black text-base text-white tracking-tight leading-snug">
                    Planos de Acesso Premium
                  </h4>
                  <p className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider">
                    Escolha o plano ideal para liberar seu acesso
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowPaymentInfoModal(false)}
                className="p-1 px-2 rounded-lg bg-slate-900 border border-white/10 text-slate-400 hover:text-white text-xs cursor-pointer transition-colors"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed font-medium">
              Selecione o plano desejado para desbloquear ou renovar seu acesso completo ao FinançasPro sem interrupções:
            </p>

            {/* Plan Cards */}
            <div className="space-y-3">
              {/* Plano 1 Mês: R$ 11,99 */}
              <button
                type="button"
                onClick={() => setSelectedPaymentPlan('1_month')}
                className={`w-full p-3.5 rounded-2xl border text-left transition-all cursor-pointer relative ${
                  selectedPaymentPlan === '1_month'
                    ? 'bg-emerald-500/10 border-emerald-500/60 shadow-lg shadow-emerald-500/10'
                    : 'bg-slate-950/60 border-white/10 hover:border-emerald-500/30'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <div className={`w-4 h-4 rounded-full border mt-0.5 flex items-center justify-center transition-colors shrink-0 ${
                      selectedPaymentPlan === '1_month'
                        ? 'border-emerald-500 bg-emerald-500'
                        : 'border-slate-600 bg-transparent'
                    }`}>
                      {selectedPaymentPlan === '1_month' && <div className="w-1.5 h-1.5 rounded-full bg-slate-950" />}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-white">Plano 1 Mês</span>
                        <span className="text-[9px] bg-slate-800 text-slate-300 font-bold px-2 py-0.5 rounded-full border border-white/10">30 Dias</span>
                      </div>
                      <p className="text-[11px] text-slate-300 mt-0.5">
                        Acesso Premium por 30 dias
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-lg font-black text-emerald-400">R$ 11,99</span>
                    <span className="text-[10px] text-slate-400 font-semibold block">/ 1 mês</span>
                  </div>
                </div>
              </button>

              {/* Plano 3 Meses: R$ 35,97 */}
              <button
                type="button"
                onClick={() => setSelectedPaymentPlan('3_months')}
                className={`w-full p-3.5 rounded-2xl border text-left transition-all cursor-pointer relative ${
                  selectedPaymentPlan === '3_months'
                    ? 'bg-sky-500/10 border-sky-500/70 shadow-lg shadow-sky-500/10'
                    : 'bg-slate-950/60 border-white/10 hover:border-sky-500/30'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <div className={`w-4 h-4 rounded-full border mt-0.5 flex items-center justify-center transition-colors shrink-0 ${
                      selectedPaymentPlan === '3_months'
                        ? 'border-sky-400 bg-sky-400'
                        : 'border-slate-600 bg-transparent'
                    }`}>
                      {selectedPaymentPlan === '3_months' && <div className="w-1.5 h-1.5 rounded-full bg-slate-950" />}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-white">Plano 3 Meses</span>
                        <span className="text-[9px] bg-sky-500/20 text-sky-300 font-bold px-2 py-0.5 rounded-full border border-sky-500/30">90 Dias</span>
                      </div>
                      <p className="text-[11px] text-slate-300 mt-0.5">
                        Acesso Premium por 90 dias (3 meses)
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-lg font-black text-sky-400">R$ 35,97</span>
                    <span className="text-[10px] text-slate-400 font-semibold block">/ 3 meses</span>
                  </div>
                </div>
              </button>

              {/* Plano 6 Meses Promocional: R$ 71,94 */}
              <button
                type="button"
                onClick={() => setSelectedPaymentPlan('6_months')}
                className={`w-full p-3.5 rounded-2xl border text-left transition-all cursor-pointer relative ${
                  selectedPaymentPlan === '6_months'
                    ? 'bg-amber-500/10 border-amber-500/70 shadow-lg shadow-amber-500/10'
                    : 'bg-slate-950/60 border-white/10 hover:border-amber-500/30'
                }`}
              >
                <div className="absolute -top-2.5 right-4 bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full shadow-md">
                  🔥 Promocional
                </div>

                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <div className={`w-4 h-4 rounded-full border mt-0.5 flex items-center justify-center transition-colors shrink-0 ${
                      selectedPaymentPlan === '6_months'
                        ? 'border-amber-400 bg-amber-400'
                        : 'border-slate-600 bg-transparent'
                    }`}>
                      {selectedPaymentPlan === '6_months' && <div className="w-1.5 h-1.5 rounded-full bg-slate-950" />}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-white">Plano 6 Meses Promocional</span>
                        <span className="text-[9px] bg-amber-500/20 text-amber-300 font-bold px-2 py-0.5 rounded-full border border-amber-500/30">180 Dias</span>
                      </div>
                      <p className="text-[11px] text-slate-300 mt-0.5">
                        Acesso Premium por 180 dias (6 meses)
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-lg font-black text-amber-400">R$ 71,94</span>
                    <span className="text-[10px] text-slate-400 font-semibold block">/ 6 meses</span>
                  </div>
                </div>
              </button>
            </div>

            <div className="space-y-1.5 pt-1">
              <div className="flex items-center gap-2 text-[10.5px] text-slate-200">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Acesso imediato e completo liberado automaticamente</span>
              </div>
              <div className="flex items-center gap-2 text-[10.5px] text-slate-200">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Pagamento 100% seguro via Mercado Pago (Pix, Cartão ou Boleto)</span>
              </div>
            </div>

            <div className="flex gap-2.5 text-center text-xs pt-1">
              <button
                type="button"
                onClick={() => setShowPaymentInfoModal(false)}
                className="flex-1 py-3 rounded-xl bg-slate-900 hover:bg-slate-850 border border-white/10 text-slate-400 font-bold uppercase tracking-wider transition-colors cursor-pointer text-[10px]"
              >
                Voltar
              </button>
              <button
                type="button"
                disabled={checkoutLoading}
                onClick={() => handleDynamicMercadoPagoCheckout(selectedPaymentPlan)}
                className={`flex-2 font-black py-3 px-3 rounded-xl uppercase tracking-wider shadow-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer border-none text-[10px] disabled:opacity-60 disabled:cursor-not-allowed ${
                  selectedPaymentPlan === '6_months'
                    ? 'bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-300 hover:to-orange-300 shadow-amber-500/25 text-slate-950'
                    : selectedPaymentPlan === '3_months'
                      ? 'bg-gradient-to-r from-sky-400 to-cyan-400 hover:from-sky-300 hover:to-cyan-300 shadow-sky-500/25 text-slate-950'
                      : 'bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 shadow-emerald-500/25 text-slate-950'
                }`}
              >
                <span>
                  {checkoutLoading
                    ? "Carregando..."
                    : selectedPaymentPlan === '6_months'
                      ? "Ir para o Pagamento • R$ 71,94 (6 Meses)"
                      : selectedPaymentPlan === '3_months'
                        ? "Ir para o Pagamento • R$ 35,97 (3 Meses)"
                        : "Ir para o Pagamento • R$ 11,99 (1 Mês)"}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              disabled={autoSyncingPayment}
              onClick={() => syncMercadoPagoPaymentNow(true)}
              className="w-full py-2 px-3 rounded-xl bg-indigo-600/15 hover:bg-indigo-600/25 border border-indigo-500/30 text-indigo-300 font-bold text-[10.5px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3 h-3 ${autoSyncingPayment ? 'animate-spin' : ''}`} />
              <span>{autoSyncingPayment ? 'Consultando Mercado Pago...' : 'Já efetuou o pagamento? Sincronizar agora'}</span>
            </button>
          </motion.div>
        </div>
      )}

      {showCelebrationModal && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-xl z-45"
            onClick={() => {
              setShowCelebrationModal(false);
              setCelebratedTx(null);
            }}
          />
          
          <motion.div
            initial={{ scale: 0.9, y: 30, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.9, y: 30, opacity: 0 }}
            transition={{ type: 'spring', bounce: 0.3 }}
            className={`w-full max-w-md rounded-3xl p-8 shadow-2xl relative z-50 text-center space-y-6 border transition-all ${
              theme === 'light'
                ? 'bg-white border-emerald-100 text-slate-900 shadow-emerald-100/40'
                : 'bg-gradient-to-b from-slate-900 to-[#0e1627] border-emerald-500/20 text-white shadow-emerald-500/10'
            }`}
          >
            {/* Animated Celebration Icon */}
            <div className="relative mx-auto w-20 h-20 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-3xl shadow-lg shadow-emerald-500/15 animate-bounce">
              🏆
              <span className="absolute -top-1 -right-1 text-base">✨</span>
              <span className="absolute -bottom-1 -left-1 text-base">🎉</span>
            </div>

            <div className="space-y-3">
              <span className="text-[10px] text-emerald-400 font-extrabold uppercase tracking-widest bg-emerald-500/10 border border-emerald-400/25 px-3 py-1 rounded-full inline-flex items-center gap-1.5 justify-center">
                🎉 Objetivo Concluído!
              </span>
              <h2 className={`font-display font-black text-xl leading-tight ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>
                Parabéns pela competência por ter pago todo parcelamento!
              </h2>
              <div className={`p-4 rounded-2xl text-left border ${
                theme === 'light' ? 'bg-slate-50 border-slate-100' : 'bg-slate-950/40 border-white/5'
              }`}>
                <div className="text-[11px] text-slate-500 uppercase font-black tracking-wider">Lançamento quitado:</div>
                <div className={`text-base font-bold mt-0.5 truncate ${theme === 'light' ? 'text-slate-800' : 'text-white'}`}>
                  {celebratedTx?.name || 'Gasto Parcelado'}
                </div>
                {celebratedTx?.amount && (
                  <div className="text-xs text-slate-400 mt-1">
                    Valor total original: <strong className="font-semibold text-emerald-400">{formatCurrency(celebratedTx.amount)}</strong>
                  </div>
                )}
              </div>
              <p className={`text-xs leading-relaxed ${theme === 'light' ? 'text-slate-600' : 'text-slate-400'}`}>
                Você atingiu a liquidação total desse planejamento financeiro e demonstrou excelente responsabilidade econômica. Cada parcelamento finalizado é um grande passo rumo à sua liberdade e tranquilidade! Continue guiando seus gastos com precisão. 🏆✨
              </p>
            </div>

            <button
              onClick={() => {
                setShowCelebrationModal(false);
                setCelebratedTx(null);
              }}
              className="w-full py-3.5 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-450 text-white font-black text-xs uppercase tracking-widest rounded-2xl transition-all cursor-pointer shadow-lg shadow-emerald-500/15 active:scale-[0.98] border-none"
            >
              Excelente, obrigado! 🌟
            </button>
          </motion.div>
        </div>
      )}

      {/* (Parcela do Mês movida para a barra de ações da aba Parcelados para não obstruir a lista) */}

      {/* Quick Installment Update Modal */}
      <AnimatePresence>
        {isQuickInstallmentOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsQuickInstallmentOpen(false)}
              className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-45"
            />
            
            <motion.div
              initial={{ scale: 0.95, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.95, y: 20, opacity: 0 }}
              className={`w-full max-w-md rounded-3xl p-6 shadow-2xl relative z-50 border transition-all ${
                theme === 'light'
                  ? 'bg-white border-slate-200 text-slate-900 shadow-slate-100/40'
                  : 'bg-[#0f1524] border-white/10 text-white shadow-black/50'
              }`}
            >
              <div className="flex items-center justify-between pb-4 border-b border-dashed border-white/5">
                <div className="flex items-center gap-2">
                  <span className="text-xl">💸</span>
                  <h4 className={`font-display font-extrabold text-sm uppercase tracking-wider ${
                    theme === 'light' ? 'text-slate-800' : 'text-white'
                  }`}>
                    Parcela deste Mês
                  </h4>
                </div>
                <button
                  onClick={() => setIsQuickInstallmentOpen(false)}
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                    theme === 'light' ? 'hover:bg-slate-100 text-slate-500' : 'hover:bg-white/5 text-slate-400'
                  }`}
                >
                  ✕
                </button>
              </div>

              {/* Form Content */}
              <div className="space-y-4 pt-4 text-left">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 flex items-center gap-1.5">
                    💳 Selecionar Parcelamento Ativo
                  </label>
                  {activeMonthTransactions.filter(t => t.type === 'parcelas').length === 0 ? (
                    <div className="p-6 text-center border border-dashed border-white/5 rounded-2xl text-slate-400 text-xs">
                      Nenhum parcelamento ativo encontrado neste mês.
                    </div>
                  ) : (
                    <select
                      value={quickInstallmentTxId}
                      onChange={(e) => {
                        const txId = e.target.value;
                        setQuickInstallmentTxId(txId);
                        const selectedTx = activeMonthTransactions.find(t => t.id === txId);
                        if (selectedTx) {
                          setQuickInstallmentValueStr(formatCurrency(selectedTx.amount));
                        }
                      }}
                      className={`w-full border focus:outline-none focus:ring-1 text-sm px-4 py-3.5 rounded-xl transition-all font-semibold ${
                        theme === 'light'
                          ? 'bg-slate-55 border-slate-200 text-slate-800 focus:border-indigo-500 focus:ring-indigo-500'
                          : 'bg-slate-950/50 border-white/5 focus:border-indigo-500 focus:ring-indigo-500 text-slate-100'
                      }`}
                    >
                      <option value="" disabled className={theme === 'light' ? 'text-slate-500' : 'text-slate-400'}>
                        Selecione o parcelamento...
                      </option>
                      {activeMonthTransactions
                        .filter(t => t.type === 'parcelas')
                        .map((t) => {
                          const idx = getInstallmentIndex(t, currentMonthKey) || 'Ativo';
                          const isPaid = (t.paid_amount || 0) >= t.amount;
                          return (
                            <option key={t.id} value={t.id} className={theme === 'light' ? 'text-slate-800' : 'text-slate-100'}>
                              {t.name} (Parcela {idx}) - {formatCurrency(t.amount)} {isPaid ? '✓' : ''}
                            </option>
                          );
                        })}
                    </select>
                  )}
                </div>

                {quickInstallmentTxId && (() => {
                  const selectedQuickTx = activeMonthTransactions.find(t => t.id === quickInstallmentTxId);
                  const isQuickPaid = Boolean(selectedQuickTx && (selectedQuickTx.amount - (selectedQuickTx.paid_amount || 0)) <= 0.009);

                  if (isQuickPaid && selectedQuickTx) {
                    return (
                      <div className="space-y-3 pt-2">
                        <div className={`p-3.5 rounded-2xl border ${
                          theme === 'light'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                            : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                        }`}>
                          <p className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5">
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>Parcela já quitada neste mês</span>
                          </p>
                          <p className="text-[11px] opacity-85 mt-1 leading-relaxed">
                            Valor pago: <strong>{displayCurrency(selectedQuickTx.paid_amount || selectedQuickTx.amount)}</strong>
                            {selectedQuickTx.paid_at ? ` em ${selectedQuickTx.paid_at}` : ''}. Marcada como paga por engano?
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await setDoc(doc(db, 'transactions', selectedQuickTx.id), {
                                ...selectedQuickTx,
                                paid_amount: 0,
                                paid_at: '',
                                updatedAt: new Date().toISOString()
                              });
                              setQuickInstallmentValueStr(formatCurrency(selectedQuickTx.amount));
                              triggerToast('Pagamento da parcela desfeito! Agora você pode lançar novamente se desejar.', 'success');
                            } catch (err) {
                              handleFirestoreError(err, OperationType.UPDATE, `transactions/${selectedQuickTx.id}`);
                            }
                          }}
                          className={`w-full py-3.5 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer border transition-all ${
                            theme === 'light'
                              ? 'bg-white hover:bg-rose-50 text-rose-600 border-rose-200'
                              : 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border-rose-500/30'
                          }`}
                        >
                          <RotateCcw className="w-4 h-4" />
                          <span>Desfazer Pagamento</span>
                        </button>
                      </div>
                    );
                  }

                  return (
                    <>
                      <div>
                        <label className="block text-[10px] font-bold text-yellow-500 uppercase tracking-widest mb-1.5 flex items-center gap-1.5">
                          💡 Valor da Parcela deste Mês
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          placeholder="R$ 0,00"
                          value={quickInstallmentValueStr}
                          onChange={(e) => {
                            let numeric = e.target.value.replace(/\D/g, "");
                            if (!numeric) {
                              setQuickInstallmentValueStr("");
                              return;
                            }
                            const valFloat = parseFloat(numeric) / 100;
                            setQuickInstallmentValueStr(formatCurrency(valFloat));
                          }}
                          className={`w-full border text-sm px-4 py-3.5 rounded-xl transition-all font-mono font-bold ${
                            theme === 'light'
                              ? 'bg-slate-50 border-yellow-500/30 focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 text-yellow-600'
                              : 'bg-slate-950/50 border-yellow-500/20 focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 text-yellow-450'
                          }`}
                        />
                        <p className="text-[10px] text-slate-400 mt-1.5 leading-relaxed">
                          Defina o valor real que será pago este mês. O sistema atualizará os cálculos de débitos automaticamente.
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-3 pt-4">
                        <button
                          onClick={async () => {
                            const val = handleParseMoney(quickInstallmentValueStr);
                            if (val <= 0) {
                              triggerToast('Por favor, digite um valor maior que zero!', 'error');
                              return;
                            }
                            const targetTx = activeMonthTransactions.find(t => t.id === quickInstallmentTxId);
                            if (!targetTx) return;

                            const updatedTx = {
                              ...targetTx,
                              amount: val,
                              paid_amount: 0,
                              paid_at: '',
                              updatedAt: new Date().toISOString()
                            };

                            try {
                              await setDoc(doc(db, 'transactions', targetTx.id), updatedTx);
                              triggerLaunchNotice({
                                txId: targetTx.id,
                                kind: 'installment',
                                badge: 'Valor Lançado',
                                title: targetTx.name,
                                subtitle: 'Parcela do mês atualizada (Aguardando pagamento)',
                                amount: val
                              });
                              setIsQuickInstallmentOpen(false);
                            } catch (err) {
                              handleFirestoreError(err, OperationType.UPDATE, `transactions/${targetTx.id}`);
                            }
                          }}
                          className={`py-3.5 rounded-2xl text-[10.5px] font-black uppercase tracking-wider transition-all cursor-pointer text-center flex items-center justify-center gap-1.5 border ${
                            theme === 'light'
                              ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                              : 'bg-white/5 hover:bg-white/10 text-slate-200 border-white/5'
                          }`}
                        >
                          ⏳ Pagar Depois
                        </button>

                        <button
                          onClick={async () => {
                            const val = handleParseMoney(quickInstallmentValueStr);
                            if (val <= 0) {
                              triggerToast('Por favor, digite um valor maior que zero!', 'error');
                              return;
                            }
                            const targetTx = activeMonthTransactions.find(t => t.id === quickInstallmentTxId);
                            if (!targetTx) return;

                            const updatedTx = {
                              ...targetTx,
                              amount: val,
                              paid_amount: val,
                              paid_at: new Date().toLocaleDateString('pt-BR') + ' às ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
                              updatedAt: new Date().toISOString()
                            };

                            try {
                              await setDoc(doc(db, 'transactions', targetTx.id), updatedTx);
                              
                              // Verificar se é a última parcela do parcelamento
                              const masterId = targetTx.masterId || targetTx.id;
                              const masterTx = transactions.find(t => t.id === masterId) || targetTx;
                              const totalOriginalBase = masterTx.total_parcelado || masterTx.amount || 0;
                              const totalExtraGasto = masterTx.extra_gasto || 0;
                              const totalOriginal = totalOriginalBase + totalExtraGasto;
                              
                              const totalPaidAcrossMonths = transactions
                                .filter(t => t.type === 'parcelas' && (t.id === masterId || t.masterId === masterId))
                                .reduce((sum, t) => sum + (t.paid_amount || 0), 0) + (val - (targetTx.paid_amount || 0));
                                
                              const totalDevedorRestante = Math.max(0, totalOriginal - totalPaidAcrossMonths);
                              const idxStr = getInstallmentIndex(targetTx, currentMonthKey) || '';
                              const isLastIdx = idxStr ? (idxStr.split('/')[0] === idxStr.split('/')[1] || idxStr.split('/')[0] === String(targetTx.installmentsCount)) : false;

                              if (isLastIdx || totalDevedorRestante <= 0.05) {
                                setCelebratedTx({ name: targetTx.name, amount: totalOriginalBase });
                                setShowCelebrationModal(true);
                              } else {
                                triggerLaunchNotice({
                                  txId: targetTx.id,
                                  kind: 'installment',
                                  badge: 'Parcela Lançada',
                                  title: targetTx.name,
                                  subtitle: idxStr ? `Parcela ${idxStr} lançada como paga` : 'Pagamento da parcela lançado',
                                  amount: val
                                });
                              }
                              
                              setIsQuickInstallmentOpen(false);
                            } catch (err) {
                              handleFirestoreError(err, OperationType.UPDATE, `transactions/${targetTx.id}`);
                            }
                          }}
                          className="py-3.5 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-450 text-white font-black text-[10.5px] uppercase tracking-wider rounded-2xl transition-all cursor-pointer shadow-lg shadow-emerald-500/15 flex items-center justify-center gap-1.5 border-none"
                        >
                          ✅ Marcar como Pago
                        </button>
                      </div>
                    </>
                  );
                })()}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Alert for new updates: Ganhos, Cobranças e Competências (Aparece apenas uma vez) */}
      <AnimatePresence>
        {showUpdateAlert && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={handleDismissUpdateAlert}
              className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-45"
            />
            
            <motion.div
              initial={{ scale: 0.95, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.95, y: 20, opacity: 0 }}
              className={`w-full max-w-lg rounded-3xl p-6 md:p-7 shadow-2xl relative z-50 border transition-all overflow-hidden ${
                theme === 'light'
                  ? 'bg-white border-slate-200 text-slate-900 shadow-slate-200/50'
                  : 'bg-[#0b0f1a] border-white/10 text-white shadow-black/80'
              }`}
            >
              {/* Background accent decorations */}
              <div className="absolute -top-16 -right-16 w-40 h-40 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
              <div className="absolute -bottom-16 -left-16 w-40 h-40 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
 
              <div className="flex items-start justify-between pb-4 border-b border-dashed border-slate-200 dark:border-white/5 relative z-10">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-500/20 to-emerald-500/20 flex items-center justify-center text-amber-400 shrink-0 border border-amber-500/30">
                    <Sparkles className="w-5 h-5 text-amber-400" />
                  </div>
                  <div>
                    <h3 className="font-display font-black text-base md:text-lg tracking-tight leading-none text-slate-900 dark:text-white">
                      Novidades no FinançasPro! ✨
                    </h3>
                    <p className="text-[10.5px] text-amber-500 font-extrabold uppercase tracking-wider mt-1.5 flex items-center gap-1">
                      <span>Agrupamento de Gastos Variáveis & Histórico por Data</span>
                    </p>
                  </div>
                </div>
                <button
                  onClick={handleDismissUpdateAlert}
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer border-none bg-transparent ${
                    theme === 'light' ? 'hover:bg-slate-100 text-slate-500' : 'hover:bg-white/5 text-slate-400'
                  }`}
                  title="Fechar"
                >
                  ✕
                </button>
              </div>

              {/* Updates List */}
              <div className="space-y-3 pt-4 pb-5 text-left relative z-10 max-h-[58vh] overflow-y-auto pr-1">
                <p className="text-xs text-slate-600 dark:text-slate-300 font-medium leading-relaxed">
                  Confira a nova melhoria que acaba de chegar para deixar o seu controle de gastos variáveis muito mais limpo, organizado e rápido de analisar:
                </p>

                <div className="space-y-2.5">
                  {/* Card 1: Agrupamento Automático */}
                  <div className={`p-3.5 rounded-2xl border flex gap-3 transition-all ${
                    theme === 'light' ? 'bg-amber-50/60 border-amber-200/90 shadow-xs' : 'bg-amber-500/10 border-amber-500/20'
                  }`}>
                    <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-500 flex items-center justify-center shrink-0 mt-0.5">
                      <Layers className="w-4.5 h-4.5 text-amber-500" />
                    </div>
                    <div>
                      <h4 className="text-xs font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">
                        1. Agrupamento Automático por Descrição
                      </h4>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium leading-relaxed mt-0.5">
                        Lançamentos com o mesmo nome (ex: <strong>"Futebol"</strong>, <strong>"Padaria"</strong>, <strong>"Combustível"</strong>) agora são agrupados automaticamente em um único cartão, mostrando a <strong>soma total acumulada</strong> e a <strong>quantidade de lançamentos</strong>.
                      </p>
                    </div>
                  </div>

                  {/* Card 2: Histórico Detalhado por Data ao Clicar */}
                  <div className={`p-3.5 rounded-2xl border flex gap-3 transition-all ${
                    theme === 'light' ? 'bg-emerald-50/50 border-emerald-200/80' : 'bg-emerald-500/10 border-emerald-500/20'
                  }`}>
                    <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                      <Calendar className="w-4.5 h-4.5 text-emerald-500" />
                    </div>
                    <div>
                      <h4 className="text-xs font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                        2. Histórico Organizado por Data ao Clicar
                      </h4>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium leading-relaxed mt-0.5">
                        Ao tocar no cartão do grupo, abre-se uma tela com <strong>todos os lançamentos organizados por data</strong>. Você pode dar baixa individual (Marcar como Pago), editar valor/data, excluir ou usar o atalho <strong>+ Adicionar Outro</strong>.
                      </p>
                    </div>
                  </div>

                  {/* Card 3: Alternador de Visualização */}
                  <div className={`p-3.5 rounded-2xl border flex gap-3 transition-all ${
                    theme === 'light' ? 'bg-indigo-50/50 border-indigo-200/80' : 'bg-indigo-500/10 border-indigo-500/20'
                  }`}>
                    <div className="w-8 h-8 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center shrink-0 mt-0.5">
                      <TrendingUp className="w-4.5 h-4.5 text-indigo-500" />
                    </div>
                    <div>
                      <h4 className="text-xs font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                        3. Alternador de Visão na Barra
                      </h4>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium leading-relaxed mt-0.5">
                        Prefere ver os gastos separados? Basta tocar no botão <strong>👥 Agrupado por Nome / Visualização Individual</strong> na barra de ferramentas da aba Variados sempre que quiser.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                  <p className="text-[10.5px] text-slate-600 dark:text-emerald-300 font-medium">
                    Todas as novidades e perguntas frequentes também estão explicadas em detalhes na aba <strong>FAQ & Ajuda</strong> (botão flutuante no canto inferior).
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-2 pt-3 border-t border-slate-100 dark:border-white/5 relative z-10">
                <button
                  type="button"
                  onClick={handleOpenFaqFromUpdateAlert}
                  className="flex-1 py-3 text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white font-bold text-xs uppercase tracking-wider rounded-2xl transition-all cursor-pointer text-center bg-transparent border border-slate-200 dark:border-white/10"
                >
                  Ver no FAQ 📖
                </button>
                <button
                  type="button"
                  onClick={handleDismissUpdateAlert}
                  className="flex-1 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs uppercase tracking-wider rounded-2xl transition-all cursor-pointer shadow-lg shadow-emerald-500/20 text-center border-none"
                >
                  Entendi, Começar Agora 🚀
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal para Adicionar Nome de Usuário (Amigável e Suave) */}
      <AnimatePresence>
        {showUsernamePromptModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-slate-950/85 backdrop-blur-md z-45"
            />
            
            <motion.div
              initial={{ scale: 0.95, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.95, y: 20, opacity: 0 }}
              className={`w-full max-w-md rounded-3xl p-6 md:p-8 shadow-2xl relative z-50 border transition-all overflow-hidden ${
                theme === 'light'
                  ? 'bg-white border-slate-200 text-slate-900 shadow-slate-200/50'
                  : 'bg-[#0b0f1a] border-white/10 text-white shadow-black/80'
              }`}
            >
              <div className="absolute -top-16 -right-16 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none" />
              
              <div className="text-center space-y-4 relative z-10">
                <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 dark:bg-indigo-500/20 flex items-center justify-center text-indigo-500 mx-auto animate-bounce shrink-0">
                  <Sparkles className="w-6 h-6 text-indigo-400" />
                </div>
                
                <div className="space-y-1.5">
                  <h3 className="font-display font-black text-xl tracking-tight">
                    Como deseja ser chamado? ✨
                  </h3>
                  <p className={`text-xs leading-relaxed font-light ${
                    theme === 'light' ? 'text-slate-600' : 'text-slate-400'
                  }`}>
                    Olá! Para deixar sua experiência no <strong className="font-bold">FinançasPro</strong> ainda mais personalizada e amigável, escolha um nome ou apelido de usuário. Ele aparecerá no seu painel principal!
                  </p>
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const trimmed = newUsernameInput.trim();
                    if (!trimmed) {
                      triggerToast('Por favor, informe um nome de usuário!', 'error');
                      return;
                    }
                    if (trimmed.length < 3) {
                      triggerToast('O nome de usuário deve ter pelo menos 3 caracteres.', 'error');
                      return;
                    }
                    if (trimmed.length > 25) {
                      triggerToast('O nome de usuário deve ter no máximo 25 caracteres.', 'error');
                      return;
                    }
                    
                    setUsernameSaving(true);
                    try {
                      const userRef = doc(db, 'users', user!.uid);
                      await setDoc(userRef, { 
                        uid: user!.uid,
                        email: user!.email || '',
                        username: trimmed,
                        displayName: trimmed,
                        username_configured: true,
                        needs_username_prompt: false,
                        updatedAt: new Date().toISOString()
                      }, { merge: true });
                      
                      if (user?.uid) {
                        localStorage.setItem(`financas_username_prompt_done_${user.uid}`, 'true');
                      }

                      // Immediately update the local state to prevent any race condition or latency flashes
                      setUserProfile((prev: any) => ({
                        ...(prev || {}),
                        uid: user!.uid,
                        email: user!.email || '',
                        username: trimmed,
                        displayName: trimmed,
                        username_configured: true,
                        needs_username_prompt: false
                      }));
                      
                      triggerToast(`Bem-vindo, ${trimmed}! Seu nome foi configurado com sucesso.`, 'success');
                      setShowUsernamePromptModal(false);
                    } catch (err: any) {
                      console.error("Erro ao salvar o nome de usuário:", err);
                      const errMsg = err?.message || String(err);
                      triggerToast(`Erro ao atualizar seu perfil: ${errMsg}`, 'error');
                    } finally {
                      setUsernameSaving(false);
                    }
                  }}
                  className="space-y-4 pt-2 text-left"
                >
                  <div>
                    <label className={`block text-[10.5px] font-bold uppercase tracking-wider mb-2 ${
                      theme === 'light' ? 'text-slate-500' : 'text-slate-400'
                    }`}>
                      Seu Nome ou Apelido
                    </label>
                    <input 
                      type="text" 
                      value={newUsernameInput}
                      onChange={(e) => setNewUsernameInput(e.target.value)}
                      placeholder="Ex: Pedro Carvalho"
                      required
                      autoFocus
                      disabled={usernameSaving}
                      className={`w-full border focus:outline-none focus:ring-2 text-sm px-4 py-3 rounded-xl transition-all font-semibold ${
                        theme === 'light'
                          ? 'bg-slate-50 border-slate-200 text-slate-800 focus:border-indigo-500 focus:ring-indigo-500/10'
                          : 'bg-slate-950/50 border-white/5 focus:border-indigo-500 focus:ring-indigo-500/10 text-slate-100'
                      }`}
                    />
                  </div>

                  <div className="pt-2">
                    <button 
                      type="submit"
                      disabled={usernameSaving}
                      className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold py-3.5 px-4 rounded-xl text-xs uppercase tracking-wider shadow-lg shadow-indigo-600/15 active:translate-y-0.5 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 border-none"
                    >
                      {usernameSaving ? 'Salvando...' : 'Confirmar & Começar'}
                      {!usernameSaving && <ArrowRight className="w-4 h-4" />}
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* (Botão + Novo integrado à barra de ações acima das listas para não cobrir lançamentos) */}

      {/* Floating Action Button (FAB) for recent items on Dashboard - Placed above FAQ button */}
      <AnimatePresence>
        {activeTab === 'dashboard' && (
          <motion.button
            id="floating-recent-btn"
            initial={{ scale: 0, opacity: 0, y: 30 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0, opacity: 0, y: 30 }}
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setIsRecentItemsOpen(true)}
            className={`group fixed bottom-[136px] right-6 z-45 w-11 h-11 rounded-full flex items-center justify-center shadow-lg transition-all cursor-pointer border ${
              theme === 'light'
                ? 'bg-indigo-600 border-indigo-700 text-white shadow-indigo-600/35 hover:bg-indigo-500 hover:border-indigo-600'
                : 'bg-[#0f1524]/95 border-indigo-500/40 text-indigo-400 shadow-indigo-500/20 hover:border-indigo-400 hover:text-indigo-300 hover:bg-indigo-950/40 backdrop-blur-md'
            }`}
            title={t('ultimosLancamentos', 'Últimos Lançamentos')}
            style={{
              boxShadow: theme === 'light' 
                ? "0 8px 22px -4px rgba(79, 70, 229, 0.45)"
                : "0 8px 24px -4px rgba(99, 102, 241, 0.35)"
            }}
          >
            <div className="relative">
              <Clock className="w-5.5 h-5.5 shrink-0 stroke-[2.2]" />
            </div>

            {/* Floating Tooltip Label on Hover */}
            <span className={`pointer-events-none absolute right-14 px-2.5 py-1 rounded-xl text-[10.5px] font-extrabold uppercase tracking-wider whitespace-nowrap opacity-0 group-hover:opacity-100 transition-all duration-200 shadow-xl border translate-x-1 group-hover:translate-x-0 ${
              theme === 'light'
                ? 'bg-slate-900 border-slate-800 text-white'
                : 'bg-slate-900/95 border-white/10 text-indigo-200'
            }`}>
              {t('ultimosLancados', 'Últimos lançados')}
            </span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Recent Items Modal */}
      <AnimatePresence>
        {isRecentItemsOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsRecentItemsOpen(false)}
              className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-45"
            />
            
            <motion.div
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              className={`w-full max-w-lg rounded-3xl p-6 shadow-2xl relative z-50 flex flex-col max-h-[85vh] border transition-all ${
                theme === 'light'
                  ? 'bg-white border-slate-200 text-slate-900 shadow-slate-200/50'
                  : 'bg-[#0b0f1a] border-white/10 text-white shadow-black/80'
              }`}
            >
              {/* Header */}
              <div className="flex items-start justify-between pb-4 border-b border-dashed border-slate-200 dark:border-white/5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/10 flex items-center justify-center text-indigo-500 shrink-0">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-black text-base md:text-lg tracking-tight leading-none">
                      {t('ultimosLancamentos', 'Últimos Lançamentos')} 🕒
                    </h3>
                    <p className={`text-[10.5px] font-bold uppercase tracking-wider mt-1.5 ${
                      theme === 'light' ? 'text-slate-500' : 'text-slate-400'
                    }`}>
                      {t('itensAdicionadosRecentemente', 'Itens adicionados recentemente')}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsRecentItemsOpen(false)}
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer border-none bg-transparent ${
                    theme === 'light' ? 'hover:bg-slate-100 text-slate-500' : 'hover:bg-white/5 text-slate-400'
                  }`}
                  title="Fechar"
                >
                  ✕
                </button>
              </div>

              {/* List body */}
              <div className="overflow-y-auto flex-1 pr-1 space-y-3 my-4 max-h-[55vh] min-h-[150px]">
                {( () => {
                  const getCategoryDetails = (catValue: string) => {
                    const customCat = categories.find(c => c.value === catValue);
                    if (customCat) {
                      return { icon: customCat.icon || '📦', label: customCat.label };
                    }
                    const defaultCat = defaultCategories.find(c => c.value === catValue);
                    if (defaultCat) {
                      return { icon: defaultCat.icon, label: defaultCat.label };
                    }
                    return { icon: '📦', label: catValue || 'Outros' };
                  };

                  const formatCreatedAt = (dateStr?: string) => {
                    if (!dateStr) return 'Sem data';
                    try {
                      const d = new Date(dateStr);
                      if (isNaN(d.getTime())) return 'Sem data';
                      const day = String(d.getDate()).padStart(2, '0');
                      const month = String(d.getMonth() + 1).padStart(2, '0');
                      const year = d.getFullYear();
                      const hours = String(d.getHours()).padStart(2, '0');
                      const minutes = String(d.getMinutes()).padStart(2, '0');
                      return {
                        date: `${day}/${month}/${year}`,
                        time: `${hours}:${minutes}`
                      };
                    } catch (e) {
                      return 'Sem data';
                    }
                  };

                  // Build unified list of regular transactions and added extra expenses (gastos extras)
                  interface UnifiedItem {
                    id: string;
                    name: string;
                    amount: number;
                    type: 'fixos' | 'variaveis' | 'parcelas' | 'gasto_extra';
                    cat: string;
                    establishment?: string;
                    timestampStr: string;
                    parentName?: string;
                  }

                  const unifiedList: UnifiedItem[] = [];

                  transactions.forEach(tx => {
                    // Original transaction entry
                    unifiedList.push({
                      id: tx.id,
                      name: tx.name,
                      amount: tx.amount,
                      type: tx.type,
                      cat: tx.cat,
                      establishment: tx.establishment,
                      timestampStr: tx.createdAt || tx.updatedAt || ''
                    });

                    // Dynamic extra expense entry added to the installment plan
                    if (tx.type === 'parcelas' && tx.extra_gasto && tx.extra_gasto > 0) {
                      const history = tx.extra_gastos_history || [];
                      const historySum = history.reduce((sum, h) => sum + (h.amount || 0), 0);
                      
                      // 1. Add all history items
                      history.forEach((h, idx) => {
                        unifiedList.push({
                          id: `extra-h-${tx.id}-${h.id || idx}`,
                          name: `Gasto Extra • ${tx.name}`,
                          amount: h.amount,
                          type: 'gasto_extra',
                          cat: tx.cat,
                          establishment: tx.establishment,
                          timestampStr: h.createdAt || tx.updatedAt || tx.createdAt || '',
                          parentName: tx.name
                        });
                      });

                      // 2. If there's some remaining extra_gasto amount not covered by history (legacy/fallback), add it
                      const remainingAmount = tx.extra_gasto - historySum;
                      if (remainingAmount > 0.01) {
                        unifiedList.push({
                          id: `extra-legacy-${tx.id}`,
                          name: `Gasto Extra • ${tx.name}`,
                          amount: remainingAmount,
                          type: 'gasto_extra',
                          cat: tx.cat,
                          establishment: tx.establishment,
                          timestampStr: tx.updatedAt || tx.createdAt || '',
                          parentName: tx.name
                        });
                      }
                    }
                  });

                  // Sort consolidated list by timestamp descending
                  const sortedItems = unifiedList
                    .sort((a, b) => {
                      const dateA = new Date(a.timestampStr || 0).getTime();
                      const dateB = new Date(b.timestampStr || 0).getTime();
                      return dateB - dateA;
                    })
                    .slice(0, 20);

                  if (sortedItems.length === 0) {
                    return (
                      <div className="p-8 text-center border border-dashed border-slate-200 dark:border-white/5 rounded-2xl text-slate-400 text-xs py-12 flex flex-col items-center justify-center h-full">
                        Nenhum lançamento encontrado.
                      </div>
                    );
                  }

                  return sortedItems.map((item) => {
                    const catDetails = getCategoryDetails(item.cat);
                    const formatted = formatCreatedAt(item.timestampStr);
                    
                    let typeLabel = '';
                    let typeColorClass = '';
                    if (item.type === 'fixos') {
                      typeLabel = 'Fixo';
                      typeColorClass = 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/10';
                    } else if (item.type === 'variaveis') {
                      typeLabel = 'Variável';
                      typeColorClass = 'bg-amber-500/10 text-amber-500 border border-amber-500/10';
                    } else if (item.type === 'parcelas') {
                      typeLabel = 'Parcelado';
                      typeColorClass = 'bg-pink-500/10 text-pink-500 border border-pink-500/10';
                    } else if (item.type === 'gasto_extra') {
                      typeLabel = 'Gasto Extra';
                      typeColorClass = 'bg-amber-500/15 text-amber-500 border border-amber-500/20';
                    }

                    return (
                      <div
                        key={item.id}
                        className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3.5 transition-all ${
                          theme === 'light' 
                            ? 'bg-slate-50 border-slate-150 hover:border-indigo-200 shadow-sm' 
                            : 'bg-white/2 border border-white/5 hover:border-white/10 shadow-md'
                        } ${item.type === 'gasto_extra' ? 'border-amber-500/20 dark:border-amber-500/10' : ''}`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {/* Category Icon */}
                          <div className={`w-9 h-9 rounded-xl border flex items-center justify-center text-lg shadow-sm shrink-0 ${
                            theme === 'light' 
                              ? item.type === 'gasto_extra' ? 'bg-amber-50/50 border-amber-200 text-amber-600' : 'bg-white border-slate-200/60' 
                              : item.type === 'gasto_extra' ? 'bg-amber-950/20 border-amber-500/20 text-amber-400' : 'bg-slate-900 border border-white/5'
                          }`}>
                            {item.type === 'gasto_extra' ? '⚡' : catDetails.icon}
                          </div>
                          
                          {/* Details */}
                          <div className="min-w-0 text-left">
                            <h4 className={`font-bold text-[13px] truncate leading-snug ${
                              theme === 'light' ? 'text-slate-800' : 'text-white'
                            }`}>
                              {item.name}
                            </h4>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1">
                              <span className={`text-[9.5px] font-semibold ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>
                                {catDetails.label}
                              </span>
                              {typeLabel && (
                                <span className={`text-[8.5px] px-1.5 py-0.5 rounded uppercase font-extrabold ${typeColorClass}`}>
                                  {typeLabel}
                                </span>
                              )}
                              {item.establishment && (
                                <span className="text-[9px] text-indigo-400 font-bold">🏢 {item.establishment}</span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Value and Time */}
                        <div className="text-right shrink-0">
                          <span className={`font-mono tabular-nums text-[13px] font-black block ${
                            item.type === 'gasto_extra' 
                              ? 'text-amber-500'
                              : theme === 'light' ? 'text-slate-900' : 'text-white'
                          }`}>
                            {displayCurrency(item.amount)}
                          </span>
                          {formatted !== 'Sem data' && (
                            <span className="text-[9.5px] text-slate-500 font-bold block mt-0.5" title="Data e Hora de criação">
                              📅 {formatted.date} às {formatted.time}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>

              {/* Close Button */}
              <div className="pt-3 border-t border-slate-200 dark:border-white/5">
                <button
                  type="button"
                  onClick={() => setIsRecentItemsOpen(false)}
                  className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs uppercase tracking-widest rounded-2xl transition-all cursor-pointer shadow-lg shadow-indigo-600/15 border-none text-center"
                >
                  Fechar
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      </div>

      {/* Floating Back to Top Button (Positioned on the Left Side) */}
      <AnimatePresence>
        {showScrollTop && (
          <motion.button
            initial={{ opacity: 0, scale: 0.5, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.5, y: 20 }}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 400, damping: 25 }}
            onClick={scrollToTop}
            className={`fixed bottom-24 lg:bottom-8 left-4 sm:left-6 z-[55] w-12 h-12 rounded-full shadow-2xl flex items-center justify-center cursor-pointer border backdrop-blur-xl transition-all ${
              theme === 'light'
                ? 'bg-slate-900/90 text-white border-slate-700/60 shadow-slate-900/30 hover:bg-slate-800'
                : 'bg-emerald-500 text-slate-950 border-emerald-300 shadow-emerald-500/40 hover:bg-emerald-400'
            }`}
            title={t('voltarTopo')}
            aria-label={t('voltarTopo')}
          >
            <ArrowUp className="w-5.5 h-5.5 stroke-[3]" />
          </motion.button>
        )}
      </AnimatePresence>

      <QuickSearchModal
        isOpen={isQuickSearchOpen}
        onClose={() => setIsQuickSearchOpen(false)}
        transactions={activeMonthTransactions}
        categories={activeMonthCategoryList}
        cobrancas={settings?.cobrancas || []}
        theme={theme}
        hideValues={hideValues}
        formatCurrency={formatCurrency}
        formatDisplayDueDate={formatDisplayDueDate}
        onSelectTransaction={(tx) => {
          const targetTab = tx.type === 'fixos' ? 'contas' : tx.type === 'parcelas' ? 'parcelas' : 'variaveis';
          setActiveTab(targetTab);
          handleOpenEdit(tx);
        }}
        onSelectCobranca={() => setIsCobrancasOpen(true)}
        onQuickAdd={() => {
          setEditingTransaction(null);
          setIsAddOpen(true);
        }}
        onOpenRadar={() => setIsExpiringBillsModalOpen(true)}
        onOpenIncome={handleOpenIncome}
      />

      <OnboardingTutorial 
        theme={theme} 
        isOpen={isTutorialOpen} 
        onClose={() => setIsTutorialOpen(false)} 
        onOpen={() => setIsTutorialOpen(true)} 
        initialView={tutorialInitialView}
      />

      <FeedbackResponseModal
        isOpen={!!feedbackModalBroadcast}
        broadcast={feedbackModalBroadcast}
        defaultAuthorName={formattedUserName || user?.email?.split('@')[0] || 'Usuário'}
        submitting={isSubmittingFeedback}
        onClose={() => setFeedbackModalBroadcast(null)}
        onSubmit={handleSubmitBroadcastFeedback}
      />
    </div>
  );
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; errorMessage: string }
> {
  declare props: { children: React.ReactNode };
  state: { hasError: boolean; errorMessage: string };

  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, errorMessage: error?.message || 'Erro inesperado na interface.' };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('AppErrorBoundary caught error:', error, info);
  }

  handleClearCacheAndReload = () => {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('finpro_cache_')) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach(k => localStorage.removeItem(k));
    } catch {
      // Ignore storage cleanup errors
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full bg-[#070a13] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-3xl bg-[#0b0f1a] border border-white/10 p-7 text-center space-y-4 shadow-2xl">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-black tracking-tight text-white">
              Algo deu errado ao carregar a tela
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              O sistema encontrou uma falha temporária logo após iniciar. Clique abaixo para recarregar com segurança.
            </p>
            {this.state.errorMessage && (
              <p className="text-[11px] font-mono text-rose-300/80 bg-rose-950/30 border border-rose-500/20 rounded-xl px-3 py-2 break-words">
                {this.state.errorMessage}
              </p>
            )}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="w-full py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs uppercase tracking-wider transition-all cursor-pointer border-none"
              >
                Recarregar Sistema
              </button>
              <button
                type="button"
                onClick={this.handleClearCacheAndReload}
                className="w-full py-2.5 px-4 rounded-2xl bg-white/5 hover:bg-white/10 text-slate-300 font-bold text-[11px] uppercase tracking-wider transition-all cursor-pointer border border-white/10"
              >
                Limpar Cache Local e Recarregar
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <LanguageProvider>
        <MainApp />
      </LanguageProvider>
    </AppErrorBoundary>
  );
}
