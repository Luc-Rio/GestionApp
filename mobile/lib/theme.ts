export const colors = {
  bg: "#000000",
  surface: "#111111",
  surfaceAlt: "#1a1a1a",
  border: "#2a2a2a",
  borderStrong: "#333333",
  accent: "#8DC63F",
  accentSoft: "#0f1a08",
  accentSoftBorder: "#1e3010",
  danger: "#e57373",
  dangerBg: "#1a1212",
  dangerBgSoft: "#2a1414",
  textPrimary: "#ffffff",
  textSecondary: "#999999",
  textMuted: "#666666",
};

export const radius = { sm: 8, md: 12, lg: 16, xl: 20, full: 999 };
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 };

export const shadow = {
  soft: {
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  accent: {
    shadowColor: colors.accent,
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
};