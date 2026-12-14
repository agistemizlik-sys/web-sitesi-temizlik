import { Platform } from 'react-native';

export const COLORS = {
  // Sunlit Alabaster Editorial Theme (1:1 with web tokens.css)
  bg: '#f7f4ee',
  bgAlt: '#efeae0',
  surface: '#ffffff',
  surfaceSoft: '#f3efe7',
  ink: '#181613',
  ink2: '#4a443b',
  ink3: '#756d60',
  gold: '#9b7024',
  gold2: '#865a12',
  goldSoft: 'rgba(155, 112, 36, 0.10)',
  goldLine: 'rgba(155, 112, 36, 0.45)',
  sage: '#1f6344',
  sageSoft: 'rgba(31, 99, 68, 0.09)',
  sageLine: 'rgba(31, 99, 68, 0.30)',
  sky: '#235789',
  ember: '#c2411d',
  line: 'rgba(24, 22, 19, 0.11)',
  line2: 'rgba(24, 22, 19, 0.22)',

  // Iconic Dark Calculator Theme (1:1 with web calculator.css)
  calcBg: '#070b14',
  calcBgTop: '#111c33',
  calcSurface: '#0b1120',
  calcTile: 'rgba(15, 23, 42, 0.86)',
  calcBorder: 'rgba(251, 191, 36, 0.36)',
  calcBorderSubtle: 'rgba(148, 163, 184, 0.24)',
  calcGold: '#fbbf24',
  calcGoldDeep: '#f59e0b',
  calcGoldLight: '#fde68a',
  calcGoldSoft: 'rgba(251, 191, 36, 0.16)',
  calcSage: '#6ee7b7',
  calcSageSoft: 'rgba(16, 185, 129, 0.14)',
  calcSageLine: 'rgba(52, 211, 153, 0.38)',
  calcInk: '#ffffff',
  calcMuted: '#cbd5e1',
  calcDim: '#94a3b8',
};

export const FONTS = {
  display: Platform.select({
    ios: 'Georgia',
    android: 'serif',
    web: "'Bodoni Moda', Georgia, 'Times New Roman', serif",
  }),
  body: Platform.select({
    ios: 'System',
    android: 'sans-serif',
    web: "'Hanken Grotesk', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  }),
  mono: Platform.select({
    ios: 'Menlo',
    android: 'monospace',
    web: "'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
  }),
};

export const RADII = {
  btn: 4,
  tile: 12,
  card: 16,
  dash: 18,
  pill: 999,
};

export const SHADOWS = {
  soft: Platform.select({
    web: { boxShadow: '0 14px 36px rgba(24, 22, 19, 0.07)' },
    default: {
      shadowColor: '#181613',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.07,
      shadowRadius: 18,
      elevation: 3,
    },
  }),
  card: Platform.select({
    web: { boxShadow: '0 20px 52px rgba(24, 22, 19, 0.10)' },
    default: {
      shadowColor: '#181613',
      shadowOffset: { width: 0, height: 12 },
      shadowOpacity: 0.1,
      shadowRadius: 24,
      elevation: 5,
    },
  }),
  darkCard: Platform.select({
    web: { boxShadow: '0 22px 56px rgba(0, 0, 0, 0.50)' },
    default: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 14 },
      shadowOpacity: 0.45,
      shadowRadius: 24,
      elevation: 8,
    },
  }),
};

export const API_ORIGIN = 'https://relaxax.com';
