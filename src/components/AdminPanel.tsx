import { useState, useEffect, useMemo } from 'react';
import { collection, onSnapshot, doc, setDoc, updateDoc, deleteDoc, getDocs, query, where, orderBy, limit } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { 
  ShieldCheck, Crown, Users, UserCheck, UserX, Search, Mail, Copy, Check, 
  Calendar, Sparkles, Clock, TrendingUp, Edit3, Zap, RefreshCw, Send,
  AlertTriangle, Filter, History, Laptop, Smartphone, Monitor, Globe, Activity, ChevronRight, X,
  Trash2, BellRing, UserPlus, CheckCheck, UserMinus, Megaphone, MessageSquareHeart, Star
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
  const [statusFilter, setStatusFilter] = useState<'all' | 'premium' | 'free' | 'expiring' | 'inactive' | 'recent_login'>('all');
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null);

  // Admin Sub-Tabs, Broadcasts & Feedbacks State
  const [adminSubTab, setAdminSubTab] = useState<'users' | 'broadcasts' | 'feedbacks' | 'emails'>('users');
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
  const [showAdminNotifsPanel, setShowAdminNotifsPanel] = useState<boolean>(true);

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

  // Login History Modal State
  const [selectedUserForLogs, setSelectedUserForLogs] = useState<UserProfileData | null>(null);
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

  // Stream login history when a user is selected
  useEffect(() => {
    if (!selectedUserForLogs) {
      setSelectedUserLogs([]);
      return;
    }

    setLoadingLogs(true);
    const u = selectedUserForLogs;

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
  }, [selectedUserForLogs]);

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

  // Filtered users list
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

    if (statusFilter === 'recent_login') {
      return [...list].sort((a, b) => {
        return getLastLoginTimeMs(b) - getLastLoginTimeMs(a);
      });
    }

    return list;
  }, [usersList, searchTerm, statusFilter]);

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
              onClick={() => setShowAdminNotifsPanel((prev) => !prev)}
              className={`px-3.5 py-2.5 rounded-2xl border font-bold text-xs flex items-center gap-2 transition-all cursor-pointer shadow-md ${
                unreadAdminNotifications.length > 0
                  ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-400/40 text-emerald-200'
                  : 'bg-white/10 hover:bg-white/15 border-white/15 text-white'
              }`}
              title="Mostrar ou ocultar alertas de novos cadastros e feedbacks"
            >
              <BellRing className={`w-4 h-4 ${unreadAdminNotifications.length > 0 ? 'text-emerald-300 animate-bounce' : 'text-indigo-300'}`} />
              <span>Alertas</span>
              {unreadAdminNotifications.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-black leading-none">
                  {unreadAdminNotifications.length}
                </span>
              )}
            </button>

            <button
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
      <div className={`p-2 rounded-2xl border flex flex-wrap gap-1.5 ${
        currentTheme === 'light' ? 'bg-white border-slate-200 shadow-xs' : 'bg-slate-900/80 border-white/10'
      }`}>
        {[
          {
            id: 'users' as const,
            label: `Usuários (${metrics.total})`,
            icon: <Users className="w-3.5 h-3.5" />,
            badge: 0
          },
          {
            id: 'broadcasts' as const,
            label: `Notificações aos Usuários (${broadcasts.filter((b) => b.active).length})`,
            icon: <Megaphone className="w-3.5 h-3.5" />,
            badge: 0
          },
          {
            id: 'feedbacks' as const,
            label: 'Feedbacks & Tela Inicial',
            icon: <MessageSquareHeart className="w-3.5 h-3.5" />,
            badge: userFeedbacks.filter((f) => f.status === 'pending').length
          },
          {
            id: 'emails' as const,
            label: `E-mails Prontos (${ADMIN_EMAIL_TEMPLATES.length})`,
            icon: <Mail className="w-3.5 h-3.5" />,
            badge: 0
          }
        ].map((tab) => {
          const active = adminSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setAdminSubTab(tab.id)}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-2 transition-all cursor-pointer ${
                active
                  ? 'bg-indigo-600 text-white shadow-md'
                  : currentTheme === 'light'
                  ? 'text-slate-600 hover:bg-slate-100'
                  : 'text-slate-300 hover:bg-white/5'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {tab.badge > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black leading-none">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Admin Real-Time Alerts Panel (New Signups + User Feedback Responses) */}
      <AnimatePresence>
        {showAdminNotifsPanel && adminNotifications.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className={`p-5 rounded-3xl border space-y-3.5 shadow-lg ${
              currentTheme === 'light'
                ? 'bg-white border-emerald-200 text-slate-900'
                : 'bg-slate-900/85 border-emerald-500/25 text-white'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
                  <BellRing className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="font-display font-black text-sm flex items-center gap-2">
                    <span>Alertas do Admin (Cadastros & Feedbacks)</span>
                    {unreadAdminNotifications.length > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-black">
                        {unreadAdminNotifications.length} não lido{unreadAdminNotifications.length > 1 ? 's' : ''}
                      </span>
                    )}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Notificações automáticas de novas contas criadas e respostas de feedback enviadas pelos usuários.
                  </p>
                </div>
              </div>

              {unreadAdminNotifications.length > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllNotificationsRead}
                  className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-400 text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Marcar todas como lidas</span>
                </button>
              )}
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {adminNotifications.slice(0, 15).map((notif) => {
                const isFeedbackAlert = notif.type === 'user_feedback';
                return (
                  <div
                    key={notif.id}
                    className={`p-3 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-all ${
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
                    <div className="min-w-0 space-y-0.5 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        {!notif.read && (
                          <span className={`w-2 h-2 rounded-full animate-pulse shrink-0 ${isFeedbackAlert ? 'bg-amber-400' : 'bg-emerald-400'}`} />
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
                          className="px-2.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-[10.5px] font-bold flex items-center gap-1 cursor-pointer transition-all"
                          title="Abrir fila de aprovação de feedbacks"
                        >
                          <MessageSquareHeart className="w-3.5 h-3.5" />
                          <span>Avaliar / Aceitar</span>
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
                          className="px-2.5 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-400 text-[10.5px] font-bold flex items-center gap-1 cursor-pointer transition-all"
                          title="Abrir modelo de boas-vindas para este novo usuário"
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
          </motion.div>
        )}
      </AnimatePresence>

      {adminSubTab === 'broadcasts' ? (
        <AdminBroadcastsTab
          mode="broadcasts"
          currentTheme={currentTheme}
          adminEmail={adminEmail}
          broadcasts={broadcasts}
          feedbacks={userFeedbacks}
          showToast={showToast}
        />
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

      {/* Filter and Search Bar */}
      <div className={`p-4 rounded-3xl border flex flex-col md:flex-row items-center justify-between gap-3 ${
        currentTheme === 'light'
          ? 'bg-white border-slate-200'
          : 'bg-slate-900/90 border-white/10'
      }`}>
        {/* Search */}
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por e-mail, nome ou ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={`w-full text-xs pl-10 pr-4 py-2.5 rounded-2xl border transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
              currentTheme === 'light'
                ? 'bg-slate-50 border-slate-200 text-slate-800'
                : 'bg-slate-950 border-white/10 text-white'
            }`}
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-3 top-2.5 text-slate-400 hover:text-white text-xs"
            >
              ✕
            </button>
          )}
        </div>

        {/* Filter Buttons */}
        <div className="flex flex-wrap items-center gap-1.5 w-full md:w-auto">
          <button
            onClick={() => setStatusFilter('all')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              statusFilter === 'all'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'bg-slate-800/40 hover:bg-slate-800 text-slate-400 border border-white/5'
            }`}
          >
            Todos ({metrics.total})
          </button>

          <button
            onClick={() => setStatusFilter('premium')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              statusFilter === 'premium'
                ? 'bg-emerald-600 text-white shadow-md'
                : 'bg-slate-800/40 hover:bg-slate-800 text-slate-400 border border-white/5'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>Premium ({metrics.premiumCount})</span>
          </button>

          <button
            onClick={() => setStatusFilter('free')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              statusFilter === 'free'
                ? 'bg-amber-600 text-white shadow-md'
                : 'bg-slate-800/40 hover:bg-slate-800 text-slate-400 border border-white/5'
            }`}
          >
            <UserX className="w-3.5 h-3.5 text-amber-400" />
            <span>Gratuitos ({metrics.freeCount})</span>
          </button>

          <button
            onClick={() => setStatusFilter('expiring')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              statusFilter === 'expiring'
                ? 'bg-rose-600 text-white shadow-md'
                : 'bg-slate-800/40 hover:bg-slate-800 text-slate-400 border border-white/5'
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-rose-300" />
            <span>Vencendo ({metrics.expiringSoonCount})</span>
          </button>

          <button
            onClick={() => setStatusFilter('inactive')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              statusFilter === 'inactive'
                ? 'bg-slate-700 text-white shadow-md'
                : 'bg-slate-800/40 hover:bg-slate-800 text-slate-400 border border-white/5'
            }`}
            title="Filtrar usuários gratuitos inativos ou com teste expirado para revisão/limpeza"
          >
            <UserMinus className="w-3.5 h-3.5 text-slate-300" />
            <span>Inativos ({metrics.inactiveCount})</span>
          </button>

          <button
            onClick={() => setStatusFilter('recent_login')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              statusFilter === 'recent_login'
                ? 'bg-cyan-600 text-white shadow-md'
                : 'bg-slate-800/40 hover:bg-slate-800 text-slate-400 border border-white/5'
            }`}
            title="Ordenar usuários pelo login mais recente"
          >
            <Activity className="w-3.5 h-3.5 text-cyan-400" />
            <span>Último Login ({metrics.total})</span>
          </button>
        </div>
      </div>

      {/* Users Cards / List */}
      <div className="space-y-3">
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

            // Effective expiration date for Free / Trial accounts (explicit dataVencimento or createdAt + 5 days)
            const effectiveFreeVencimento = u.dataVencimento || (u.createdAt ? new Date((parseDateToMs(u.createdAt) || Date.now()) + 5 * 24 * 60 * 60 * 1000).toISOString() : null);
            const freeDaysRemaining = calculateDaysRemaining(effectiveFreeVencimento || undefined);
            const isFreeTrialActive = !isPremiumActive && !isExpiredPro && freeDaysRemaining !== null && freeDaysRemaining > 0;

            return (
              <div
                key={u.uid}
                className={`p-4 sm:p-5 rounded-3xl border transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                  currentTheme === 'light'
                    ? 'bg-white border-slate-200 shadow-sm hover:border-indigo-300'
                    : 'bg-slate-900/70 border-white/10 hover:border-indigo-500/40'
                }`}
              >
                {/* User Primary Details */}
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className={`w-11 h-11 rounded-2xl flex items-center justify-center text-base font-black shrink-0 border ${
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

                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-extrabold text-sm text-white truncate">
                        {u.username || u.email.split('@')[0]}
                      </span>

                      {/* New User & Inactive Badges */}
                      {isRecentlyRegistered(u) && (
                        <span className="px-2 py-0.5 rounded-full text-[9.5px] font-black uppercase tracking-wider bg-cyan-500/20 text-cyan-300 border border-cyan-500/35">
                          Novo Usuário
                        </span>
                      )}
                      {(() => {
                        const inactiveDays = getInactiveDays(u);
                        if (inactiveDays !== null && inactiveDays >= 15 && !isPremiumActive) {
                          return (
                            <span className="px-2 py-0.5 rounded-full text-[9.5px] font-bold uppercase tracking-wider bg-slate-700/70 text-slate-300 border border-white/10">
                              Inativo há {inactiveDays}d
                            </span>
                          );
                        }
                        return null;
                      })()}

                      {/* Status Tag */}
                      {isPremiumActive ? (
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider flex items-center gap-1 border ${
                          isExpiringSoon
                            ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 animate-pulse'
                            : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                        }`}>
                          <Sparkles className="w-3 h-3" />
                          {isExpiringSoon ? 'Vencendo em breve' : 'Assinante Premium'}
                        </span>
                      ) : isExpiredPro ? (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" />
                          Assinatura Paga (Expirada)
                        </span>
                      ) : (
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border ${
                          isFreeTrialActive
                            ? 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30 animate-pulse'
                            : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                        }`}>
                          {isFreeTrialActive ? `Trial Ativo (${freeDaysRemaining}d restante${freeDaysRemaining > 1 ? 's' : ''})` : 'Gratuito / Trial Expirado'}
                        </span>
                      )}
                    </div>

                    {/* Email with copy & mailto */}
                    <div className="flex items-center gap-2 text-xs text-slate-300 font-mono">
                      <span className="truncate">{u.email}</span>
                      <button
                        onClick={() => handleCopyEmail(u.email)}
                        className="p-1 hover:bg-white/10 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer"
                        title="Copiar e-mail"
                      >
                        {copiedEmail === u.email ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>

                      <button
                        onClick={() => setEmailUserModal(u)}
                        className="p-1 hover:bg-indigo-500/20 rounded-lg text-indigo-400 hover:text-indigo-300 transition-colors cursor-pointer flex items-center gap-1 text-[10px] font-sans font-bold border border-indigo-500/30 px-2 py-0.5 bg-indigo-500/10"
                        title="Escolher modelo de e-mail para enviar ao usuário"
                      >
                        <Send className="w-3.5 h-3.5 text-indigo-400" />
                        <span>Enviar E-mail</span>
                      </button>
                    </div>

                    {/* Expiration and Acquisition / Trial Details */}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] pt-1">
                      {/* 1. Acquisition Date for Premium or Trial Start Date for Free */}
                      {(() => {
                        const dateInfo = getUserDateInfo(u, isPremiumActive);
                        return (
                          <span className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg font-medium ${
                            dateInfo.type === 'premium'
                              ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20'
                              : 'bg-indigo-500/10 text-indigo-300 border border-indigo-500/20'
                          }`}>
                            <Calendar className="w-3 h-3 shrink-0" />
                            <span>{dateInfo.label}: <strong className="font-bold">{dateInfo.value}</strong></span>
                          </span>
                        );
                      })()}

                      {/* 2. Vencimento Date for Premium */}
                      {isPremiumActive && u.dataVencimento && (
                        <span className="flex items-center gap-1 text-slate-300">
                          <Clock className="w-3 h-3 text-amber-400 shrink-0" />
                          Vencimento:{' '}
                          <strong className="text-white">
                            {formatDateTime(u.dataVencimento) || u.dataVencimento}
                          </strong>
                        </span>
                      )}

                      {/* 3. Days Remaining for Premium */}
                      {daysRemaining !== null && isPremiumActive && (
                        <span className={`font-extrabold ${
                          daysRemaining <= 5 ? 'text-amber-400 animate-pulse' : 'text-emerald-400'
                        }`}>
                          ⏳ Restam {daysRemaining} dia{daysRemaining > 1 ? 's' : ''}
                        </span>
                      )}

                      {/* Expired Pro notice */}
                      {isExpiredPro && (
                        <span className="flex items-center gap-1 text-amber-400 font-bold bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/30">
                          <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0" />
                          Venceu em: {u.dataVencimento ? (formatDateTime(u.dataVencimento) || u.dataVencimento) : 'Expirado'}
                        </span>
                      )}

                      {/* Free / Trial Accounts */}
                      {!isPremiumActive && !isExpiredPro && (
                        <>
                          {effectiveFreeVencimento ? (
                            <>
                              <span className="flex items-center gap-1 text-slate-300">
                                <Clock className="w-3 h-3 text-amber-400 shrink-0" />
                                {freeDaysRemaining !== null && freeDaysRemaining > 0 ? 'Vencimento do Teste: ' : 'Venceu o teste em: '}
                                <strong className={freeDaysRemaining !== null && freeDaysRemaining <= 0 ? 'text-rose-400 font-bold' : 'text-amber-300 font-bold'}>
                                  {formatDateTime(effectiveFreeVencimento) || effectiveFreeVencimento}
                                </strong>
                              </span>

                              {freeDaysRemaining !== null && freeDaysRemaining > 0 ? (
                                <span className="text-amber-400 font-extrabold">
                                  ⏳ Restam {freeDaysRemaining} dia{freeDaysRemaining > 1 ? 's' : ''} de teste
                                </span>
                              ) : (
                                <span className="text-rose-400 font-bold bg-rose-500/10 px-2 py-0.5 rounded border border-rose-500/20">
                                  ❌ Expirou em {formatDateTime(effectiveFreeVencimento) || effectiveFreeVencimento}
                                </span>
                              )}
                            </>
                          ) : (
                            <span className="text-slate-400 text-[10px]">Sem data de vencimento</span>
                          )}
                        </>
                      )}

                      {u.paymentSystem && (
                        <span className="bg-slate-800/80 px-2 py-0.5 rounded text-[9.5px] uppercase font-mono text-slate-300 border border-white/5">
                          {u.paymentSystem}
                        </span>
                      )}

                      {/* 4. Last Login Timestamp */}
                      {(() => {
                        const lastLoginFormatted = u.lastLoginAt ? formatDateTime(u.lastLoginAt) : (u.createdAt ? formatDateTime(u.createdAt) : null);
                        return (
                          <span className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg font-medium transition-all ${
                            statusFilter === 'recent_login'
                              ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm'
                              : 'bg-cyan-500/10 text-cyan-300/90 border border-cyan-500/20'
                          }`}>
                            <Activity className="w-3 h-3 text-cyan-400 shrink-0" />
                            <span>Último Login: <strong className="font-bold">{lastLoginFormatted || 'Sem registro'}</strong></span>
                          </span>
                        );
                      })()}
                    </div>
                  </div>
                </div>

                {/* Admin Quick Action Buttons */}
                <div className="flex items-center gap-2 flex-wrap shrink-0 border-t lg:border-t-0 pt-3 lg:pt-0 border-white/5">
                  <button
                    onClick={() => setSelectedUserForLogs(u)}
                    className="px-3 py-2 rounded-xl bg-cyan-600/20 hover:bg-cyan-600 border border-cyan-500/40 text-cyan-300 hover:text-white font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-sm active:scale-95"
                    title="Ver histórico de logins e acessos deste usuário"
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>Logins</span>
                  </button>

                  <button
                    onClick={() => handleQuickGrant(u, 30)}
                    className="px-3 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600 border border-emerald-500/40 text-emerald-300 hover:text-white font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-sm active:scale-95"
                    title="Conceder +30 dias de acesso"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>+30 Dias</span>
                  </button>

                  <button
                    onClick={() => handleQuickGrant(u, 365)}
                    className="px-3 py-2 rounded-xl bg-indigo-600/20 hover:bg-indigo-600 border border-indigo-500/40 text-indigo-300 hover:text-white font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-sm active:scale-95"
                    title="Conceder +1 ano de acesso"
                  >
                    <Crown className="w-3.5 h-3.5" />
                    <span>+1 Ano</span>
                  </button>

                  <button
                    onClick={() => {
                      setEditingUser(u);
                      setCustomDays(30);
                      setCustomExpiryDate(
                        u.dataVencimento ? u.dataVencimento.split('T')[0] : ''
                      );
                    }}
                    className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-slate-300 font-bold text-xs transition-all cursor-pointer"
                    title="Ajustar data manualmente"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>

                  {isPremiumActive && (
                    <button
                      onClick={() => handleRevokePremium(u)}
                      className="px-2.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-600/20 border border-rose-500/30 text-rose-400 font-bold text-xs transition-all cursor-pointer"
                      title="Revogar Premium"
                    >
                      Revogar
                    </button>
                  )}

                  {(() => {
                    const emailLower = (u.email || '').toLowerCase().trim();
                    const realUids = (u.allUids && u.allUids.length > 0 ? u.allUids : [u.uid]).filter(
                      (id) => Boolean(id) && !id.startsWith('vip_') && !id.startsWith('user_irakelly')
                    );
                    const canDelete = !ALLOWED_ADMIN_EMAILS.includes(emailLower) && realUids.length > 0;
                    if (!canDelete) return null;
                    return (
                      <button
                        type="button"
                        onClick={() => setUserToDelete(u)}
                        className="px-2.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-600 border border-rose-500/30 text-rose-400 hover:text-white font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
                        title="Excluir permanentemente usuário e dados inativos"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Excluir</span>
                      </button>
                    );
                  })()}
                </div>
              </div>
            );
          })
        )}
      </div>
      </>
      )}

      {/* Edit Expiration Modal */}
      <AnimatePresence>
        {editingUser && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setEditingUser(null)}
              className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-45"
            />

            <motion.div
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              className="bg-[#0d1322] border border-indigo-500/30 w-full max-w-md rounded-3xl p-6 shadow-2xl relative z-50 space-y-4 text-white"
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

        {/* User Login History Modal */}
        {selectedUserForLogs && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedUserForLogs(null)}
              className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-45"
            />

            <motion.div
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              className="bg-[#0d1322] border border-cyan-500/30 w-full max-w-xl rounded-3xl p-6 shadow-2xl relative z-50 space-y-5 text-white max-h-[90vh] flex flex-col"
            >
              {/* Modal Header */}
              <div className="flex items-start justify-between border-b border-white/10 pb-4 shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 flex items-center justify-center shrink-0">
                    <History className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-display font-black text-base text-white flex items-center gap-2">
                      Histórico de Logins e Acessos
                    </h3>
                    <p className="text-xs text-slate-400 font-mono mt-0.5 truncate max-w-xs">
                      {selectedUserForLogs.email}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setSelectedUserForLogs(null)}
                  className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* User Overview Quick Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-3 rounded-2xl bg-slate-900/80 border border-white/5 text-xs shrink-0">
                <div>
                  <span className="text-[10px] text-slate-400 block font-bold uppercase">Status da Conta:</span>
                  <span className={`font-black ${selectedUserForLogs.assinante ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {selectedUserForLogs.assinante ? '👑 Assinante Premium' : '👤 Gratuito'}
                  </span>
                </div>

                <div>
                  <span className="text-[10px] text-slate-400 block font-bold uppercase">Acessos Gravados:</span>
                  <span className="font-mono font-bold text-cyan-300">
                    {selectedUserLogs.length} registro{selectedUserLogs.length !== 1 ? 's' : ''}
                  </span>
                </div>

                <div className="col-span-2 sm:col-span-1">
                  <span className="text-[10px] text-slate-400 block font-bold uppercase">Último Acesso:</span>
                  <span className="font-mono font-medium text-slate-200 text-[11px]">
                    {selectedUserForLogs.lastLoginAt ? formatDateTime(selectedUserForLogs.lastLoginAt) : 'Sem registro'}
                  </span>
                </div>
              </div>

              {/* Login Log Entries List */}
              <div className="overflow-y-auto space-y-2.5 pr-1 flex-1 min-h-[220px]">
                {loadingLogs ? (
                  <div className="p-12 text-center text-slate-400 text-xs font-semibold space-y-2">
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
                  selectedUserLogs.map((log, index) => {
                    const isMobile = log.device?.toLowerCase().includes('iphone') || log.device?.toLowerCase().includes('android') || log.device?.toLowerCase().includes('ipad');
                    const isDesktop = log.device?.toLowerCase().includes('windows') || log.device?.toLowerCase().includes('mac') || log.device?.toLowerCase().includes('pc') || log.device?.toLowerCase().includes('linux');

                    return (
                      <div
                        key={log.id || index}
                        className="p-3.5 rounded-2xl bg-slate-900/60 border border-white/5 hover:border-cyan-500/30 transition-all flex items-start justify-between gap-3 text-xs"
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
                              <span className="font-extrabold text-slate-200">
                                {log.device || 'Navegador Web'}
                              </span>

                              {index === 0 && (
                                <span className="px-2 py-0.2 rounded-full text-[9px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                                  Mais Recente
                                </span>
                              )}
                            </div>

                            <p className="text-[11px] font-mono text-cyan-300">
                              📅 {formatDateTime(log.timestamp) || log.timestamp}
                            </p>

                            {log.screen && (
                              <p className="text-[10px] text-slate-400 font-mono">
                                Resolução da tela: {log.screen}
                              </p>
                            )}

                            {log.userAgent && (
                              <p className="text-[9.5px] text-slate-500 truncate max-w-sm font-mono" title={log.userAgent}>
                                {log.userAgent}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-slate-800 text-slate-300 border border-white/5 inline-block">
                            {log.type || 'Sessão Ativa'}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Modal Footer */}
              <div className="pt-3 border-t border-white/10 text-right shrink-0">
                <button
                  type="button"
                  onClick={() => setSelectedUserForLogs(null)}
                  className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs transition-all cursor-pointer"
                >
                  Fechar
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Email Template Options Modal */}
      <AnimatePresence>
        {emailUserModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setEmailUserModal(null)}
              className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-45"
            />

            <motion.div
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              className="bg-[#0d1322] border border-indigo-500/30 w-full max-w-lg rounded-3xl p-6 shadow-2xl relative z-50 space-y-5 text-white max-h-[90vh] flex flex-col"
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
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !isDeletingUser && setUserToDelete(null)}
              className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-45"
            />

            <motion.div
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              className="bg-[#0d1322] border border-rose-500/35 w-full max-w-md rounded-3xl p-6 shadow-2xl relative z-50 space-y-4 text-white"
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
