import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Smartphone, X, Share, PlusSquare, ExternalLink } from 'lucide-react';

interface PWAInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
  isIOS: boolean;
  isInIframe: boolean;
  theme?: 'light' | 'dark' | 'slate';
}

export default function PWAInstallModal({
  isOpen,
  onClose,
  isIOS,
  isInIframe,
  theme = 'dark'
}: PWAInstallModalProps) {
  const isLight = theme === 'light';

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-md"
          />

          <motion.div
            initial={{ scale: 0.95, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, y: 20 }}
            transition={{ type: 'spring', duration: 0.35 }}
            className={`w-full max-w-sm rounded-3xl p-5 sm:p-6 shadow-2xl relative z-10 space-y-4 border ${
              isLight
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
                    {isIOS ? 'Passo rápido no iPhone / iPad' : 'Atalho direto na tela inicial'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className={`p-1.5 rounded-xl cursor-pointer border-none transition-colors ${
                  isLight
                    ? 'bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-900'
                    : 'bg-slate-800/70 hover:bg-slate-700 text-slate-400 hover:text-white'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div
                className={`p-3.5 rounded-2xl border space-y-2.5 text-xs ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/70 border-white/10'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 font-black text-[11px] flex items-center justify-center shrink-0">
                    1
                  </span>
                  <p className="leading-relaxed">
                    Toque no botão{' '}
                    <strong className="inline-flex items-center gap-1 text-indigo-400">
                      <Share className="w-3.5 h-3.5 inline" /> Compartilhar
                    </strong>{' '}
                    na barra do Safari.
                  </p>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 font-black text-[11px] flex items-center justify-center shrink-0">
                    2
                  </span>
                  <p className="leading-relaxed">
                    Role para baixo e toque em{' '}
                    <strong className="inline-flex items-center gap-1 text-emerald-400">
                      <PlusSquare className="w-3.5 h-3.5 inline" /> Adicionar à Tela de Início
                    </strong>
                    .
                  </p>
                </div>
              </div>
            ) : isInIframe ? (
              <div
                className={`p-3.5 rounded-2xl border space-y-3 text-xs ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/70 border-white/10'
                }`}
              >
                <p className={`leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                  Para ativar a instalação direta do app, abra o sistema diretamente no navegador fora desta pré-visualização:
                </p>
                <a
                  href={typeof window !== 'undefined' ? window.location.href : '/'}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={onClose}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 no-underline transition-all"
                >
                  <span>Abrir no Navegador</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            ) : (
              <div
                className={`p-3.5 rounded-2xl border space-y-2.5 text-xs ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/70 border-white/10'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 font-black text-[11px] flex items-center justify-center shrink-0">
                    1
                  </span>
                  <p className="leading-relaxed">
                    Abra o menu do navegador (<strong>⋮</strong>) ou toque no ícone de{' '}
                    <strong>Instalar</strong> na barra de endereço.
                  </p>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 font-black text-[11px] flex items-center justify-center shrink-0">
                    2
                  </span>
                  <p className="leading-relaxed">
                    Selecione <strong className="text-emerald-400">Instalar FinançasPro</strong> ou{' '}
                    <strong>Adicionar à tela inicial</strong>.
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className={`w-full py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer border transition-colors ${
                isLight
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
  );
}
