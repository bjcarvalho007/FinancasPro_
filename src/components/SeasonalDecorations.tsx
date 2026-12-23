import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import { SeasonKind, SeasonalConfig } from '../utils/seasonalTheme';

interface LightsGarlandProps {
  season: SeasonKind;
  className?: string;
}

/**
 * Delicate twinkling string of holiday lights along the very top edge.
 * Strictly pointer-events-none so it never blocks headers, buttons, or inputs.
 */
export function SeasonalLightsGarland({ season, className = '' }: LightsGarlandProps) {
  const bulbs = useMemo(() => {
    const christmasColors = ['#ef4444', '#fbbf24', '#10b981', '#fef3c7'];
    const newYearColors = ['#fbbf24', '#fef3c7', '#e2e8f0', '#f59e0b'];
    const palette = season === 'christmas' ? christmasColors : newYearColors;

    return Array.from({ length: 18 }).map((_, i) => {
      const xPct = (i / 17) * 100;
      // Gentle catenary sag repeating every 6 bulbs
      const seg = (i % 6) / 6;
      const sag = Math.sin(seg * Math.PI) * 10;
      return {
        id: i,
        xPct,
        y: 3 + sag,
        color: palette[i % palette.length],
        delay: (i * 0.23) % 2.4,
        duration: 1.8 + (i % 4) * 0.45
      };
    });
  }, [season]);

  const wireColor = season === 'christmas' ? 'rgba(16,185,129,0.28)' : 'rgba(251,191,36,0.3)';

  return (
    <div
      aria-hidden="true"
      className={`fixed top-0 inset-x-0 h-8 pointer-events-none overflow-hidden select-none z-40 ${className}`}
    >
      <svg
        className="w-full h-6"
        viewBox="0 0 1200 24"
        preserveAspectRatio="none"
        fill="none"
      >
        <path
          d="M0 3 Q200 22 400 3 T800 3 T1200 3"
          stroke={wireColor}
          strokeWidth="1.2"
        />
      </svg>

      {bulbs.map((b) => (
        <motion.span
          key={b.id}
          animate={{ opacity: [0.35, 1, 0.35], scale: [0.85, 1.15, 0.85] }}
          transition={{
            duration: b.duration,
            delay: b.delay,
            repeat: Infinity,
            ease: 'easeInOut'
          }}
          style={{
            left: `${b.xPct}%`,
            top: `${b.y}px`,
            backgroundColor: b.color,
            boxShadow: `0 0 8px 1px ${b.color}`
          }}
          className="absolute -translate-x-1/2 w-[5px] h-[5px] sm:w-[6px] sm:h-[6px] rounded-full"
        />
      ))}
    </div>
  );
}

interface BackdropProps {
  season: SeasonKind;
  intensity?: 'subtle' | 'festive';
}

/**
 * Full-viewport ambient seasonal animation (snowflakes for Christmas,
 * geometric golden fireworks & rising champagne sparks for New Year).
 * Uses only GPU-composited transform & opacity animations.
 */
