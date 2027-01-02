import React, { useState, useEffect } from 'react';
import {
  User as FirebaseUser,
  updateProfile,
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
  sendPasswordResetEmail
} from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import {
  X,
  User,
  Mail,
  Shield,
  KeyRound,
  Eye,
  EyeOff,
  Check,
  Send,
  Crown,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  Lock
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: FirebaseUser | null;
  userProfile: any | null;
  theme?: 'dark' | 'light';
  isVIP?: boolean;
  hasActiveSubscription?: boolean;
  subExpiryFormatted?: string | null;
  onProfileUpdated: (newUsername: string) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export default function UserProfileModal({
  isOpen,
  onClose,
  user,
  userProfile,
  theme = 'dark',
  isVIP = false,
  hasActiveSubscription = false,
  subExpiryFormatted = null,
  onProfileUpdated,
  showToast
}: UserProfileModalProps) {
  const isLight = theme === 'light';

  const [activeTab, setActiveTab] = useState<'perfil' | 'seguranca'>('perfil');

  // Username state
  const currentUsername =
    (typeof userProfile?.username === 'string' && userProfile.username.trim()) ||
    (typeof userProfile?.name === 'string' && userProfile.name.trim()) ||
    (typeof user?.displayName === 'string' && user.displayName.trim()) ||
    (user?.email ? user.email.split('@')[0] : '');

  const [usernameInput, setUsernameInput] = useState<string>(currentUsername);
  const [isSavingUsername, setIsSavingUsername] = useState<boolean>(false);

  // Password change state
  const [currentPassword, setCurrentPassword] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [showCurrentPwd, setShowCurrentPwd] = useState<boolean>(false);
  const [showNewPwd, setShowNewPwd] = useState<boolean>(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState<boolean>(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState<boolean>(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  // Password reset email state
  const [isSendingReset, setIsSendingReset] = useState<boolean>(false);
  const [resetEmailSent, setResetEmailSent] = useState<boolean>(false);
  const [resetCooldown, setResetCooldown] = useState<number>(0);

  useEffect(() => {
    if (isOpen) {
      setUsernameInput(currentUsername);
      setPasswordError(null);
      setPasswordSuccess(null);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    }
  }, [isOpen, currentUsername]);

  useEffect(() => {
    if (resetCooldown <= 0) return;
    const timer = setInterval(() => {
      setResetCooldown(prev => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resetCooldown]);

  if (!isOpen || !user) return null;

  const hasPasswordProvider = user.providerData?.some(p => p.providerId === 'password') ?? false;
  const hasGoogleProvider = user.providerData?.some(p => p.providerId === 'google.com') ?? false;

  const displayInitial = (usernameInput || currentUsername || user.email || 'U')
    .trim()
    .charAt(0)
    .toUpperCase();

  const handleSaveUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = usernameInput.trim();

    if (!trimmed) {
      showToast('Informe um nome de usuário.', 'warning');
      return;
    }
    if (trimmed.length < 3) {
      showToast('O nome de usuário deve ter pelo menos 3 caracteres.', 'warning');
      return;
    }
    if (trimmed.length > 25) {
      showToast('O nome de usuário deve ter no máximo 25 caracteres.', 'warning');
      return;
    }

    setIsSavingUsername(true);
    try {
      const userRef = doc(db, 'users', user.uid);
      await setDoc(
        userRef,
        {
          uid: user.uid,
          email: user.email || '',
          username: trimmed,
          displayName: trimmed,
          username_configured: true,
          needs_username_prompt: false,
          updatedAt: new Date().toISOString()
        },
        { merge: true }
      );

      if (auth.currentUser) {
        try {
          await updateProfile(auth.currentUser, { displayName: trimmed });
        } catch {
          // Non-fatal if auth profile sync fails silently
        }
      }

      onProfileUpdated(trimmed);
      showToast('Nome de usuário atualizado com sucesso!', 'success');
    } catch (err: any) {
      console.error('Erro ao atualizar nome de usuário:', err);
      showToast('Não foi possível atualizar seu nome agora. Tente novamente.', 'error');
    } finally {
      setIsSavingUsername(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (!user.email) {
      setPasswordError('Conta sem e-mail vinculado.');
      return;
    }
    if (!currentPassword) {
      setPasswordError('Informe sua senha atual para continuar.');
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError('A nova senha deve ter no mínimo 6 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('A confirmação da nova senha não confere.');
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError('A nova senha deve ser diferente da senha atual.');
      return;
    }

    setIsUpdatingPassword(true);
    try {
      const targetUser = auth.currentUser || user;
      const credential = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(targetUser, credential);
      await updatePassword(targetUser, newPassword);

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess('Senha alterada com sucesso! Sua nova senha já está ativa.');
      showToast('Senha alterada com sucesso!', 'success');
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        setPasswordError('A senha atual informada está incorreta.');
      } else if (code === 'auth/weak-password') {
        setPasswordError('A nova senha é muito fraca. Escolha uma senha com pelo menos 6 caracteres.');
      } else if (code === 'auth/too-many-requests') {
        setPasswordError('Muitas tentativas seguidas. Aguarde alguns minutos antes de tentar novamente.');
      } else if (code === 'auth/requires-recent-login') {
        setPasswordError('Por segurança, saia e entre novamente antes de alterar a senha.');
      } else {
        setPasswordError('Não foi possível alterar a senha. Verifique os dados ou use a redefinição por e-mail.');
      }
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const handleSendPasswordReset = async () => {
    if (!user.email || resetCooldown > 0) return;
    setIsSendingReset(true);
    setPasswordError(null);
    try {
      await sendPasswordResetEmail(auth, user.email);
      setResetEmailSent(true);
      setResetCooldown(60);
      showToast(`Link de redefinição enviado para ${user.email}!`, 'success');
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/too-many-requests') {
        showToast('Muitas solicitações. Aguarde alguns instantes para reenviar.', 'warning');
      } else {
        showToast('Erro ao enviar e-mail de redefinição. Tente novamente.', 'error');
      }
    } finally {
      setIsSendingReset(false);
    }
  };

  const createdAtDisplay = (() => {
    const raw = userProfile?.createdAt || user.metadata?.creationTime;
    if (!raw) return null;
    const parsed = new Date(raw);
    if (isNaN(parsed.getTime())) return null;
    return parsed.toLocaleDateString('pt-BR');
  })();

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-slate-950/80 backdrop-blur-md"
        />

        {/* Dialog */}
        <motion.div
          initial={{ scale: 0.96, opacity: 0, y: 14 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.96, opacity: 0, y: 14 }}
          transition={{ type: 'spring', duration: 0.35, bounce: 0.14 }}
          className={`relative z-10 w-full max-w-lg max-h-[92vh] flex flex-col rounded-3xl border shadow-2xl overflow-hidden ${
            isLight
              ? 'bg-white border-slate-200 text-slate-900'
              : 'bg-[#111114] border-white/[0.08] text-zinc-100'
          }`}
        >
          {/* Header Banner */}
          <div
            className={`p-5 sm:p-6 border-b ${
              isLight
                ? 'bg-slate-50 border-slate-200'
                : 'bg-slate-900/60 border-white/10'
            }`}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-display font-black text-lg shrink-0 shadow-md">
                  {displayInitial}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display font-extrabold text-base sm:text-lg tracking-tight truncate">
                      Meu Perfil
                    </h3>
                    {isVIP ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30">
                        <Crown className="w-3 h-3" /> VIP
                      </span>
                    ) : hasActiveSubscription ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        <Sparkles className="w-3 h-3" /> PRO
                      </span>
                    ) : (
                      <span
                        className={`inline-flex items-center text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                          isLight
                            ? 'bg-slate-200/80 text-slate-600 border-slate-300'
                            : 'bg-white/5 text-slate-400 border-white/10'
                        }`}
                      >
                        Conta Padrão
                      </span>
                    )}
                  </div>
                  <p className={`text-xs truncate mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                    {user.email}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className={`w-9 h-9 rounded-2xl flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                  isLight
                    ? 'bg-slate-200/80 hover:bg-slate-300 text-slate-600'
                    : 'bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white'
                }`}
                aria-label="Fechar Meu Perfil"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Section Tabs */}
            <div className="grid grid-cols-2 gap-2 mt-4">
              <button
                type="button"
                onClick={() => setActiveTab('perfil')}
                className={`py-2.5 px-3 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer border ${
                  activeTab === 'perfil'
                    ? 'bg-indigo-600 text-white border-indigo-500 shadow-md'
                    : isLight
                    ? 'bg-white hover:bg-slate-100 text-slate-600 border-slate-200'
                    : 'bg-slate-900/70 hover:bg-slate-800 text-slate-300 border-white/10'
                }`}
              >
                <User className="w-4 h-4" />
                <span>Dados da Conta</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('seguranca')}
                className={`py-2.5 px-3 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer border ${
                  activeTab === 'seguranca'
                    ? 'bg-indigo-600 text-white border-indigo-500 shadow-md'
                    : isLight
                    ? 'bg-white hover:bg-slate-100 text-slate-600 border-slate-200'
                    : 'bg-slate-900/70 hover:bg-slate-800 text-slate-300 border-white/10'
                }`}
              >
                <KeyRound className="w-4 h-4" />
                <span>Senha e Segurança</span>
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5">
            {activeTab === 'perfil' && (
              <div className="space-y-5">
                {/* Account Summary Card */}
                <div
                  className={`p-4 rounded-2xl border space-y-3 ${
                    isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/50 border-white/5'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className={`flex items-center gap-1.5 font-medium ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                      <Mail className="w-3.5 h-3.5 text-indigo-400" />
                      E-mail da conta
                    </span>
                    <span className="font-bold truncate max-w-[220px]">{user.email}</span>
                  </div>

                  <div className={`h-px ${isLight ? 'bg-slate-200' : 'bg-white/5'}`} />

                  <div className="flex items-center justify-between text-xs">
                    <span className={`flex items-center gap-1.5 font-medium ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                      <Shield className="w-3.5 h-3.5 text-emerald-400" />
                      Método de acesso
                    </span>
                    <span className="font-bold">
                      {hasPasswordProvider && hasGoogleProvider
                        ? 'E-mail/Senha e Google'
                        : hasGoogleProvider
                        ? 'Conta Google'
                        : 'E-mail e Senha'}
                    </span>
                  </div>

                  {subExpiryFormatted && hasActiveSubscription && !isVIP && (
                    <>
                      <div className={`h-px ${isLight ? 'bg-slate-200' : 'bg-white/5'}`} />
                      <div className="flex items-center justify-between text-xs">
                        <span className={isLight ? 'text-slate-500' : 'text-slate-400'}>Assinatura válida até</span>
                        <span className="font-mono font-bold text-emerald-400">{subExpiryFormatted}</span>
                      </div>
                    </>
                  )}

                  {createdAtDisplay && (
                    <>
                      <div className={`h-px ${isLight ? 'bg-slate-200' : 'bg-white/5'}`} />
                      <div className="flex items-center justify-between text-xs">
                        <span className={isLight ? 'text-slate-500' : 'text-slate-400'}>Membro desde</span>
                        <span className="font-mono font-semibold">{createdAtDisplay}</span>
                      </div>
                    </>
                  )}
                </div>

                {/* Edit Username Form */}
                <form
                  onSubmit={handleSaveUsername}
                  className={`p-4 sm:p-5 rounded-2xl border space-y-4 ${
                    isLight ? 'bg-white border-slate-200 shadow-xs' : 'bg-slate-900/50 border-white/10'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="profile-username-input"
                        className={`text-[11px] font-black uppercase tracking-wider ${
                          isLight ? 'text-slate-600' : 'text-slate-400'
                        }`}
                      >
                        Nome de Usuário / Exibição
                      </label>
                      <span className="text-[10px] font-mono text-slate-400">
                        {usernameInput.trim().length}/25
                      </span>
                    </div>
                    <input
                      id="profile-username-input"
                      type="text"
                      maxLength={25}
                      value={usernameInput}
                      onChange={(e) => setUsernameInput(e.target.value)}
                      placeholder="Como você quer ser chamado"
                      disabled={isSavingUsername}
                      className={`w-full text-sm font-semibold px-3.5 py-2.5 rounded-xl border focus:outline-none transition-colors ${
                        isLight
                          ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-indigo-500 focus:bg-white'
                          : 'bg-slate-950 border-white/10 text-white focus:border-indigo-500'
                      }`}
                    />
                    <p className={`text-[11px] mt-1.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                      Este nome aparece na saudação inicial do painel e no menu da sua conta.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={isSavingUsername || usernameInput.trim() === currentUsername}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-3 px-4 rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-md"
                  >
                    <Check className="w-4 h-4" />
                    <span>{isSavingUsername ? 'Salvando...' : 'Salvar Nome de Usuário'}</span>
                  </button>
                </form>
              </div>
            )}

            {activeTab === 'seguranca' && (
              <div className="space-y-5">
                {hasPasswordProvider ? (
                  <form
                    onSubmit={handleChangePassword}
                    className={`p-4 sm:p-5 rounded-2xl border space-y-3.5 ${
                      isLight ? 'bg-white border-slate-200 shadow-xs' : 'bg-slate-900/50 border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Lock className="w-4 h-4 text-indigo-400" />
                      <h4 className="font-bold text-sm">Alterar Senha</h4>
                    </div>

                    {passwordError && (
                      <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{passwordError}</span>
                      </div>
                    )}

                    {passwordSuccess && (
                      <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{passwordSuccess}</span>
                      </div>
                    )}

                    <div>
                      <label className={`block text-[10px] font-bold uppercase tracking-wider mb-1 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                        Senha Atual
                      </label>
                      <div className="relative">
                        <input
                          type={showCurrentPwd ? 'text' : 'password'}
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          placeholder="Digite sua senha atual"
                          autoComplete="current-password"
                          className={`w-full text-xs px-3.5 py-2.5 pr-10 rounded-xl border focus:outline-none ${
                            isLight
                              ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-indigo-500 focus:bg-white'
                              : 'bg-slate-950 border-white/10 text-white focus:border-indigo-500'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowCurrentPwd(!showCurrentPwd)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-indigo-400 cursor-pointer"
                          tabIndex={-1}
                        >
                          {showCurrentPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className={`block text-[10px] font-bold uppercase tracking-wider mb-1 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                        Nova Senha (mínimo 6 caracteres)
                      </label>
                      <div className="relative">
                        <input
                          type={showNewPwd ? 'text' : 'password'}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Digite a nova senha"
                          autoComplete="new-password"
                          className={`w-full text-xs px-3.5 py-2.5 pr-10 rounded-xl border focus:outline-none ${
                            isLight
                              ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-indigo-500 focus:bg-white'
                              : 'bg-slate-950 border-white/10 text-white focus:border-indigo-500'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPwd(!showNewPwd)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-indigo-400 cursor-pointer"
                          tabIndex={-1}
                        >
                          {showNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className={`block text-[10px] font-bold uppercase tracking-wider mb-1 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                        Confirmar Nova Senha
                      </label>
                      <div className="relative">
                        <input
                          type={showConfirmPwd ? 'text' : 'password'}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Repita a nova senha"
                          autoComplete="new-password"
                          className={`w-full text-xs px-3.5 py-2.5 pr-10 rounded-xl border focus:outline-none ${
                            isLight
                              ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-indigo-500 focus:bg-white'
                              : 'bg-slate-950 border-white/10 text-white focus:border-indigo-500'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPwd(!showConfirmPwd)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-indigo-400 cursor-pointer"
                          tabIndex={-1}
                        >
                          {showConfirmPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isUpdatingPassword}
                      className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold py-2.5 px-4 rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-md"
                    >
                      <KeyRound className="w-4 h-4" />
                      <span>{isUpdatingPassword ? 'Atualizando senha...' : 'Atualizar Senha'}</span>
                    </button>
                  </form>
                ) : (
                  <div
                    className={`p-4 rounded-2xl border space-y-2 ${
                      isLight ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-amber-500/10 border-amber-500/20 text-amber-200'
                    }`}
                  >
                    <div className="font-bold text-xs flex items-center gap-2">
                      <Shield className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>Conta conectada via Google</span>
                    </div>
                    <p className={`text-xs leading-relaxed ${isLight ? 'text-amber-800' : 'text-amber-200/80'}`}>
                      Seu login é autenticado com segurança pela sua conta Google. Se desejar também definir uma senha direta de acesso por e-mail, envie um link de criação abaixo.
                    </p>
                  </div>
                )}

                {/* Password Reset by Email */}
                <div
                  className={`p-4 sm:p-5 rounded-2xl border space-y-3 ${
                    isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/50 border-white/5'
                  }`}
                >
                  <div>
                    <h4 className="font-bold text-xs sm:text-sm flex items-center gap-2">
                      <Send className="w-4 h-4 text-emerald-400" />
                      <span>Redefinir Senha por E-mail</span>
                    </h4>
                    <p className={`text-xs mt-1 leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                      Esqueceu a senha atual ou prefere redefinir pelo seu e-mail? Enviaremos um link seguro para{' '}
                      <strong className={isLight ? 'text-slate-800' : 'text-slate-200'}>{user.email}</strong>.
                    </p>
                  </div>

                  {resetEmailSent && (
                    <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-xs flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>E-mail de redefinição enviado! Verifique sua caixa de entrada e spam.</span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleSendPasswordReset}
                    disabled={isSendingReset || resetCooldown > 0 || !user.email}
                    className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer border disabled:opacity-50 disabled:cursor-not-allowed ${
                      isLight
                        ? 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300'
                        : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-white/10'
                    }`}
                  >
                    <Send className="w-3.5 h-3.5 text-emerald-400" />
                    <span>
                      {isSendingReset
                        ? 'Enviando...'
                        : resetCooldown > 0
                        ? `Reenviar disponível em ${resetCooldown}s`
                        : hasPasswordProvider
                        ? 'Enviar Link de Redefinição'
                        : 'Enviar Link para Criar Senha'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
