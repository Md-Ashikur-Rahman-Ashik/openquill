/**
 * Single source of truth for design tokens. Screens and components should
 * never hardcode colors or spacing values.
 */
export const colors = {
  background: "#f8fafc",
  surface: "#ffffff",
  surfaceMuted: "#f1f5f9",
  border: "#e2e8f0",

  primary: "#10b981",
  primaryMuted: "#a7f3d0",
  accent: "#2563eb",

  textPrimary: "#0f172a",
  textSecondary: "#334155",
  textBody: "#1e293b",
  textMuted: "#64748b",
  textFaint: "#94a3b8",
  textInverse: "#ffffff",

  danger: "#ef4444",
  dangerText: "#b91c1c",
  dangerSurface: "#fef2f2",
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 40,
};

export const radii = {
  sm: 10,
  md: 12,
  lg: 16,
  pill: 28,
};

export const typography = {
  title: 26,
  subtitle: 12,
  label: 14,
  body: 15,
  bodyLineHeight: 22,
  resultLineHeight: 24,
  caption: 12,
  tab: 13,
};

export const theme = { colors, spacing, radii, typography };

export default theme;
