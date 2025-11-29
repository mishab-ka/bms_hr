/**
 * Color Palette
 * Based on MOBILE_APP_COMPLETE_GUIDE.md
 */

export const colors = {
  // Primary
  primary: '#8B5CF6',      // Fleet Purple
  primaryDark: '#7C3AED',
  primaryLight: '#A78BFA',
  
  // Status Colors
  success: '#10B981',      // Green (Joined, Success)
  warning: '#F59E0B',      // Orange (Hot Lead, Callback)
  danger: '#EF4444',       // Red (Not Interested, Failed)
  info: '#3B82F6',         // Blue (Contacted, Info)
  
  // Neutrals
  background: '#F9FAFB',
  surface: '#FFFFFF',
  border: '#E5E7EB',
  text: '#111827',
  textSecondary: '#6B7280',
  
  // Status Indicators
  online: '#10B981',
  offline: '#9CA3AF',
  busy: '#F59E0B',
};

export const typography = {
  h1: { fontSize: 32, fontWeight: '700' as const },
  h2: { fontSize: 24, fontWeight: '700' as const },
  h3: { fontSize: 20, fontWeight: '600' as const },
  body: { fontSize: 16, fontWeight: 'normal' as const },
  caption: { fontSize: 14, fontWeight: 'normal' as const },
  small: { fontSize: 12, fontWeight: 'normal' as const },
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

