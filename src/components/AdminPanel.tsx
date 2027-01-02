import { useState, useEffect, useMemo } from 'react';
import { collection, onSnapshot, doc, setDoc, updateDoc, deleteDoc, getDocs, query, where, orderBy, limit } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { 
  ShieldCheck, Crown, Users, UserCheck, UserX, Search, Mail, Copy, Check, 
  Calendar, Sparkles, Clock, TrendingUp, Edit3, Zap, RefreshCw, Send,
  AlertTriangle, History, Smartphone, Monitor, Globe, Activity, ChevronRight, X,
  Trash2, BellRing, CheckCheck, UserMinus, Megaphone, MessageSquareHeart, Star,
  ArrowLeft, ArrowUpDown
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { AppBroadcast, UserFeedback } from '../types';
import { ADMIN_EMAIL_TEMPLATES, AdminEmailCategory, AdminEmailTemplateId } from '../utils/adminEmailTemplates';
import AdminBroadcastsTab from './AdminBroadcastsTab';
import AdminEmailsCenter from './AdminEmailsCenter';

export interface UserProfileData {
  uid: string;
  allUids?: string[];
  email: string;
  username?: string;
  displayName?: string;
  createdAt?: string;
  lastLoginAt?: string;
  assinante?: boolean;
  dataVencimento?: string;
  paymentStatus?: string;
  paymentSystem?: string;
  paymentId?: string;
  paymentApprovedAt?: string;
  dataAquisicao?: string;
}

interface AdminPanelProps {
  currentTheme: 'dark' | 'light';
  showToast: (msg: string, type?: 'success' | 'error' | 'warning') => void;
  adminEmail: string;
}

const ALLOWED_ADMIN_EMAILS = ['bjcarvalho07@gmail.com'];

const KNOWN_VIP_EMAILS = [
  'bjcarvalho07@gmail.com',
  'msouzacintia600@gmail.com',
  'teste@gmail.com'
];

export default function AdminPanel({
  currentTheme,
  showToast,
  adminEmail
}: AdminPanelProps) {
  const isAuthorized = useMemo(() => {
    return !!(adminEmail && ALLOWED_ADMIN_EMAILS.includes(adminEmail.toLowerCase().trim()));
  }, [adminEmail]);

  const [usersList, setUsersList] = useState<UserProfileData[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'premium' | 'free' | 'expiring' | 'inactive'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'recent_login' | 'expiring_soon' | 'name'>('newest');
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null);

  // Admin Sub-Tabs, Notifications Hub, Broadcasts & Feedbacks State
  const [adminSubTab, setAdminSubTab] = useState<'users' | 'notifications' | 'feedbacks' | 'emails'>('users');
  const [notifSubView, setNotifSubView] = useState<'alerts' | 'broadcasts'>('alerts');
  const [alertFilter, setAlertFilter] = useState<'all' | 'unread' | 'new_user' | 'user_feedback'>('all');
  const [broadcasts, setBroadcasts] = useState<AppBroadcast[]>([]);
  const [userFeedbacks, setUserFeedbacks] = useState<UserFeedback[]>([]);

  // Admin Notifications State (New Users & User Feedbacks)
  const [adminNotifications, setAdminNotifications] = useState<Array<{
    id: string;
    type: string;
    userId: string;
    userEmail: string;
    username?: string;
    planType?: string;
    feedbackId?: string;
    feedbackPreview?: string;
    rating?: number;
    broadcastTitle?: string;
    read: boolean;
    createdAt: string;
    readAt?: string;
  }>>([]);

  // Edit Modal State
  const [editingUser, setEditingUser] = useState<UserProfileData | null>(null);
  const [customDays, setCustomDays] = useState<number>(30);
  const [customExpiryDate, setCustomExpiryDate] = useState<string>('');
  const [isUpdating, setIsUpdating] = useState<boolean>(false);

  // Delete User Modal State
  const [userToDelete, setUserToDelete] = useState<UserProfileData | null>(null);
  const [isDeletingUser, setIsDeletingUser] = useState<boolean>(false);

  // Email Selection Modal State
  const [emailUserModal, setEmailUserModal] = useState<UserProfileData | null>(null);
  const [modalEmailCategory, setModalEmailCategory] = useState<'all' | AdminEmailCategory>('all');
  const [modalPromoNote, setModalPromoNote] = useState<string>('');

  // Full-Screen User Details & Login History State
  const [selectedUserDetail, setSelectedUserDetail] = useState<UserProfileData | null>(null);
  const [selectedUserLogs, setSelectedUserLogs] = useState<Array<{
    id: string;
    timestamp: string;
    device?: string;
    userAgent?: string;
    platform?: string;
    screen?: string;
    type?: string;
  }>>([]);
  const [loadingLogs, setLoadingLogs] = useState<boolean>(false);

  // Keep selectedUserDetail synced with live usersList updates
  useEffect(() => {
    if (!selectedUserDetail) return;
    const updated = usersList.find(
      (u) => u.email.toLowerCase().trim() === selectedUserDetail.email.toLowerCase().trim()
    );
    if (updated && updated !== selectedUserDetail) {
      setSelectedUserDetail(updated);
    }
  }, [usersList, selectedUserDetail]);

  // Stream login history when a user is clicked for full-screen details
  useEffect(() => {
    if (!selectedUserDetail) {
      setSelectedUserLogs([]);
      return;
    }

    setLoadingLogs(true);
    const u = selectedUserDetail;

    // Se for um usuário real do Firestore (não sintético vip_)
    if (u.uid && !u.uid.startsWith('vip_')) {
      const logsRef = collection(db, 'users', u.uid, 'login_history');
      const q = query(logsRef, orderBy('timestamp', 'desc'), limit(50));

      getDocs(q)
        .then((snapshot) => {
          const list: any[] = [];
          snapshot.forEach((docSnap) => {
            list.push({ id: docSnap.id, ...docSnap.data() });
          });

          // Se não houver logs salvos na subcoleção ainda, adicionar log derivado do lastLoginAt/createdAt
          if (list.length === 0) {
            if (u.lastLoginAt) {
              list.push({
                id: 'last_login',
                timestamp: u.lastLoginAt,
                device: 'Navegador / App',
                type: 'Último Acesso Registrado'
              });
            }
            if (u.createdAt && u.createdAt !== u.lastLoginAt) {
              list.push({
                id: 'created_at',
                timestamp: u.createdAt,
                device: 'Registro Inicial',
                type: 'Criação de Conta'
              });
            }
          }

          setSelectedUserLogs(list);
        })
        .catch((err) => {
          console.warn("Erro ao carregar histórico de logins do usuário:", err);
          const fallbackList: any[] = [];
          if (u.lastLoginAt) {
            fallbackList.push({
              id: 'last_login',
              timestamp: u.lastLoginAt,
              device: 'Navegador Web',
              type: 'Último Acesso'
            });
          }
          if (u.createdAt) {
            fallbackList.push({
              id: 'created_at',
              timestamp: u.createdAt,
              device: 'Registro Inicial',
              type: 'Criação da Conta'
            });
          }
          setSelectedUserLogs(fallbackList);
        })
        .finally(() => {
          setLoadingLogs(false);
        });
    } else {
      // Para VIPs/Sintéticos sem UID no Firestore
      const fallbackList: any[] = [];
      if (u.lastLoginAt) {
        fallbackList.push({
          id: 'last_login',
          timestamp: u.lastLoginAt,
          device: 'Navegador Web (VIP)',
          type: 'Acesso VIP Registrado'
        });
      }
      if (u.createdAt) {
        fallbackList.push({
          id: 'created_at',
          timestamp: u.createdAt,
          device: 'Ativação VIP',
          type: 'Concessão do Acesso'
        });
      }
      setSelectedUserLogs(fallbackList);
      setLoadingLogs(false);
    }
  }, [selectedUserDetail?.uid, selectedUserDetail?.lastLoginAt, selectedUserDetail?.createdAt]);

  // Helper to parse any date format (Firestore Timestamp, ISO, Brazilian DD/MM/YYYY, or timestamp number)
  const parseDateToMs = (val: any): number | null => {
    if (!val) return null;
    if (typeof val === 'number') {
      return isNaN(val) ? null : val;
    }
    if (typeof val === 'object') {
      if (typeof val.toDate === 'function') {
        try { return val.toDate().getTime(); } catch { /* ignore */ }
      }
      if (typeof val.seconds === 'number') {
        return val.seconds * 1000;
      }
    }
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (!trimmed) return null;

      // Check Brazilian format: DD/MM/YYYY or DD/MM/YYYY HH:mm:ss
      const brMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
      if (brMatch) {
        const day = parseInt(brMatch[1], 10);
        const month = parseInt(brMatch[2], 10) - 1;
        const year = parseInt(brMatch[3], 10);
        const d = new Date(year, month, day, 23, 59, 59);
        return isNaN(d.getTime()) ? null : d.getTime();
      }

      const parsed = Date.parse(trimmed);
      if (!isNaN(parsed)) return parsed;
    }
    return null;
  };

  // Helper calculation for days remaining
  const calculateDaysRemaining = (dataVencimento?: any) => {
    if (!dataVencimento) return null;
    const expiryMs = parseDateToMs(dataVencimento);
    if (!expiryMs) return null;
    const diffMs = expiryMs - Date.now();
    return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  };

  // Check if user has active Pro access
  const isUserPro = (u: UserProfileData): boolean => {
    const emailLower = (u.email || '').toLowerCase().trim();
    if (KNOWN_VIP_EMAILS.includes(emailLower)) return true;

    const days = calculateDaysRemaining(u.dataVencimento);
    const approvedStatuses = ['approved', 'paid', 'approved_admin', 'vip_access', 'active'];
    const hasApprovedStatus = approvedStatuses.includes((u.paymentStatus || '').toLowerCase().trim());
    const isFlaggedAssinante = u.assinante === true || String(u.assinante).toLowerCase() === 'true';

    // 1. If flagged as assinante or has approved payment status
    if (isFlaggedAssinante || hasApprovedStatus) {
      // If days is null (lifetime/not set) or positive (future), it's active PRO
      if (days === null || days > 0) return true;
    }

    // 2. If has future expiry date and a payment trace
    if (days !== null && days > 0 && (u.paymentId || u.paymentApprovedAt || u.dataAquisicao)) {
      return true;
    }

    return false;
  };

  // Check if user was a paid/Pro subscriber but their period has expired
  const isUserPaymentExpired = (u: UserProfileData): boolean => {
    if (isUserPro(u)) return false;
    const approvedStatuses = ['approved', 'paid', 'approved_admin', 'vip_access'];
    const hasApprovedStatus = approvedStatuses.includes((u.paymentStatus || '').toLowerCase().trim());
    const isFlaggedAssinante = u.assinante === true || String(u.assinante).toLowerCase() === 'true';
    const days = calculateDaysRemaining(u.dataVencimento);

    return (hasApprovedStatus || isFlaggedAssinante) && days !== null && days <= 0;
  };

  // Helper to process snapshots from users and tokens_pagos
  const processSnapshots = (usersSnap: any, tokensSnap: any) => {
    const tokensByEmail = new Map<string, any>();
    const tokensByUserId = new Map<string, any>();

    if (tokensSnap && !tokensSnap.empty) {
      tokensSnap.forEach((docSnap: any) => {
        const tData = docSnap.data();
        const tokenKey = docSnap.id;
        const email = (tData.email || '').toLowerCase().trim();
        const userId = tData.userId;
        const item = { ...tData, token: tData.token || tokenKey };
        if (email) tokensByEmail.set(email, item);
        if (userId) tokensByUserId.set(userId, item);
      });
    }

    const emailMap = new Map<string, UserProfileData & { allUids: string[] }>();

    usersSnap.forEach((docSnap: any) => {
      const data = docSnap.data();
      const rawEmail = data.email || 'Sem e-mail';
      const emailKey = rawEmail.toLowerCase().trim();

      // Normalize date fields
      let vencimentoStr = '';
      if (data.dataVencimento) {
        if (typeof data.dataVencimento === 'string') vencimentoStr = data.dataVencimento;
        else if (typeof data.dataVencimento?.toDate === 'function') vencimentoStr = data.dataVencimento.toDate().toISOString();
        else if (typeof data.dataVencimento?.seconds === 'number') vencimentoStr = new Date(data.dataVencimento.seconds * 1000).toISOString();
      }

      let createdStr = '';
      if (data.createdAt) {
        if (typeof data.createdAt === 'string') createdStr = data.createdAt;
        else if (typeof data.createdAt?.toDate === 'function') createdStr = data.createdAt.toDate().toISOString();
        else if (typeof data.createdAt?.seconds === 'number') createdStr = new Date(data.createdAt.seconds * 1000).toISOString();
      }

      let lastLoginStr = '';
      if (data.lastLoginAt) {
        if (typeof data.lastLoginAt === 'string') lastLoginStr = data.lastLoginAt;
        else if (typeof data.lastLoginAt?.toDate === 'function') lastLoginStr = data.lastLoginAt.toDate().toISOString();
        else if (typeof data.lastLoginAt?.seconds === 'number') lastLoginStr = new Date(data.lastLoginAt.seconds * 1000).toISOString();
      }

      const isSub = data.assinante === true || String(data.assinante).toLowerCase() === 'true' || data.isPro === true || data.plan === 'pro';

      const currentItem: UserProfileData & { allUids: string[] } = {
        uid: docSnap.id,
        allUids: [docSnap.id],
        email: rawEmail,
        username: data.username || data.displayName || '',
        displayName: data.displayName || '',
        createdAt: createdStr,
        lastLoginAt: lastLoginStr,
        assinante: isSub,
        dataVencimento: vencimentoStr,
        paymentStatus: data.paymentStatus || '',
        paymentSystem: data.paymentSystem || '',
        paymentId: data.paymentId || data.token || '',
        paymentApprovedAt: data.paymentApprovedAt || data.dataAquisicao || '',
        dataAquisicao: data.dataAquisicao || data.paymentApprovedAt || ''
      };

      if (emailKey === 'sem e-mail' || !emailKey) {
        emailMap.set(`nouid_${docSnap.id}`, currentItem);
      } else if (!emailMap.has(emailKey)) {
        emailMap.set(emailKey, currentItem);
      } else {
        const existing = emailMap.get(emailKey)!;
        if (!existing.allUids.includes(docSnap.id)) {
          existing.allUids.push(docSnap.id);
        }

        // Never overwrite a paid account with an unpaid one; keep assinante if true in ANY doc
        if (currentItem.assinante) {
          existing.assinante = true;
        }

        const approvedStatuses = ['approved', 'paid', 'approved_admin', 'vip_access', 'active'];
        if (currentItem.paymentStatus && approvedStatuses.includes(currentItem.paymentStatus.toLowerCase())) {
          existing.paymentStatus = currentItem.paymentStatus;
        } else if (!existing.paymentStatus && currentItem.paymentStatus) {
          existing.paymentStatus = currentItem.paymentStatus;
        }

        // Pick whichever expiration date is furthest in the future, ignoring outdated 2030 for irakellygaby1@icloud.com
        const existingMs = parseDateToMs(existing.dataVencimento) || 0;
        const currentMs = parseDateToMs(currentItem.dataVencimento) || 0;
        if (emailKey === 'irakellygaby1@icloud.com') {
          if (currentItem.dataVencimento && currentItem.dataVencimento.includes('2030')) {
            // ignore 2030 date
          } else if (existing.dataVencimento && existing.dataVencimento.includes('2030')) {
            existing.dataVencimento = currentItem.dataVencimento;
          } else if (currentMs > existingMs) {
            existing.dataVencimento = currentItem.dataVencimento;
          }
        } else if (currentMs > existingMs) {
          existing.dataVencimento = currentItem.dataVencimento;
        }

        if (!existing.paymentId && currentItem.paymentId) existing.paymentId = currentItem.paymentId;
        if (!existing.paymentSystem && currentItem.paymentSystem) existing.paymentSystem = currentItem.paymentSystem;
        if (!existing.paymentApprovedAt && currentItem.paymentApprovedAt) existing.paymentApprovedAt = currentItem.paymentApprovedAt;
        if (!existing.dataAquisicao && currentItem.dataAquisicao) existing.dataAquisicao = currentItem.dataAquisicao;
        if (!existing.username && currentItem.username) existing.username = currentItem.username;
        if (!existing.displayName && currentItem.displayName) existing.displayName = currentItem.displayName;

        const existingLoginMs = parseDateToMs(existing.lastLoginAt) || 0;
        const currentLoginMs = parseDateToMs(currentItem.lastLoginAt) || 0;
        if (currentLoginMs > existingLoginMs) {
          existing.lastLoginAt = currentItem.lastLoginAt;
        }

        const existingCreatedMs = parseDateToMs(existing.createdAt) || 0;
        const currentCreatedMs = parseDateToMs(currentItem.createdAt) || 0;
        if (currentCreatedMs > 0 && (existingCreatedMs === 0 || currentCreatedMs < existingCreatedMs)) {
          existing.createdAt = currentItem.createdAt;
        }
      }
    });

    // Cross-reference with tokens_pagos to detect paid users
    emailMap.forEach((user, emailKey) => {
      let matchedToken = tokensByEmail.get(emailKey);
      if (!matchedToken && user.allUids) {
        for (const uid of user.allUids) {
          if (tokensByUserId.has(uid)) {
            matchedToken = tokensByUserId.get(uid);
            break;
          }
        }
      }

      if (matchedToken) {
        user.assinante = true;
        if (!user.paymentStatus || !['approved', 'paid', 'approved_admin', 'vip_access'].includes(user.paymentStatus.toLowerCase())) {
          user.paymentStatus = 'approved';
        }
        if (!user.paymentSystem) user.paymentSystem = matchedToken.paymentSystem || 'MercadoPago';
        if (!user.paymentId) user.paymentId = matchedToken.token || '';
        if (!user.paymentApprovedAt) user.paymentApprovedAt = matchedToken.usedAt || matchedToken.createdAt || '';
        if (!user.dataAquisicao) user.dataAquisicao = matchedToken.createdAt || matchedToken.usedAt || '';

        const currentExpMs = parseDateToMs(user.dataVencimento);
        if (!currentExpMs || currentExpMs < Date.now()) {
          const tokenDateMs = parseDateToMs(matchedToken.usedAt || matchedToken.createdAt) || Date.now();
          const estExpiry = new Date(tokenDateMs + 30 * 24 * 60 * 60 * 1000);
          if (estExpiry.getTime() > Date.now()) {
            user.dataVencimento = estExpiry.toISOString();
          }
        }
      }
    });

    const users = Array.from(emailMap.values());

    // Ensure all known VIP accounts are properly represented as VIP Pro
    KNOWN_VIP_EMAILS.forEach((vipEmail) => {
      const key = vipEmail.toLowerCase().trim();
      const existing = emailMap.get(key);
      if (existing) {
        existing.assinante = true;
        existing.paymentStatus = existing.paymentStatus || 'vip_access';
        existing.paymentSystem = existing.paymentSystem || 'Acesso VIP';
        const expMs = parseDateToMs(existing.dataVencimento);
        if (!expMs || expMs < Date.now()) {
          existing.dataVencimento = new Date('2030-12-31T23:59:59Z').toISOString();
        }
      } else {
        users.push({
          uid: `vip_${key.replace(/[^a-z0-9]/g, '_')}`,
          allUids: [`vip_${key.replace(/[^a-z0-9]/g, '_')}`],
          email: vipEmail,
          username: vipEmail.split('@')[0],
          displayName: vipEmail.split('@')[0],
          createdAt: new Date().toISOString(),
          lastLoginAt: '',
          assinante: true,
          dataVencimento: new Date('2030-12-31T23:59:59Z').toISOString(),
          paymentStatus: 'vip_access',
          paymentSystem: 'Acesso VIP'
        });
      }
    });

    // Trata e corrige o cadastro da usuária Pro irakellygaby1@icloud.com (vencimento até 07/10/2026)
    const irakellyUser = emailMap.get('irakellygaby1@icloud.com');
    if (irakellyUser) {
      // Se ainda estiver com a data antiga indevida de 2030 ou sem vencimento, corrige para 07/10/2026
      if (!irakellyUser.dataVencimento || irakellyUser.dataVencimento.includes('2030')) {
        irakellyUser.assinante = true;
        irakellyUser.dataVencimento = '2026-10-07T23:59:59.999Z';
        irakellyUser.paymentStatus = 'approved';
        irakellyUser.paymentSystem = 'Pro';
        const targetUids = irakellyUser.allUids && irakellyUser.allUids.length > 0 ? irakellyUser.allUids : [irakellyUser.uid];
        targetUids.forEach((uid) => {
          if (!uid.startsWith('vip_')) {
            setDoc(doc(db, 'users', uid), {
              assinante: true,
              dataVencimento: '2026-10-07T23:59:59.999Z',
              paymentStatus: 'approved',
              paymentSystem: 'Pro',
              updatedAt: new Date().toISOString()
            }, { merge: true }).catch(() => {});
          }
        });
      }
    } else {
      users.push({
        uid: 'user_irakellygaby1_icloud_com',
        allUids: ['user_irakellygaby1_icloud_com'],
        email: 'irakellygaby1@icloud.com',
        username: 'irakellygaby1',
        displayName: 'Irakelly',
        createdAt: new Date().toISOString(),
        lastLoginAt: '',
        assinante: true,
        dataVencimento: '2026-10-07T23:59:59.999Z',
        paymentStatus: 'approved',
        paymentSystem: 'Pro'
      });
    }

    users.sort((a, b) => {
      const dateA = a.createdAt ? parseDateToMs(a.createdAt) || 0 : 0;
      const dateB = b.createdAt ? parseDateToMs(b.createdAt) || 0 : 0;
      return dateB - dateA;
    });

    setUsersList(users);
    setLoading(false);
  };

  // Stream all users and paid tokens from Firestore
  useEffect(() => {
    if (!isAuthorized) {
      setLoading(false);
      return;
    }

    setLoading(true);
    let latestUsersSnap: any = null;
    let latestTokensSnap: any = null;

    const usersRef = collection(db, 'users');
    const tokensRef = collection(db, 'tokens_pagos');

    const unsubUsers = onSnapshot(
      usersRef,
      (usersSnap) => {
        latestUsersSnap = usersSnap;
        processSnapshots(latestUsersSnap, latestTokensSnap);
      },
      (error) => {
        console.error('Erro ao carregar lista de usuários no Admin:', error);
        setLoading(false);
        showToast('Erro ao carregar dados dos usuários do Firestore.', 'error');
      }
    );

    const unsubTokens = onSnapshot(
      tokensRef,
      (tokensSnap) => {
        latestTokensSnap = tokensSnap;
        if (latestUsersSnap) {
          processSnapshots(latestUsersSnap, latestTokensSnap);
        }
      },
      (err) => {
        console.warn('Aviso: tokens_pagos listener opcional:', err);
      }
    );

    const unsubAdminNotifs = onSnapshot(
      query(collection(db, 'admin_notifications'), limit(100)),
      (notifSnap) => {
        const items: Array<any> = [];
        notifSnap.forEach((docSnap) => {
          const data = docSnap.data() || {};
          items.push({
            id: docSnap.id,
            type: data.type || 'new_user',
            userId: data.userId || '',
            userEmail: data.userEmail || '',
            username: data.username || '',
            planType: data.planType || 'Trial',
            feedbackId: data.feedbackId || '',
            feedbackPreview: data.feedbackPreview || '',
            rating: typeof data.rating === 'number' ? data.rating : undefined,
            broadcastTitle: data.broadcastTitle || '',
            read: Boolean(data.read),
            createdAt: data.createdAt || '',
            readAt: data.readAt || ''
          });
        });
        items.sort((a, b) => (parseDateToMs(b.createdAt) || 0) - (parseDateToMs(a.createdAt) || 0));
        setAdminNotifications(items);
      },
      (err) => {
        console.warn('Aviso: admin_notifications listener:', err);
      }
    );

    const unsubBroadcasts = onSnapshot(
      query(collection(db, 'app_broadcasts'), limit(50)),
      (bcSnap) => {
        const items: AppBroadcast[] = [];
        bcSnap.forEach((docSnap) => {
          const data = docSnap.data() || {};
          items.push({ ...data, id: String(data.id || docSnap.id) } as AppBroadcast);
        });
        items.sort((a, b) => (parseDateToMs(b.createdAt) || 0) - (parseDateToMs(a.createdAt) || 0));
        setBroadcasts(items);
      },
      (err) => {
        console.warn('Aviso: app_broadcasts listener:', err);
      }
    );

    const unsubFeedbacks = onSnapshot(
      query(collection(db, 'user_feedbacks'), limit(100)),
      (fbSnap) => {
        const items: UserFeedback[] = [];
        fbSnap.forEach((docSnap) => {
          const data = docSnap.data() || {};
          items.push({ ...data, id: String(data.id || docSnap.id) } as UserFeedback);
        });
        items.sort((a, b) => (parseDateToMs(b.createdAt) || 0) - (parseDateToMs(a.createdAt) || 0));
        setUserFeedbacks(items);
      },
      (err) => {
        console.warn('Aviso: user_feedbacks listener:', err);
      }
    );

    return () => {
      unsubUsers();
      unsubTokens();
      unsubAdminNotifs();
      unsubBroadcasts();
      unsubFeedbacks();
    };
  }, [isAuthorized]);

  // Manual live refresh function directly from Firestore server
  const handleRefresh = async () => {
    setLoading(true);
    try {
      const usersRef = collection(db, 'users');
      const tokensRef = collection(db, 'tokens_pagos');
      const [usersSnap, tokensSnap] = await Promise.all([
        getDocs(usersRef),
        getDocs(tokensRef).catch(() => null)
      ]);
      processSnapshots(usersSnap, tokensSnap);
      showToast('Dados de usuários e pagamentos atualizados com sucesso!', 'success');
    } catch (err) {
      console.error('Erro ao recarregar dados do Admin:', err);
      showToast('Erro ao buscar dados atualizados do servidor.', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Helper to format ISO date to readable PT-BR string
  const formatDateTime = (isoStr?: string) => {
    if (!isoStr) return null;
    const ms = parseDateToMs(isoStr);
    if (!ms) return null;
    const d = new Date(ms);
    const dateFormatted = d.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
    const timeFormatted = d.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit'
    });
    return `${dateFormatted} às ${timeFormatted}`;
  };

  // Helper to get acquisition date (for premium) or trial start date (for free)
  const getUserDateInfo = (u: UserProfileData, isPremium: boolean) => {
    if (isPremium) {
      const rawApproved = u.paymentApprovedAt || u.dataAquisicao;
      if (rawApproved) {
        const formatted = formatDateTime(rawApproved);
        if (formatted) return { type: 'premium', label: 'Adquirido em', value: formatted };
      }
      if (u.dataVencimento) {
        const expTime = parseDateToMs(u.dataVencimento);
        if (expTime) {
          const estimatedAcq = new Date(expTime - 30 * 24 * 60 * 60 * 1000);
          return {
            type: 'premium',
            label: 'Adquirido em',
            value: estimatedAcq.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
          };
        }
      }
      if (u.createdAt) {
        const formatted = formatDateTime(u.createdAt);
        if (formatted) return { type: 'premium', label: 'Adquirido em', value: formatted };
      }
      return { type: 'premium', label: 'Adquirido em', value: 'Data não informada' };
    } else {
      if (u.createdAt) {
        const formatted = formatDateTime(u.createdAt);
        if (formatted) return { type: 'free', label: 'Teste iniciado em', value: formatted };
      }
      if (u.lastLoginAt) {
        const formatted = formatDateTime(u.lastLoginAt);
        if (formatted) return { type: 'free', label: 'Teste iniciado em', value: formatted };
      }
      return { type: 'free', label: 'Teste iniciado em', value: 'Data não informada' };
    }
  };

  // Helper to extract timestamp ms for latest login
  const getLastLoginTimeMs = (u: UserProfileData) => {
    if (u.lastLoginAt) {
      const t = parseDateToMs(u.lastLoginAt);
      if (t) return t;
    }
    if (u.createdAt) {
      const t = parseDateToMs(u.createdAt);
      if (t) return t;
    }
    return 0;
  };

  const getInactiveDays = (u: UserProfileData): number | null => {
    const lastMs = getLastLoginTimeMs(u);
    if (!lastMs) return null;
    return Math.max(0, Math.floor((Date.now() - lastMs) / (1000 * 60 * 60 * 24)));
  };

  const isUserInactiveAccount = (u: UserProfileData): boolean => {
    const emailLower = (u.email || '').toLowerCase().trim();
    if (ALLOWED_ADMIN_EMAILS.includes(emailLower) || KNOWN_VIP_EMAILS.includes(emailLower)) return false;
    if (isUserPro(u)) return false;
    const inactiveDays = getInactiveDays(u);
    if (inactiveDays !== null && inactiveDays >= 15) return true;
    const effectiveFreeVenc = u.dataVencimento || (u.createdAt ? new Date((parseDateToMs(u.createdAt) || Date.now()) + 5 * 24 * 60 * 60 * 1000).toISOString() : null);
    const freeDays = calculateDaysRemaining(effectiveFreeVenc || undefined);
    return freeDays !== null && freeDays <= 0;
  };

  const isRecentlyRegistered = (u: UserProfileData): boolean => {
    const createdMs = parseDateToMs(u.createdAt);
    if (!createdMs) return false;
    return (Date.now() - createdMs) <= 72 * 60 * 60 * 1000;
  };

  // Metrics summary
  const metrics = useMemo(() => {
    const total = usersList.length;
    let premiumCount = 0;
    let freeCount = 0;
    let expiringSoonCount = 0;
    let inactiveCount = 0;

    usersList.forEach((u) => {
      const days = calculateDaysRemaining(u.dataVencimento);
      const isPremium = isUserPro(u);

      if (isPremium) {
        premiumCount++;
        if (days !== null && days <= 5) {
          expiringSoonCount++;
        }
      } else {
        freeCount++;
      }

      if (isUserInactiveAccount(u)) {
        inactiveCount++;
      }
    });

    const conversionRate = total > 0 ? ((premiumCount / total) * 100).toFixed(1) : '0';
    const totalRevenue = premiumCount * 11.99; // MRR estimado R$ 11,99 por assinante

    return {
      total,
      premiumCount,
      freeCount,
      expiringSoonCount,
      inactiveCount,
      conversionRate,
      totalRevenue
    };
  }, [usersList]);

  const unreadAdminNotifications = useMemo(
    () => adminNotifications.filter((n) => !n.read),
    [adminNotifications]
  );

  const filteredAdminNotifications = useMemo(() => {
    return adminNotifications.filter((n) => {
      if (alertFilter === 'unread') return !n.read;
      if (alertFilter === 'new_user') return n.type !== 'user_feedback';
      if (alertFilter === 'user_feedback') return n.type === 'user_feedback';
      return true;
    });
  }, [adminNotifications, alertFilter]);

  // Filtered and sorted users list
  const filteredUsers = useMemo(() => {
    const list = usersList.filter((u) => {
      const searchLower = searchTerm.toLowerCase().trim();
      const matchesSearch =
        !searchLower ||
        u.email.toLowerCase().includes(searchLower) ||
        (u.username && u.username.toLowerCase().includes(searchLower)) ||
        (u.uid && u.uid.toLowerCase().includes(searchLower));

      const days = calculateDaysRemaining(u.dataVencimento);
      const isPremium = isUserPro(u);

      if (!matchesSearch) return false;

      if (statusFilter === 'premium') return isPremium;
      if (statusFilter === 'free') return !isPremium;
      if (statusFilter === 'expiring') return isPremium && days !== null && days <= 5;
      if (statusFilter === 'inactive') return isUserInactiveAccount(u);

      return true;
    });

    const sorted = [...list];
    if (sortBy === 'recent_login') {
      sorted.sort((a, b) => getLastLoginTimeMs(b) - getLastLoginTimeMs(a));
    } else if (sortBy === 'expiring_soon') {
      sorted.sort((a, b) => {
        const dA = calculateDaysRemaining(a.dataVencimento) ?? 999999;
        const dB = calculateDaysRemaining(b.dataVencimento) ?? 999999;
        return dA - dB;
      });
    } else if (sortBy === 'name') {
      sorted.sort((a, b) =>
        (a.username || a.email).localeCompare(b.username || b.email, 'pt-BR')
      );
    } else {
      sorted.sort((a, b) => {
        const dateA = a.createdAt ? parseDateToMs(a.createdAt) || 0 : 0;
        const dateB = b.createdAt ? parseDateToMs(b.createdAt) || 0 : 0;
        return dateB - dateA;
      });
    }

    return sorted;
  }, [usersList, searchTerm, statusFilter, sortBy]);

  // Copy email helper
  const handleCopyEmail = (email: string) => {
    navigator.clipboard.writeText(email);
    setCopiedEmail(email);
    showToast(`E-mail ${email} copiado para a área de transferência!`, 'success');
    setTimeout(() => setCopiedEmail(null), 2500);
  };

  // Pre-fill email client mailto link or copy based on chosen template
  const handleSendTemplateEmail = (
    email: string,
    templateType: AdminEmailTemplateId,
    username?: string,
    dataVencimento?: string,
    copyOnly: boolean = false
  ) => {
    const name = username || email.split('@')[0];
    const tpl =
      ADMIN_EMAIL_TEMPLATES.find((t) => t.id === templateType) ||
      ADMIN_EMAIL_TEMPLATES[0];

    const { subject, body } = tpl.build({
      name,
      dataVencimento,
      promoHighlight: modalPromoNote
    });

    if (copyOnly) {
      navigator.clipboard.writeText(`Assunto: ${subject}\n\n${body}`);
      showToast(`Modelo "${tpl.badge}" copiado com os dados de ${name}!`, 'success');
      return;
    }

    window.open(`mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`, '_blank');
    showToast(`Cliente de e-mail aberto para ${email}!`, 'success');
    setEmailUserModal(null);
  };

  // Mark admin notification read / unread or delete
  const handleMarkNotificationRead = async (notifId: string) => {
    try {
      await updateDoc(doc(db, 'admin_notifications', notifId), {
        read: true,
        readAt: new Date().toISOString()
      });
    } catch (err) {
      console.warn('Erro ao marcar notificação como lida:', err);
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    if (unreadAdminNotifications.length === 0) return;
    const nowIso = new Date().toISOString();
    try {
      await Promise.all(
        unreadAdminNotifications.map((n) =>
          updateDoc(doc(db, 'admin_notifications', n.id), {
            read: true,
            readAt: nowIso
          }).catch(() => {})
        )
      );
      showToast('Todas as notificações de novos cadastros foram marcadas como lidas.', 'success');
    } catch (err) {
      showToast('Não foi possível atualizar as notificações.', 'error');
    }
  };

  const handleDeleteAdminNotification = async (notifId: string) => {
    try {
      await deleteDoc(doc(db, 'admin_notifications', notifId));
    } catch (err) {
      console.warn('Erro ao excluir notificação:', err);
    }
  };

  // Permanent deletion of inactive/unused user data from Firestore and server caches
  const handleConfirmDeleteUser = async () => {
    if (!userToDelete || isDeletingUser) return;
    const targetEmailLower = (userToDelete.email || '').toLowerCase().trim();
    if (ALLOWED_ADMIN_EMAILS.includes(targetEmailLower)) {
      showToast('A conta do administrador não pode ser excluída.', 'error');
      setUserToDelete(null);
      return;
    }

    const realUids = (userToDelete.allUids && userToDelete.allUids.length > 0 ? userToDelete.allUids : [userToDelete.uid])
      .filter((id) => Boolean(id) && !id.startsWith('vip_') && !id.startsWith('user_irakelly'));

    if (realUids.length === 0) {
      showToast('Este registro não possui documentos reais no banco para excluir.', 'warning');
      setUserToDelete(null);
      return;
    }

    setIsDeletingUser(true);
    try {
      const nowIso = new Date().toISOString();
      const userOwnedCollections = [
        'transactions',
        'categories',
        'goals',
        'notifications',
        'registrations',
        'push_subscriptions'
      ];

      for (const uid of realUids) {
        // 1. Delete subcollection login_history
        const historySnap = await getDocs(collection(db, 'users', uid, 'login_history')).catch(() => null);
        if (historySnap && !historySnap.empty) {
          await Promise.all(historySnap.docs.map((d) => deleteDoc(d.ref).catch(() => {})));
        }

        // 2. Delete all user-owned docs across collections
        for (const colName of userOwnedCollections) {
          const snap = await getDocs(query(collection(db, colName), where('userId', '==', uid))).catch(() => null);
          if (snap && !snap.empty) {
            await Promise.all(snap.docs.map((d) => deleteDoc(d.ref).catch(() => {})));
          }
        }

        // 3. Delete singleton user docs & signup alert
        await Promise.all([
          deleteDoc(doc(db, 'settings', uid)).catch(() => {}),
          deleteDoc(doc(db, 'user_sync_cache', uid)).catch(() => {}),
          deleteDoc(doc(db, 'admin_notifications', `new_user_${uid}`)).catch(() => {}),
          deleteDoc(doc(db, 'users', uid))
        ]);

        // 4. Write deleted_accounts tombstone so inactive account isn't recreated
        await setDoc(doc(db, 'deleted_accounts', uid), {
          uid,
          email: targetEmailLower || 'sem-email',
          deletedBy: 'bjcarvalho07@gmail.com',
          deletedAt: nowIso,
          reason: 'Conta inativa removida pelo administrador'
        }).catch(() => {});
      }

      // 5. Clean up local backend push/bills caches
      try {
        const idToken = await auth.currentUser?.getIdToken();
        if (idToken) {
          await fetch('/api/admin/cleanup-deleted-user', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`
            },
            body: JSON.stringify({ uids: realUids })
          }).catch(() => {});
        }
      } catch {}

      setUsersList((prev) =>
        prev.filter((item) => item.email.toLowerCase().trim() !== targetEmailLower)
      );
      if (selectedUserDetail?.email.toLowerCase().trim() === targetEmailLower) {
        setSelectedUserDetail(null);
      }
      showToast(`Usuário ${userToDelete.email} e seus dados foram removidos com sucesso!`, 'success');
      setUserToDelete(null);
    } catch (err) {
      console.error('Erro ao excluir usuário:', err);
      showToast('Não foi possível concluir a exclusão do usuário. Verifique suas permissões.', 'error');
    } finally {
      setIsDeletingUser(false);
    }
  };

  // Quick grant premium (+30 days or +365 days)
  const handleQuickGrant = async (userDoc: UserProfileData, daysToAdd: number) => {
    try {
      // Se já tem data de vencimento válida no futuro, soma aos dias existentes, senão soma a partir de hoje
      let baseDate = new Date();
      if (userDoc.dataVencimento) {
        const existingMs = parseDateToMs(userDoc.dataVencimento);
        if (existingMs && existingMs > Date.now()) {
          baseDate = new Date(existingMs);
        }
      }
      
      baseDate.setDate(baseDate.getDate() + daysToAdd);
      const newExpiryStr = baseDate.toISOString();

      const nowIso = new Date().toISOString();
      const targetUids = userDoc.allUids && userDoc.allUids.length > 0 ? userDoc.allUids : [userDoc.uid];

      await Promise.all(
        targetUids.map((uid) =>
          setDoc(doc(db, 'users', uid), {
            assinante: true,
            dataVencimento: newExpiryStr,
            paymentStatus: 'approved_admin',
            paymentSystem: 'AdminManual',
            paymentApprovedAt: userDoc.paymentApprovedAt || userDoc.dataAquisicao || nowIso,
            dataAquisicao: userDoc.dataAquisicao || userDoc.paymentApprovedAt || nowIso,
            updatedAt: nowIso
          }, { merge: true })
        )
      );

      // Instant UI update
      setUsersList((prev) =>
        prev.map((item) =>
          item.email.toLowerCase().trim() === userDoc.email.toLowerCase().trim()
            ? {
                ...item,
                assinante: true,
                dataVencimento: newExpiryStr,
                paymentStatus: 'approved_admin',
                paymentSystem: 'AdminManual',
                paymentApprovedAt: item.paymentApprovedAt || nowIso
              }
            : item
        )
      );

      showToast(`Acesso Premium concedido por +${daysToAdd} dias para ${userDoc.email}!`, 'success');
    } catch (err) {
      console.error('Erro ao conceder acesso premium:', err);
      showToast('Falha ao atualizar status do usuário no banco de dados.', 'error');
    }
  };

  // Revoke premium
  const handleRevokePremium = async (userDoc: UserProfileData) => {
    try {
      const targetUids = userDoc.allUids && userDoc.allUids.length > 0 ? userDoc.allUids : [userDoc.uid];
      const nowIso = new Date().toISOString();
      await Promise.all(
        targetUids.map((uid) =>
          setDoc(doc(db, 'users', uid), {
            assinante: false,
            dataVencimento: nowIso,
            paymentStatus: 'revoked_admin',
            updatedAt: nowIso
          }, { merge: true })
        )
      );

      // Instant UI update
      setUsersList((prev) =>
        prev.map((item) =>
          item.email.toLowerCase().trim() === userDoc.email.toLowerCase().trim()
            ? {
                ...item,
                assinante: false,
                dataVencimento: nowIso,
                paymentStatus: 'revoked_admin'
              }
            : item
        )
      );

      showToast(`Acesso Premium revogado para ${userDoc.email}.`, 'warning');
    } catch (err) {
      console.error('Erro ao revogar acesso:', err);
      showToast('Falha ao revogar acesso do usuário.', 'error');
    }
  };

  // Custom date / days update handler
  const handleSaveCustomExpiry = async () => {
    if (!editingUser) return;
    setIsUpdating(true);
    try {
      let targetExpiry: Date;

      if (customExpiryDate) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(customExpiryDate)) {
          targetExpiry = new Date(`${customExpiryDate}T23:59:59.999Z`);
        } else {
          targetExpiry = new Date(customExpiryDate);
        }
      } else if (customDays > 0) {
        targetExpiry = new Date();
        targetExpiry.setDate(targetExpiry.getDate() + customDays);
      } else {
        showToast('Por favor, defina um número de dias ou selecione uma data válida no calendário.', 'error');
        setIsUpdating(false);
        return;
      }

      if (isNaN(targetExpiry.getTime())) {
        showToast('Data selecionada inválida.', 'error');
        setIsUpdating(false);
        return;
      }

      const isFuture = targetExpiry.getTime() > Date.now();
      const nowIso = new Date().toISOString();
      const targetUids = editingUser.allUids && editingUser.allUids.length > 0 ? editingUser.allUids : [editingUser.uid];

      await Promise.all(
        targetUids.map((uid) =>
          setDoc(doc(db, 'users', uid), {
            assinante: isFuture,
            dataVencimento: targetExpiry.toISOString(),
            paymentStatus: isFuture ? 'approved_admin' : 'expired_admin',
            paymentSystem: 'AdminManual',
            updatedAt: nowIso
          }, { merge: true })
        )
      );

      // Instant UI update
      setUsersList((prev) =>
        prev.map((item) =>
          item.email.toLowerCase().trim() === editingUser.email.toLowerCase().trim()
            ? {
                ...item,
                assinante: isFuture,
                dataVencimento: targetExpiry.toISOString(),
                paymentStatus: isFuture ? 'approved_admin' : 'expired_admin',
                paymentSystem: 'AdminManual'
              }
            : item
        )
      );

      showToast(`Data de vencimento (${targetExpiry.toLocaleDateString('pt-BR')}) atualizada com sucesso para ${editingUser.email}!`, 'success');
      setEditingUser(null);
      setCustomExpiryDate('');
      setCustomDays(0);
    } catch (err) {
      console.error('Erro ao salvar nova data de vencimento:', err);
      showToast('Falha ao atualizar data de vencimento no banco de dados.', 'error');
    } finally {
      setIsUpdating(false);
    }
  };

  if (!isAuthorized) {
    return (
      <div className={`p-8 sm:p-12 rounded-3xl border text-center space-y-4 my-8 max-w-xl mx-auto shadow-2xl ${
        currentTheme === 'light' ? 'bg-white border-slate-200 text-slate-800' : 'bg-slate-950 border-white/10 text-white'
      }`}>
        <div className="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 flex items-center justify-center mx-auto shadow-inner">
          <ShieldCheck className="w-7 h-7 text-rose-500" />
        </div>
        <h3 className="font-display font-black text-xl tracking-tight">Acesso Restrito ao Administrador</h3>
        <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed font-light">
          Este painel é protegido por regras de segurança do Firebase no servidor e exclusivo para administradores. Seu usuário não possui autorização.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20 select-none">
      {/* Admin Header Banner */}
      <div className={`p-6 sm:p-8 rounded-3xl border relative overflow-hidden transition-all shadow-xl ${
        currentTheme === 'light'
          ? 'bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white border-indigo-900/40 shadow-slate-200'
          : 'bg-gradient-to-r from-slate-950 via-[#0d1326] to-slate-950 text-white border-indigo-500/30 shadow-black/80'
      }`}>
        <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-10 -left-10 w-60 h-60 bg-amber-500/10 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/30 text-amber-300 font-black text-[10px] uppercase tracking-widest flex items-center gap-1.5 shadow-sm">
                <Crown className="w-3.5 h-3.5 text-amber-400" />
                Painel do Administrador
              </span>
              <span className="text-[11px] text-slate-400 font-medium">
                Logado como <strong className="text-white">{adminEmail}</strong>
              </span>
            </div>
            <h2 className="font-display font-black text-xl sm:text-2xl tracking-tight text-white flex items-center gap-2">
              Gestão Geral de Usuários & Assinaturas ✨
            </h2>
            <p className="text-xs text-slate-300 max-w-2xl leading-relaxed font-light">
              Acompanhe em tempo real quem está usando a plataforma, gerencie validades de assinaturas, veja e-mails para marketing de conversão e ative acessos com um clique.
            </p>
          </div>

          <div className="shrink-0 flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setAdminSubTab('notifications');
                setNotifSubView('alerts');
              }}
              className={`px-3.5 py-2.5 rounded-2xl border font-bold text-xs flex items-center gap-2 transition-all cursor-pointer shadow-md ${
                unreadAdminNotifications.length > 0
                  ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-400/40 text-emerald-200'
                  : 'bg-white/10 hover:bg-white/15 border-white/15 text-white'
              }`}
              title="Abrir central de notificações"
            >
              <BellRing className={`w-4 h-4 ${unreadAdminNotifications.length > 0 ? 'text-emerald-300' : 'text-indigo-300'}`} />
              <span>Notificações</span>
              {unreadAdminNotifications.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-black leading-none">
                  {unreadAdminNotifications.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={handleRefresh}
              disabled={loading}
              className="px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-xs flex items-center gap-2 transition-all cursor-pointer shadow-md disabled:opacity-50"
              title="Sincronizar e recarregar dados do banco de dados em tempo real"
            >
              <RefreshCw className={`w-4 h-4 text-indigo-300 ${loading ? 'animate-spin' : ''}`} />
              <span>{loading ? 'Atualizando...' : 'Atualizar'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Admin Workspace Sub-Navigation Tabs */}
      <div className={`p-1.5 rounded-2xl border grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5 ${
        currentTheme === 'light' ? 'bg-white border-slate-200 shadow-xs' : 'bg-slate-900/80 border-white/10'
      }`}>
        {[
          {
            id: 'users' as const,
            label: `Usuários (${metrics.total})`,
            icon: <Users className="w-3.5 h-3.5 shrink-0" />,
            badge: 0
          },
          {
            id: 'notifications' as const,
            label: 'Notificações',
            icon: <BellRing className="w-3.5 h-3.5 shrink-0" />,
            badge: unreadAdminNotifications.length
          },
          {
            id: 'feedbacks' as const,
            label: 'Feedbacks',
            icon: <MessageSquareHeart className="w-3.5 h-3.5 shrink-0" />,
            badge: userFeedbacks.filter((f) => f.status === 'pending').length
          },
          {
            id: 'emails' as const,
            label: `E-mails (${ADMIN_EMAIL_TEMPLATES.length})`,
            icon: <Mail className="w-3.5 h-3.5 shrink-0" />,
            badge: 0
          }
        ].map((tab) => {
          const active = adminSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setAdminSubTab(tab.id)}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center sm:justify-start gap-2 transition-all cursor-pointer ${
                active
                  ? 'bg-indigo-600 text-white shadow-md'
                  : currentTheme === 'light'
                  ? 'text-slate-600 hover:bg-slate-100'
                  : 'text-slate-300 hover:bg-white/5'
              }`}
            >
              {tab.icon}
              <span className="truncate">{tab.label}</span>
              {tab.badge > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black leading-none shrink-0">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {adminSubTab === 'notifications' ? (
        <div className="space-y-5">
          {/* Unified Notifications Hub Switcher */}
          <div
            className={`p-2 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
              currentTheme === 'light'
                ? 'bg-white border-slate-200 text-slate-900'
                : 'bg-slate-900/80 border-white/10 text-white'
            }`}
          >
            <div className="grid grid-cols-2 sm:flex gap-1.5 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setNotifSubView('alerts')}
                className={`px-4 py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  notifSubView === 'alerts'
                    ? 'bg-emerald-600 text-white shadow-md'
                    : currentTheme === 'light'
                    ? 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                    : 'bg-slate-950/70 text-slate-300 hover:bg-white/5'
                }`}
              >
                <BellRing className="w-3.5 h-3.5 shrink-0" />
                <span>Alertas Recebidos</span>
                {unreadAdminNotifications.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-white text-emerald-700 text-[10px] font-black leading-none">
                    {unreadAdminNotifications.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setNotifSubView('broadcasts')}
                className={`px-4 py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  notifSubView === 'broadcasts'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : currentTheme === 'light'
                    ? 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                    : 'bg-slate-950/70 text-slate-300 hover:bg-white/5'
                }`}
              >
                <Megaphone className="w-3.5 h-3.5 shrink-0" />
                <span>Enviar aos Usuários ({broadcasts.filter((b) => b.active).length})</span>
              </button>
            </div>
          </div>

          {notifSubView === 'alerts' ? (
            <div
              className={`p-5 sm:p-6 rounded-3xl border space-y-4 shadow-lg ${
                currentTheme === 'light'
                  ? 'bg-white border-slate-200 text-slate-900'
                  : 'bg-slate-900/85 border-white/10 text-white'
              }`}
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
                    <BellRing className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-black text-base flex items-center gap-2 flex-wrap">
                      <span>Central de Alertas do Admin</span>
                      {unreadAdminNotifications.length > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-black">
                          {unreadAdminNotifications.length} não lido{unreadAdminNotifications.length > 1 ? 's' : ''}
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-slate-400">
                      Todos os avisos de novos cadastros e respostas de feedback organizados em um só lugar.
                    </p>
                  </div>
                </div>

                {unreadAdminNotifications.length > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllNotificationsRead}
                    className="px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-400 text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shrink-0"
                  >
                    <CheckCheck className="w-4 h-4" />
                    <span>Marcar todas como lidas</span>
                  </button>
                )}
              </div>

              {/* Alert Type Filters */}
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all' as const, label: `Todas (${adminNotifications.length})` },
                  { id: 'unread' as const, label: `Não lidas (${unreadAdminNotifications.length})` },
                  { id: 'new_user' as const, label: `Novos Cadastros (${adminNotifications.filter((n) => n.type !== 'user_feedback').length})` },
                  { id: 'user_feedback' as const, label: `Feedbacks (${adminNotifications.filter((n) => n.type === 'user_feedback').length})` }
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setAlertFilter(f.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      alertFilter === f.id
                        ? 'bg-indigo-600 border-indigo-500 text-white shadow-sm'
                        : currentTheme === 'light'
                        ? 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                        : 'bg-slate-950 border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {filteredAdminNotifications.length === 0 ? (
                <div className="p-10 text-center rounded-2xl border border-dashed border-white/10 text-slate-400 text-xs space-y-1.5">
                  <BellRing className="w-7 h-7 mx-auto text-slate-500" />
                  <p className="font-bold">Nenhuma notificação neste filtro.</p>
                  <p className="text-[11px] text-slate-500">
                    Novos cadastros e feedbacks enviados aparecerão aqui automaticamente.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
                  {filteredAdminNotifications.map((notif) => {
                    const isFeedbackAlert = notif.type === 'user_feedback';
                    return (
                      <div
                        key={notif.id}
                        className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all ${
                          notif.read
                            ? currentTheme === 'light'
                              ? 'bg-slate-50 border-slate-200 opacity-75'
                              : 'bg-slate-950/50 border-white/5 opacity-75'
                            : isFeedbackAlert
                            ? currentTheme === 'light'
                              ? 'bg-amber-50/75 border-amber-300 shadow-xs'
                              : 'bg-amber-950/25 border-amber-500/35 shadow-xs'
                            : currentTheme === 'light'
                            ? 'bg-emerald-50/70 border-emerald-300 shadow-xs'
                            : 'bg-emerald-950/25 border-emerald-500/30 shadow-xs'
                        }`}
                      >
                        <div className="min-w-0 space-y-1 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            {!notif.read && (
                              <span className={`w-2 h-2 rounded-full shrink-0 ${isFeedbackAlert ? 'bg-amber-400' : 'bg-emerald-400'}`} />
                            )}
                            <span className="font-bold text-xs truncate">
                              {notif.username ? `${notif.username} (${notif.userEmail})` : notif.userEmail}
                            </span>
                            {isFeedbackAlert ? (
                              <span className="px-2 py-0.5 rounded-full text-[9.5px] font-extrabold uppercase bg-amber-500/20 text-amber-300 border border-amber-500/35 flex items-center gap-1">
                                <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                                <span>Feedback ({notif.rating || 5}★)</span>
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[9.5px] font-extrabold uppercase bg-indigo-500/15 text-indigo-400 border border-indigo-500/25">
                                {notif.planType === 'Trial' ? 'Teste Grátis 5d' : notif.planType || 'Cadastro'}
                              </span>
                            )}
                          </div>
                          {isFeedbackAlert && notif.feedbackPreview && (
                            <p className="text-xs italic text-slate-300 line-clamp-2">
                              &ldquo;{notif.feedbackPreview}&rdquo;
                            </p>
                          )}
                          <p className="text-[10.5px] text-slate-400 font-mono">
                            {isFeedbackAlert ? 'Respondido em' : 'Cadastrado em'} {formatDateTime(notif.createdAt) || notif.createdAt}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {isFeedbackAlert ? (
                            <button
                              type="button"
                              onClick={() => {
                                if (!notif.read) handleMarkNotificationRead(notif.id);
                                setAdminSubTab('feedbacks');
                              }}
                              className="px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-all"
                              title="Abrir fila de aprovação de feedbacks"
                            >
                              <MessageSquareHeart className="w-3.5 h-3.5" />
                              <span>Avaliar</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                handleSendTemplateEmail(
                                  notif.userEmail,
                                  'new_user_welcome',
                                  notif.username
                                )
                              }
                              className="px-3 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-400 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-all"
                              title="Enviar boas-vindas para este novo usuário"
                            >
                              <Send className="w-3 h-3" />
                              <span>Boas-vindas</span>
                            </button>
                          )}

                          {!notif.read && (
                            <button
                              type="button"
                              onClick={() => handleMarkNotificationRead(notif.id)}
                              className="p-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-400 cursor-pointer transition-all"
                              title="Marcar como lida"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleDeleteAdminNotification(notif.id)}
                            className="p-1.5 rounded-xl bg-slate-800/70 hover:bg-rose-500/20 border border-white/10 text-slate-400 hover:text-rose-400 cursor-pointer transition-all"
                            title="Remover alerta"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <AdminBroadcastsTab
              mode="broadcasts"
              currentTheme={currentTheme}
              adminEmail={adminEmail}
              broadcasts={broadcasts}
              feedbacks={userFeedbacks}
              showToast={showToast}
            />
          )}
        </div>
      ) : adminSubTab === 'feedbacks' ? (
        <AdminBroadcastsTab
          mode="feedbacks"
          currentTheme={currentTheme}
          adminEmail={adminEmail}
          broadcasts={broadcasts}
          feedbacks={userFeedbacks}
          showToast={showToast}
        />
      ) : adminSubTab === 'emails' ? (
        <AdminEmailsCenter
          currentTheme={currentTheme}
          showToast={showToast}
          users={usersList.map((u) => {
            const isPremium = isUserPro(u);
            const days = calculateDaysRemaining(u.dataVencimento);
            return {
              email: u.email,
              username: u.username,
              dataVencimento: u.dataVencimento,
              isPremium,
              isExpiringSoon: isPremium && days !== null && days <= 5,
              isInactive: isUserInactiveAccount(u)
            };
          })}
        />
      ) : (
        <>

      {/* Metrics Grid Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className={`p-5 rounded-3xl border transition-all ${
          currentTheme === 'light'
            ? 'bg-white border-slate-200 text-slate-900 shadow-sm'
            : 'bg-slate-900/80 border-white/10 text-white'
        }`}>
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider">Total Registrados</span>
            <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black font-mono">{metrics.total}</div>
          <p className="text-[10px] text-slate-400 mt-1">Usuários na base de dados</p>
        </div>

        <div className={`p-5 rounded-3xl border transition-all ${
          currentTheme === 'light'
            ? 'bg-emerald-50/50 border-emerald-200 text-slate-900 shadow-sm'
            : 'bg-emerald-950/20 border-emerald-500/20 text-white'
        }`}>
          <div className="flex items-center justify-between text-emerald-500 mb-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider">Assinantes Ativos</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
              <UserCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black font-mono text-emerald-400">{metrics.premiumCount}</div>
          <p className="text-[10px] text-emerald-500/80 mt-1">Com acesso liberado</p>
        </div>

        <div className={`p-5 rounded-3xl border transition-all ${
          currentTheme === 'light'
            ? 'bg-amber-50/50 border-amber-200 text-slate-900 shadow-sm'
            : 'bg-amber-950/20 border-amber-500/20 text-white'
        }`}>
          <div className="flex items-center justify-between text-amber-500 mb-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider">Vencendo em Breve</span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black font-mono text-amber-400">{metrics.expiringSoonCount}</div>
          <p className="text-[10px] text-amber-500/80 mt-1">Expira em 5 dias ou menos</p>
        </div>

        <div className={`p-5 rounded-3xl border transition-all ${
          currentTheme === 'light'
            ? 'bg-indigo-50/50 border-indigo-200 text-slate-900 shadow-sm'
            : 'bg-indigo-950/20 border-indigo-500/20 text-white'
        }`}>
          <div className="flex items-center justify-between text-indigo-400 mb-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider">MRR Estimado</span>
            <div className="w-8 h-8 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black font-mono text-indigo-400">
            R$ {metrics.totalRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
          </div>
          <p className="text-[10px] text-indigo-400/80 mt-1">Taxa de Conversão: {metrics.conversionRate}%</p>
        </div>
      </div>

      {/* Search, Sort and Filter Toolbar */}
      <div className={`p-4 rounded-3xl border space-y-3 ${
        currentTheme === 'light'
          ? 'bg-white border-slate-200 shadow-xs'
          : 'bg-slate-900/90 border-white/10'
      }`}>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          {/* Search */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar por e-mail, nome ou ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={`w-full text-xs pl-10 pr-8 py-2.5 rounded-2xl border transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                currentTheme === 'light'
                  ? 'bg-slate-50 border-slate-200 text-slate-800'
                  : 'bg-slate-950 border-white/10 text-white'
              }`}
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-xs cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>

          {/* Sort Dropdown */}
          <div className="flex items-center gap-2 shrink-0">
            <div className={`flex items-center gap-1.5 px-3 py-2 rounded-2xl border text-xs w-full sm:w-auto ${
              currentTheme === 'light'
                ? 'bg-slate-50 border-slate-200 text-slate-700'
                : 'bg-slate-950 border-white/10 text-slate-200'
            }`}>
              <ArrowUpDown className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="bg-transparent text-xs font-bold focus:outline-none cursor-pointer w-full"
                aria-label="Ordenar usuários"
              >
                <option value="newest" className="bg-slate-900 text-white">Mais recentes</option>
                <option value="recent_login" className="bg-slate-900 text-white">Último login</option>
                <option value="expiring_soon" className="bg-slate-900 text-white">Vencimento próximo</option>
                <option value="name" className="bg-slate-900 text-white">Nome (A-Z)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Status Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-200/60 dark:border-white/5">
          {[
            { id: 'all' as const, label: `Todos (${metrics.total})`, activeClass: 'bg-indigo-600 text-white shadow-sm' },
            { id: 'premium' as const, label: `Premium (${metrics.premiumCount})`, activeClass: 'bg-emerald-600 text-white shadow-sm' },
            { id: 'free' as const, label: `Gratuitos (${metrics.freeCount})`, activeClass: 'bg-amber-600 text-white shadow-sm' },
            { id: 'expiring' as const, label: `Vencendo (${metrics.expiringSoonCount})`, activeClass: 'bg-rose-600 text-white shadow-sm' },
            { id: 'inactive' as const, label: `Inativos (${metrics.inactiveCount})`, activeClass: 'bg-slate-700 text-white shadow-sm' }
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                statusFilter === f.id
                  ? `${f.activeClass} border-transparent`
                  : currentTheme === 'light'
                  ? 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200'
                  : 'bg-slate-950/70 hover:bg-slate-800 text-slate-400 border-white/5'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Compact Clickable Users List (Click any user to open full-screen details) */}
      <div className="space-y-2.5">
        {loading ? (
          <div className="p-12 text-center text-slate-400 text-xs font-semibold space-y-2">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto text-indigo-400" />
            <p>Carregando usuários do banco de dados...</p>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-12 text-center border border-dashed border-white/10 rounded-3xl text-slate-400 text-xs font-semibold">
            Nenhum usuário encontrado para essa pesquisa ou filtro.
          </div>
        ) : (
          filteredUsers.map((u) => {
            const daysRemaining = calculateDaysRemaining(u.dataVencimento);
            const isPremiumActive = isUserPro(u);
            const isExpiredPro = isUserPaymentExpired(u);
            const isExpiringSoon = isPremiumActive && daysRemaining !== null && daysRemaining <= 5;

            const effectiveFreeVencimento = u.dataVencimento || (u.createdAt ? new Date((parseDateToMs(u.createdAt) || Date.now()) + 5 * 24 * 60 * 60 * 1000).toISOString() : null);
            const freeDaysRemaining = calculateDaysRemaining(effectiveFreeVencimento || undefined);
            const isFreeTrialActive = !isPremiumActive && !isExpiredPro && freeDaysRemaining !== null && freeDaysRemaining > 0;
            const inactiveDays = getInactiveDays(u);
            const isInactive = inactiveDays !== null && inactiveDays >= 15 && !isPremiumActive;

            const summaryLabel = isPremiumActive
              ? KNOWN_VIP_EMAILS.includes((u.email || '').toLowerCase().trim())
                ? 'VIP'
                : daysRemaining !== null
                ? `${daysRemaining}d restante${daysRemaining > 1 ? 's' : ''}`
                : 'Premium'
              : isExpiredPro
              ? 'Expirada'
              : isFreeTrialActive && freeDaysRemaining !== null
              ? `Teste ${freeDaysRemaining}d`
              : isInactive && inactiveDays !== null
              ? `Inativo ${inactiveDays}d`
              : 'Expirado';

            return (
              <button
                key={u.uid}
                type="button"
                onClick={() => setSelectedUserDetail(u)}
                className={`w-full text-left p-3.5 sm:p-4 rounded-2xl border transition-all flex items-center justify-between gap-3 cursor-pointer group ${
                  currentTheme === 'light'
                    ? 'bg-white border-slate-200 shadow-2xs hover:border-indigo-400 hover:bg-indigo-50/30'
                    : 'bg-slate-900/70 border-white/10 hover:border-indigo-500/50 hover:bg-slate-900'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-sm font-black shrink-0 border ${
                    isPremiumActive
                      ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                      : isExpiredPro
                      ? 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                      : isFreeTrialActive
                      ? 'bg-indigo-500/15 border-indigo-500/30 text-indigo-400'
                      : 'bg-rose-500/10 border-rose-500/20 text-rose-400'
                  }`}>
                    {isPremiumActive ? '👑' : isExpiredPro ? '⚠️' : isFreeTrialActive ? '⏳' : '👤'}
                  </div>

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`font-extrabold text-sm truncate ${
                        currentTheme === 'light' ? 'text-slate-900' : 'text-white'
                      }`}>
                        {u.username || u.email.split('@')[0]}
                      </span>
                      {isRecentlyRegistered(u) && (
                        <span className="px-1.5 py-0.5 rounded-md text-[9px] font-black uppercase bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 shrink-0">
                          Novo
                        </span>
                      )}
                      <span className={`text-[10px] font-extrabold uppercase tracking-wider shrink-0 ${
                        isPremiumActive
                          ? isExpiringSoon
                            ? 'text-amber-400'
                            : 'text-emerald-400'
                          : isExpiredPro
                          ? 'text-amber-400'
                          : isFreeTrialActive
                          ? 'text-indigo-400'
                          : 'text-rose-400'
                      }`}>
                        • {isPremiumActive ? (isExpiringSoon ? 'Vencendo' : 'Premium') : isExpiredPro ? 'Paga Expirada' : isFreeTrialActive ? 'Teste Ativo' : 'Gratuito'}
                      </span>
                    </div>

                    <p className="text-xs text-slate-400 font-mono truncate">
                      {u.email}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <span className={`text-[11px] font-mono font-bold px-2.5 py-1 rounded-xl border ${
                    isPremiumActive
                      ? isExpiringSoon
                        ? 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                        : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400'
                      : isFreeTrialActive
                      ? 'bg-indigo-500/10 border-indigo-500/25 text-indigo-300'
                      : 'bg-slate-800/70 border-white/10 text-slate-400'
                  }`}>
                    {summaryLabel}
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-400 group-hover:translate-x-0.5 transition-all shrink-0" />
                </div>
              </button>
            );
          })
        )}
      </div>
      </>
      )}

      {/* Edit Expiration Modal */}
      <AnimatePresence>
        {editingUser && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setEditingUser(null)}
              className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-0"
            />

            <motion.div
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              className="bg-[#0d1322] border border-indigo-500/30 w-full max-w-md rounded-3xl p-6 shadow-2xl relative z-10 space-y-4 text-white"
            >
              <div className="flex items-start justify-between border-b border-white/10 pb-3">
                <div>
                  <h3 className="font-display font-extrabold text-base text-white flex items-center gap-2">
                    <Calendar className="w-5 h-5 text-indigo-400" />
                    Ajustar Vencimento
                  </h3>
                  <p className="text-xs text-slate-400 truncate max-w-xs mt-0.5">
                    {editingUser.email}
                  </p>
                </div>
                <button
                  onClick={() => setEditingUser(null)}
                  className="text-slate-400 hover:text-white p-1"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-3 pt-1">
                <div>
                  <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">
                    Escolha o número de dias:
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {[15, 30, 90, 365].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => {
                          setCustomDays(d);
                          const date = new Date();
                          date.setDate(date.getDate() + d);
                          setCustomExpiryDate(date.toISOString().split('T')[0]);
                        }}
                        className={`py-2 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                          customDays === d
                            ? 'bg-indigo-600 border-indigo-400 text-white shadow-md'
                            : 'bg-slate-900 border-white/10 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        +{d} dias
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">
                    Ou selecione a data exata no calendário:
                  </label>
                  <input
                    type="date"
                    value={customExpiryDate}
                    onChange={(e) => {
                      setCustomExpiryDate(e.target.value);
                      setCustomDays(0);
                    }}
                    className="w-full bg-slate-900 border border-white/15 rounded-2xl px-4 py-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="flex gap-2.5 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="flex-1 py-3 rounded-2xl border border-white/15 text-slate-400 hover:text-white font-bold text-xs"
                >
                  Cancelar
                </button>

                <button
                  type="button"
                  disabled={isUpdating}
                  onClick={handleSaveCustomExpiry}
                  className="flex-1 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isUpdating ? 'Salvando...' : 'Salvar Alteração'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Full-Screen User Details & Login History Overlay */}
      <AnimatePresence>
        {selectedUserDetail && (() => {
          const u = selectedUserDetail;
          const daysRemaining = calculateDaysRemaining(u.dataVencimento);
          const isPremiumActive = isUserPro(u);
          const isExpiredPro = isUserPaymentExpired(u);
          const isExpiringSoon = isPremiumActive && daysRemaining !== null && daysRemaining <= 5;
          const effectiveFreeVencimento = u.dataVencimento || (u.createdAt ? new Date((parseDateToMs(u.createdAt) || Date.now()) + 5 * 24 * 60 * 60 * 1000).toISOString() : null);
          const freeDaysRemaining = calculateDaysRemaining(effectiveFreeVencimento || undefined);
          const isFreeTrialActive = !isPremiumActive && !isExpiredPro && freeDaysRemaining !== null && freeDaysRemaining > 0;
          const dateInfo = getUserDateInfo(u, isPremiumActive);
          const inactiveDays = getInactiveDays(u);
          const emailLower = (u.email || '').toLowerCase().trim();
          const realUids = (u.allUids && u.allUids.length > 0 ? u.allUids : [u.uid]).filter(
            (id) => Boolean(id) && !id.startsWith('vip_') && !id.startsWith('user_irakelly')
          );
          const canDelete = !ALLOWED_ADMIN_EMAILS.includes(emailLower) && realUids.length > 0;

          return (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              transition={{ duration: 0.2 }}
              className={`fixed inset-0 z-[75] flex flex-col overflow-hidden ${
                currentTheme === 'light'
                  ? 'bg-slate-50 text-slate-900'
                  : 'bg-[#070b14] text-white'
              }`}
            >
              {/* Full-Screen Sticky Header */}
              <div className={`shrink-0 border-b px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 ${
                currentTheme === 'light'
                  ? 'bg-white border-slate-200'
                  : 'bg-[#0d0d10] border-white/[0.08]'
              }`}>
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedUserDetail(null)}
                    className={`px-3 py-2 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-all shrink-0 ${
                      currentTheme === 'light'
                        ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
                        : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-200'
                    }`}
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Voltar</span>
                  </button>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-display font-black text-base sm:text-lg truncate">
                        {u.username || u.email.split('@')[0]}
                      </h3>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase border shrink-0 ${
                        isPremiumActive
                          ? isExpiringSoon
                            ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                            : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                          : isExpiredPro
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                          : isFreeTrialActive
                          ? 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30'
                          : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                      }`}>
                        {isPremiumActive ? (isExpiringSoon ? 'Vencendo em breve' : 'Assinante Premium') : isExpiredPro ? 'Paga Expirada' : isFreeTrialActive ? `Trial Ativo (${freeDaysRemaining}d)` : 'Gratuito / Expirado'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-xs text-slate-400 font-mono">
                      <span className="truncate">{u.email}</span>
                      <button
                        type="button"
                        onClick={() => handleCopyEmail(u.email)}
                        className="p-1 hover:bg-white/10 rounded-lg text-slate-400 hover:text-indigo-400 transition-colors cursor-pointer shrink-0"
                        title="Copiar e-mail"
                      >
                        {copiedEmail === u.email ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedUserDetail(null)}
                  className={`p-2 rounded-xl border transition-colors cursor-pointer shrink-0 ${
                    currentTheme === 'light'
                      ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-600'
                      : 'bg-slate-800 hover:bg-slate-700 border-white/10 text-slate-300 hover:text-white'
                  }`}
                  aria-label="Fechar detalhes"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Full-Screen Scrollable Content */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 pb-16">
                <div className="max-w-5xl mx-auto space-y-5">
                  {/* Section 1: Quick Management Actions */}
                  <div className={`p-4 sm:p-5 rounded-3xl border space-y-3 ${
                    currentTheme === 'light'
                      ? 'bg-white border-slate-200 shadow-xs'
                      : 'bg-slate-900/80 border-white/10'
                  }`}>
                    <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                      Ações Rápidas da Conta
                    </h4>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleQuickGrant(u, 30)}
                        className="px-3.5 py-2.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600 border border-emerald-500/40 text-emerald-400 hover:text-white font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer"
                      >
                        <Zap className="w-3.5 h-3.5" />
                        <span>+30 Dias</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleQuickGrant(u, 365)}
                        className="px-3.5 py-2.5 rounded-xl bg-indigo-600/20 hover:bg-indigo-600 border border-indigo-500/40 text-indigo-400 hover:text-white font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer"
                      >
                        <Crown className="w-3.5 h-3.5" />
                        <span>+1 Ano</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingUser(u);
                          setCustomDays(30);
                          setCustomExpiryDate(
                            u.dataVencimento ? u.dataVencimento.split('T')[0] : ''
                          );
                        }}
                        className={`px-3.5 py-2.5 rounded-xl border font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer ${
                          currentTheme === 'light'
                            ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
                            : 'bg-slate-800 hover:bg-slate-700 border-white/10 text-slate-200'
                        }`}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Ajustar Data</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setEmailUserModal(u)}
                        className="px-3.5 py-2.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-600 border border-cyan-500/35 text-cyan-400 hover:text-white font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Enviar E-mail Pronto</span>
                      </button>

                      {isPremiumActive && (
                        <button
                          type="button"
                          onClick={() => handleRevokePremium(u)}
                          className="px-3.5 py-2.5 rounded-xl bg-amber-500/10 hover:bg-amber-600/20 border border-amber-500/35 text-amber-400 font-bold text-xs transition-all cursor-pointer"
                        >
                          Revogar Premium
                        </button>
                      )}

                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => setUserToDelete(u)}
                          className="px-3.5 py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-600 border border-rose-500/35 text-rose-400 hover:text-white font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer ml-auto"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Excluir Usuário</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Section 2: Full Account & Subscription Metadata Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div className={`p-4 rounded-2xl border space-y-1 ${
                      currentTheme === 'light' ? 'bg-white border-slate-200' : 'bg-slate-900/75 border-white/10'
                    }`}>
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                        <span>{dateInfo.label}</span>
                      </span>
                      <p className="text-sm font-bold font-mono">{dateInfo.value}</p>
                    </div>

                    <div className={`p-4 rounded-2xl border space-y-1 ${
                      currentTheme === 'light' ? 'bg-white border-slate-200' : 'bg-slate-900/75 border-white/10'
                    }`}>
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-amber-400" />
                        <span>{isPremiumActive ? 'Vencimento do Plano' : 'Vencimento do Teste'}</span>
                      </span>
                      <p className="text-sm font-bold font-mono">
                        {isPremiumActive
                          ? (u.dataVencimento ? formatDateTime(u.dataVencimento) || u.dataVencimento : 'Ilimitado / VIP')
                          : (effectiveFreeVencimento ? formatDateTime(effectiveFreeVencimento) || effectiveFreeVencimento : 'Sem registro')}
                      </p>
                      <p className="text-[11px] font-semibold text-emerald-400">
                        {isPremiumActive && daysRemaining !== null
                          ? `Restam ${daysRemaining} dia(s)`
                          : isFreeTrialActive && freeDaysRemaining !== null
                          ? `Restam ${freeDaysRemaining} dia(s) de teste`
                          : inactiveDays !== null && inactiveDays >= 15
                          ? `Inativo há ${inactiveDays} dias`
                          : 'Período expirado'}
                      </p>
                    </div>

                    <div className={`p-4 rounded-2xl border space-y-1 ${
                      currentTheme === 'light' ? 'bg-white border-slate-200' : 'bg-slate-900/75 border-white/10'
                    }`}>
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                        <Activity className="w-3.5 h-3.5 text-cyan-400" />
                        <span>Último Login & Pagamento</span>
                      </span>
                      <p className="text-sm font-bold font-mono">
                        {u.lastLoginAt ? formatDateTime(u.lastLoginAt) : (u.createdAt ? formatDateTime(u.createdAt) : 'Sem registro')}
                      </p>
                      <p className="text-[11px] text-slate-400 font-mono truncate">
                        {u.paymentSystem ? `Via ${u.paymentSystem}` : 'Sem pagamento registrado'}
                        {u.paymentId ? ` • ID: ${u.paymentId}` : ''}
                      </p>
                    </div>
                  </div>

                  {/* Section 3: Complete Login History & Devices */}
                  <div className={`p-4 sm:p-5 rounded-3xl border space-y-4 ${
                    currentTheme === 'light'
                      ? 'bg-white border-slate-200 shadow-xs'
                      : 'bg-slate-900/80 border-white/10'
                  }`}>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/60 dark:border-white/10 pb-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 flex items-center justify-center shrink-0">
                          <History className="w-5 h-5" />
                        </div>
                        <div>
                          <h4 className="font-display font-black text-sm">
                            Histórico Completo de Logins e Acessos
                          </h4>
                          <p className="text-[11px] text-slate-400 font-mono">
                            UID: {u.uid} • {selectedUserLogs.length} registro{selectedUserLogs.length !== 1 ? 's' : ''}
                          </p>
                        </div>
                      </div>
                    </div>

                    {loadingLogs ? (
                      <div className="p-10 text-center text-slate-400 text-xs font-semibold space-y-2">
                        <RefreshCw className="w-6 h-6 animate-spin mx-auto text-cyan-400" />
                        <p>Buscando histórico de acessos no banco de dados...</p>
                      </div>
                    ) : selectedUserLogs.length === 0 ? (
                      <div className="p-8 text-center border border-dashed border-white/10 rounded-2xl text-slate-400 text-xs font-medium space-y-2">
                        <Activity className="w-8 h-8 text-slate-500 mx-auto" />
                        <p>Nenhum registro de acesso detalhado encontrado para este usuário.</p>
                        <p className="text-[10px] text-slate-500">Novos logins efetuados serão gravados automaticamente aqui em tempo real.</p>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {selectedUserLogs.map((log, index) => {
                          const isMobile = log.device?.toLowerCase().includes('iphone') || log.device?.toLowerCase().includes('android') || log.device?.toLowerCase().includes('ipad');
                          const isDesktop = log.device?.toLowerCase().includes('windows') || log.device?.toLowerCase().includes('mac') || log.device?.toLowerCase().includes('pc') || log.device?.toLowerCase().includes('linux');

                          return (
                            <div
                              key={log.id || index}
                              className={`p-3.5 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                                currentTheme === 'light'
                                  ? 'bg-slate-50 border-slate-200'
                                  : 'bg-slate-950/70 border-white/5 hover:border-cyan-500/30'
                              }`}
                            >
                              <div className="flex items-start gap-3 min-w-0">
                                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                                  isMobile 
                                    ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' 
                                    : isDesktop 
                                    ? 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400'
                                    : 'bg-cyan-500/10 border-cyan-500/20 text-cyan-400'
                                }`}>
                                  {isMobile ? <Smartphone className="w-4 h-4" /> : isDesktop ? <Monitor className="w-4 h-4" /> : <Globe className="w-4 h-4" />}
                                </div>

                                <div className="space-y-0.5 min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-extrabold">
                                      {log.device || 'Navegador Web'}
                                    </span>

                                    {index === 0 && (
                                      <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                                        Mais Recente
                                      </span>
                                    )}
                                  </div>

                                  <p className="text-[11px] font-mono text-cyan-400">
                                    📅 {formatDateTime(log.timestamp) || log.timestamp}
                                  </p>

                                  {log.screen && (
                                    <p className="text-[10px] text-slate-400 font-mono">
                                      Resolução da tela: {log.screen}
                                    </p>
                                  )}

                                  {log.userAgent && (
                                    <p className="text-[9.5px] text-slate-500 break-all font-mono">
                                      {log.userAgent}
                                    </p>
                                  )}
                                </div>
                              </div>

                              <div className="sm:text-right shrink-0">
                                <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border inline-block ${
                                  currentTheme === 'light'
                                    ? 'bg-white border-slate-200 text-slate-700'
                                    : 'bg-slate-800 text-slate-300 border-white/5'
                                }`}>
                                  {log.type || 'Sessão Ativa'}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* Email Template Options Modal */}
      <AnimatePresence>
        {emailUserModal && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setEmailUserModal(null)}
              className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-0"
            />

            <motion.div
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              className="bg-[#0d1322] border border-indigo-500/30 w-full max-w-lg rounded-3xl p-6 shadow-2xl relative z-10 space-y-5 text-white max-h-[90vh] flex flex-col"
            >
              {/* Modal Header */}
              <div className="flex items-start justify-between border-b border-white/10 pb-3.5 shrink-0">
                <div className="space-y-1">
                  <h3 className="font-display font-black text-base text-white flex items-center gap-2">
                    <Mail className="w-5 h-5 text-indigo-400" />
                    Enviar E-mail Pronto ao Usuário
                  </h3>
                  <p className="text-xs text-slate-400 flex items-center gap-1.5 flex-wrap">
                    <span>Destinatário:</span>
                    <strong className="text-indigo-300 font-bold bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20 font-mono">
                      {emailUserModal.email}
                    </strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEmailUserModal(null)}
                  className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Category Filter Pills + Optional Promo Highlight */}
              <div className="space-y-2.5 shrink-0">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'all' as const, label: `Todos (${ADMIN_EMAIL_TEMPLATES.length})` },
                    { id: 'onboarding' as const, label: 'Boas-vindas' },
                    { id: 'assinatura' as const, label: 'Planos & Expiração' },
                    { id: 'promocao' as const, label: 'Promoções' },
                    { id: 'relacionamento' as const, label: 'Feedback & Novidades' }
                  ].map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setModalEmailCategory(cat.id)}
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                        modalEmailCategory === cat.id
                          ? 'bg-indigo-600 border-indigo-400 text-white'
                          : 'bg-slate-900 border-white/10 text-slate-400 hover:text-white'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                {(modalEmailCategory === 'all' || modalEmailCategory === 'promocao') && (
                  <input
                    type="text"
                    value={modalPromoNote}
                    onChange={(e) => setModalPromoNote(e.target.value)}
                    placeholder="Opcional: texto personalizado para o modelo de Promoção Especial..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-[11px] text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                  />
                )}
              </div>

              {/* Expanded Direct Email Template Catalog */}
              <div className="space-y-2.5 overflow-y-auto pr-1 flex-1">
                {ADMIN_EMAIL_TEMPLATES.filter((t) =>
                  modalEmailCategory === 'all' ? true : t.category === modalEmailCategory
                ).map((tpl) => (
                  <div
                    key={tpl.id}
                    className="p-3.5 rounded-2xl bg-slate-900/90 border border-white/10 hover:border-indigo-400/60 transition-all space-y-2 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-bold text-xs sm:text-sm text-white">
                            {tpl.title}
                          </h4>
                          <span className="text-[9.5px] font-extrabold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                            {tpl.badge}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 leading-snug mt-0.5">
                          {tpl.shortDesc}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          handleSendTemplateEmail(
                            emailUserModal.email,
                            tpl.id,
                            emailUserModal.username,
                            emailUserModal.dataVencimento,
                            true
                          )
                        }
                        className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-slate-200 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-all"
                      >
                        <Copy className="w-3 h-3 text-cyan-400" />
                        <span>Copiar Texto</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          handleSendTemplateEmail(
                            emailUserModal.email,
                            tpl.id,
                            emailUserModal.username,
                            emailUserModal.dataVencimento,
                            false
                          )
                        }
                        className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer shadow-sm transition-all"
                      >
                        <Send className="w-3 h-3" />
                        <span>Abrir no E-mail</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Modal Footer */}
              <div className="pt-3 border-t border-white/10 text-right shrink-0">
                <button
                  type="button"
                  onClick={() => setEmailUserModal(null)}
                  className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs transition-all cursor-pointer border border-white/10"
                >
                  Fechar
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Inactive User Confirmation Modal */}
      <AnimatePresence>
        {userToDelete && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !isDeletingUser && setUserToDelete(null)}
              className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-0"
            />

            <motion.div
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              className="bg-[#0d1322] border border-rose-500/35 w-full max-w-md rounded-3xl p-6 shadow-2xl relative z-10 space-y-4 text-white"
            >
              <div className="flex items-start justify-between border-b border-white/10 pb-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center shrink-0">
                    <Trash2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-black text-base text-white">
                      Excluir Conta de Usuário
                    </h3>
                    <p className="text-xs text-slate-400 font-mono truncate max-w-[240px]">
                      {userToDelete.email}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isDeletingUser}
                  onClick={() => setUserToDelete(null)}
                  className="text-slate-400 hover:text-white p-1 cursor-pointer disabled:opacity-40"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
                <p>
                  Tem certeza que deseja apagar permanentemente a conta de{' '}
                  <strong className="text-white">{userToDelete.username || userToDelete.email}</strong>?
                </p>

                {isUserPro(userToDelete) && (
                  <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-500/35 text-amber-200 font-semibold flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <span>Atenção: esta conta ainda possui assinatura Premium ativa!</span>
                  </div>
                )}

                <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-200 text-[11px] space-y-1">
                  <p className="font-bold text-rose-300">Esta ação é irreversível e removerá:</p>
                  <p>• Perfil do usuário, configurações e histórico de logins</p>
                  <p>• Todas as transações, categorias, metas e notificações</p>
                  <p>• Assinaturas de notificações push e bloqueio de recriação automática</p>
                </div>

                <p className="text-[11px] text-slate-400">
                  Último acesso:{' '}
                  <strong className="text-slate-200">
                    {userToDelete.lastLoginAt
                      ? formatDateTime(userToDelete.lastLoginAt)
                      : userToDelete.createdAt
                      ? formatDateTime(userToDelete.createdAt)
                      : 'Sem registro'}
                  </strong>
                </p>
              </div>

              <div className="flex gap-2.5 pt-3 border-t border-white/10">
                <button
                  type="button"
                  disabled={isDeletingUser}
                  onClick={() => setUserToDelete(null)}
                  className="flex-1 py-3 rounded-2xl border border-white/15 text-slate-300 hover:text-white font-bold text-xs cursor-pointer disabled:opacity-40"
                >
                  Cancelar
                </button>

                <button
                  type="button"
                  disabled={isDeletingUser}
                  onClick={handleConfirmDeleteUser}
                  className="flex-1 py-3 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs shadow-lg shadow-rose-600/30 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isDeletingUser ? 'Excluindo...' : 'Confirmar Exclusão'}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
