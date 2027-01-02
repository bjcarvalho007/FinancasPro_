import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'motion/react';
import { TrendingUp, Lock } from 'lucide-react';
import { getActiveSeasonalConfig } from '../utils/seasonalTheme';
import {
  SeasonalBackdrop,
  SeasonalLightsGarland,
  SeasonalLogoAccent,
  SeasonalBanner
} from './SeasonalDecorations';

interface SplashLoaderProps {
  isLoggedIn?: boolean;
  userName?: string;
}

export default function SplashLoader({ isLoggedIn = false, userName }: SplashLoaderProps) {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [statusText, setStatusText] = useState('Carregando ambiente...');
  const seasonalConfig = useMemo(() => getActiveSeasonalConfig(), []);
  const isChristmas = seasonalConfig?.kind === 'christmas';
  const isNewYear = seasonalConfig?.kind === 'new_year';

  useEffect(() => {
    const t1 = setTimeout(() => {
      setStatusText('Sincronizando registros...');
    }, 800);
    const t2 = setTimeout(() => {
      setStatusText('Pronto.');
    }, 1800);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  const greetingInfo = useMemo(() => {
    const hour = new Date().getHours();
    let salutation = 'Boa noite';
    if (hour >= 5 && hour < 12) salutation = 'Bom dia';
    else if (hour >= 12 && hour < 18) salutation = 'Boa tarde';

    const cleanUserName = isLoggedIn && typeof userName === 'string' ? userName.trim() : '';
    return { salutation, displayUserName: cleanUserName };
  }, [isLoggedIn, userName]);

  return (
    <div className="fixed inset-0 z-50 min-h-screen bg-[#09090b] flex flex-col items-center justify-center relative overflow-hidden select-none font-sans">
      {/* Subtle architectural hairline grid */}
      <div className="absolute inset-0 bg-architectural-grid opacity-60 pointer-events-none" />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, transparent 0%, rgba(9, 9, 11, 0.85) 65%, #09090b 100%)'
        }}
      />

      {/* Automatic Festive Decorations (auto-hidden outside Christmas & New Year) */}
      {seasonalConfig && (
        <>
          <SeasonalLightsGarland season={seasonalConfig.kind} className="z-50" />
          <SeasonalBackdrop season={seasonalConfig.kind} intensity="festive" />
        </>
      )}

      {/* Center Container */}
      <div className="relative flex flex-col items-center z-10 px-6 max-w-sm w-full">
        {/* Clean Logo Tile */}
        <div className="relative mb-6">
          {seasonalConfig && (
            <SeasonalLogoAccent season={seasonalConfig.kind} size="lg" />
          )}
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className={`w-20 h-20 rounded-2xl bg-[#111114] border flex items-center justify-center relative overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_20px_40px_-15px_rgba(0,0,0,0.8)] ${
              isChristmas
                ? 'border-amber-400/40'
                : isNewYear
                ? 'border-amber-300/45'
                : 'border-white/[0.1]'
            }`}
          >
            {!imageError ? (
              <img
                src="/app_icon.png"
                alt="FinançasPro"
                onLoad={() => setImageLoaded(true)}
                onError={() => setImageError(true)}
                className={`w-13 h-13 rounded-xl object-cover transition-opacity duration-300 ${
                  imageLoaded ? 'opacity-100' : 'opacity-0'
                }`}
              />
            ) : null}

            {(!imageLoaded || imageError) && (
              <TrendingUp className="w-9 h-9 text-zinc-100" strokeWidth={1.75} />
            )}
          </motion.div>
        </div>

        {/* Minimalist Copy */}
        <motion.div
          key={isLoggedIn ? 'authenticated-intro' : 'guest-intro'}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          className="text-center flex flex-col items-center"
        >
          {isLoggedIn ? (
            <>
              <p className="text-[12px] font-medium text-zinc-400 tracking-wide mb-1">
                {greetingInfo.salutation}
              </p>
              <h2 className="text-xl font-semibold text-zinc-100 tracking-tight leading-snug">
                {greetingInfo.displayUserName
                  ? `Olá, ${greetingInfo.displayUserName}`
                  : 'Bem-vindo de volta'}
              </h2>
            </>
          ) : (
            <>
              <h2 className="text-xl font-semibold text-zinc-100 tracking-tight leading-snug">
                FinançasPro
              </h2>
              <p className="text-[13px] text-zinc-400 font-normal mt-1">
                Controle financeiro pessoal e profissional
              </p>
            </>
          )}

          {seasonalConfig && (
            <div className="mt-4">
              <SeasonalBanner config={seasonalConfig} compact />
            </div>
          )}

          {seasonalConfig && (
            <p className="text-[11.5px] text-zinc-400 font-normal mt-2 max-w-[260px] leading-relaxed text-balance">
              {seasonalConfig.subtitle}
            </p>
          )}
        </motion.div>

        {/* Hairline Progress Rail */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.35, delay: 0.2 }}
          className="w-full mt-8 flex flex-col items-center"
        >
          <div className="w-44 h-[2px] bg-white/[0.08] rounded-full overflow-hidden">
            <motion.div
              initial={{ width: '10%' }}
              animate={{ width: ['10%', '48%', '82%', '100%'] }}
              transition={{ duration: 2.1, ease: [0.16, 1, 0.3, 1] }}
              className={`h-full rounded-full ${
                isChristmas
                  ? 'bg-gradient-to-r from-red-400 via-amber-300 to-emerald-400'
                  : isNewYear
                  ? 'bg-gradient-to-r from-amber-300 to-zinc-100'
                  : 'bg-zinc-100'
              }`}
            />
          </div>

          <div className="flex items-center gap-1.5 mt-3 text-[11.5px] text-zinc-500 font-normal min-h-[16px]">
            <Lock className="w-3 h-3 text-zinc-500 shrink-0" />
            <motion.span
              key={statusText}
              initial={{ opacity: 0, y: 2 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
            >
              {statusText}
            </motion.span>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