export function SeasonalBackdrop({ season, intensity = 'subtle' }: BackdropProps) {
  const isFestive = intensity === 'festive';

  const snowflakes = useMemo(() => {
    const count = isFestive ? 26 : 16;
    return Array.from({ length: count }).map((_, i) => {
      const size = isFestive ? 6 + (i % 4) * 3 : 5 + (i % 3) * 3;
      const drift = (i % 2 === 0 ? 1 : -1) * (14 + (i % 4) * 8);
      return {
        id: i,
        left: ((i * 37) % 98) + 1,
        size,
        drift,
        duration: 9 + (i % 6) * 2.2,
        delay: -((i * 1.9) % 14),
        opacity: isFestive ? 0.35 + (i % 4) * 0.12 : 0.18 + (i % 3) * 0.08,
        isDot: i % 3 === 0
      };
    });
  }, [isFestive]);

  const sparks = useMemo(() => {
    const count = isFestive ? 22 : 14;
    return Array.from({ length: count }).map((_, i) => ({
      id: i,
      left: ((i * 43) % 96) + 2,
      size: 2.5 + (i % 3) * 1.6,
      duration: 6 + (i % 5) * 1.5,
      delay: -((i * 1.4) % 9),
      color: i % 3 === 0 ? '#fef3c7' : i % 2 === 0 ? '#fbbf24' : '#34d399'
    }));
  }, [isFestive]);

  const fireworks = useMemo(() => {
    const base = [
      { id: 'fw-1', left: '14%', top: '18%', color: '#fbbf24', size: isFestive ? 110 : 88, delay: 0.2 },
      { id: 'fw-2', left: '84%', top: '16%', color: '#fde68a', size: isFestive ? 120 : 92, delay: 1.9 },
      { id: 'fw-3', left: '72%', top: '34%', color: '#34d399', size: isFestive ? 90 : 72, delay: 3.4 }
    ];
    if (isFestive) {
      base.push({ id: 'fw-4', left: '26%', top: '38%', color: '#f59e0b', size: 84, delay: 2.7 });
    }
    return base;
  }, [isFestive]);

  if (season === 'christmas') {
    return (
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none overflow-hidden select-none z-10"
      >
        {/* Warm festive ambient glows */}
        <div
          className={`absolute -top-24 -left-16 w-72 h-72 rounded-full blur-[110px] ${
            isFestive ? 'bg-red-500/20' : 'bg-red-500/10'
          }`}
        />
        <div
          className={`absolute -top-20 -right-16 w-72 h-72 rounded-full blur-[110px] ${
            isFestive ? 'bg-amber-400/18' : 'bg-amber-400/8'
          }`}
        />
        <div
          className={`absolute -bottom-28 left-1/3 w-80 h-80 rounded-full blur-[120px] ${
            isFestive ? 'bg-emerald-500/20' : 'bg-emerald-500/10'
          }`}
        />

        {/* Falling snowflakes */}
        {snowflakes.map((flake) => (
          <motion.div
            key={flake.id}
            initial={{ y: '-8vh', x: 0, rotate: 0, opacity: 0 }}
            animate={{
              y: ['-8vh', '108vh'],
              x: [0, flake.drift, -flake.drift * 0.5, flake.drift * 0.4],
              rotate: [0, 180, 360],
              opacity: [0, flake.opacity, flake.opacity, 0]
            }}
            transition={{
              duration: flake.duration,
              delay: flake.delay,
              repeat: Infinity,
              ease: 'linear'
            }}
            style={{
              left: `${flake.left}%`,
              width: `${flake.size}px`,
              height: `${flake.size}px`
            }}
            className="absolute top-0"
          >
            {flake.isDot ? (
              <span className="block w-full h-full rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.65)]" />
            ) : (
              <svg viewBox="0 0 24 24" className="w-full h-full text-slate-100 drop-shadow-[0_0_4px_rgba(255,255,255,0.4)]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9L4.9 19.1" />
                <path d="M12 5l2-2M12 5l-2-2M12 19l2 2M12 19l-2 2M5 12l-2 2M5 12l-2-2M19 12l2 2M19 12l2-2" />
              </svg>
            )}
          </motion.div>
        ))}
      </div>
    );
  }

  // New Year: fireworks bursts + rising golden champagne sparks
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none overflow-hidden select-none z-10"
    >
      <div
        className={`absolute -top-24 left-1/4 w-80 h-80 rounded-full blur-[120px] ${
          isFestive ? 'bg-amber-400/20' : 'bg-amber-400/10'
        }`}
      />
      <div
        className={`absolute -top-20 right-1/4 w-72 h-72 rounded-full blur-[120px] ${
          isFestive ? 'bg-yellow-200/14' : 'bg-yellow-200/7'
        }`}
      />

      {/* Geometric Firework Bursts */}
      {fireworks.map((fw) => (
        <div
          key={fw.id}
          style={{ left: fw.left, top: fw.top, width: fw.size, height: fw.size }}
          className="absolute -translate-x-1/2 -translate-y-1/2"
        >
          {Array.from({ length: 12 }).map((_, rayIdx) => {
            const angle = (rayIdx * 30 * Math.PI) / 180;
            const radius = fw.size * 0.45;
            const tx = Math.cos(angle) * radius;
            const ty = Math.sin(angle) * radius;
            return (
              <motion.span
                key={rayIdx}
                initial={{ x: 0, y: 0, opacity: 0, scale: 0.4 }}
                animate={{
                  x: [0, tx],
                  y: [0, ty],
                  opacity: [0, isFestive ? 0.9 : 0.55, 0],
                  scale: [0.4, 1.1, 0.2]
                }}
                transition={{
                  duration: 2.1,
                  delay: fw.delay,
                  repeat: Infinity,
                  repeatDelay: 2.6,
                  ease: [0.16, 1, 0.3, 1]
                }}
                style={{
                  backgroundColor: fw.color,
                  boxShadow: `0 0 8px ${fw.color}`
                }}
                className="absolute left-1/2 top-1/2 w-[3.5px] h-[3.5px] rounded-full -ml-[1.75px] -mt-[1.75px]"
              />
            );
          })}
          <motion.span
            initial={{ opacity: 0, scale: 0.2 }}
            animate={{ opacity: [0, isFestive ? 0.45 : 0.25, 0], scale: [0.2, 1.3, 1.6] }}
            transition={{
              duration: 1.6,
              delay: fw.delay,
              repeat: Infinity,
              repeatDelay: 3.1,
              ease: 'easeOut'
            }}
            style={{ borderColor: fw.color }}
            className="absolute inset-4 rounded-full border"
          />
        </div>
      ))}

      {/* Gently rising champagne sparks */}
      {sparks.map((s) => (
        <motion.span
          key={s.id}
          initial={{ y: '104vh', opacity: 0, scale: 0.6 }}
          animate={{
            y: ['104vh', '-6vh'],
            opacity: [0, isFestive ? 0.8 : 0.45, isFestive ? 0.5 : 0.25, 0],
            scale: [0.6, 1.15, 0.7]
          }}
          transition={{
            duration: s.duration,
            delay: s.delay,
            repeat: Infinity,
            ease: 'easeOut'
          }}
          style={{
            left: `${s.left}%`,
            width: `${s.size}px`,
            height: `${s.size}px`,
            backgroundColor: s.color,
            boxShadow: `0 0 6px ${s.color}`
          }}
          className="absolute top-0 rounded-full"
        />
      ))}
    </div>
  );
}

