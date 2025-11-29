// Fallback Supabase values copied from .env for local/dev runtime.
// These are used only when EXPO_PUBLIC_SUPABASE_* env vars are not available
// (for example Metro bundler / Expo runtime where process.env isn't injected).
// If you have a secure way to inject env vars at build time, remove these
// or keep them as harmless fallbacks.

export const SUPABASE_URL_FALLBACK = 'https://upnhxshwzpbcfmumclwz.supabase.co';
export const SUPABASE_ANON_KEY_FALLBACK = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVwbmh4c2h3enBiY2ZtdW1jbHd6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDIzOTAyMzgsImV4cCI6MjA1Nzk2NjIzOH0.hVFRmd9UtrVPuufJawg6aJGcVQoxSVzKsBrz3_4lkCc';