import React, { useState, useEffect } from 'react';
import { AppBroadcast } from '../types';
import {
  Star,
  Megaphone,
  MessageSquareHeart,
  Sparkles,
  Flame,
  Lightbulb,
  X,
  Send
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface UserBroadcastBannerProps {
  broadcasts: AppBroadcast[];
  theme: 'dark' | 'light';
  onDismiss: (broadcast: AppBroadcast) => void;
  onReplyFeedback: (broadcast: AppBroadcast) => void;
}

export function UserBroadcastBanner({
  broadcasts,
  theme,
  onDismiss,
  onReplyFeedback
}: UserBroadcastBannerProps) {
  if (broadcasts.length === 0) return null;
  const activeBc = broadcasts[0];
  const isLight = theme === 'light';

  const meta =
    activeBc.category === 'feedback_request'
      ? {
          badge: 'Solicitação de Feedback',
          icon: <MessageSquareHeart className="w-5 h-5 text-amber-400" />,
          cardClass: isLight
            ? 'bg-gradient-to-r from-amber-50 via-white to-orange-50/70 border-amber-200 text-slate-900 shadow-sm'
            : 'bg-gradient-to-r from-amber-950/35 via-slate-900 to-indigo-950/30 border-amber-500/30 text-white shadow-xl',
          badgeClass: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
          iconBoxClass: isLight
            ? 'bg-amber-100 border-amber-200'
            : 'bg-amber-500/15 border-amber-500/30'
        }
      : activeBc.category === 'promotion'
      ? {
          badge: 'Oferta Especial',
          icon: <Flame className="w-5 h-5 text-rose-400" />,
          cardClass: isLight
            ? 'bg-gradient-to-r from-rose-50 via-white to-amber-50/60 border-rose-200 text-slate-900 shadow-sm'
            : 'bg-gradient-to-r from-rose-950/35 via-slate-900 to-amber-950/20 border-rose-500/30 text-white shadow-xl',
          badgeClass: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
          iconBoxClass: isLight
            ? 'bg-rose-100 border-rose-200'
            : 'bg-rose-500/15 border-rose-500/30'
        }
      : activeBc.category === 'tip'
      ? {
          badge: 'Dica FinançasPro',
          icon: <Lightbulb className="w-5 h-5 text-emerald-400" />,
          cardClass: isLight
            ? 'bg-gradient-to-r from-emerald-50 via-white to-teal-50/60 border-emerald-200 text-slate-900 shadow-sm'
            : 'bg-gradient-to-r from-emerald-950/35 via-slate-900 to-slate-900 border-emerald-500/30 text-white shadow-xl',
          badgeClass: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
          iconBoxClass: isLight
            ? 'bg-emerald-100 border-emerald-200'
            : 'bg-emerald-500/15 border-emerald-500/30'
        }
      : {
          badge: 'Comunicado Oficial',
          icon: <Megaphone className="w-5 h-5 text-indigo-400" />,
          cardClass: isLight
            ? 'bg-gradient-to-r from-indigo-50 via-white to-sky-50/60 border-indigo-200 text-slate-900 shadow-sm'
            : 'bg-gradient-to-r from-indigo-950/40 via-slate-900 to-slate-900 border-indigo-500/30 text-white shadow-xl',
          badgeClass: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30',
          iconBoxClass: isLight
            ? 'bg-indigo-100 border-indigo-200'
            : 'bg-indigo-500/15 border-indigo-500/30'
        };

  return (
    <motion.div
      key={activeBc.id}
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className={`p-5 rounded-3xl border relative overflow-hidden transition-all ${meta.cardClass}`}
    >
      <button
        type="button"
        onClick={() => onDismiss(activeBc)}
        className={`absolute top-4 right-4 w-7 h-7 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
          isLight ? 'hover:bg-slate-200/70 text-slate-500' : 'hover:bg-white/10 text-slate-400'
        }`}
        title="Fechar aviso"
      >
        <X className="w-4 h-4" />
      </button>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pr-7">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${meta.iconBoxClass}`}>
            {meta.icon}
          </div>
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-black uppercase tracking-wider border ${meta.badgeClass}`}>
                {meta.badge}
              </span>
              {broadcasts.length > 1 && (
                <span className="text-[10px] font-bold text-slate-400">
                  +{broadcasts.length - 1} outro{broadcasts.length > 2 ? 's' : ''}
                </span>
              )}
            </div>
            <h4 className="font-display font-black text-sm leading-snug">
              {activeBc.title}
            </h4>
            <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
              {activeBc.message}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {activeBc.requireFeedback ? (
            <button
              type="button"
              onClick={() => onReplyFeedback(activeBc)}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs uppercase tracking-wider shadow-md flex items-center justify-center gap-1.5 cursor-pointer transition-all hover:scale-[1.02] active:scale-95"
            >
              <Star className="w-4 h-4 fill-slate-950" />
              <span>Responder Feedback</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onDismiss(activeBc)}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs uppercase tracking-wider shadow-md flex items-center justify-center gap-1.5 cursor-pointer transition-all"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Entendido</span>
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}

interface FeedbackResponseModalProps {
  isOpen: boolean;
  broadcast: AppBroadcast | null;
  defaultAuthorName: string;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (payload: { rating: number; authorName: string; message: string }) => void;
}

const RATING_LABELS: Record<number, string> = {
  1: 'Precisa melhorar',
  2: 'Razoável',
  3: 'Bom',
  4: 'Muito bom',
  5: 'Excelente!'
};

export function FeedbackResponseModal({
  isOpen,
  broadcast,
  defaultAuthorName,
  submitting,
  onClose,
  onSubmit
}: FeedbackResponseModalProps) {
  const [rating, setRating] = useState<number>(5);
  const [authorName, setAuthorName] = useState<string>(defaultAuthorName);
  const [message, setMessage] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setRating(5);
      setAuthorName(defaultAuthorName);
      setMessage('');
      setErrorMsg(null);
    }
  }, [isOpen, defaultAuthorName, broadcast?.id]);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = authorName.trim();
    const cleanMessage = message.trim();
    if (!cleanName) {
      setErrorMsg('Informe como deseja ser exibido(a) (ex: seu primeiro nome).');
      return;
    }
    if (cleanMessage.length < 3) {
      setErrorMsg('Escreva pelo menos 3 caracteres no seu comentário.');
      return;
    }
    setErrorMsg(null);
    onSubmit({ rating, authorName: cleanName.slice(0, 80), message: cleanMessage.slice(0, 800) });
  };

  return (
    <AnimatePresence>
      {isOpen && broadcast && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !submitting && onClose()}
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-md"
          />

          <motion.div
            initial={{ scale: 0.95, y: 16 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, y: 16 }}
            className="bg-[#0d1322] border border-amber-500/30 w-full max-w-md rounded-3xl p-6 shadow-2xl relative z-10 space-y-5 text-white"
          >
            <div className="flex items-start justify-between border-b border-white/10 pb-3.5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
                  <MessageSquareHeart className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-black text-base text-white">
                    Enviar Seu Feedback
                  </h3>
                  <p className="text-[11px] text-amber-300 font-semibold truncate max-w-[240px]">
                    {broadcast.title}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-4">
              {/* Rating Stars */}
              <div className="space-y-2 text-center p-3.5 rounded-2xl bg-slate-900/75 border border-white/10">
                <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400 block">
                  Qual nota você dá para o FinançasPro?
                </span>
                <div className="flex items-center justify-center gap-2">
                  {[1, 2, 3, 4, 5].map((starVal) => (
                    <button
                      key={starVal}
                      type="button"
                      onClick={() => setRating(starVal)}
                      className="p-1 transition-transform hover:scale-115 active:scale-95 cursor-pointer"
                    >
                      <Star
                        className={`w-7 h-7 transition-colors ${
                          starVal <= rating
                            ? 'fill-amber-400 text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.4)]'
                            : 'text-slate-600'
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <span className="text-xs font-bold text-amber-300 block">
                  {RATING_LABELS[rating]} ({rating}/5)
                </span>
              </div>

              <div>
                <label className="block text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">
                  Seu nome para exibição
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="Ex: Maria S."
                  className="w-full px-4 py-2.5 rounded-2xl bg-slate-950 border border-white/10 text-xs text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400">
                    Seu comentário / sugestão
                  </label>
                  <span className="text-[10px] font-mono text-slate-500">
                    {message.length}/800
                  </span>
                </div>
                <textarea
                  rows={4}
                  maxLength={800}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Conte o que mais gosta ou como o aplicativo ajuda no seu dia a dia..."
                  className="w-full px-4 py-3 rounded-2xl bg-slate-950 border border-white/10 text-xs text-white leading-relaxed focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none"
                />
              </div>

              {errorMsg && (
                <p className="text-xs font-semibold text-rose-400">{errorMsg}</p>
              )}

              <p className="text-[10.5px] text-slate-400 leading-relaxed">
                Ao enviar, a administração recebe seu feedback na hora. Se aprovado, seu nome e avaliação poderão aparecer em destaque na página inicial.
              </p>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={onClose}
                  className="flex-1 py-3 rounded-2xl border border-white/15 text-slate-300 hover:text-white font-bold text-xs cursor-pointer disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-2 py-3 px-4 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{submitting ? 'Enviando...' : 'Enviar Feedback'}</span>
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