interface LogoAccentProps {
  season: SeasonKind;
  size?: 'sm' | 'lg';
}

/**
 * Charming miniature Santa hat (Christmas) or golden twinkling star (New Year)
 * perched on the corner of the FinançasPro logo.
 */
export function SeasonalLogoAccent({ season, size = 'sm' }: LogoAccentProps) {
  const isLg = size === 'lg';

  if (season === 'christmas') {
    return (
      <motion.span
        aria-hidden="true"
        animate={{ rotate: [-14, -9, -14] }}
        transition={{ duration: 3.8, repeat: Infinity, ease: 'easeInOut' }}
        className={`pointer-events-none select-none absolute z-20 origin-bottom ${
          isLg ? '-top-5 -left-4 w-12 h-11 sm:w-14 sm:h-12 sm:-top-6 sm:-left-5' : '-top-2.5 -left-2 w-6 h-5.5'
        }`}
      >
        <svg viewBox="0 0 64 56" className="w-full h-full drop-shadow-[0_3px_6px_rgba(0,0,0,0.45)]">
          {/* Red hat cone */}
          <path
            d="M8 44 C10 18, 28 6, 48 12 C56 14, 58 20, 56 26 C50 22, 42 20, 38 22 C44 28, 48 36, 48 44 Z"
            fill="#dc2626"
          />
          <path
            d="M14 40 C16 20, 30 10, 46 14 C36 16, 26 26, 24 40 Z"
            fill="#ef4444"
            opacity="0.7"
          />
          {/* White fur trim */}
          <rect x="4" y="39" width="48" height="11" rx="5.5" fill="#f8fafc" />
          {/* Pom-pom */}
          <circle cx="56" cy="25" r="6" fill="#f8fafc" />
        </svg>
      </motion.span>
    );
  }

  return (
    <motion.span
      aria-hidden="true"
      animate={{ rotate: [0, 12, 0], scale: [0.92, 1.12, 0.92] }}
      transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
      className={`pointer-events-none select-none absolute z-20 ${
        isLg ? '-top-4 -right-3.5 w-9 h-9 sm:w-10 sm:h-10' : '-top-2 -right-2 w-4.5 h-4.5'
      }`}
    >
      <svg viewBox="0 0 32 32" className="w-full h-full drop-shadow-[0_0_8px_rgba(251,191,36,0.75)]">
        <path
          d="M16 2 L19.2 12.8 L30 16 L19.2 19.2 L16 30 L12.8 19.2 L2 16 L12.8 12.8 Z"
          fill="#fbbf24"
        />
        <path
          d="M16 7 L17.6 14.4 L25 16 L17.6 17.6 L16 25 L14.4 17.6 L7 16 L14.4 14.4 Z"
          fill="#fef9c3"
        />
      </svg>
    </motion.span>
  );
}

interface BannerProps {
  config: SeasonalConfig;
  compact?: boolean;
}

/**
 * Animated festive greeting banner shown cleanly on Login / "O que é o sistema"
 * and in a compact form on the entry splash screen.
 */
