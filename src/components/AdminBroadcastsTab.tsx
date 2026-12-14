import React, { useState } from 'react';
import { doc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { AppBroadcast, BroadcastAudience, BroadcastCategory, UserFeedback } from '../types';
import {
  Megaphone,
  MessageSquareHeart,
  Sparkles,
  Send,
  Star,
  CheckCircle2,
  XCircle,
  Trash2,
  PauseCircle,
  PlayCircle,
  Users,
  Crown,
  Zap,
  Lightbulb,
  Flame,
  Eye
} from 'lucide-react';

interface AdminBroadcastsTabProps {
  mode: 'broadcasts' | 'feedbacks';
  currentTheme: 'dark' | 'light';
  adminEmail: string;
  broadcasts: AppBroadcast[];
  feedbacks: UserFeedback[];
  showToast: (msg: string, type?: 'success' | 'error' | 'warning') => void;
}

const PRESET_BROADCASTS: Array<{
  label: string;
  category: BroadcastCategory;
  targetAudience: BroadcastAudience;
  requireFeedback: boolean;
  title: string;
  message: string;
}> = [
  {
    label: 'Solicitar Feedback',
    category: 'feedback_request',
    targetAudience: 'all',
    requireFeedback: true,
    title: '⭐ Sua opinião transforma o FinançasPro!',
    message:
      'Como está sendo sua experiência controlando suas finanças por aqui? Deixe uma nota e um comentário rápido — os melhores depoimentos aprovados ganham destaque na nossa página inicial!'
  },
  {
    label: 'Lançar Promoção',
    category: 'promotion',
    targetAudience: 'free',
    requireFeedback: false,
    title: '🔥 Condição Especial para Liberar o Premium!',
    message:
      'Aproveite os planos de 1 mês (R$ 11,99), 3 meses (R$ 35,97) ou 6 meses (R$ 71,94) com liberação imediata no PIX ou cartão e continue com controle total sem interrupções.'
  },
  {
    label: 'Novidade no App',
    category: 'announcement',
    targetAudience: 'all',
    requireFeedback: true,
    title: '✨ Novas melhorias de organização no painel!',
    message:
      'Deixamos os lançamentos mais rápidos, os botões de pagamento e desfazer mais práticos e a área de Cobranças a Receber ainda mais clara. O que achou dessa atualização?'
  },
  {
    label: 'Dica Financeira',
    category: 'tip',
    targetAudience: 'all',
    requireFeedback: false,
    title: '💡 Dica rápida: ative o Radar do Dia',
    message:
      'Use o Radar do Dia e o Modo Privacidade no topo para acompanhar seus vencimentos e sobra estimada do mês em segundos.'
  }
];

export default function AdminBroadcastsTab({
  mode,
  currentTheme,
  adminEmail,
  broadcasts,
  feedbacks,
  showToast
}: AdminBroadcastsTabProps) {
  const isLight = currentTheme === 'light';

  // Broadcast Form State
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState<BroadcastCategory>('feedback_request');
  const [targetAudience, setTargetAudience] = useState<BroadcastAudience>('all');
  const [requireFeedback, setRequireFeedback] = useState<boolean>(true);
  const [publishing, setPublishing] = useState<boolean>(false);

  // Feedback Moderation Filter
  const [feedbackFilter, setFeedbackFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending');
  const [updatingFeedbackId, setUpdatingFeedbackId] = useState<string | null>(null);

  const applyPreset = (preset: (typeof PRESET_BROADCASTS)[number]) => {
    setCategory(preset.category);
    setTargetAudience(preset.targetAudience);
    setRequireFeedback(preset.requireFeedback);
    setTitle(preset.title);
    setMessage(preset.message);
  };

  const handlePublishBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanMsg = message.trim();
    if (!cleanTitle || !cleanMsg) {
      showToast('Preencha o título e a mensagem da notificação.', 'warning');
      return;
    }

    setPublishing(true);
    try {
      const id = `bc_${Date.now()}`;
      const nowIso = new Date().toISOString();
      const payload: AppBroadcast = {
        id,
        title: cleanTitle.slice(0, 150),
        message: cleanMsg.slice(0, 1200),
        category,
        targetAudience,
        requireFeedback,
        active: true,
        createdBy: adminEmail.toLowerCase().trim(),
        createdAt: nowIso
      };

      await setDoc(doc(db, 'app_broadcasts', id), payload);
      showToast('Notificação lançada para os usuários em tempo real!', 'success');
      setTitle('');
      setMessage('');
    } catch (err) {
      console.error('Erro ao lançar comunicado:', err);
      showToast('Não foi possível publicar a notificação.', 'error');
    } finally {
      setPublishing(false);
    }
  };

  const handleToggleBroadcastActive = async (bc: AppBroadcast) => {
    try {
      await updateDoc(doc(db, 'app_broadcasts', bc.id), {
        active: !bc.active,
        updatedAt: new Date().toISOString()
      });
      showToast(
        !bc.active ? 'Notificação reativada para os usuários.' : 'Notificação pausada.',
        'success'
      );
    } catch (err) {
      console.error('Erro ao alterar status da notificação:', err);
      showToast('Erro ao atualizar status da notificação.', 'error');
    }
  };

  const handleDeleteBroadcast = async (bcId: string) => {
    try {
      await deleteDoc(doc(db, 'app_broadcasts', bcId));
      showToast('Notificação removida.', 'success');
    } catch (err) {
      console.error('Erro ao excluir notificação:', err);
      showToast('Erro ao remover notificação.', 'error');
    }
  };

  const handleModerateFeedback = async (fb: UserFeedback, nextStatus: 'approved' | 'rejected') => {
    setUpdatingFeedbackId(fb.id);
    try {
      await updateDoc(doc(db, 'user_feedbacks', fb.id), {
        status: nextStatus,
        reviewedAt: new Date().toISOString()
      });
      showToast(
        nextStatus === 'approved'
          ? 'Feedback aprovado! Ele já aparece na página inicial antes do login.'
          : 'Feedback ocultado da página inicial.',
        nextStatus === 'approved' ? 'success' : 'warning'
      );
    } catch (err) {
      console.error('Erro ao moderar feedback:', err);
      showToast('Não foi possível atualizar o status do feedback.', 'error');
    } finally {
      setUpdatingFeedbackId(null);
    }
  };

  const handleDeleteFeedback = async (fbId: string) => {
    setUpdatingFeedbackId(fbId);
    try {
      await deleteDoc(doc(db, 'user_feedbacks', fbId));
      showToast('Feedback removido definitivamente.', 'success');
    } catch (err) {
      console.error('Erro ao excluir feedback:', err);
      showToast('Não foi possível excluir o feedback.', 'error');
    } finally {
      setUpdatingFeedbackId(null);
    }
  };

  const formatDateTime = (iso?: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return `${d.toLocaleDateString('pt-BR')} às ${d.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit'
    })}`;
  };

  const filteredFeedbacks = feedbacks.filter((fb) =>
    feedbackFilter === 'all' ? true : fb.status === feedbackFilter
  );

  const pendingCount = feedbacks.filter((f) => f.status === 'pending').length;
  const approvedCount = feedbacks.filter((f) => f.status === 'approved').length;
  const rejectedCount = feedbacks.filter((f) => f.status === 'rejected').length;

  if (mode === 'broadcasts') {
    return (
      <div className="space-y-6">
        {/* Composer Card */}
        <div
          className={`p-5 sm:p-6 rounded-3xl border space-y-5 shadow-lg ${
            isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-slate-900/85 border-white/10 text-white'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 flex items-center justify-center shrink-0">
                <Megaphone className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display font-black text-base">
                  Lançar Notificação para os Usuários
                </h3>
                <p className="text-xs text-slate-400">
                  Envie solicitações de feedback, avisos, promoções ou dicas direto no painel de quem usa o app.
                </p>
              </div>
            </div>
          </div>

          {/* Quick Presets */}
          <div className="space-y-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">
              Modelos rápidos com 1 clique:
            </span>
            <div className="flex flex-wrap gap-2">
              {PRESET_BROADCASTS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
                    isLight
                      ? 'bg-slate-50 hover:bg-indigo-50 border-slate-200 text-slate-700 hover:border-indigo-300'
                      : 'bg-slate-950/70 hover:bg-indigo-500/15 border-white/10 text-slate-200 hover:border-indigo-500/40'
                  }`}
                >
                  {p.category === 'feedback_request' ? (
                    <Star className="w-3.5 h-3.5 text-amber-400" />
                  ) : p.category === 'promotion' ? (
                    <Flame className="w-3.5 h-3.5 text-rose-400" />
                  ) : p.category === 'announcement' ? (
                    <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                  ) : (
                    <Lightbulb className="w-3.5 h-3.5 text-emerald-400" />
                  )}
                  <span>{p.label}</span>
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handlePublishBroadcast} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">
                  Tipo de Notificação
                </label>
                <select
                  value={category}
                  onChange={(e) => {
                    const nextCat = e.target.value as BroadcastCategory;
                    setCategory(nextCat);
                    if (nextCat === 'feedback_request') {
                      setRequireFeedback(true);
                    }
                  }}
                  className={`w-full px-3.5 py-2.5 rounded-2xl border text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                    isLight ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-slate-950 border-white/10 text-white'
                  }`}
                >
                  <option value="feedback_request">⭐ Solicitação de Feedback</option>
                  <option value="announcement">📢 Comunicado / Novidade</option>
                  <option value="promotion">🔥 Promoção / Oferta</option>
                  <option value="tip">💡 Dica de Uso</option>
                </select>
              </div>

              <div>
                <label className="block text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">
                  Público-Alvo
                </label>
                <select
                  value={targetAudience}
                  onChange={(e) => setTargetAudience(e.target.value as BroadcastAudience)}
                  className={`w-full px-3.5 py-2.5 rounded-2xl border text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                    isLight ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-slate-950 border-white/10 text-white'
                  }`}
                >
                  <option value="all">👥 Todos os Usuários</option>
                  <option value="free">⚡ Apenas Gratuitos / Em Teste</option>
                  <option value="premium">👑 Apenas Assinantes Premium</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">
                Título do Aviso
              </label>
              <input
                type="text"
                maxLength={150}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex: ⭐ O que você está achando do FinançasPro?"
                className={`w-full px-4 py-2.5 rounded-2xl border text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                  isLight ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-slate-950 border-white/10 text-white'
                }`}
              />
            </div>

            <div>
              <label className="block text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">
                Mensagem para o Usuário
              </label>
              <textarea
                rows={3}
                maxLength={1200}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Escreva uma mensagem clara e direta..."
                className={`w-full px-4 py-3 rounded-2xl border text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-y ${
                  isLight ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-slate-950 border-white/10 text-white'
                }`}
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <label className="flex items-center gap-2.5 cursor-pointer text-xs font-semibold select-none">
                <input
                  type="checkbox"
                  checked={requireFeedback}
                  onChange={(e) => setRequireFeedback(e.target.checked)}
                  className="w-4 h-4 rounded accent-indigo-500"
                />
                <span>Habilitar botão &quot;Responder Feedback&quot; nesta notificação</span>
              </label>

              <button
                type="submit"
                disabled={publishing}
                className="px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-indigo-600/25 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-all"
              >
                <Send className="w-4 h-4" />
                <span>{publishing ? 'Publicando...' : 'Lançar Notificação'}</span>
              </button>
            </div>
          </form>
        </div>

        {/* Active & Past Broadcasts List */}
        <div
          className={`p-5 sm:p-6 rounded-3xl border space-y-4 ${
            isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-slate-900/80 border-white/10 text-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <h4 className="font-display font-black text-sm flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-400" />
              <span>Notificações Lançadas ({broadcasts.length})</span>
            </h4>
          </div>

          {broadcasts.length === 0 ? (
            <div className="p-8 text-center rounded-2xl border border-dashed border-white/10 text-slate-400 text-xs">
              Nenhuma notificação lançada ainda. Crie uma acima para notificar seus usuários!
            </div>
          ) : (
            <div className="space-y-3">
              {broadcasts.map((bc) => {
                const repliesCount = feedbacks.filter((f) => f.broadcastId === bc.id).length;
                return (
                  <div
                    key={bc.id}
                    className={`p-4 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-3.5 transition-all ${
                      bc.active
                        ? isLight
                          ? 'bg-indigo-50/40 border-indigo-200'
                          : 'bg-slate-950/70 border-indigo-500/25'
                        : isLight
                        ? 'bg-slate-50 border-slate-200 opacity-70'
                        : 'bg-slate-950/40 border-white/5 opacity-70'
                    }`}
                  >
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                            bc.active
                              ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                              : 'bg-slate-700/40 text-slate-400 border-white/10'
                          }`}
                        >
                          {bc.active ? 'Ativa' : 'Pausada'}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/15 text-indigo-300 border border-indigo-500/25">
                          {bc.targetAudience === 'all'
                            ? 'Todos'
                            : bc.targetAudience === 'premium'
                            ? 'Premium'
                            : 'Gratuitos'}
                        </span>
                        {bc.requireFeedback && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/25 flex items-center gap-1">
                            <MessageSquareHeart className="w-3 h-3" />
                            <span>{repliesCount} resposta{repliesCount !== 1 ? 's' : ''}</span>
                          </span>
                        )}
                      </div>
                      <h5 className="font-bold text-sm">{bc.title}</h5>
                      <p className="text-xs text-slate-400 leading-relaxed">{bc.message}</p>
                      <p className="text-[10.5px] text-slate-500 font-mono">
                        Publicado em {formatDateTime(bc.createdAt)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleBroadcastActive(bc)}
                        className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                          bc.active
                            ? 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/30 text-amber-300'
                            : 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/30 text-emerald-300'
                        }`}
                      >
                        {bc.active ? (
                          <>
                            <PauseCircle className="w-3.5 h-3.5" />
                            <span>Pausar</span>
                          </>
                        ) : (
                          <>
                            <PlayCircle className="w-3.5 h-3.5" />
                            <span>Reativar</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteBroadcast(bc.id)}
                        className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-600 border border-rose-500/30 text-rose-400 hover:text-white cursor-pointer transition-all"
                        title="Excluir notificação"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // mode === 'feedbacks'
  return (
    <div
      className={`p-5 sm:p-6 rounded-3xl border space-y-5 shadow-lg ${
        isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-slate-900/85 border-white/10 text-white'
      }`}
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
            <MessageSquareHeart className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display font-black text-base flex items-center gap-2">
              <span>Feedbacks & Avaliações dos Usuários</span>
              {pendingCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black">
                  {pendingCount} pendente{pendingCount > 1 ? 's' : ''}
                </span>
              )}
            </h3>
            <p className="text-xs text-slate-400">
              Aceite os feedbacks verificados para exibi-los automaticamente na página inicial antes do login.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'pending' as const, label: `Pendentes (${pendingCount})` },
            { id: 'approved' as const, label: `Aprovados na Tela Inicial (${approvedCount})` },
            { id: 'rejected' as const, label: `Ocultos (${rejectedCount})` },
            { id: 'all' as const, label: `Todos (${feedbacks.length})` }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFeedbackFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                feedbackFilter === tab.id
                  ? 'bg-indigo-600 border-indigo-500 text-white shadow-sm'
                  : isLight
                  ? 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  : 'bg-slate-950 border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filteredFeedbacks.length === 0 ? (
        <div className="p-10 text-center rounded-2xl border border-dashed border-white/10 text-slate-400 text-xs space-y-1.5">
          <MessageSquareHeart className="w-7 h-7 mx-auto text-slate-500" />
          <p className="font-bold">Nenhum feedback neste filtro no momento.</p>
          <p className="text-[11px] text-slate-500">
            Lance uma notificação pedindo feedback na aba &quot;Notificações&quot; para receber avaliações aqui.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredFeedbacks.map((fb) => {
            const busy = updatingFeedbackId === fb.id;
            return (
              <div
                key={fb.id}
                className={`p-4 sm:p-5 rounded-2xl border flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-all ${
                  fb.status === 'approved'
                    ? isLight
                      ? 'bg-emerald-50/60 border-emerald-200'
                      : 'bg-emerald-950/20 border-emerald-500/30'
                    : fb.status === 'pending'
                    ? isLight
                      ? 'bg-amber-50/50 border-amber-200'
                      : 'bg-amber-950/15 border-amber-500/25'
                    : isLight
                    ? 'bg-slate-50 border-slate-200 opacity-75'
                    : 'bg-slate-950/60 border-white/10 opacity-75'
                }`}
              >
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="flex items-center gap-0.5 text-amber-400">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`w-3.5 h-3.5 ${
                            n <= fb.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-600'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="font-bold text-xs">{fb.authorName}</span>
                    {fb.userPlanLabel && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/15 text-indigo-300 border border-indigo-500/25 flex items-center gap-1">
                        {fb.userPlanLabel.includes('Pro') || fb.userPlanLabel.includes('VIP') ? (
                          <Crown className="w-3 h-3 text-amber-400" />
                        ) : (
                          <Zap className="w-3 h-3 text-cyan-400" />
                        )}
                        <span>{fb.userPlanLabel}</span>
                      </span>
                    )}
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                        fb.status === 'approved'
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                          : fb.status === 'pending'
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                          : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                      }`}
                    >
                      {fb.status === 'approved'
                        ? 'Aprovado na Tela Inicial'
                        : fb.status === 'pending'
                        ? 'Aguardando Aprovação'
                        : 'Oculto'}
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm leading-relaxed italic">
                    &ldquo;{fb.message}&rdquo;
                  </p>

                  <div className="flex items-center gap-3 flex-wrap text-[10.5px] text-slate-400 font-mono">
                    <span>Enviado em {formatDateTime(fb.createdAt)}</span>
                    {fb.broadcastTitle && (
                      <span className="text-indigo-400">
                        • Resposta a: {fb.broadcastTitle}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap shrink-0">
                  {fb.status !== 'approved' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleModerateFeedback(fb, 'approved')}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-md disabled:opacity-50 transition-all"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Aceitar na Tela Inicial</span>
                    </button>
                  )}

                  {fb.status === 'approved' && (
                    <span className="px-2.5 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[11px] font-bold flex items-center gap-1.5">
                      <Eye className="w-3.5 h-3.5" />
                      <span>Visível Pré-Login</span>
                    </span>
                  )}

                  {fb.status !== 'rejected' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleModerateFeedback(fb, 'rejected')}
                      className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-slate-300 font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-all"
                    >
                      <XCircle className="w-3.5 h-3.5 text-amber-400" />
                      <span>Ocultar</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDeleteFeedback(fb.id)}
                    className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-600 border border-rose-500/30 text-rose-400 hover:text-white cursor-pointer disabled:opacity-50 transition-all"
                    title="Excluir feedback"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
