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
          icon: <MessageSquareHeart className="w-4 h-4 text-amber-500" />,
          cardClass: isLight
            ? 'bg-white border-amber-300/70 text-zinc-900'
            : 'bg-[#111114] border-amber-500/25 text-zinc-100',
          badgeClass: isLight ? 'bg-amber-50 text-amber-800 border-amber-200' : 'bg-amber-500/10 text-amber-400 border-amber-500/20',
          iconBoxClass: isLight ? 'bg-amber-50 border-amber-200' : 'bg-amber-500/10 border-amber-500/20'
        }
      : activeBc.category === 'promotion'
      ? {
          badge: 'Oferta Especial',
          icon: <Flame className="w-4 h-4 text-rose-500" />,
          cardClass: isLight
            ? 'bg-white border-rose-200 text-zinc-900'
            : 'bg-[#111114] border-rose-500/25 text-zinc-100',
          badgeClass: isLight ? 'bg-rose-50 text-rose-800 border-rose-200' : 'bg-rose-500/10 text-rose-400 border-rose-500/20',
          iconBoxClass: isLight ? 'bg-rose-50 border-rose-200' : 'bg-rose-500/10 border-rose-500/20'
        }
      : activeBc.category === 'tip'
      ? {
          badge: 'Dica FinançasPro',
          icon: <Lightbulb className="w-4 h-4 text-emerald-500" />,
          cardClass: isLight
            ? 'bg-white border-zinc-200 text-zinc-900'
            : 'bg-[#111114] border-white/[0.08] text-zinc-100',
          badgeClass: isLight ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
          iconBoxClass: isLight ? 'bg-emerald-50 border-emerald-200' : 'bg-emerald-500/10 border-emerald-500/20'
        }
      : {
          badge: 'Comunicado Oficial',
          icon: <Megaphone className={`w-4 h-4 ${isLight ? 'text-zinc-700' : 'text-zinc-300'}`} />,
          cardClass: isLight
            ? 'bg-white border-zinc-200 text-zinc-900'
            : 'bg-[#111114] border-white/[0.08] text-zinc-100',
          badgeClass: isLight ? 'bg-zinc-100 text-zinc-700 border-zinc-200' : 'bg-white/[0.06] text-zinc-300 border-white/[0.1]',
          iconBoxClass: isLight ? 'bg-zinc-100 border-zinc-200' : 'bg-white/[0.05] border-white/[0.08]'
        };

  return (
    <motion.div
      key={activeBc.id}
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className={`p-4 sm:p-5 rounded-2xl border relative overflow-hidden transition-colors ${meta.cardClass}`}
    >
      <button
        type="button"
        onClick={() => onDismiss(activeBc)}
        className={`absolute top-4 right-4 w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
          isLight ? 'hover:bg-zinc-100 text-zinc-500' : 'hover:bg-white/[0.06] text-zinc-400'
        }`}
        title="Fechar aviso"
      >
        <X className="w-4 h-4" />
      </button>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pr-7">
        <div className="flex items-start gap-3 min-w-0">
          <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${meta.iconBoxClass}`}>
            {meta.icon}
          </div>
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`px-2 py-0.5 rounded-md text-[10px] font-medium border ${meta.badgeClass}`}>
                {meta.badge}
              </span>
              {broadcasts.length > 1 && (
                <span className={`text-[11px] font-medium ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                  +{broadcasts.length - 1} outro{broadcasts.length > 2 ? 's' : ''}
                </span>
              )}
            </div>
            <h4 className="font-display font-semibold text-sm leading-snug">
              {activeBc.title}
            </h4>
            <p className={`text-xs leading-relaxed ${isLight ? 'text-zinc-600' : 'text-zinc-400'}`}>
              {activeBc.message}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {activeBc.requireFeedback ? (
            <button
              type="button"
              onClick={() => onReplyFeedback(activeBc)}
              className={`w-full sm:w-auto px-4 py-2 rounded-xl font-medium text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                isLight ? 'bg-zinc-900 hover:bg-zinc-800 text-white' : 'btn-mono-light bg-zinc-100 hover:bg-white text-zinc-950'
              }`}
            >
              <Star className="w-3.5 h-3.5" />
              <span>Responder Feedback</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onDismiss(activeBc)}
              className={`w-full sm:w-auto px-4 py-2 rounded-xl font-medium text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                isLight ? 'bg-zinc-900 hover:bg-zinc-800 text-white' : 'btn-mono-light bg-zinc-100 hover:bg-white text-zinc-950'
              }`}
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
            className="bg-white dark:bg-[#111114] border border-zinc-200 dark:border-white/[0.1] w-full max-w-md rounded-2xl p-6 shadow-2xl relative z-10 space-y-5 text-zinc-900 dark:text-zinc-100"
          >
            <div className="flex items-start justify-between border-b border-zinc-200 dark:border-white/[0.08] pb-3.5">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-white/[0.05] border border-zinc-200 dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300 flex items-center justify-center shrink-0">
                  <MessageSquareHeart className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display font-semibold text-base text-zinc-900 dark:text-zinc-100">
                    Enviar seu feedback
                  </h3>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-medium truncate max-w-[240px]">
                    {broadcast.title}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="p-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-white/[0.05] dark:hover:bg-white/[0.1] text-zinc-500 dark:text-zinc-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-4">
              {/* Rating Stars */}
              <div className="space-y-2 text-center p-3.5 rounded-xl bg-zinc-50 dark:bg-[#0c0c0f] border border-zinc-200 dark:border-white/[0.07]">
                <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 block">
                  Qual nota você dá para o FinançasPro?
                </span>
                <div className="flex items-center justify-center gap-2">
                  {[1, 2, 3, 4, 5].map((starVal) => (
                    <button
                      key={starVal}
                      type="button"
                      onClick={() => setRating(starVal)}
                      className="p-1 transition-transform hover:scale-110 active:scale-95 cursor-pointer"
                    >
                      <Star
                        className={`w-7 h-7 transition-colors ${
                          starVal <= rating
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-zinc-300 dark:text-zinc-700'
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300 block">
                  {RATING_LABELS[rating]} ({rating}/5)
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Seu nome para exibição
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="Ex: Maria S."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-[#0c0c0f] border border-zinc-200 dark:border-white/[0.09] text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-400"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                    Seu comentário / sugestão
                  </label>
                  <span className="text-[10px] font-mono tabular-nums text-zinc-500">
                    {message.length}/800
                  </span>
                </div>
                <textarea
                  rows={4}
                  maxLength={800}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Conte o que mais gosta ou como o aplicativo ajuda no seu dia a dia..."
                  className="w-full px-3.5 py-3 rounded-xl bg-zinc-50 dark:bg-[#0c0c0f] border border-zinc-200 dark:border-white/[0.09] text-xs text-zinc-900 dark:text-zinc-100 leading-relaxed focus:outline-none focus:border-zinc-400 resize-none"
                />
              </div>

              {errorMsg && (
                <p className="text-xs font-medium text-rose-500">{errorMsg}</p>
              )}

              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
                Ao enviar, a administração recebe seu feedback na hora. Se aprovado, seu nome e avaliação poderão aparecer em destaque na página inicial.
              </p>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={onClose}
                  className="flex-1 py-2.5 rounded-xl border border-zinc-200 dark:border-white/[0.1] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.05] font-medium text-xs cursor-pointer disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-2 py-2.5 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-950 font-medium text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-colors"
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
