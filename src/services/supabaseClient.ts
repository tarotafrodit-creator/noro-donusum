import {
  createClient,
  type SupabaseClient,
  type User,
} from '@supabase/supabase-js';
import type { AppState } from '../types';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'E-posta veya şifre hatalı.';
  }
  if (lower.includes('email not confirmed')) {
    return 'E-posta adresin henüz doğrulanmamış. Gelen kutunu kontrol et.';
  }
  if (lower.includes('user already registered') || lower.includes('already exists')) {
    return 'Bu e-posta adresi zaten kayıtlı. "Giriş Yap" sekmesini kullanabilirsin.';
  }
  if (lower.includes('password should be at least')) {
    return 'Şifren en az 6 karakter olmalı.';
  }
  if (lower.includes('unable to validate email address') || lower.includes('invalid email')) {
    return 'Lütfen geçerli bir e-posta adresi gir.';
  }
  if (lower.includes('rate limit')) {
    return 'Çok fazla deneme yapıldı. Biraz sonra tekrar dene.';
  }
  return message;
}

export async function signInWithGoogle(): Promise<{ error?: string }> {
  if (!supabase) {
    return {
      error: 'Supabase ortam değişkenleri (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY) henüz tanımlı değil.',
    };
  }

  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
    },
  });

  if (error) {
    return { error: translateAuthError(error.message) };
  }
  return {};
}

export async function signUpWithEmail(
  email: string,
  password: string,
  fullName?: string
): Promise<{ needsEmailConfirmation: boolean; error?: string }> {
  if (!supabase) {
    return {
      needsEmailConfirmation: false,
      error: 'Supabase yapılandırılmamış.',
    };
  }

  const trimmedName = fullName?.trim();
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: trimmedName ? { full_name: trimmedName } : undefined,
      emailRedirectTo: window.location.origin,
    },
  });

  if (error) {
    return { needsEmailConfirmation: false, error: translateAuthError(error.message) };
  }

  return { needsEmailConfirmation: !data.session };
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<{ error?: string }> {
  if (!supabase) {
    return { error: 'Supabase yapılandırılmamış.' };
  }

  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) {
    return { error: translateAuthError(error.message) };
  }
  return {};
}

export async function signOutFromCloud(): Promise<{ error?: string }> {
  if (!supabase) return {};
  const { error } = await supabase.auth.signOut();
  if (error) return { error: error.message };
  return {};
}

interface CloudStateRow {
  user_id: string;
  email: string | null;
  display_name: string | null;
  avatar_url: string | null;
  theme: 'light' | 'dark' | null;
  onboarded: boolean | null;
  profile: AppState['profile'] | null;
  habit_target: AppState['habitTarget'] | null;
  schedule: AppState['schedule'] | null;
  rewards: AppState['rewards'] | null;
  metrics: AppState['metrics'] | null;
  craving_logs: AppState['cravingLogs'] | null;
  last_task_date: string | null;
  updated_at: string;
}

export async function loadUserCloudState(userId: string): Promise<{
  state: Partial<AppState> | null;
  updatedAt: string | null;
  error?: string;
}> {
  if (!supabase) {
    return { state: null, updatedAt: null, error: 'Supabase yapılandırılmamış.' };
  }

  const { data, error } = await supabase
    .from('user_states')
    .select(
      'user_id, email, display_name, avatar_url, theme, onboarded, profile, habit_target, schedule, rewards, metrics, craving_logs, last_task_date, updated_at'
    )
    .eq('user_id', userId)
    .maybeSingle<CloudStateRow>();

  if (error) {
    return { state: null, updatedAt: null, error: error.message };
  }
  if (!data) {
    return { state: null, updatedAt: null };
  }

  return {
    updatedAt: data.updated_at,
    state: {
      theme: data.theme ?? 'light',
      onboarded: data.onboarded ?? false,
      profile: data.profile ?? undefined,
      habitTarget: data.habit_target ?? undefined,
      schedule: Array.isArray(data.schedule) ? data.schedule : undefined,
      rewards: Array.isArray(data.rewards) ? data.rewards : undefined,
      metrics: data.metrics ?? undefined,
      cravingLogs: Array.isArray(data.craving_logs) ? data.craving_logs : undefined,
      lastTaskDate: data.last_task_date ?? undefined,
    },
  };
}

export async function saveUserCloudState(
  user: User,
  state: AppState
): Promise<{ updatedAt?: string; error?: string }> {
  if (!supabase) {
    return { error: 'Supabase yapılandırılmamış.' };
  }

  const meta = user.user_metadata as Record<string, unknown> | undefined;
  const displayName =
    (typeof meta?.full_name === 'string' && meta.full_name) ||
    (typeof meta?.name === 'string' && meta.name) ||
    user.email?.split('@')[0] ||
    'Kullanıcı';
  const avatarUrl =
    typeof meta?.avatar_url === 'string' ? meta.avatar_url : null;

  const { data, error } = await supabase
    .from('user_states')
    .upsert(
      {
        user_id: user.id,
        email: user.email ?? null,
        display_name: displayName,
        avatar_url: avatarUrl,
        theme: state.theme,
        onboarded: state.onboarded,
        profile: state.profile,
        habit_target: state.habitTarget,
        schedule: state.schedule,
        rewards: state.rewards,
        metrics: state.metrics,
        craving_logs: state.cravingLogs,
        last_task_date: state.lastTaskDate,
      },
      { onConflict: 'user_id' }
    )
    .select('updated_at')
    .single<{ updated_at: string }>();

  if (error) {
    return { error: error.message };
  }

  return { updatedAt: data?.updated_at ?? new Date().toISOString() };
}
