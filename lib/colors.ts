/**
 * Color Palette
 * Based on MOBILE_APP_COMPLETE_GUIDE.md
 */
import { Platform } from "react-native";

export const colors = {
  // Primary
  primary: "#8B5CF6", // Fleet Purple
  primaryDark: "#7C3AED",
  primaryLight: "#A78BFA",

  // Status Colors
  success: "#10B981", // Green (Joined, Success)
  warning: "#F59E0B", // Orange (Hot Lead, Callback)
  danger: "#EF4444", // Red (Not Interested, Failed)
  info: "#3B82F6", // Blue (Contacted, Info)

  // Neutrals
  background: "#F9FAFB",
  surface: "#FFFFFF",
  border: "#E5E7EB",
  text: "#111827",
  textSecondary: "#6B7280",

  // Status Indicators
  online: "#10B981",
  offline: "#9CA3AF",
  busy: "#F59E0B",
};

// Platform-aware spacing (smaller on Android)
const baseSpacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const spacing = Platform.OS === "android" 
  ? {
      xs: Math.round(baseSpacing.xs * 0.8),      // 3
      sm: Math.round(baseSpacing.sm * 0.8),      // 6
      md: Math.round(baseSpacing.md * 0.8),       // 13
      lg: Math.round(baseSpacing.lg * 0.8),      // 19
      xl: Math.round(baseSpacing.xl * 0.8),      // 26
      xxl: Math.round(baseSpacing.xxl * 0.8),    // 38
    }
  : baseSpacing;

// Platform-aware typography (smaller on Android)
const baseTypography = {
  h1: { fontSize: 32, fontWeight: "700" as const },
  h2: { fontSize: 24, fontWeight: "700" as const },
  h3: { fontSize: 20, fontWeight: "600" as const },
  body: { fontSize: 16, fontWeight: "normal" as const },
  caption: { fontSize: 14, fontWeight: "normal" as const },
  small: { fontSize: 12, fontWeight: "normal" as const },
};

export const typography = Platform.OS === "android"
  ? {
      h1: { fontSize: 28, fontWeight: "700" as const },
      h2: { fontSize: 21, fontWeight: "700" as const },
      h3: { fontSize: 18, fontWeight: "600" as const },
      body: { fontSize: 14, fontWeight: "normal" as const },
      caption: { fontSize: 12, fontWeight: "normal" as const },
      small: { fontSize: 11, fontWeight: "normal" as const },
    }
  : baseTypography;
