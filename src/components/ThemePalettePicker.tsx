import React from 'react';
import { Moon, Sun, Check, Pipette } from 'lucide-react';
import { ACCENT_PRESETS, AccentPresetId } from '../utils/accentTheme';

interface ThemePalettePickerProps {
  theme: 'dark' | 'light';
  accentPreset: AccentPresetId;
  customAccentHex: string;
  onChangeTheme: (theme: 'dark' | 'light') => void;
  onChangeAccent: (preset: AccentPresetId, customHex?: string) => void;
  compact?: boolean;
}

export const ThemePalettePicker: React.FC<ThemePalettePickerProps> = ({
  theme,
  accentPreset,
  customAccentHex,
  onChangeTheme,
  onChangeAccent,
  compact = false,
}) => {
  const isLight = theme === 'light';

  return (
    <div className={compact ? 'space-y-2.5' : 'space-y-3'}>
      {/* Dark / Light Mode Switch */}
      <div
        className={`flex p-1 rounded-xl border ${
          isLight
            ? 'bg-zinc-100 border-zinc-200'
            : 'bg-white/[0.04] border-white/[0.08]'
        }`}
      >
        <button
          type="button"
          onClick={() => onChangeTheme('light')}
          className={`flex-1 py-1.5 px-2.5 rounded-lg text-[11.5px] font-medium flex items-center justify-center gap-1.5 transition-all cursor-pointer border-none ${
            isLight
              ? 'bg-[var(--accent)] text-[var(--accent-fg)] shadow-xs'
              : 'text-zinc-400 hover:text-zinc-100 bg-transparent'
          }`}
        >
          <Sun className="w-3.5 h-3.5 shrink-0" />
          <span>Claro</span>
        </button>
        <button
          type="button"
          onClick={() => onChangeTheme('dark')}
          className={`flex-1 py-1.5 px-2.5 rounded-lg text-[11.5px] font-medium flex items-center justify-center gap-1.5 transition-all cursor-pointer border-none ${
            !isLight
              ? 'bg-[var(--accent)] text-[var(--accent-fg)] shadow-xs'
              : 'text-zinc-600 hover:text-zinc-950 bg-transparent'
          }`}
        >
          <Moon className="w-3.5 h-3.5 shrink-0" />
          <span>Escuro</span>
        </button>
      </div>

      {/* Accent Color Palette Swatches + Custom Color Picker */}
      <div className="space-y-1.5">
        {!compact && (
          <div className="flex items-center justify-between">
            <span
              className={`text-[11px] font-medium ${
                isLight ? 'text-zinc-600' : 'text-zinc-400'
              }`}
            >
              Cor do tema
            </span>
            <span
              className={`text-[10.5px] font-medium capitalize ${
                isLight ? 'text-zinc-500' : 'text-zinc-400'
              }`}
            >
              {accentPreset === 'custom'
                ? customAccentHex.toUpperCase()
                : ACCENT_PRESETS.find((p) => p.id === accentPreset)?.label || 'Grafite'}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between gap-1.5 flex-wrap">
          {ACCENT_PRESETS.map((preset) => {
            const isActive = accentPreset === preset.id;
            const displaySwatch =
              preset.id === 'graphite'
                ? isLight
                  ? '#18181b'
                  : '#f4f4f5'
                : isLight
                ? preset.lightAccent
                : preset.darkAccent;
            const checkColor =
              preset.id === 'graphite' && !isLight ? '#09090b' : '#ffffff';

            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onChangeAccent(preset.id)}
                title={preset.label}
                aria-label={`Tema ${preset.label}`}
                className={`relative w-6 h-6 sm:w-6.5 sm:h-6.5 rounded-full flex items-center justify-center transition-transform cursor-pointer border ${
                  isActive
                    ? isLight
                      ? 'scale-110 ring-2 ring-offset-2 ring-zinc-900/25 border-black/10 ring-offset-white'
                      : 'scale-110 ring-2 ring-offset-2 ring-white/40 border-white/25 ring-offset-[#111114]'
                    : isLight
                    ? 'border-black/15 hover:scale-105'
                    : 'border-white/20 hover:scale-105'
                }`}
                style={{ backgroundColor: displaySwatch }}
              >
                {isActive && (
                  <Check
                    className="w-3 h-3 stroke-[3]"
                    style={{ color: checkColor }}
                  />
                )}
              </button>
            );
          })}

          {/* Custom Color Wheel Picker */}
          <label
            title="Escolher qualquer cor na paleta"
            aria-label="Cor personalizada"
            className={`relative w-6 h-6 sm:w-6.5 sm:h-6.5 rounded-full flex items-center justify-center cursor-pointer transition-transform border overflow-hidden ${
              accentPreset === 'custom'
                ? isLight
                  ? 'scale-110 ring-2 ring-offset-2 ring-zinc-900/25 border-black/15 ring-offset-white'
                  : 'scale-110 ring-2 ring-offset-2 ring-white/40 border-white/30 ring-offset-[#111114]'
                : isLight
                ? 'border-zinc-300 bg-zinc-100 hover:scale-105 text-zinc-600'
                : 'border-white/20 bg-white/[0.08] hover:scale-105 text-zinc-200'
            }`}
            style={
              accentPreset === 'custom'
                ? { backgroundColor: customAccentHex }
                : undefined
            }
          >
            <Pipette
              className={`w-3 h-3 pointer-events-none ${
                accentPreset === 'custom' ? 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]' : ''
              }`}
            />
            <input
              type="color"
              value={customAccentHex}
              onChange={(e) => onChangeAccent('custom', e.target.value)}
              className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
            />
          </label>
        </div>
      </div>
    </div>
  );
};
