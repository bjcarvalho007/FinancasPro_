import React, { useState, FormEvent, useEffect } from 'react';
import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  createUserWithEmailAndPassword
} from 'firebase/auth';
import { auth, db } from '../firebase';
import { doc, setDoc, getDocFromServer, collection, query, where, limit, onSnapshot } from 'firebase/firestore';
import { 
  Mail, 
  Lock, 
  Sparkles, 
  TrendingUp, 
  ShieldCheck, 
  ArrowRight, 
  AlertCircle, 
  X, 
  MessageSquare, 
  CheckCircle2, 
  Zap, 
  Coins, 
  BarChart2, 
  Target,
  ArrowLeft,
  ChevronRight,
  Info,
  Eye,
  EyeOff,
  Globe,
  ChevronDown,
  ExternalLink,
  Star,
  Quote,
  Download
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { LANGUAGES, useLanguage } from '../utils/i18n';
import { UserFeedback } from '../types';
import { usePWAInstall } from '../hooks/usePWAInstall';
import PWAInstallModal from './PWAInstallModal';
import { getActiveSeasonalConfig } from '../utils/seasonalTheme';
import {
  SeasonalBackdrop,
  SeasonalLightsGarland,
  SeasonalLogoAccent,
  SeasonalBanner
} from './SeasonalDecorations';

interface AuthScreenProps {
  onSuccess: () => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'warning') => void;
}

