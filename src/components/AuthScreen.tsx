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
  Download,
  HandCoins,
  Wallet,
  BellRing,
  Palette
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
    <div className="h-full max-h-[100dvh] w-full flex flex-col items-center justify-start p-3 sm:p-6 md:p-8 pb-24 sm:pb-20 bg-[#09090b] overflow-y-auto overflow-x-hidden overscroll-y-contain relative">
      {/* Subtle architectural hairline grid & quiet vignette */}
      <div className="fixed inset-0 bg-architectural-grid opacity-45 pointer-events-none" />
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(255,255,255,0.03) 0%, rgba(9,9,11,0.85) 55%, #09090b 100%)'
        }}
      />

      {/* Automatic Seasonal Atmosphere (Christmas & New Year only; disappears automatically afterwards) */}
      {seasonalConfig && (
        <>
          <SeasonalLightsGarland season={seasonalConfig.kind} />
          <SeasonalBackdrop season={seasonalConfig.kind} intensity="subtle" />
        </>
      )}

      {/* Upper Navigation Header bar across the access screen */}
      <div className="w-full max-w-6xl shrink-0 flex items-center justify-between gap-2 sm:gap-3 py-2.5 sm:py-4 border-b border-white/[0.07] mb-3 select-none relative z-20">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="relative shrink-0">
            {seasonalConfig && (
              <SeasonalLogoAccent season={seasonalConfig.kind} size="sm" />
            )}
            <img
              src="/app_icon.png"
              alt="FinançasPro Logo"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-[10px] object-cover border border-white/[0.12] shrink-0"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="min-w-0">
            <span className="font-display font-semibold text-[15px] sm:text-[16px] tracking-tight text-zinc-100 leading-none block truncate">
              Finanças<span className="text-emerald-400">Pro</span>
            </span>
            <span className="text-[10px] text-zinc-500 font-medium block leading-tight mt-0.5 truncate">
              {t('gestaoCaixaSeguro')}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Language Selector Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsLangMenuOpen(!isLangMenuOpen)}
              className="px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer bg-white/[0.04] hover:bg-white/[0.08] text-zinc-200 border border-white/[0.09] whitespace-nowrap"
              title={t('selecionarIdioma')}
            >
              <Globe className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <span className="text-[11px] font-medium flex items-center gap-1">
                <span>{LANGUAGES.find(l => l.code === lang)?.flag}</span>
                <span className="hidden sm:inline uppercase">{lang}</span>
              </span>
              <ChevronDown className="w-3 h-3 text-zinc-500 shrink-0" />
            </button>

            <AnimatePresence>
              {isLangMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 6 }}
                  transition={{ duration: 0.14 }}
                  className="absolute right-0 mt-2 w-48 rounded-xl p-1.5 shadow-2xl border z-50 bg-[#141417] border-white/[0.1] shadow-black/70 text-zinc-100"
                >
                  <div className="px-2.5 py-1.5 border-b border-white/[0.07] mb-1">
                    <p className="text-[11px] font-medium text-zinc-400">
                      {t('idioma')}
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
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        lang === l.code
                          ? 'bg-white/[0.09] text-white'
                          : 'hover:bg-white/[0.05] text-zinc-300'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span className="text-base leading-none">{l.flag}</span>
                        <span>{l.label}</span>
                      </span>
                      {lang === l.code && <span className="text-emerald-400 text-xs">✓</span>}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Global Quick Toggle Switch */}
          <button
            type="button"
            onClick={() => {
              setShowPitch(!showPitch);
              setErrorAlert(null);
            }}
            className="px-3 sm:px-3.5 py-1.5 rounded-lg text-[11.5px] sm:text-xs font-medium transition-colors flex items-center gap-1.5 border cursor-pointer whitespace-nowrap shrink-0 bg-white/[0.06] hover:bg-white/[0.1] border-white/[0.1] text-zinc-100"
          >
            {showPitch ? (
              <>
                <Lock className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                <span className="sm:hidden">Acessar</span>
                <span className="hidden sm:inline">{t('irDiretoAcesso')}</span>
              </>
            ) : (
              <>
                <Info className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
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
              <div className="p-5 sm:p-7 rounded-2xl bg-[#111114] border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_24px_48px_-24px_rgba(0,0,0,0.8)] relative">
                {/* Compact brand marker */}
                <div className="mb-6">
                  {isTrialSignUp ? (
                    <span className="text-[11px] text-zinc-300 font-medium bg-white/[0.06] border border-white/[0.1] px-2.5 py-0.5 rounded-md inline-block mb-3">
                      {t('testeGratisAtivado')}
                    </span>
                  ) : (
                    <span className="text-[11px] text-emerald-400 font-medium bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 rounded-md inline-block mb-3">
                      {verifiedPlanLabel ? `${t('compraConfirmada')} · ${verifiedPlanLabel}` : t('compraConfirmada')}
                    </span>
                  )}
                  <h2 className="font-display font-semibold text-2xl text-zinc-100 tracking-tight">
                    {isTrialSignUp ? t('crieContaTeste') : t('crieContaPremium')}
                  </h2>
                  <p className="text-[13px] text-zinc-400 mt-1.5 font-normal leading-relaxed">
                    {isTrialSignUp
                      ? t('definaCredenciaisTeste')
                      : t('definaCredenciaisPremium')}
                  </p>
                </div>

                {tokenVerified === false ? (
                  <div className="space-y-4">
                    {/* Error Alert */}
                    <div className="p-3.5 rounded-xl bg-rose-500/[0.08] border border-rose-500/20 text-rose-300 flex items-start gap-2.5">
                      <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <div className="flex-1 text-xs leading-relaxed">
                        <span className="font-medium text-rose-200 block mb-0.5">{t('acessoCadastroBloqueado')}</span>
                        <span className="text-rose-300/90">{errorAlert || t('acessoNegadoPagamento')}</span>
                      </div>
                    </div>

                    {/* Recovery input: verify payment ID from receipt */}
                    <div className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.08] space-y-2.5 text-left">
                      <p className="text-xs font-medium text-zinc-200">
                        Já pagou via Pix ou Cartão no Mercado Pago?
                      </p>
                      <p className="text-[11.5px] text-zinc-400 leading-relaxed">
                        Cole o <strong className="text-zinc-200 font-medium">ID do Pagamento</strong> do comprovante para liberar seu cadastro automaticamente:
                      </p>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={manualCadastroPayId}
                          onChange={(e) => setManualCadastroPayId(e.target.value)}
                          placeholder="Ex: 167819930775"
                          className="flex-1 bg-[#0c0c0f] border border-white/[0.1] rounded-lg px-3 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-zinc-400 font-mono"
                        />
                        <button
                          type="button"
                          disabled={verifyingToken || !manualCadastroPayId.trim()}
                          onClick={() => verifySignupPaymentId(manualCadastroPayId)}
                          className="bg-zinc-100 hover:bg-white disabled:opacity-50 text-zinc-950 font-medium px-3.5 py-2 rounded-lg text-xs cursor-pointer border-none transition-colors shrink-0 btn-mono-light"
                        >
                          {verifyingToken ? 'Validando...' : 'Validar'}
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={handleMercadoPagoCheckout}
                        className="w-full bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold py-2.5 px-4 rounded-lg text-[13px] transition-colors flex items-center justify-center gap-2 cursor-pointer border-none"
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
                        className="w-full text-xs text-zinc-400 hover:text-zinc-100 font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer bg-transparent border-none py-1.5"
                      >
                        {t('voltarAcessoDireto')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleCadastroSubmit} className="space-y-4">
                    {errorAlert && (
                      <div className="p-3.5 rounded-xl bg-rose-500/[0.08] border border-rose-500/20 text-rose-300 flex items-start gap-2.5">
                        <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                        <div className="flex-1 text-xs leading-relaxed">
                          <span className="font-medium text-rose-200 block mb-0.5">{t('erroCadastro')}</span>
                          {errorAlert}
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="block text-[12px] font-medium text-zinc-300 mb-1.5">{isTrialSignUp ? t('seuEmail') : t('seuEmailPremium')}</label>
                      <div className="relative">
                        <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="seu.email@gmail.com"
                          required
                          disabled={!!verifiedEmail}
                          className="w-full bg-[#0c0c0f] border border-white/[0.09] focus:border-zinc-400 focus:outline-none text-zinc-100 placeholder-zinc-500 text-[13.5px] pl-10 pr-4 py-2.5 rounded-lg transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[12px] font-medium text-zinc-300 mb-1.5">{t('escolhaSuaSenha')}</label>
                      <div className="relative">
                        <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                        <input
                          type={showRegisterPassword ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder={t('minimoCaracteres')}
                          required
                          className="w-full bg-[#0c0c0f] border border-white/[0.09] focus:border-zinc-400 focus:outline-none text-zinc-100 placeholder-zinc-500 text-[13.5px] pl-10 pr-10 py-2.5 rounded-lg transition-colors"
                        />
                        <button
                          type="button"
                          onClick={() => setShowRegisterPassword(!showRegisterPassword)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200 transition-colors p-1.5 rounded-md cursor-pointer z-10"
                          title={showRegisterPassword ? 'Ocultar senha' : 'Ver senha'}
                        >
                          {showRegisterPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full bg-zinc-100 hover:bg-white text-zinc-950 font-semibold py-2.5 px-4 rounded-lg text-[13px] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 btn-mono-light"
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
                      className="w-full text-xs text-zinc-400 hover:text-zinc-100 font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer bg-transparent border-none pt-1"
                    >
                      {t('voltarLogin')}
                    </button>

                    <p className="text-[11px] text-zinc-500 text-center leading-relaxed pt-2 border-t border-white/[0.06]">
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
              {/* Pitch Column */}
              {showPitch && (
                <div className="lg:col-span-7 order-1 w-full min-w-0 space-y-5 p-5 sm:p-6 lg:p-7 rounded-2xl bg-[#111114] border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] flex flex-col justify-between">
                  {/* Pitch Header */}
                  <div className="min-w-0">
                    <span className="text-[11px] text-zinc-400 font-medium tracking-wide inline-flex items-center gap-1.5 mb-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      Controle financeiro completo e atualizado
                    </span>
                    <h3 className="font-display font-semibold text-xl sm:text-2xl lg:text-[28px] text-zinc-100 tracking-tight leading-[1.2] text-balance">
                      Tudo o que você precisa para dominar seu dinheiro e suas cobranças
                    </h3>
                    <p className="text-[13px] text-zinc-400 mt-2 font-normal leading-relaxed max-w-xl">
                      Organize contas fixas, variáveis e parceladas, controle valores a receber com cobrança pelo WhatsApp, acompanhe seu saldo disponível em tempo real e personalize o visual no modo claro, escuro ou na cor que preferir.
                    </p>
                  </div>

                  {/* Highlights Grid: hairline cells with all latest features & benefits */}
                  <div className="rounded-xl bg-[#0c0c0f] border border-white/[0.07] divide-y divide-white/[0.06] sm:divide-y-0 sm:bg-transparent sm:border-0 grid grid-cols-1 sm:grid-cols-2 sm:gap-2.5">
                    <div className="p-3.5 sm:rounded-xl sm:bg-[#0c0c0f] sm:border sm:border-white/[0.07] flex gap-3 items-start min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-white/[0.05] border border-white/[0.08] flex items-center justify-center shrink-0 mt-0.5">
                        <HandCoins className="w-4 h-4 text-emerald-400" strokeWidth={1.75} />
                      </div>
                      <div className="space-y-0.5 min-w-0">
                        <h4 className="text-[12.5px] font-medium text-zinc-100">Cobranças e Valores a Receber</h4>
                        <p className="text-[11.5px] text-zinc-400 leading-snug font-normal">
                          Controle quem te deve, filtre por mês, envie lembrete no WhatsApp e lance recebimentos direto na sua renda.
                        </p>
                      </div>
                    </div>

                    <div className="p-3.5 sm:rounded-xl sm:bg-[#0c0c0f] sm:border sm:border-white/[0.07] flex gap-3 items-start min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-white/[0.05] border border-white/[0.08] flex items-center justify-center shrink-0 mt-0.5">
                        <Wallet className="w-4 h-4 text-zinc-200" strokeWidth={1.75} />
                      </div>
                      <div className="space-y-0.5 min-w-0">
                        <h4 className="text-[12.5px] font-medium text-zinc-100">Central de Ganhos e Saldo disponível</h4>
                        <p className="text-[11.5px] text-zinc-400 leading-snug font-normal">
                          Some salário, ganhos extras e recebimentos com botão rápido de Novo Ganho e visão clara do que sobra no mês.
                        </p>
                      </div>
                    </div>

                    <div className="p-3.5 sm:rounded-xl sm:bg-[#0c0c0f] sm:border sm:border-white/[0.07] flex gap-3 items-start min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-white/[0.05] border border-white/[0.08] flex items-center justify-center shrink-0 mt-0.5">
                        <BellRing className="w-4 h-4 text-amber-400" strokeWidth={1.75} />
                      </div>
                      <div className="space-y-0.5 min-w-0">
                        <h4 className="text-[12.5px] font-medium text-zinc-100">Radar do Dia e Alertas</h4>
                        <p className="text-[11.5px] text-zinc-400 leading-snug font-normal">
                          Acompanhe contas vencidas, a vencer hoje e cobranças em aberto em um só lugar para nunca pagar juros por atraso.
                        </p>
                      </div>
                    </div>

                    <div className="p-3.5 sm:rounded-xl sm:bg-[#0c0c0f] sm:border sm:border-white/[0.07] flex gap-3 items-start min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-white/[0.05] border border-white/[0.08] flex items-center justify-center shrink-0 mt-0.5">
                        <BarChart2 className="w-4 h-4 text-zinc-200" strokeWidth={1.75} />
                      </div>
                      <div className="space-y-0.5 min-w-0">
                        <h4 className="text-[12.5px] font-medium text-zinc-100">Análises, Metas e Projeção CDI</h4>
                        <p className="text-[11.5px] text-zinc-400 leading-snug font-normal">
                          Gráficos por categoria, comparativo entre meses, metas financeiras com curva CDI e exportação em PDF ou planilha.
                        </p>
                      </div>
                    </div>

                    <div className="p-3.5 sm:rounded-xl sm:bg-[#0c0c0f] sm:border sm:border-white/[0.07] flex gap-3 items-start min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-white/[0.05] border border-white/[0.08] flex items-center justify-center shrink-0 mt-0.5">
                        <Palette className="w-4 h-4 text-zinc-200" strokeWidth={1.75} />
                      </div>
                      <div className="space-y-0.5 min-w-0">
                        <h4 className="text-[12.5px] font-medium text-zinc-100">App Instalável e Paleta de Cores</h4>
                        <p className="text-[11.5px] text-zinc-400 leading-snug font-normal">
                          Instale no celular ou computador, alterne entre modo claro/escuro e escolha a cor do sistema na paleta.
                        </p>
                      </div>
                    </div>

                    <div className="p-3.5 sm:rounded-xl sm:bg-[#0c0c0f] sm:border sm:border-white/[0.07] flex gap-3 items-start min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-white/[0.05] border border-white/[0.08] flex items-center justify-center shrink-0 mt-0.5">
                        <ShieldCheck className="w-4 h-4 text-emerald-400" strokeWidth={1.75} />
                      </div>
                      <div className="space-y-0.5 min-w-0">
                        <h4 className="text-[12.5px] font-medium text-zinc-100">Segurança e Privacidade</h4>
                        <p className="text-[11.5px] text-zinc-400 leading-snug font-normal">
                          Seus dados ficam protegidos na nuvem com acesso individual e botão de privacidade para ocultar valores na tela.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Call to action card inside pitch */}
                  <div className="p-4 rounded-xl bg-emerald-500/[0.05] border border-emerald-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-0.5 sm:max-w-sm min-w-0">
                      <h4 className="text-[12px] font-semibold text-emerald-400">
                        {t('ofertaPremium')}
                      </h4>
                      <p className="text-[12px] text-zinc-300 leading-relaxed font-normal">
                        {t('ofertaDesc')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleMercadoPagoCheckout}
                      className="w-full sm:w-auto shrink-0 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold py-2.5 px-4 rounded-lg text-[12.5px] transition-colors flex items-center justify-center gap-1.5 cursor-pointer border-none"
                    >
                      {t('queroAssinar')}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Approved Community Feedbacks */}
                  {approvedFeedbacks.length > 0 && (() => {
                    const avgScore =
                      approvedFeedbacks.reduce((acc, item) => acc + (Number(item.rating) || 5), 0) /
                      approvedFeedbacks.length;
                    const visibleItems = showAllFeedbacks
                      ? approvedFeedbacks
                      : approvedFeedbacks.slice(0, 2);

                    return (
                      <div className="p-4 rounded-xl bg-[#0c0c0f] border border-white/[0.07] space-y-3 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <h4 className="text-[12.5px] font-medium text-zinc-100 leading-tight">
                              Avaliações de quem usa
                            </h4>
                            <span className="text-[11px] text-zinc-500 font-normal block">
                              Relatos verificados de clientes
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5 text-[11px] font-medium bg-white/[0.04] border border-white/[0.08] px-2.5 py-1 rounded-md shrink-0 tabular-nums">
                            <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                            <span className="font-mono text-zinc-100">{avgScore.toFixed(1)}</span>
                            <span className="text-zinc-600">·</span>
                            <span className="text-zinc-400">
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
                                className="p-3 rounded-lg bg-[#111114] border border-white/[0.06] flex flex-col justify-between gap-2 min-w-0"
                              >
                                <div className="space-y-1.5 min-w-0">
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-0.5">
                                      {[1, 2, 3, 4, 5].map((n) => (
                                        <Star
                                          key={n}
                                          className={`w-3 h-3 ${
                                            n <= fb.rating ? 'fill-amber-400 text-amber-400' : 'text-zinc-700'
                                          }`}
                                        />
                                      ))}
                                    </div>
                                    <Quote className="w-3 h-3 text-zinc-600 shrink-0" />
                                  </div>

                                  <p className="text-[11.5px] text-zinc-300 leading-relaxed font-normal break-words">
                                    &ldquo;{fb.message}&rdquo;
                                  </p>
                                </div>

                                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.05] text-[10.5px] min-w-0">
                                  <div className="min-w-0 flex-1 flex items-center gap-1.5 flex-wrap">
                                    <span className="font-medium text-zinc-100 truncate max-w-[130px]">
                                      {fb.authorName}
                                    </span>
                                    {fb.userPlanLabel && (
                                      <span className="text-zinc-500 font-normal text-[10px] shrink-0">
                                        · {fb.userPlanLabel}
                                      </span>
                                    )}
                                  </div>
                                  {formattedMonth && (
                                    <span className="text-zinc-500 font-mono text-[10px] shrink-0">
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
                              className="text-[11.5px] font-medium text-zinc-400 hover:text-zinc-100 cursor-pointer bg-transparent border-none transition-colors"
                            >
                              {showAllFeedbacks
                                ? 'Mostrar menos'
                                : `Ver todas as ${approvedFeedbacks.length} avaliações`}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Trust Footer */}
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-3 border-t border-white/[0.06] text-[11px] text-zinc-500 font-medium">
                    <span>{t('acessoCorporativoCompleto')}</span>
                    <span className="flex items-center gap-1.5 text-zinc-400">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> {t('pagamentoProtegido')}
                    </span>
                  </div>
                </div>
              )}

              {/* Login Column */}
              <div className={showPitch ? 'lg:col-span-5 order-2 w-full min-w-0' : 'w-full min-w-0'}>
                <div className="p-5 sm:p-6 lg:p-7 rounded-2xl bg-[#111114] border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_24px_48px_-24px_rgba(0,0,0,0.8)] relative">
                  <div className="mb-6">
                    <h2 className="font-display font-semibold text-2xl text-zinc-100 tracking-tight">
                      {isResetMode ? t('recuperarSenha') : t('acesseSuaConta')}
                    </h2>
                    <p className="text-[13px] text-zinc-400 mt-1 font-normal leading-relaxed">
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
                        initial={{ opacity: 0, y: -8 }}
                        animate={{
                          opacity: 1,
                          y: 0,
                          x: [0, -8, 8, -6, 6, -3, 3, 0]
                        }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{
                          duration: 0.25,
                          x: { duration: 0.35, ease: 'easeInOut' }
                        }}
                        className="mb-4 p-3.5 rounded-xl bg-rose-500/[0.08] border border-rose-500/20 text-rose-300 flex items-start gap-2.5 relative"
                      >
                        <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                        <div className="flex-1 text-xs leading-relaxed pr-5">
                          <span className="font-medium text-rose-200 block mb-0.5">{t('erroLogin')}</span>
                          <span className="text-rose-300/90">{errorAlert}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setErrorAlert(null)}
                          className="absolute top-2.5 right-2.5 text-rose-400/60 hover:text-rose-200 transition-colors p-1 rounded-md cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Login Form */}
                  <form onSubmit={handleEmailAuth} className="space-y-4">
                    <div>
                      <label className="block text-[12px] font-medium text-zinc-300 mb-1.5">{t('emailCredenciado')}</label>
                      <div className="relative">
                        <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                        <input
                          id="auth-email-input"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="nome@email.com"
                          required
                          className="w-full bg-[#0c0c0f] border border-white/[0.09] focus:border-zinc-400 focus:outline-none text-zinc-100 placeholder-zinc-500 text-[13.5px] pl-10 pr-4 py-2.5 rounded-lg transition-colors"
                        />
                      </div>
                    </div>

                    {!isResetMode && (
                      <div>
                        <div className="flex justify-between items-center mb-1.5">
                          <label className="block text-[12px] font-medium text-zinc-300">{t('senhaProvisoria')}</label>
                          <button
                            type="button"
                            onClick={() => setIsResetMode(true)}
                            className="text-[11.5px] text-zinc-400 hover:text-zinc-100 font-medium transition-colors cursor-pointer"
                          >
                            {t('esqueceuSenha')}
                          </button>
                        </div>
                        <div className="relative">
                          <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                          <input
                            id="auth-password-input"
                            type={showPassword ? 'text' : 'password'}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                            required={!isResetMode}
                            className="w-full bg-[#0c0c0f] border border-white/[0.09] focus:border-zinc-400 focus:outline-none text-zinc-100 placeholder-zinc-500 text-[13.5px] pl-10 pr-10 py-2.5 rounded-lg transition-colors"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200 transition-colors p-1.5 rounded-md cursor-pointer z-10"
                            title={showPassword ? 'Ocultar senha' : 'Ver senha'}
                          >
                            {showPassword ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Submission Trigger: High-contrast monochrome */}
                    <button
                      id="auth-submit-btn"
                      type="submit"
                      disabled={loading}
                      className="w-full bg-zinc-100 hover:bg-white text-zinc-950 font-semibold py-2.5 px-4 rounded-lg text-[13px] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 border-none btn-mono-light"
                    >
                      {loading ? t('processando') : isResetMode ? t('enviarLink') : t('acessarMeuPainel')}
                      {!loading && <ArrowRight className="w-4 h-4" />}
                    </button>
                  </form>

                  <div className="mt-5 text-center space-y-3">
                    {isResetMode ? (
                      <button
                        type="button"
                        onClick={() => setIsResetMode(false)}
                        className="text-xs text-zinc-400 hover:text-zinc-100 transition-colors font-medium bg-transparent border-none cursor-pointer"
                      >
                        {t('voltarAcessoDireto')}
                      </button>
                    ) : (
                      <div className="pt-5 border-t border-white/[0.07] space-y-2.5">
                        <p className="text-[12px] text-zinc-500 font-normal">
                          {t('aindaNaoPossuiAssinatura')}
                        </p>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            handleMercadoPagoCheckout();
                          }}
                          className="w-full bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold py-2.5 px-4 rounded-lg text-[13px] transition-colors flex items-center justify-center gap-2 cursor-pointer border-none"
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
                          className="w-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.09] text-zinc-200 hover:text-white font-medium py-2.5 px-4 rounded-lg text-[13px] transition-colors flex items-center justify-center gap-2 cursor-pointer"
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
                    className="w-full p-3.5 rounded-xl bg-[#111114] border border-white/[0.08] hover:border-white/[0.16] transition-colors flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-white/[0.05] border border-white/[0.08] flex items-center justify-center shrink-0">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-[12.5px] font-medium text-zinc-100 block truncate tabular-nums">
                          {avgScore.toFixed(1)}/5 · {approvedFeedbacks.length} {approvedFeedbacks.length === 1 ? 'avaliação verificada' : 'avaliações verificadas'}
                        </span>
                        <span className="text-[11px] text-zinc-400 font-normal block truncate">
                          Ver detalhes do sistema e avaliações
                        </span>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-zinc-500 shrink-0" />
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
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => setIsGmailPromptOpen(false)}
          />

          <motion.div
            initial={{ scale: 0.96, y: 12 }}
            animate={{ scale: 1, y: 0 }}
            className="bg-[#111114] border border-white/[0.1] w-full max-w-md rounded-2xl p-6 shadow-2xl relative z-10 flex flex-col space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="font-display font-semibold text-base text-zinc-100 mb-1 flex items-center gap-2">
                  <Mail className="w-4 h-4 text-zinc-400" /> {t('identificarGmail')}
                </h4>
                <p className="text-xs text-zinc-400 font-normal leading-relaxed">
                  {t('identificarGmailDesc')}
                </p>
              </div>
              <button
                onClick={() => setIsGmailPromptOpen(false)}
                className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-400 hover:text-zinc-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-2.5 pt-1">
              <div>
                <label className="block text-[12px] font-medium text-zinc-300 mb-1.5">
                  {t('seuEmailGmail')}
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                  <input
                    type="email"
                    value={promptGmailEmail}
                    onChange={(e) => {
                      setPromptGmailEmail(e.target.value);
                      setGmailError(null);
                    }}
                    placeholder="seu.email@gmail.com"
                    autoFocus
                    className="w-full bg-[#0c0c0f] border border-white/[0.09] focus:border-zinc-400 focus:outline-none text-zinc-100 placeholder-zinc-500 text-[13px] pl-10 pr-4 py-2.5 rounded-lg transition-colors font-mono"
                  />
                </div>
              </div>

              {gmailError && (
                <p className="text-rose-400 text-[11.5px] font-medium flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {gmailError}
                </p>
              )}
            </div>

            <div className="flex gap-2.5 pt-2 text-center text-xs">
              <button
                type="button"
                onClick={() => setIsGmailPromptOpen(false)}
                className="flex-1 py-2.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.09] text-zinc-300 font-medium transition-colors cursor-pointer"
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
                className="flex-1 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold py-2.5 px-4 rounded-lg transition-colors cursor-pointer border-none"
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
            className="fixed inset-0 bg-black/75 backdrop-blur-sm z-45"
            onClick={() => setShowPaymentInfoModal(false)}
          />

          <motion.div
            initial={{ scale: 0.96, y: 12 }}
            animate={{ scale: 1, y: 0 }}
            className="bg-[#111114] border border-white/[0.1] w-full max-w-md rounded-2xl p-5 sm:p-6 shadow-2xl relative z-50 flex flex-col space-y-4 text-left max-h-[92dvh] overflow-y-auto overscroll-y-contain"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h4 className="font-display font-semibold text-base text-zinc-100 tracking-tight leading-snug">
                  Planos de acesso
                </h4>
                <p className="text-xs text-zinc-400 font-normal mt-0.5">
                  Escolha o período para liberar seu acesso completo
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPaymentInfoModal(false)}
                className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-400 hover:text-zinc-100 cursor-pointer transition-colors shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Plan Cards */}
            <div className="space-y-2.5">
              {/* Plano 1 Mês: R$ 11,99 */}
              <button
                type="button"
                onClick={() => setSelectedPaymentPlan('1_month')}
                className={`w-full p-3.5 rounded-xl border text-left transition-colors cursor-pointer relative ${
                  selectedPaymentPlan === '1_month'
                    ? 'bg-white/[0.06] border-zinc-200'
                    : 'bg-[#0c0c0f] border-white/[0.08] hover:border-white/[0.18]'
                }`}
              >
                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                      selectedPaymentPlan === '1_month'
                        ? 'border-zinc-100 bg-zinc-100'
                        : 'border-zinc-600 bg-transparent'
                    }`}>
                      {selectedPaymentPlan === '1_month' && <div className="w-1.5 h-1.5 rounded-full bg-zinc-950" />}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm text-zinc-100">1 Mês</span>
                        <span className="text-[10.5px] text-zinc-400 font-normal">30 dias</span>
                      </div>
                      <p className="text-[11.5px] text-zinc-500 mt-0.5">
                        Acesso completo ao FinançasPro
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <span className="text-base font-semibold text-zinc-100">R$ 11,99</span>
                    <span className="text-[10.5px] text-zinc-500 block">/ mês</span>
                  </div>
                </div>
              </button>

              {/* Plano 3 Meses: R$ 35,97 */}
              <button
                type="button"
                onClick={() => setSelectedPaymentPlan('3_months')}
                className={`w-full p-3.5 rounded-xl border text-left transition-colors cursor-pointer relative ${
                  selectedPaymentPlan === '3_months'
                    ? 'bg-white/[0.06] border-zinc-200'
                    : 'bg-[#0c0c0f] border-white/[0.08] hover:border-white/[0.18]'
                }`}
              >
                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                      selectedPaymentPlan === '3_months'
                        ? 'border-zinc-100 bg-zinc-100'
                        : 'border-zinc-600 bg-transparent'
                    }`}>
                      {selectedPaymentPlan === '3_months' && <div className="w-1.5 h-1.5 rounded-full bg-zinc-950" />}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm text-zinc-100">3 Meses</span>
                        <span className="text-[10.5px] text-zinc-400 font-normal">90 dias</span>
                      </div>
                      <p className="text-[11.5px] text-zinc-500 mt-0.5">
                        Acesso completo por 3 meses
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <span className="text-base font-semibold text-zinc-100">R$ 35,97</span>
                    <span className="text-[10.5px] text-zinc-500 block">/ 3 meses</span>
                  </div>
                </div>
              </button>

              {/* Plano 6 Meses Promocional: R$ 71,94 */}
              <button
                type="button"
                onClick={() => setSelectedPaymentPlan('6_months')}
                className={`w-full p-3.5 rounded-xl border text-left transition-colors cursor-pointer relative ${
                  selectedPaymentPlan === '6_months'
                    ? 'bg-white/[0.06] border-emerald-400/80'
                    : 'bg-[#0c0c0f] border-white/[0.08] hover:border-white/[0.18]'
                }`}
              >
                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                      selectedPaymentPlan === '6_months'
                        ? 'border-emerald-400 bg-emerald-400'
                        : 'border-zinc-600 bg-transparent'
                    }`}>
                      {selectedPaymentPlan === '6_months' && <div className="w-1.5 h-1.5 rounded-full bg-zinc-950" />}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-sm text-zinc-100">6 Meses</span>
                        <span className="text-[10px] bg-emerald-500/15 text-emerald-400 font-medium px-1.5 py-0.5 rounded border border-emerald-500/25 shrink-0">
                          Promocional
                        </span>
                      </div>
                      <p className="text-[11.5px] text-zinc-500 mt-0.5">
                        Acesso completo por 180 dias
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <span className="text-base font-semibold text-zinc-100">R$ 71,94</span>
                    <span className="text-[10.5px] text-zinc-500 block">/ 6 meses</span>
                  </div>
                </div>
              </button>
            </div>

            <div className="space-y-1.5 pt-1 text-[11.5px] text-zinc-400">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Liberação imediata após confirmação</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Pagamento seguro via Mercado Pago (Pix, Cartão ou Boleto)</span>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowPaymentInfoModal(false)}
                className="w-full sm:w-auto sm:px-5 py-2.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.09] text-zinc-300 font-medium transition-colors cursor-pointer text-[12.5px]"
              >
                {t('voltar')}
              </button>
              <button
                type="button"
                disabled={checkoutLoading}
                onClick={() => confirmMercadoPagoCheckout(selectedPaymentPlan)}
                className="w-full sm:flex-1 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold py-2.5 px-4 rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer border-none text-[12.5px] disabled:opacity-60 disabled:cursor-not-allowed tabular-nums"
              >
                <span>
                  {checkoutLoading
                    ? 'Carregando...'
                    : selectedPaymentPlan === '6_months'
                      ? 'Ir para pagamento · R$ 71,94'
                      : selectedPaymentPlan === '3_months'
                        ? 'Ir para pagamento · R$ 35,97'
                        : 'Ir para pagamento · R$ 11,99'}
                </span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Subtle footer credit note */}
      <div className="mt-5 pb-2 shrink-0 text-center select-none text-[11px] text-zinc-600 font-medium">
        BJC Desenvolvimentos · FinançasPro
      </div>

      {/* Minimalist Floating PWA Install Button */}
      <AnimatePresence>
        {!isPWAInstalled &&
          !isInstallFabDismissed &&
          !showPaymentInfoModal &&
          !isGmailPromptOpen &&
          !isPWAInstallGuideOpen && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.2 }}
              className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 flex items-center rounded-xl bg-[#111114]/95 backdrop-blur-md border border-white/[0.12] hover:border-white/[0.2] shadow-[0_12px_28px_rgba(0,0,0,0.55)] transition-colors"
            >
              <button
                type="button"
                onClick={handleInstallAppClick}
                className="flex items-center gap-2.5 pl-2 pr-2.5 py-1.5 text-left cursor-pointer bg-transparent border-none group"
                title="Instalar FinançasPro como aplicativo"
              >
                <div className="w-7 h-7 rounded-lg bg-zinc-100 text-zinc-950 flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 btn-mono-light">
                  <Download className="w-3.5 h-3.5 stroke-[2.25]" />
                </div>
                <div className="leading-tight">
                  <span className="block text-[11.5px] font-medium text-zinc-100">
                    Instalar app
                  </span>
                  <span className="block text-[10px] font-normal text-zinc-400">
                    {isPWAInstallable ? 'Instalação rápida' : 'Adicionar atalho'}
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setIsInstallFabDismissed(true)}
                aria-label="Ocultar botão de instalação"
                className="pr-2 pl-1.5 py-2 text-zinc-500 hover:text-zinc-200 border-l border-white/[0.08] transition-colors cursor-pointer bg-transparent"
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