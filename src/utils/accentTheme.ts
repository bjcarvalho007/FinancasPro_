export type AccentPresetId = 'graphite' | 'emerald' | 'blue' | 'teal' | 'amber' | 'rose' | 'custom';

export interface AccentPreset {
  id: Exclude<AccentPresetId, 'custom'>;
  label: string;
  swatch: string;
  darkAccent: string;
  darkHover: string;
  darkFg: string;
  darkText: string;
  lightAccent: string;
  lightHover: string;
  lightFg: string;
  lightText: string;
}

export const ACCENT_STORAGE_KEY = 'financaspro_accent_preset';
export const ACCENT_CUSTOM_STORAGE_KEY = 'financaspro_accent_custom_hex';

export const ACCENT_PRESETS: AccentPreset[] = [
  {
    id: 'graphite',
    label: 'Grafite',
    swatch: '#18181b',
    darkAccent: '#f4f4f5',
    darkHover: '#ffffff',
    darkFg: '#09090b',
    darkText: '#f4f4f5',
    lightAccent: '#18181b',
    lightHover: '#27272a',
    lightFg: '#ffffff',
    lightText: '#18181b',
  },
  {
    id: 'emerald',
    label: 'Esmeralda',
    swatch: '#059669',
    darkAccent: '#10b981',
    darkHover: '#34d399',
    darkFg: '#052e16',
    darkText: '#34d399',
    lightAccent: '#059669',
    lightHover: '#047857',
    lightFg: '#ffffff',
    lightText: '#047857',
  },
  {
    id: 'blue',
    label: 'Safira',
    swatch: '#2563eb',
    darkAccent: '#3b82f6',
    darkHover: '#60a5fa',
    darkFg: '#0b1220',
    darkText: '#60a5fa',
    lightAccent: '#2563eb',
    lightHover: '#1d4ed8',
    lightFg: '#ffffff',
    lightText: '#1d4ed8',
  },
  {
    id: 'teal',
    label: 'Petróleo',
    swatch: '#0f766e',
    darkAccent: '#14b8a6',
    darkHover: '#2dd4bf',
    darkFg: '#042f2e',
    darkText: '#2dd4bf',
    lightAccent: '#0f766e',
    lightHover: '#115e59',
    lightFg: '#ffffff',
    lightText: '#0f766e',
  },
  {
    id: 'amber',
    label: 'Âmbar',
    swatch: '#b45309',
    darkAccent: '#f59e0b',
    darkHover: '#fbbf24',
    darkFg: '#1c1917',
    darkText: '#fbbf24',
    lightAccent: '#b45309',
    lightHover: '#92400e',
    lightFg: '#ffffff',
    lightText: '#92400e',
  },
  {
    id: 'rose',
    label: 'Vinho',
    swatch: '#be123c',
    darkAccent: '#f43f5e',
    darkHover: '#fb7185',
    darkFg: '#2a0610',
    darkText: '#fb7185',
    lightAccent: '#be123c',
    lightHover: '#9f1239',
    lightFg: '#ffffff',
    lightText: '#be123c',
  },
];

function clamp(n: number, min = 0, max = 255): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