export default function AuthScreen({ onSuccess, showToast }: AuthScreenProps) {
  const { lang, setLang, t } = useLanguage();
  const [isLangMenuOpen, setIsLangMenuOpen] = useState<boolean>(false);

  // Defaults to true for first-time visitors so they see the app presentation info before login
  const [showPitch, setShowPitch] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('finpro_show_pitch');
      return saved !== null ? saved === 'true' : true;
    } catch (_) {
      return true;
    }
  });

  const [isResetMode, setIsResetMode] = useState<boolean>(false);
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [errorAlert, setErrorAlert] = useState<string | null>(null);
  const [shakeTrigger, setShakeTrigger] = useState<number>(0);
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [showRegisterPassword, setShowRegisterPassword] = useState<boolean>(false);

  const [isGmailPromptOpen, setIsGmailPromptOpen] = useState<boolean>(false);
  const [promptGmailEmail, setPromptGmailEmail] = useState<string>('');
  const [gmailError, setGmailError] = useState<string | null>(null);
  const [pendingWhatsappUrl, setPendingWhatsappUrl] = useState<string>('');

  const handleOpenWhatsappVerify = (messageText: string) => {
    setGmailError(null);
    setPromptGmailEmail('');
    setPendingWhatsappUrl(`https://wa.me/5563992092699?text=${encodeURIComponent(messageText)}`);
    setIsGmailPromptOpen(true);
  };

  // Save presentation choice to localStorage to provide bespoke user memory
  useEffect(() => {
    try {
      localStorage.setItem('finpro_show_pitch', String(showPitch));
    } catch (_) {}
  }, [showPitch]);

  const [checkoutLoading, setCheckoutLoading] = useState<boolean>(false);
  const [token, setToken] = useState<string>('');
  const [manualCadastroPayId, setManualCadastroPayId] = useState<string>('');
  const [tokenVerified, setTokenVerified] = useState<boolean | null>(null);
  const [verifyingToken, setVerifyingToken] = useState<boolean>(false);
  const [verifiedEmail, setVerifiedEmail] = useState<string>('');
  const [verifiedDaysToAdd, setVerifiedDaysToAdd] = useState<number>(30);
  const [verifiedPlanKey, setVerifiedPlanKey] = useState<'1_month' | '3_months' | '6_months'>('1_month');
  const [verifiedPlanLabel, setVerifiedPlanLabel] = useState<string>('');
  const [isCadastroMode, setIsCadastroMode] = useState<boolean>(false);
  const [isTrialSignUp, setIsTrialSignUp] = useState<boolean>(false);
  const [showPaymentInfoModal, setShowPaymentInfoModal] = useState<boolean>(false);
  const [selectedPaymentPlan, setSelectedPaymentPlan] = useState<'1_month' | '3_months' | '6_months'>('1_month');
  const [approvedFeedbacks, setApprovedFeedbacks] = useState<UserFeedback[]>([]);
  const [showAllFeedbacks, setShowAllFeedbacks] = useState<boolean>(false);
  const [isPWAInstallGuideOpen, setIsPWAInstallGuideOpen] = useState<boolean>(false);
  const [isInstallFabDismissed, setIsInstallFabDismissed] = useState<boolean>(false);
  const seasonalConfig = React.useMemo(() => getActiveSeasonalConfig(), []);
  const {
    isInstallable: isPWAInstallable,
    isInstalled: isPWAInstalled,
    isIOS: isIOSDevice,
    isInIframe: isAppInIframe,
    install: promptPWAInstall
  } = usePWAInstall();

  const handleInstallAppClick = async () => {
    if (isPWAInstallable) {
      const result = await promptPWAInstall();
      if (result === 'accepted') {
        showToast('FinançasPro instalado com sucesso no seu aparelho!', 'success');
      }
      return;
    }
    setIsPWAInstallGuideOpen(true);
  };

  useEffect(() => {
    const qFb = query(
      collection(db, 'user_feedbacks'),
      where('status', '==', 'approved'),
      limit(12)
    );
    const unsub = onSnapshot(
      qFb,
      (snap) => {
        const items: UserFeedback[] = [];
        snap.forEach((docSnap) => {
          const data = docSnap.data() || {};
          items.push({ ...data, id: String(data.id || docSnap.id) } as UserFeedback);
        });
        items.sort((a, b) => {
          const tA = Date.parse(a.reviewedAt || a.createdAt || '') || 0;
          const tB = Date.parse(b.reviewedAt || b.createdAt || '') || 0;
          return tB - tA;
        });
        setApprovedFeedbacks(items.slice(0, 8));
      },
      (err) => {
        console.warn('Feedbacks públicos indisponíveis:', err?.message || err);
      }
    );

    return () => unsub();
  }, []);

  const handleMercadoPagoCheckout = () => {
    setShowPaymentInfoModal(true);
  };

  const confirmMercadoPagoCheckout = async (planOrEvent?: '1_month' | '3_months' | '6_months' | React.MouseEvent) => {
    let chosenPlan: '1_month' | '3_months' | '6_months' = selectedPaymentPlan;
    if (planOrEvent === '1_month' || planOrEvent === '3_months' || planOrEvent === '6_months') {
      chosenPlan = planOrEvent;
    } else if (planOrEvent && typeof (planOrEvent as any).preventDefault === 'function') {
      (planOrEvent as React.MouseEvent).preventDefault();
      (planOrEvent as React.MouseEvent).stopPropagation();
    }

    setShowPaymentInfoModal(false);
    setCheckoutLoading(true);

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
          email: email || '',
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

  const verifySignupPaymentId = async (rawId: string) => {
    const cleanId = rawId.trim().replace(/^#/, '');
    if (!cleanId) return;
    setVerifyingToken(true);
    setErrorAlert(null);
    try {
      const res = await fetch('/api/mercadopago/verify-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentId: cleanId, previewOnly: true })
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && data?.status === 'approved') {
        const days = Number(data.daysToAdd) || 30;
        setToken(String(data.paymentId || cleanId));
        setVerifiedDaysToAdd(days);
        setVerifiedPlanKey(
          data.planKey === '6_months' ? '6_months' : data.planKey === '3_months' ? '3_months' : '1_month'
        );
        setVerifiedPlanLabel(data.planLabel || `Plano (${days} dias)`);
        setTokenVerified(true);
      } else {
        setTokenVerified(false);
        setErrorAlert(
          data?.error || data?.message || 'Pagamento ainda não localizado ou não aprovado no Mercado Pago.'
        );
      }
    } catch {
      setTokenVerified(false);
      setErrorAlert('Erro de rede ao validar pagamento no Mercado Pago.');
    } finally {
      setVerifyingToken(false);
    }
  };

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const rawStatus = urlParams.get('status') || urlParams.get('collection_status') || '';
    const rawPayId = urlParams.get('payment_id') || urlParams.get('collection_id') || '';
    const cleanPayId =
      rawPayId && rawPayId !== 'null' && rawPayId !== 'undefined' ? rawPayId.trim() : '';
    const isCadastro =
      window.location.pathname.startsWith('/cadastro') ||
      urlParams.has('status') ||
      urlParams.has('collection_status');

    if (isCadastro) {
      setIsCadastroMode(true);
      setShowPitch(false);

      if (rawStatus === 'approved' && cleanPayId) {
        verifySignupPaymentId(cleanPayId);
        return;
      }

      setTokenVerified(false);
      setErrorAlert('Acesso negado. Por favor, realize o pagamento ou informe o ID do pagamento para liberar seu cadastro.');
    }
  }, []);

  const getAuthErrorMessage = (err: any): string => {
    const code = err?.code || '';
    switch (code) {
      case 'auth/wrong-password':
      case 'auth/invalid-credential':
        return 'A senha inserida está incorreta ou as credenciais fornecidas são inválidas. Verifique os dados e tente novamente.';
      case 'auth/user-not-found':
        return 'Nenhum usuário correspondente a este e-mail foi encontrado em nosso sistema.';
      case 'auth/invalid-email':
        return 'O formato do endereço de e-mail informado é inválido.';
      case 'auth/user-disabled':
        return 'Esta conta foi desativada. Entre em contato com o suporte para reativação.';
      case 'auth/too-many-requests':
        return 'Acesso bloqueado temporariamente por excesso de tentativas incorretas. Tente novamente mais tarde.';
      default:
        return err?.message || 'Ocorreu um erro inesperado ao conectar. Por favor, tente novamente.';
    }
  };

  const handleEmailAuth = async (e: FormEvent) => {
    e.preventDefault();
    setErrorAlert(null);

    if (!email || !email.includes('@')) {
      setErrorAlert('Por favor, informe um endereço de email válido.');
      setShakeTrigger(prev => prev + 1);
      return;
    }

    if (isResetMode) {
      setLoading(true);
      try {
        await sendPasswordResetEmail(auth, email);
        showToast('Sucesso! Se o e-mail estiver cadastrado, o link de recuperação foi enviado. Verifique seu e-mail.', 'success');
        setIsResetMode(false);
      } catch (err: any) {
        console.error("Erro no envio do e-mail de recuperação:", err);
        if (err?.code === 'auth/invalid-email') {
          setErrorAlert('O formato do e-mail informado é inválido. Por favor, verifique.');
          setShakeTrigger(prev => prev + 1);
        } else {
          // Em ambientes com proteção contra enumeração, o Firebase pode lançar erros genéricos.
          // Para garantir a melhor UX e não travar usuários legítimos, exibimos a mensagem de sucesso padrão.
          showToast('Solicitação processada! Verifique sua caixa de entrada ou spam.', 'success');
          setIsResetMode(false);
        }
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!password) {
      setErrorAlert('Por favor, insira sua senha de acesso.');
      setShakeTrigger(prev => prev + 1);
      return;
    }

    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      showToast('Bem-vindo de volta!', 'success');
      onSuccess();
    } catch (err: any) {
      setErrorAlert(getAuthErrorMessage(err));
      setShakeTrigger(prev => prev + 1);
    } finally {
      setLoading(false);
    }
  };

  const handleCadastroSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorAlert(null);

    if (!token) {
      setErrorAlert("Bloqueio de Registro: Um token de faturamento válido é necessário para prosseguir.");
      setShakeTrigger(prev => prev + 1);
      return;
    }

    if (!email || !email.includes("@")) {
      setErrorAlert("Por favor, informe um endereço de email válido.");
      setShakeTrigger(prev => prev + 1);
      return;
    }

    if (!password || password.length < 6) {
      setErrorAlert("Por favor, informe uma senha segura com 6 ou mais caracteres.");
      setShakeTrigger(prev => prev + 1);
      return;
    }

    setLoading(true);
    try {
      let resolvedPaymentId = token.trim();
      let effectiveDaysToAdd = verifiedDaysToAdd || 30;
      let effectivePlanKey = verifiedPlanKey || '1_month';

      if (!isTrialSignUp) {
        // Always verify via server API before creating Firebase Auth account
        const preCheckRes = await fetch('/api/mercadopago/verify-payment', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ paymentId: resolvedPaymentId, previewOnly: true })
        });
        const preCheckData = await preCheckRes.json().catch(() => null);
        if (!preCheckRes.ok || !preCheckData?.success || preCheckData?.status !== 'approved') {
          throw new Error(
            preCheckData?.error ||
              preCheckData?.message ||
              'Bloqueio de Registro: Pagamento do Mercado Pago não localizado ou já utilizado.'
          );
        }

        resolvedPaymentId = String(preCheckData.paymentId || resolvedPaymentId);
        effectiveDaysToAdd = Number(preCheckData.daysToAdd) || effectiveDaysToAdd || 30;
        if (preCheckData.planKey) {
          effectivePlanKey = preCheckData.planKey;
        }
      }

      // 2. Cria a conta do usuário no Firebase Auth (automatic login occurs here)
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const registeredUser = userCredential.user;

      if (!isTrialSignUp) {
        // Bind payment permanently to new UID on server (works with or without Firestore Admin IAM)
        try {
          const idToken = await registeredUser.getIdToken();
          await fetch('/api/mercadopago/verify-payment', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`
            },
            body: JSON.stringify({
              paymentId: resolvedPaymentId,
              userId: registeredUser.uid
            })
          });
        } catch {}

        // Best-effort client update on tokens_pagos ONLY if webhook already created the doc
        try {
          const tokenDocRef = doc(db, 'tokens_pagos', resolvedPaymentId);
          const tokenSnap = await getDocFromServer(tokenDocRef).catch(() => null);
          if (tokenSnap && tokenSnap.exists() && tokenSnap.data()?.used === false) {
            await setDoc(
              tokenDocRef,
              {
                used: true,
                userId: registeredUser.uid,
                usedAt: new Date().toISOString(),
                paymentSystem: 'MercadoPago'
              },
              { merge: true }
            );
          }
        } catch {}
      }

      // 4. Vincula o token e inicializa os dados básicos do usuário no Firestore com a duração exata do plano pago
      const now = new Date();
      const expiryDate = new Date(now.getTime() + effectiveDaysToAdd * 24 * 60 * 60 * 1000);
      const dataVencimento = expiryDate.toISOString();
      const nowIso = now.toISOString();

      const isPremiumUser = !isTrialSignUp;

      await setDoc(doc(db, 'users', registeredUser.uid), {
        uid: registeredUser.uid,
        email: email,
        token: resolvedPaymentId,
        paymentId: isPremiumUser ? resolvedPaymentId : null,
        appliedPaymentIds: isPremiumUser ? [resolvedPaymentId] : [],
        planKey: isPremiumUser ? effectivePlanKey : 'trial',
        planDays: isPremiumUser ? effectiveDaysToAdd : 5,
        paymentSystem: isTrialSignUp ? 'Trial' : 'MercadoPago',
        paymentStatus: isPremiumUser ? 'approved' : 'trial',
        assinante: isPremiumUser,
        dataVencimento: isPremiumUser ? dataVencimento : null,
        paymentApprovedAt: isPremiumUser ? nowIso : null,
        dataAquisicao: isPremiumUser ? nowIso : null,
        createdAt: nowIso,
        needs_username_prompt: true
      }, { merge: true });

      // Notify administrator of new user registration (Firestore alert + server Web Push / SMTP)
      const normalizedRegisteredEmail = (registeredUser.email || email).toLowerCase().trim();
      const signupPlanType = isTrialSignUp ? 'Trial' : 'MercadoPago';
      try {
        await setDoc(doc(db, 'admin_notifications', `new_user_${registeredUser.uid}`), {
          id: `new_user_${registeredUser.uid}`,
          type: 'new_user',
          userId: registeredUser.uid,
          userEmail: normalizedRegisteredEmail,
          planType: signupPlanType,
          read: false,
          createdAt: nowIso
        });
      } catch (notifErr) {
        console.warn('Aviso: falha ao gravar alerta de novo cadastro no Firestore:', notifErr);
      }

      registeredUser
        .getIdToken()
        .then((idToken) =>
          fetch('/api/notify/new-user', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`
            },
            body: JSON.stringify({
              planType: signupPlanType
            })
          })
        )
        .catch(() => {});

      // Clean URL params after successful registration
      try {
        const cleanUrl = window.location.origin + window.location.pathname;
        window.history.replaceState({}, document.title, cleanUrl);
      } catch (e) {
        console.warn("URL cleanup bypassed in iframe:", e);
      }

      showToast(isTrialSignUp ? "Teste Grátis Ativado! Sua conta de Teste de 5 Dias foi criada com sucesso." : "Garantia activa. Sua conta de Membro Premium foi gerada com sucesso!", "success");
      onSuccess();
    } catch (err: any) {
      console.error("Erro ao registrar no Firebase Auth:", err);
      setErrorAlert(getAuthErrorMessage(err));
      setShakeTrigger(prev => prev + 1);
    } finally {
      setLoading(false);
    }
  };

  const salesPitchWhatsappUrl = "https://wa.me/5563992092699?text=Olá!%20Gostaria%20de%20assinar%20o%20FinançasPro%20e%20liberar%20minhas%20credenciais%20de%20acesso.";

  return (
    <div className="h-full max-h-[100dvh] w-full flex flex-col items-center justify-start p-3 sm:p-6 md:p-8 pb-24 sm:pb-20 bg-[#070a13] bg-[radial-gradient(circle_at_50%_0%,#152039_0%,#070a13_100%)] overflow-y-auto overflow-x-hidden overscroll-y-contain relative">
      
      {/* Automatic Seasonal Atmosphere (Christmas & New Year only; disappears automatically afterwards) */}
      {seasonalConfig && (
        <>
          <SeasonalLightsGarland season={seasonalConfig.kind} />
          <SeasonalBackdrop season={seasonalConfig.kind} intensity="subtle" />
        </>
      )}

      {/* Upper Navigation Header bar across the access screen */}
      <div className="w-full max-w-6xl shrink-0 flex items-center justify-between gap-2 sm:gap-3 py-2.5 sm:py-4 border-b border-white/5 mb-2 select-none relative z-20">
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          <div className="relative shrink-0">
            {seasonalConfig && (
              <SeasonalLogoAccent season={seasonalConfig.kind} size="sm" />
            )}
            <img 
              src="/app_icon.png" 
              alt="FinançasPro Logo" 
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl object-cover border border-white/10 shrink-0 shadow-lg shadow-emerald-500/5 glow-emerald"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="min-w-0">
            <span className="font-display font-extrabold text-[14px] sm:text-[17px] tracking-tight text-white leading-none block truncate">
              FINANÇAS<span className="text-emerald-400 font-black ml-0.5">PRO</span>
            </span>
            <span className="text-[7.5px] sm:text-[8.5px] text-slate-500 font-extrabold uppercase tracking-widest block leading-tight mt-0.5 truncate">{t('gestaoCaixaSeguro')}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* Language Selector Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsLangMenuOpen(!isLangMenuOpen)}
              className="px-2 sm:px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1 sm:gap-1.5 cursor-pointer bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 whitespace-nowrap"
              title={t('selecionarIdioma')}
            >
              <Globe className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-indigo-400 shrink-0" />
              <span className="text-[11px] font-black uppercase tracking-wider flex items-center gap-1">
                <span>{LANGUAGES.find(l => l.code === lang)?.flag}</span>
                <span className="hidden sm:inline">{lang.toUpperCase()}</span>
              </span>
              <ChevronDown className="w-3 h-3 sm:w-3.5 sm:h-3.5 opacity-60 shrink-0" />
            </button>

            <AnimatePresence>
              {isLangMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 8 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 mt-2 w-52 rounded-2xl p-1.5 shadow-2xl border z-50 backdrop-blur-xl bg-slate-900/95 border-slate-700/80 shadow-black/60 text-white"
                >
                  <div className="px-3 py-2 border-b border-white/10 mb-1">
                    <p className="text-[10px] font-black uppercase tracking-widest text-indigo-400">
                      🌐 {t('idioma')}
                    </p>
                  </div>
                  {LANGUAGES.map((l) => (
                    <button
                      key={l.code}
                      type="button"
                      onClick={() => {
                        setLang(l.code);
                        setIsLangMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        lang === l.code
                          ? 'bg-indigo-500/20 text-indigo-300 font-extrabold border border-indigo-500/30'
                          : 'hover:bg-white/5 text-slate-300'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <span className="text-lg leading-none">{l.flag}</span>
                        <span>{l.label}</span>
                      </span>
                      {lang === l.code && <span className="text-indigo-400 font-bold">✓</span>}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Global Quick Toggle Switch - High Craft */}
          <button
            type="button"
            onClick={() => {
              setShowPitch(!showPitch);
              setErrorAlert(null);
            }}
            className={`px-2.5 sm:px-4 py-2 rounded-xl text-[10.5px] sm:text-xs font-black uppercase tracking-wider transition-all duration-300 flex items-center gap-1.5 sm:gap-2 border cursor-pointer whitespace-nowrap shrink-0 ${
              showPitch 
                ? 'bg-indigo-600/15 border-indigo-500/30 text-indigo-300 hover:bg-indigo-600/25' 
                : 'bg-emerald-600/15 border-emerald-500/30 text-emerald-400 hover:bg-emerald-600/25'
            }`}
          >
            {showPitch ? (
              <>
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden">Acessar</span>
                <span className="hidden sm:inline">{t('irDiretoAcesso')}</span>
              </>
            ) : (
              <>
                <Info className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden">O que é?</span>
                <span className="hidden sm:inline">{t('oQueEComoAdquirir')}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Seasonal Holiday Greeting Banner (Login & "O que é o sistema") */}
      {seasonalConfig && !isCadastroMode && (
        <SeasonalBanner config={seasonalConfig} />
      )}

      {/* Main Responsive Dynamic Content Area */}
      <div className={`w-full max-w-6xl flex flex-col items-center shrink-0 py-2 sm:py-4 relative z-20 ${
        !showPitch && !isCadastroMode ? 'my-auto justify-center' : 'justify-start lg:my-auto'
      }`}>
        <AnimatePresence mode="wait">
          {isCadastroMode ? (
            /* ================= VIEW C: PREMIUM REGISTRATION / SIGNUP FORM ================= */
            <motion.div
              key="cadastro-view"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.35 }}
              className="w-full max-w-md animate-fade-in my-auto"
            >
              <div className="p-5 sm:p-6 md:p-8 rounded-3xl bg-[#090e1b] border border-white/5 shadow-2xl relative">
                <div className="absolute top-4 right-4 text-emerald-400 animate-pulse">
                  <Sparkles className="w-4 h-4" />
                </div>

                {/* Compact brand marker */}
                <div className="text-center mb-6">
                  {isTrialSignUp ? (
                    <span className="text-[9px] text-indigo-400 font-extrabold uppercase tracking-widest bg-indigo-500/10 border border-indigo-500/20 px-2.5 py-1 rounded-full inline-block mb-3">
                      {t('testeGratisAtivado')}
                    </span>
                  ) : (
                    <span className="text-[9px] text-emerald-400 font-extrabold uppercase tracking-widest bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full inline-block mb-3">
                      {verifiedPlanLabel ? `${t('compraConfirmada')} • ${verifiedPlanLabel}` : t('compraConfirmada')}
                    </span>
                  )}
                  <h2 className="font-display font-black text-2xl md:text-3xl text-white tracking-tight">
                    {isTrialSignUp ? t('crieContaTeste') : t('crieContaPremium')}
                  </h2>
                  <p className="text-xs text-slate-400 mt-1.5 font-light leading-relaxed">
                    {isTrialSignUp 
                      ? t('definaCredenciaisTeste')
                      : t('definaCredenciaisPremium')}
                  </p>
                </div>

                {tokenVerified === false ? (
                  <div className="space-y-5">
                    {/* Custom Error Alert */}
                    <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-300 flex items-start gap-3">
                      <div className="w-5 h-5 rounded-lg bg-rose-500/20 flex items-center justify-center shrink-0 text-rose-400 mt-0.5 animate-pulse">
                        <AlertCircle className="w-3.5 h-3.5" />
                      </div>
                      <div className="flex-1 text-xs leading-relaxed font-semibold">
                        <span className="font-extrabold text-rose-200 block mb-0.5 uppercase tracking-wide text-[8.5px]">{t('acessoCadastroBloqueado')}</span>
                        {errorAlert || t('acessoNegadoPagamento')}
                      </div>
                    </div>

                    {/* Recovery input: verify payment ID from receipt */}
                    <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-2.5 text-left">
                      <p className="text-[11px] font-bold text-slate-200">
                        Já pagou via Pix ou Cartão no Mercado Pago?
                      </p>
                      <p className="text-[10px] text-slate-400 leading-relaxed">
                        Cole abaixo o <strong>ID do Pagamento</strong> do comprovante para liberar seu cadastro automaticamente pelo período contratado (1 mês, 3 meses ou 6 meses):
                      </p>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={manualCadastroPayId}
                          onChange={(e) => setManualCadastroPayId(e.target.value)}
                          placeholder="ID ex: 167819930775"
                          className="flex-1 bg-slate-950 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 font-mono"
                        />
                        <button
                          type="button"
                          disabled={verifyingToken || !manualCadastroPayId.trim()}
                          onClick={() => verifySignupPaymentId(manualCadastroPayId)}
                          className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-extrabold px-4 py-2 rounded-xl text-[11px] uppercase tracking-wider cursor-pointer border-none transition-colors shrink-0"
                        >
                          {verifyingToken ? 'Validando...' : 'Validar'}
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2.5">
                      <button
                        type="button"
                        onClick={handleMercadoPagoCheckout}
                        className="w-full bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 text-white font-extrabold py-3.5 px-4 rounded-xl text-xs uppercase tracking-wider shadow-lg shadow-emerald-500/15 transition-all flex items-center justify-center gap-2 cursor-pointer border-none"
                      >
                        {t('realizarPagamento')}
                        <ArrowRight className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsCadastroMode(false);
                          window.history.replaceState({}, document.title, window.location.origin + '/');
                        }}
                        className="w-full text-xs text-slate-455 hover:text-white font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer bg-transparent border-none mt-2"
                      >
                        {t('voltarAcessoDireto')}
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Formulario de Cadastro Ativo */
                  <form onSubmit={handleCadastroSubmit} className="space-y-4">
                    {errorAlert && (
                      <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-300 flex items-start gap-3">
                        <div className="w-5 h-5 rounded-lg bg-rose-500/20 flex items-center justify-center shrink-0 text-rose-400 mt-0.5">
                          <AlertCircle className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex-1 text-[11px] leading-relaxed font-semibold">
                          <span className="font-extrabold text-rose-200 block mb-0.5 uppercase tracking-wide text-[8.5px]">{t('erroCadastro')}</span>
                          {errorAlert}
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="block text-[10.5px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">{isTrialSignUp ? t('seuEmail') : t('seuEmailPremium')}</label>
                      <div className="relative">
                        <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-slate-500" />
                        <input 
                          type="email" 
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="seu.email@gmail.com"
                          required
                          disabled={!!verifiedEmail}
                          className="w-full bg-[#030610] border border-white/5 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/10 text-slate-100 placeholder-slate-500 text-[13px] pl-11 pr-4 py-3 rounded-xl transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10.5px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">{t('escolhaSuaSenha')}</label>
                      <div className="relative">
                        <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-slate-500" />
                        <input 
                          type={showRegisterPassword ? "text" : "password"} 
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder={t('minimoCaracteres')}
                          required
                          className="w-full bg-[#030610] border border-white/5 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/10 text-slate-100 placeholder-slate-500 text-[13px] pl-11 pr-11 py-3 rounded-xl transition-all"
                        />
                        <button
                          type="button"
                          onClick={() => setShowRegisterPassword(!showRegisterPassword)}
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors p-1.5 rounded-lg hover:bg-white/5 flex items-center justify-center cursor-pointer z-10"
                          title={showRegisterPassword ? "Ocultar senha" : "Ver senha"}
                        >
                          {showRegisterPassword ? (
                            <EyeOff className="w-4.5 h-4.5" />
                          ) : (
                            <Eye className="w-4.5 h-4.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    <button 
                      type="submit"
                      disabled={loading}
                      className="w-full bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 text-white font-extrabold py-3.5 px-4 rounded-xl text-xs uppercase tracking-wider shadow-lg shadow-emerald-600/15 active:translate-y-0.5 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {loading ? t('criandoConta') : isTrialSignUp ? t('criarContaIniciarTeste') : t('criarMinhaContaAcessar')}
                      {!loading && <ArrowRight className="w-4 h-4" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsCadastroMode(false);
                        setIsTrialSignUp(false);
                        setErrorAlert(null);
                      }}
                      className="w-full text-xs text-slate-450 hover:text-white font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer bg-transparent border-none mt-2"
                    >
                      {t('voltarLogin')}
                    </button>
                    
                    <p className="text-[10px] text-slate-500 text-center uppercase tracking-wider font-bold leading-relaxed pt-3">
                      {t('notaAcessoSeguro')}
                    </p>
                  </form>
                )}
              </div>
            </motion.div>
          ) : (
            /* ================= VIEW B: CLEAN DIRECT CONNECT (DEFAULT) ================= */
            <motion.div
              key={showPitch ? "grid-view" : "login-view"}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.35 }}
              className={`w-full min-w-0 flex flex-col items-center gap-5 sm:gap-6 ${showPitch ? 'max-w-6xl' : 'max-w-md my-auto'}`}
            >
              <div className={`w-full min-w-0 ${
                showPitch 
                  ? 'grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 lg:gap-8 items-start' 
                  : ''
              }`}>
              {/* Pitch Column: On mobile order-1 (first on top), on desktop lg:order-1 (left column) */}
              {showPitch && (
                <div className="lg:col-span-7 order-1 w-full min-w-0 space-y-4 sm:space-y-5 p-4 sm:p-6 lg:p-7 rounded-3xl bg-[#090e1b]/95 border border-white/5 shadow-2xl backdrop-blur-md flex flex-col justify-between">
                  {/* Pitch Header */}
                  <div className="min-w-0">
                    <span className="text-[10px] text-emerald-400 font-extrabold uppercase tracking-widest bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 rounded-full inline-block mb-2">
                      {t('plataformaProfissional')}
                    </span>
                    <h3 className="font-display font-black text-lg sm:text-2xl lg:text-3xl text-white tracking-tight leading-snug text-balance">
                      {t('domineSuasFinancas')}
                    </h3>
                    <p className="text-xs text-slate-300 mt-1.5 font-normal leading-relaxed">
                      {t('pitchDescricao')}
                    </p>
                  </div>

                  {/* Highlights Grid: compact grouped list on mobile, 2x2 grid on sm+ */}
                  <div className="rounded-2xl bg-slate-950/45 border border-white/5 divide-y divide-white/5 sm:divide-y-0 sm:bg-transparent sm:border-0 grid grid-cols-1 sm:grid-cols-2 sm:gap-3">
                    <div className="p-3 sm:p-3.5 sm:rounded-2xl sm:bg-slate-950/40 sm:border sm:border-white/5 flex gap-3 items-center min-w-0">
                      <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center shrink-0">
                        <BarChart2 className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-indigo-400" />
                      </div>
                      <div className="space-y-0.5 min-w-0">
                        <h4 className="text-[11px] font-bold text-white uppercase tracking-wider truncate">{t('analyticsCompleto')}</h4>
                        <p className="text-[10.5px] sm:text-[10px] text-slate-400 leading-snug font-light sm:line-clamp-2">{t('analyticsDesc')}</p>
                      </div>
                    </div>

                    <div className="p-3 sm:p-3.5 sm:rounded-2xl sm:bg-slate-950/40 sm:border sm:border-white/5 flex gap-3 items-center min-w-0">
                      <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0">
                        <Coins className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-emerald-400" />
                      </div>
                      <div className="space-y-0.5 min-w-0">
                        <h4 className="text-[11px] font-bold text-white uppercase tracking-wider truncate">{t('gestaoParcelas')}</h4>
                        <p className="text-[10.5px] sm:text-[10px] text-slate-400 leading-snug font-light sm:line-clamp-2">{t('parcelasDesc')}</p>
                      </div>
                    </div>

                    <div className="p-3 sm:p-3.5 sm:rounded-2xl sm:bg-slate-950/40 sm:border sm:border-white/5 flex gap-3 items-center min-w-0">
                      <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0">
                        <Target className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-amber-400" />
                      </div>
                      <div className="space-y-0.5 min-w-0">
                        <h4 className="text-[11px] font-bold text-white uppercase tracking-wider truncate">{t('metasInteligentes')}</h4>
                        <p className="text-[10.5px] sm:text-[10px] text-slate-400 leading-snug font-light sm:line-clamp-2">{t('metasDesc')}</p>
                      </div>
                    </div>

                    <div className="p-3 sm:p-3.5 sm:rounded-2xl sm:bg-slate-950/40 sm:border sm:border-white/5 flex gap-3 items-center min-w-0">
                      <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-sky-400" />
                      </div>
                      <div className="space-y-0.5 min-w-0">
                        <h4 className="text-[11px] font-bold text-white uppercase tracking-wider truncate">{t('segurancaMaxima')}</h4>
                        <p className="text-[10.5px] sm:text-[10px] text-slate-400 leading-snug font-light sm:line-clamp-2">{t('segurancaDesc')}</p>
                      </div>
                    </div>
                  </div>

                  {/* Call to action card inside pitch (placed right below highlights so it fits visibly on mobile screens) */}
                  <div className="p-3.5 sm:p-4 rounded-2xl bg-emerald-950/25 border border-emerald-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-0.5 sm:max-w-sm min-w-0">
                      <h4 className="text-[10.5px] font-extrabold uppercase tracking-widest text-emerald-400 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> {t('ofertaPremium')}
                      </h4>
                      <p className="text-[11px] text-slate-300 leading-relaxed font-light">
                        {t('ofertaDesc')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleMercadoPagoCheckout}
                      className="w-full sm:w-auto shrink-0 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black py-3 sm:py-2.5 px-4 rounded-xl text-xs uppercase tracking-wider transition-all shadow-lg shadow-emerald-500/10 hover:shadow-emerald-500/20 flex items-center justify-center gap-1.5 cursor-pointer border-none"
                    >
                      {t('queroAssinar')}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Approved Community Feedbacks integrated directly inside "O que é o sistema" */}
                  {approvedFeedbacks.length > 0 && (() => {
                    const avgScore =
                      approvedFeedbacks.reduce((acc, item) => acc + (Number(item.rating) || 5), 0) /
                      approvedFeedbacks.length;
                    const visibleItems = showAllFeedbacks
                      ? approvedFeedbacks
                      : approvedFeedbacks.slice(0, 2);

                    return (
                      <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-950/60 border border-amber-500/20 space-y-3 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-7 h-7 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
                              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                            </div>
                            <div className="min-w-0">
                              <h4 className="text-[11px] font-black uppercase tracking-wider text-white leading-tight">
                                Avaliações de Quem Já Usa
                              </h4>
                              <span className="text-[10px] text-slate-400 font-medium block">
                                Experiências reais de usuários
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 text-[10.5px] font-bold bg-slate-900/90 border border-white/10 px-2.5 py-1 rounded-xl shrink-0">
                            <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                            <span className="font-mono text-white">{avgScore.toFixed(1)}</span>
                            <span className="text-slate-500">•</span>
                            <span className="text-slate-300">
                              {approvedFeedbacks.length} {approvedFeedbacks.length === 1 ? 'avaliação' : 'avaliações'}
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {visibleItems.map((fb) => {
                            const dateMs = Date.parse(fb.reviewedAt || fb.createdAt || '');
                            const formattedMonth = !Number.isNaN(dateMs)
                              ? new Date(dateMs).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' })
                              : '';
                            return (
                              <div
                                key={fb.id}
                                className="p-3 rounded-xl bg-slate-900/75 border border-white/8 hover:border-amber-500/30 transition-all flex flex-col justify-between gap-2 min-w-0"
                              >
                                <div className="space-y-1.5 min-w-0">
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-0.5">
                                      {[1, 2, 3, 4, 5].map((n) => (
                                        <Star
                                          key={n}
                                          className={`w-3 h-3 ${
                                            n <= fb.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-700'
                                          }`}
                                        />
                                      ))}
                                    </div>
                                    <Quote className="w-3.5 h-3.5 text-indigo-400/50 shrink-0" />
                                  </div>

                                  <p className="text-[11px] text-slate-200 leading-relaxed font-normal break-words">
                                    &ldquo;{fb.message}&rdquo;
                                  </p>
                                </div>

                                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/5 text-[10px] min-w-0">
                                  <div className="min-w-0 flex-1 flex items-center gap-1.5 flex-wrap">
                                    <span className="font-bold text-white truncate max-w-[130px]">
                                      {fb.authorName}
                                    </span>
                                    {fb.userPlanLabel && (
                                      <span className="text-emerald-400 font-semibold text-[9.5px] shrink-0">
                                        • {fb.userPlanLabel}
                                      </span>
                                    )}
                                  </div>
                                  {formattedMonth && (
                                    <span className="text-slate-500 font-mono text-[9.5px] shrink-0">
                                      {formattedMonth}
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {approvedFeedbacks.length > 2 && (
                          <div className="text-center pt-0.5">
                            <button
                              type="button"
                              onClick={() => setShowAllFeedbacks((prev) => !prev)}
                              className="text-[10.5px] font-bold text-amber-400 hover:text-amber-300 cursor-pointer bg-transparent border-none transition-colors"
                            >
                              {showAllFeedbacks
                                ? 'Mostrar menos avaliações'
                                : `Ver todas as ${approvedFeedbacks.length} avaliações`}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Trust Badge */}
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-2 border-t border-white/5 text-[10px] text-slate-500 font-bold uppercase tracking-wider">
                    <span>{t('acessoCorporativoCompleto')}</span>
                    <span className="flex items-center gap-1.5 text-emerald-400">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> {t('pagamentoProtegido')}
                    </span>
                  </div>
                </div>
              )}

              {/* Login Column: On mobile order-2 (or single view), on desktop lg:order-2 (right column) */}
              <div className={showPitch ? "lg:col-span-5 order-2 w-full min-w-0" : "w-full min-w-0"}>
                <div className="p-4 sm:p-6 lg:p-7 rounded-3xl bg-[#090e1b] border border-white/5 shadow-2xl relative">
                  <div className="absolute top-4 right-4 text-emerald-400 animate-pulse">
                    <Sparkles className="w-4 h-4" />
                  </div>

                {/* Compact brand marker */}
                <div className="text-center mb-6">
                  <h2 className="font-display font-black text-2xl md:text-3xl text-white tracking-tight">
                    {isResetMode ? t('recuperarSenha') : t('acesseSuaConta')}
                  </h2>
                  <p className="text-xs text-slate-400 mt-1.5 font-light leading-relaxed">
                    {isResetMode 
                      ? t('insiraEmailRecuperacao') 
                      : t('digiteDadosSeguranca')}
                  </p>
                </div>

                {/* Custom Error Alert */}
                <AnimatePresence>
                  {errorAlert && (
                    <motion.div
                      key={shakeTrigger}
                      initial={{ opacity: 0, y: -12, scale: 0.95 }}
                      animate={{ 
                        opacity: 1, 
                        y: 0, 
                        scale: 1,
                        x: [0, -12, 12, -10, 10, -5, 5, 0]
                      }}
                      exit={{ opacity: 0, scale: 0.95, y: -10 }}
                      transition={{ 
                        type: 'spring', 
                        duration: 0.4,
                        x: { duration: 0.45, ease: 'easeInOut' }
                      }}
                      className="mb-5 p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-300 flex items-start gap-3 relative overflow-hidden"
                    >
                      <div className="w-5 h-5 rounded-lg bg-rose-500/20 flex items-center justify-center shrink-0 text-rose-400 mt-0.5 animate-pulse">
                        <AlertCircle className="w-3.5 h-3.5" />
                      </div>
                      <div className="flex-1 text-[11px] leading-relaxed pr-5 font-semibold">
                        <span className="font-extrabold text-rose-200 block mb-0.5 uppercase tracking-wide text-[8.5px]">{t('erroLogin')}</span>
                        {errorAlert}
                      </div>
                      <button
                        type="button"
                        onClick={() => setErrorAlert(null)}
                        className="absolute top-3 right-3 text-rose-400/50 hover:text-rose-200 transition-colors p-1 rounded-lg hover:bg-rose-500/15 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Login Form */}
                <form onSubmit={handleEmailAuth} className="space-y-4">
                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">{t('emailCredenciado')}</label>
                    <div className="relative">
                      <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-slate-500" />
                      <input 
                        id="auth-email-input"
                        type="email" 
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="exemplo@financaspro.com"
                        required
                        className="w-full bg-slate-950/70 border border-white/5 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/10 text-slate-100 placeholder-slate-500 text-[13px] pl-11 pr-4 py-3 rounded-xl transition-all"
                      />
                    </div>
                  </div>

                  {!isResetMode && (
                    <div>
                      <div className="flex justify-between items-center mb-1.5">
                        <label className="block text-[10.5px] font-bold text-slate-400 uppercase tracking-wider">{t('senhaProvisoria')}</label>
                        <button 
                          type="button" 
                          onClick={() => setIsResetMode(true)}
                          className="text-[10px] text-indigo-400 hover:text-indigo-300 font-bold"
                        >
                          {t('esqueceuSenha')}
                        </button>
                      </div>
                      <div className="relative">
                        <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-slate-500" />
                        <input 
                          id="auth-password-input"
                          type={showPassword ? "text" : "password"} 
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          required={!isResetMode}
                          className="w-full bg-slate-950/70 border border-white/5 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/10 text-slate-100 placeholder-slate-500 text-[13px] pl-11 pr-11 py-3 rounded-xl transition-all"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors p-1.5 rounded-lg hover:bg-white/5 flex items-center justify-center cursor-pointer z-10"
                          title={showPassword ? "Ocultar senha" : "Ver senha"}
                        >
                          {showPassword ? (
                            <EyeOff className="w-4.5 h-4.5" />
                          ) : (
                            <Eye className="w-4.5 h-4.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Submission Trigger */}
                  <button 
                    id="auth-submit-btn"
                    type="submit"
                    disabled={loading}
                    className="w-full bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white font-extrabold py-3.5 px-4 rounded-xl text-xs uppercase tracking-wider shadow-lg shadow-indigo-600/15 active:translate-y-0.5 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 border-none"
                  >
                    {loading ? t('processando') : isResetMode ? t('enviarLink') : t('acessarMeuPainel')}
                    {!loading && <ArrowRight className="w-4 h-4" />}
                  </button>
                </form>

                <div className="mt-5 text-center space-y-4">
                  {isResetMode ? (
                    <button 
                      type="button"
                      onClick={() => setIsResetMode(false)}
                      className="text-xs text-slate-455 hover:text-white transition-colors font-bold bg-transparent border-none cursor-pointer"
                    >
                      {t('voltarAcessoDireto')}
                    </button>
                  ) : (
                    <div className="pt-5 border-t border-white/5 space-y-3">
                      <p className="text-xs text-slate-400 leading-normal font-semibold">
                        {t('aindaNaoPossuiAssinatura')}
                      </p>

                      <button 
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          handleMercadoPagoCheckout();
                        }}
                        className="w-full bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 text-white font-extrabold py-3.5 px-4 rounded-xl text-xs uppercase tracking-wider shadow-lg shadow-emerald-500/15 active:translate-y-0.5 transition-all flex items-center justify-center gap-2 cursor-pointer border-none"
                      >
                        {t('queroAssinar')}
                        <ArrowRight className="w-4 h-4" />
                      </button>

                      <button 
                        type="button"
                        onClick={() => {
                          setIsCadastroMode(true);
                          setIsTrialSignUp(true);
                          setTokenVerified(true);
                          setToken(`trial_${Date.now()}`);
                          setErrorAlert(null);
                        }}
                        className="w-full bg-slate-900 hover:bg-slate-850 border border-white/10 hover:border-white/20 text-slate-300 hover:text-white font-extrabold py-3.5 px-4 rounded-xl text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {t('criarContaTeste')}
                      </button>
                    </div>
                  )}
                </div>
              </div>
              </div>
              </div>

              {/* Compact Teaser when "O que é o sistema" panel is collapsed */}
              {!showPitch && approvedFeedbacks.length > 0 && (() => {
                const avgScore =
                  approvedFeedbacks.reduce((acc, item) => acc + (Number(item.rating) || 5), 0) /
                  approvedFeedbacks.length;
                return (
                  <button
                    type="button"
                    onClick={() => setShowPitch(true)}
                    className="w-full p-3.5 rounded-2xl bg-[#090e1b]/95 border border-amber-500/25 hover:border-amber-400/50 transition-all flex items-center justify-between gap-3 text-left cursor-pointer shadow-lg"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
                        <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-white block truncate">
                          Nota {avgScore.toFixed(1)}/5 • {approvedFeedbacks.length} {approvedFeedbacks.length === 1 ? 'avaliação real' : 'avaliações reais'}
                        </span>
                        <span className="text-[10.5px] text-amber-300 font-semibold block truncate">
                          Clique para ver o que é o sistema e os feedbacks
                        </span>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-amber-400 shrink-0" />
                  </button>
                );
              })()}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Interactive Gmail identification prompt modal before WhatsApp redirection */}
      {isGmailPromptOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-md"
            onClick={() => setIsGmailPromptOpen(false)}
          />
          
          <motion.div
            initial={{ scale: 0.95, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            className="bg-[#0f1524] border border-white/10 w-full max-w-md rounded-3xl p-6 shadow-2xl relative z-10 flex flex-col space-y-4"
          >
            <div className="flex items-start justify-between">
              <div>
                <h4 className="font-display font-black text-sm text-white uppercase tracking-wider mb-1 flex items-center gap-2">
                  <Mail className="w-4.5 h-4.5 text-emerald-400 animate-pulse" /> {t('identificarGmail')}
                </h4>
                <p className="text-xs text-slate-400 font-light leading-relaxed">
                  {t('identificarGmailDesc')}
                </p>
              </div>
              <button
                onClick={() => setIsGmailPromptOpen(false)}
                className="p-1 px-2 rounded-lg bg-slate-900 border border-white/10 text-slate-440 hover:text-white text-xs cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 pt-1">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
                  {t('seuEmailGmail')}
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-slate-500" />
                  <input 
                    type="email" 
                    value={promptGmailEmail}
                    onChange={(e) => {
                      setPromptGmailEmail(e.target.value);
                      setGmailError(null);
                    }}
                    placeholder="seu.email@gmail.com"
                    autoFocus
                    className="w-full bg-slate-950/70 border border-white/5 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/10 text-slate-100 placeholder-slate-500 text-[13px] pl-11 pr-4 py-3 rounded-xl transition-all font-mono"
                  />
                </div>
              </div>

              {gmailError && (
                <p className="text-rose-400 text-[11px] font-semibold flex items-center gap-1">
                  ⚠️ {gmailError}
                </p>
              )}
            </div>

            <div className="flex gap-3 pt-2 text-center text-xs">
              <button
                type="button"
                onClick={() => setIsGmailPromptOpen(false)}
                className="flex-1 py-3 rounded-xl bg-slate-900 hover:bg-slate-850 border border-white/15 text-slate-450 font-bold text-[11px] uppercase tracking-wider transition-colors cursor-pointer"
              >
                {t('cancelar')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const clean = promptGmailEmail.trim().toLowerCase();
                  if (!clean) {
                    setGmailError('Por favor, digite o seu endereço de e-mail.');
                    return;
                  }
                  if (!clean.endsWith('@gmail.com')) {
                    setGmailError('É obrigatório que o e-mail informado seja do domínio @gmail.com.');
                    return;
                  }
                  
                  const finalUrl = `${pendingWhatsappUrl}%20-%20Email:%20${encodeURIComponent(clean)}`;
                  window.open(finalUrl, '_blank');
                  setIsGmailPromptOpen(false);
                }}
                className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold py-3.5 px-4 rounded-xl text-[11px] uppercase tracking-wider shadow-lg shadow-emerald-500/15 transition-all cursor-pointer"
              >
                {t('prosseguirZap')}
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {showPaymentInfoModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-2 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-45"
            onClick={() => setShowPaymentInfoModal(false)}
          />
          
          <motion.div
            initial={{ scale: 0.95, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            className="bg-[#0f1524] border border-emerald-500/20 w-full max-w-md rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-2xl relative z-50 flex flex-col space-y-3 sm:space-y-4 text-left max-h-[92dvh] overflow-y-auto overscroll-y-contain"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                  <Sparkles className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-emerald-400" />
                </div>
                <div className="min-w-0">
                  <h4 className="font-display font-black text-sm sm:text-base text-white tracking-tight leading-snug">
                    Planos de Acesso Premium
                  </h4>
                  <p className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider">
                    Escolha o plano ideal para liberar seu acesso
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPaymentInfoModal(false)}
                className="p-1.5 px-2.5 rounded-lg bg-slate-900 border border-white/10 text-slate-400 hover:text-white text-xs cursor-pointer transition-colors shrink-0"
              >
                ✕
              </button>
            </div>

            <p className="text-[11px] sm:text-xs text-slate-300 leading-relaxed font-medium">
              Selecione o plano desejado para liberar ou renovar seu acesso completo ao FinançasPro sem interrupções:
            </p>

            {/* Plan Cards */}
            <div className="space-y-2.5 sm:space-y-3 pt-0.5">
              {/* Plano 1 Mês: R$ 11,99 */}
              <button
                type="button"
                onClick={() => setSelectedPaymentPlan('1_month')}
                className={`w-full p-3 sm:p-3.5 rounded-2xl border text-left transition-all cursor-pointer relative ${
                  selectedPaymentPlan === '1_month'
                    ? 'bg-emerald-500/10 border-emerald-500/60 shadow-lg shadow-emerald-500/10'
                    : 'bg-slate-950/60 border-white/10 hover:border-emerald-500/30'
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className={`w-4 h-4 rounded-full border mt-0.5 flex items-center justify-center transition-colors shrink-0 ${
                      selectedPaymentPlan === '1_month'
                        ? 'border-emerald-500 bg-emerald-500'
                        : 'border-slate-600 bg-transparent'
                    }`}>
                      {selectedPaymentPlan === '1_month' && <div className="w-1.5 h-1.5 rounded-full bg-slate-950" />}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-xs sm:text-sm text-white">Plano 1 Mês</span>
                        <span className="text-[9px] bg-slate-800 text-slate-300 font-bold px-2 py-0.5 rounded-full border border-white/10 shrink-0">30 Dias</span>
                      </div>
                      <p className="text-[10.5px] sm:text-[11px] text-slate-300 mt-0.5">
                        Acesso Premium por 30 dias
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-base sm:text-lg font-black text-emerald-400">R$ 11,99</span>
                    <span className="text-[9.5px] sm:text-[10px] text-slate-400 font-semibold block">/ 1 mês</span>
                  </div>
                </div>
              </button>

              {/* Plano 3 Meses: R$ 35,97 */}
              <button
                type="button"
                onClick={() => setSelectedPaymentPlan('3_months')}
                className={`w-full p-3 sm:p-3.5 rounded-2xl border text-left transition-all cursor-pointer relative ${
                  selectedPaymentPlan === '3_months'
                    ? 'bg-sky-500/10 border-sky-500/70 shadow-lg shadow-sky-500/10'
                    : 'bg-slate-950/60 border-white/10 hover:border-sky-500/30'
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className={`w-4 h-4 rounded-full border mt-0.5 flex items-center justify-center transition-colors shrink-0 ${
                      selectedPaymentPlan === '3_months'
                        ? 'border-sky-400 bg-sky-400'
                        : 'border-slate-600 bg-transparent'
                    }`}>
                      {selectedPaymentPlan === '3_months' && <div className="w-1.5 h-1.5 rounded-full bg-slate-950" />}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-xs sm:text-sm text-white">Plano 3 Meses</span>
                        <span className="text-[9px] bg-sky-500/20 text-sky-300 font-bold px-2 py-0.5 rounded-full border border-sky-500/30 shrink-0">90 Dias</span>
                      </div>
                      <p className="text-[10.5px] sm:text-[11px] text-slate-300 mt-0.5">
                        Acesso Premium por 90 dias (3 meses)
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-base sm:text-lg font-black text-sky-400">R$ 35,97</span>
                    <span className="text-[9.5px] sm:text-[10px] text-slate-400 font-semibold block">/ 3 meses</span>
                  </div>
                </div>
              </button>

              {/* Plano 6 Meses Promocional: R$ 71,94 */}
              <button
                type="button"
                onClick={() => setSelectedPaymentPlan('6_months')}
                className={`w-full p-3 sm:p-3.5 rounded-2xl border text-left transition-all cursor-pointer relative mt-1 ${
                  selectedPaymentPlan === '6_months'
                    ? 'bg-amber-500/10 border-amber-500/70 shadow-lg shadow-amber-500/10'
                    : 'bg-slate-950/60 border-white/10 hover:border-amber-500/30'
                }`}
              >
                <div className="absolute -top-2.5 right-3 sm:right-4 bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 text-[8.5px] sm:text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full shadow-md">
                  🔥 Promocional
                </div>

                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className={`w-4 h-4 rounded-full border mt-0.5 flex items-center justify-center transition-colors shrink-0 ${
                      selectedPaymentPlan === '6_months'
                        ? 'border-amber-400 bg-amber-400'
                        : 'border-slate-600 bg-transparent'
                    }`}>
                      {selectedPaymentPlan === '6_months' && <div className="w-1.5 h-1.5 rounded-full bg-slate-950" />}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-xs sm:text-sm text-white">Plano 6 Meses</span>
                        <span className="text-[9px] bg-amber-500/20 text-amber-300 font-bold px-2 py-0.5 rounded-full border border-amber-500/30 shrink-0">180 Dias</span>
                      </div>
                      <p className="text-[10.5px] sm:text-[11px] text-slate-300 mt-0.5">
                        Acesso Premium por 180 dias (6 meses)
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-base sm:text-lg font-black text-amber-400">R$ 71,94</span>
                    <span className="text-[9.5px] sm:text-[10px] text-slate-400 font-semibold block">/ 6 meses</span>
                  </div>
                </div>
              </button>
            </div>

            <div className="space-y-1 pt-0.5">
              <div className="flex items-center gap-2 text-[10.5px] text-slate-200">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Acesso imediato e completo liberado automaticamente</span>
              </div>
              <div className="flex items-center gap-2 text-[10.5px] text-slate-200">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Pagamento 100% seguro via Mercado Pago (Pix, Cartão ou Boleto)</span>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row gap-2 sm:gap-2.5 text-center text-xs pt-1">
              <button
                type="button"
                onClick={() => setShowPaymentInfoModal(false)}
                className="w-full sm:w-auto sm:px-5 py-2.5 sm:py-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-300 font-bold uppercase tracking-wider transition-colors cursor-pointer text-[10.5px]"
              >
                {t('voltar')}
              </button>
              <button
                type="button"
                disabled={checkoutLoading}
                onClick={() => confirmMercadoPagoCheckout(selectedPaymentPlan)}
                className={`w-full sm:flex-1 font-black py-3 px-3 rounded-xl uppercase tracking-wider shadow-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer border-none text-[10.5px] disabled:opacity-60 disabled:cursor-not-allowed ${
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
                      ? "Ir para Pagamento • R$ 71,94 (6 Meses)"
                      : selectedPaymentPlan === '3_months'
                        ? "Ir para Pagamento • R$ 35,97 (3 Meses)"
                        : "Ir para Pagamento • R$ 11,99 (1 Mês)"}
                </span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Floating high-converting footer credit note */}
      <div className="mt-4 pb-2 shrink-0 text-center select-none text-[10px] text-slate-500 hover:text-slate-400 uppercase tracking-widest font-black transition-all">
        BJC DESENVOLVIMENTOS • FINANÇASPRO premium
      </div>

      {/* Sleek Unobtrusive Floating PWA Install Button (Login & O que é o sistema) */}
      <AnimatePresence>
        {!isPWAInstalled &&
          !isInstallFabDismissed &&
          !showPaymentInfoModal &&
          !isGmailPromptOpen &&
          !isPWAInstallGuideOpen && (
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.92 }}
              transition={{ type: 'spring', stiffness: 320, damping: 24, delay: 0.2 }}
              className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 flex items-center rounded-2xl bg-[#0c1324]/92 backdrop-blur-xl border border-emerald-500/35 hover:border-emerald-400/65 shadow-[0_12px_32px_rgba(0,0,0,0.55),0_0_20px_rgba(16,185,129,0.12)] transition-colors"
            >
              <button
                type="button"
                onClick={handleInstallAppClick}
                className="flex items-center gap-2.5 pl-2 pr-2.5 py-1.5 text-left cursor-pointer bg-transparent border-none group"
                title="Instalar FinançasPro como aplicativo"
              >
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-400 text-slate-950 flex items-center justify-center shadow-md shadow-emerald-500/25 shrink-0 group-hover:scale-105 transition-transform">
                  <Download className="w-4 h-4 stroke-[2.5]" />
                </div>
                <div className="leading-tight">
                  <span className="block text-[11.5px] font-display font-black text-white tracking-tight">
                    Instalar App
                  </span>
                  <span className="block text-[9.5px] font-bold text-emerald-400/95">
                    {isPWAInstallable ? 'Instalação rápida' : 'Adicionar atalho'}
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setIsInstallFabDismissed(true)}
                aria-label="Ocultar botão de instalação"
                className="pr-2 pl-1.5 py-2 text-slate-500 hover:text-slate-200 border-l border-white/10 transition-colors cursor-pointer bg-transparent"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          )}
      </AnimatePresence>

      <PWAInstallModal
        isOpen={isPWAInstallGuideOpen}
        onClose={() => setIsPWAInstallGuideOpen(false)}
        isIOS={isIOSDevice}
        isInIframe={isAppInIframe}
        theme="dark"
      />
    </div>
  );
}