// constants/tokens.ts
// Design tokens — single source of truth for all colors, fonts, spacing, etc.
// Pulled directly from DESIGN.md. Import from here, never hardcode values.

export const colors = {
  // ─── Backgrounds ────────────────────────────────────────────────────────────
  bgBase: '#FAF8F5',      // warm off-white — main screen background
  bgSurface: '#F3EDE6',   // soft sand — card surfaces
  bgElevated: '#FFFFFF',  // pure white — modals, popovers
  bgSunken: '#EDE6DC',    // warm putty — input fields, disabled areas

  // ─── Brand (terracotta) ──────────────────────────────────────────────────────
  brand: '#C8775A',        // primary buttons, active tabs, key icons
  brandHover: '#B5644A',   // pressed/hovered state
  brandLight: '#E8B4A0',   // dusty rose — hover backgrounds
  brandMuted: '#F5DDD4',   // pale blush — badge backgrounds, chip fills
  brandRing: '#D4967E',    // avatar ring for current user's posts

  // ─── Solana (ONLY for transaction confirmation states) ──────────────────────
  solGreen: '#14F195',     // stake confirmed, tip sent, success toasts
  solPurple: '#9945FF',    // explorer links only

  // ─── Text ────────────────────────────────────────────────────────────────────
  textPrimary: '#2A1F17',    // warm near-black — all primary copy
  textSecondary: '#7A6459',  // warm taupe — timestamps, meta, labels
  textTertiary: '#B5A89C',   // warm light — placeholders, disabled
  textOnBrand: '#FFFFFF',    // text on brand-colored backgrounds

  // ─── Semantic ────────────────────────────────────────────────────────────────
  success: '#4E8A5F',    // muted forest green — positive confirms
  warning: '#BF8030',    // warm amber — stake cost warnings
  danger: '#B84B43',     // muted red — spam alerts
  dangerBg: '#F9E8E6',   // pale red — danger message backgrounds

  // ─── Borders ─────────────────────────────────────────────────────────────────
  borderFaint: 'rgba(42, 31, 23, 0.05)',   // card edges
  borderSoft: 'rgba(42, 31, 23, 0.10)',    // input outlines, dividers
  borderStrong: 'rgba(42, 31, 23, 0.22)',  // focused input outlines
  borderBrand: 'rgba(200, 119, 90, 0.40)', // brand-tinted borders

  // ─── Dark mode overrides ──────────────────────────────────────────────────────
  dark: {
    bgBase: '#1C1712',
    bgSurface: '#251E17',
    bgElevated: '#2F2620',
    bgSunken: '#150F0A',
    textPrimary: '#F0E8DF',
    textSecondary: '#9E8A7A',
    textTertiary: '#5C4D43',
    borderFaint: 'rgba(240, 232, 223, 0.05)',
    borderSoft: 'rgba(240, 232, 223, 0.10)',
    borderStrong: 'rgba(240, 232, 223, 0.22)',
  },
} as const;

// ─── Font family names (match the names registered in _layout.tsx) ───────────
export const fonts = {
  display: 'CormorantGaramond-SemiBold',
  displayRegular: 'CormorantGaramond-Regular',
  body: 'DMSans-Regular',
  bodyLight: 'DMSans-Light',
  bodyMedium: 'DMSans-Medium',
  bodySemiBold: 'DMSans-SemiBold',
  mono: 'DMMono-Regular',
  monoMedium: 'DMMono-Medium',
} as const;

// ─── Border radii ─────────────────────────────────────────────────────────────
export const radii = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  pill: 20,
  circle: 9999,
} as const;

// ─── Spacing (base unit: 4px) ─────────────────────────────────────────────────
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xl2: 24,
  xl3: 32,
  xl4: 48,
} as const;

// ─── Shadow presets (Layer 1–3 from DESIGN.md §05) ───────────────────────────
export const shadows = {
  // Layer 1 — cards
  card: {
    shadowColor: '#2A1F17',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3, // Android
  },
  // Layer 2 — elevated (focused input, dropdown)
  elevated: {
    shadowColor: '#2A1F17',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.10,
    shadowRadius: 24,
    elevation: 8,
  },
  // Layer 3 — floating (modals, bottom sheets)
  floating: {
    shadowColor: '#2A1F17',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 40,
    elevation: 16,
  },
} as const;

// ─── Animation durations (ms) ─────────────────────────────────────────────────
export const animation = {
  fast: 80,     // button press
  normal: 150,  // tab transitions
  medium: 220,  // page fades
  slow: 280,    // modal open
} as const;