export function SeasonalBanner({ config, compact = false }: BannerProps) {
  const isChristmas = config.kind === 'christmas';

  const containerStyle = isChristmas
    ? 'bg-gradient-to-r from-red-950/70 via-[#0d1f1b]/85 to-emerald-950/70 border-amber-400/25 shadow-[0_8px_28px_rgba(0,0,0,0.35)]'
    : 'bg-gradient-to-r from-slate-900/90 via-amber-950/45 to-slate-900/90 border-amber-400/35 shadow-[0_8px_28px_rgba(245,158,11,0.12)]';

  const titleColor = isChristmas ? 'text-amber-300' : 'text-amber-200';
  const subColor = 'text-slate-200/90';

  if (compact) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className={`relative overflow-hidden inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border backdrop-blur-md ${containerStyle}`}
      >
        <motion.div
          initial={{ x: '-140%' }}
          animate={{ x: '260%' }}
          transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 2.8, ease: 'easeInOut' }}
          className="absolute inset-y-0 w-12 bg-gradient-to-r from-transparent via-amber-200/25 to-transparent -skew-x-12 pointer-events-none"
        />
        <FestiveVectorIcon kind={config.kind} className="w-4 h-4 shrink-0 relative z-10" />
        <span className={`text-[11px] font-bold tracking-wide relative z-10 whitespace-nowrap ${titleColor}`}>
          {config.headline}
        </span>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: -10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className={`relative overflow-hidden w-full max-w-6xl rounded-2xl border px-4 py-2.5 sm:px-5 sm:py-3 mb-2 sm:mb-3 backdrop-blur-xl flex items-center justify-center sm:justify-between gap-3 shrink-0 z-20 ${containerStyle}`}
    >
      {/* Subtle luminous shimmer sweep */}
      <motion.div
        initial={{ x: '-140%' }}
        animate={{ x: '260%' }}
        transition={{ duration: 2.8, repeat: Infinity, repeatDelay: 3.6, ease: 'easeInOut' }}
        className="absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-amber-200/18 to-transparent -skew-x-12 pointer-events-none"
      />

      <div className="flex items-center gap-3 min-w-0 relative z-10">
        <div
          className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shrink-0 border ${
            isChristmas
              ? 'bg-red-500/15 border-amber-400/25'
              : 'bg-amber-400/15 border-amber-300/30'
          }`}
        >
          <FestiveVectorIcon kind={config.kind} className="w-5 h-5" />
        </div>

        <div className="min-w-0 text-left">
          <p className={`font-display font-extrabold text-xs sm:text-sm tracking-tight leading-snug ${titleColor}`}>
            {config.headline}
          </p>
          <p className={`text-[10.5px] sm:text-xs font-normal leading-snug text-balance ${subColor}`}>
            {config.subtitle}
          </p>
        </div>
      </div>

      <span className="hidden sm:inline-flex items-center gap-1.5 text-[10.5px] font-semibold text-amber-200/85 whitespace-nowrap shrink-0 relative z-10">
        <motion.span
          animate={{ opacity: [0.45, 1, 0.45], scale: [0.9, 1.15, 0.9] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
          className="text-amber-300"
        >
          ✦
        </motion.span>
        <span>{config.splashTag}</span>
      </span>
    </motion.div>
  );
}

function FestiveVectorIcon({ kind, className = 'w-5 h-5' }: { kind: SeasonKind; className?: string }) {
  if (kind === 'christmas') {
    return (
      <motion.svg
        viewBox="0 0 32 32"
        className={className}
        animate={{ rotate: [-5, 5, -5] }}
        transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
      >
        {/* Minimalist golden-topped Christmas tree */}
        <path d="M16 2 L17.3 5.2 L20.5 5.5 L18 7.5 L18.8 10.6 L16 8.9 L13.2 10.6 L14 7.5 L11.5 5.5 L14.7 5.2 Z" fill="#fbbf24" />
        <path d="M16 8 L23 16 H9 Z" fill="#10b981" />
        <path d="M16 13 L25.5 23 H6.5 Z" fill="#059669" />
        <path d="M16 18 L27 27 H5 Z" fill="#047857" />
        <circle cx="14" cy="18" r="1.4" fill="#ef4444" />
        <circle cx="19" cy="21" r="1.4" fill="#fbbf24" />
        <circle cx="11.5" cy="24.5" r="1.4" fill="#fef3c7" />
        <circle cx="20.5" cy="25" r="1.3" fill="#ef4444" />
        <rect x="14" y="27" width="4" height="3.5" rx="0.8" fill="#78350f" />
      </motion.svg>
    );
  }

  return (
    <motion.svg
      viewBox="0 0 32 32"
      className={className}
      animate={{ scale: [0.94, 1.08, 0.94], rotate: [0, 8, 0] }}
      transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
    >
      <path
        d="M16 2 L19 12.2 L29 15 L19 17.8 L16 28 L13 17.8 L3 15 L13 12.2 Z"
        fill="#fbbf24"
      />
      <path
        d="M25 3 L26.1 6.4 L29.5 7.5 L26.1 8.6 L25 12 L23.9 8.6 L20.5 7.5 L23.9 6.4 Z"
        fill="#fef3c7"
      />
      <circle cx="7" cy="24" r="1.6" fill="#fef3c7" />
      <circle cx="26" cy="24.5" r="1.4" fill="#34d399" />
    </motion.svg>
  );
}