function normalizeHex(hex: string): string {
  const clean = hex.trim().replace('#', '');
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `#${clean.toLowerCase()}`;
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return `#${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`.toLowerCase();
  }
  return '#059669';
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const n = normalizeHex(hex).slice(1);
  return {
    r: parseInt(n.slice(0, 2), 16),
    g: parseInt(n.slice(2, 4), 16),
    b: parseInt(n.slice(4, 6), 16),
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

function mixHex(hexA: string, hexB: string, ratio: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const t = Math.max(0, Math.min(1, ratio));
  return rgbToHex(
    a.r + (b.r - a.r) * t,
    a.g + (b.g - a.g) * t,
    a.b + (b.b - a.b) * t
  );
}

function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export interface ComputedAccentVars {
  '--accent': string;
  '--accent-hover': string;
  '--accent-fg': string;
  '--accent-text': string;
  '--accent-soft': string;
  '--accent-border': string;
  '--accent-canvas-tint': string;
  '--accent-surface-tint': string;
  '--accent-ring': string;
}

export function computeAccentVars(
  presetId: AccentPresetId,
  customHex: string,
  theme: 'dark' | 'light'
): ComputedAccentVars {
  const isLight = theme === 'light';

  if (presetId === 'custom') {
    const base = normalizeHex(customHex);
    const lum = relativeLuminance(base);

    // Ensure readable button foreground
    const accent = isLight
      ? lum > 0.55
        ? mixHex(base, '#09090b', 0.42)
        : base
      : lum < 0.12
      ? mixHex(base, '#ffffff', 0.35)
      : base;

    const accentLum = relativeLuminance(accent);
    const fg = accentLum > 0.42 ? '#09090b' : '#ffffff';
    const hover = isLight ? mixHex(accent, '#09090b', 0.14) : mixHex(accent, '#ffffff', 0.14);
    const text = isLight
      ? lum > 0.36
        ? mixHex(base, '#09090b', 0.48)
        : base
      : lum < 0.22
      ? mixHex(base, '#ffffff', 0.52)
      : mixHex(base, '#ffffff', 0.18);

    const { r, g, b } = hexToRgb(accent);
    return {
      '--accent': accent,
      '--accent-hover': hover,
      '--accent-fg': fg,
      '--accent-text': text,
      '--accent-soft': `rgba(${r}, ${g}, ${b}, ${isLight ? 0.1 : 0.14})`,
      '--accent-border': `rgba(${r}, ${g}, ${b}, ${isLight ? 0.28 : 0.3})`,
      '--accent-canvas-tint': `rgba(${r}, ${g}, ${b}, ${isLight ? 0.035 : 0.045})`,
      '--accent-surface-tint': `rgba(${r}, ${g}, ${b}, ${isLight ? 0.025 : 0.03})`,
      '--accent-ring': `rgba(${r}, ${g}, ${b}, 0.35)`,
    };
  }

  const preset = ACCENT_PRESETS.find((p) => p.id === presetId) || ACCENT_PRESETS[0];
  const accent = isLight ? preset.lightAccent : preset.darkAccent;
  const hover = isLight ? preset.lightHover : preset.darkHover;
  const fg = isLight ? preset.lightFg : preset.darkFg;
  const text = isLight ? preset.lightText : preset.darkText;
  const { r, g, b } = hexToRgb(accent);
  const isGraphite = preset.id === 'graphite';

  return {
    '--accent': accent,
    '--accent-hover': hover,
    '--accent-fg': fg,
    '--accent-text': text,
    '--accent-soft': isGraphite
      ? isLight
        ? 'rgba(24, 24, 27, 0.08)'
        : 'rgba(255, 255, 255, 0.09)'
      : `rgba(${r}, ${g}, ${b}, ${isLight ? 0.1 : 0.14})`,
    '--accent-border': isGraphite
      ? isLight
        ? 'rgba(24, 24, 27, 0.2)'
        : 'rgba(255, 255, 255, 0.18)'
      : `rgba(${r}, ${g}, ${b}, ${isLight ? 0.28 : 0.3})`,
    '--accent-canvas-tint': isGraphite
      ? 'transparent'
      : `rgba(${r}, ${g}, ${b}, ${isLight ? 0.035 : 0.045})`,
    '--accent-surface-tint': isGraphite
      ? 'transparent'
      : `rgba(${r}, ${g}, ${b}, ${isLight ? 0.02 : 0.03})`,
    '--accent-ring': isGraphite
      ? isLight
        ? 'rgba(24, 24, 27, 0.25)'
        : 'rgba(255, 255, 255, 0.25)'
      : `rgba(${r}, ${g}, ${b}, 0.35)`,
  };
}

export function applyAccentVarsToDocument(
  presetId: AccentPresetId,
  customHex: string,
  theme: 'dark' | 'light'
): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-accent', presetId);
  root.setAttribute('data-theme', theme);
  root.classList.toggle('theme-light', theme === 'light');
  root.classList.toggle('theme-dark', theme === 'dark');

  const vars = computeAccentVars(presetId, customHex, theme);
  Object.entries(vars).forEach(([key, value]) => {
    root.style.setProperty(key, value);
  });
}

export function readStoredAccentPreset(): AccentPresetId {
  try {
    const raw = localStorage.getItem(ACCENT_STORAGE_KEY);
    if (
      raw === 'graphite' ||
      raw === 'emerald' ||
      raw === 'blue' ||
      raw === 'teal' ||
      raw === 'amber' ||
      raw === 'rose' ||
      raw === 'custom'
    ) {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return 'graphite';
}

export function readStoredCustomAccentHex(): string {
  try {
    const raw = localStorage.getItem(ACCENT_CUSTOM_STORAGE_KEY);
    if (raw && /^#[0-9a-fA-F]{3,6}$/.test(raw.trim())) {
      return normalizeHex(raw);
    }
  } catch {
    // ignore storage errors
  }
  return '#059669';
}
