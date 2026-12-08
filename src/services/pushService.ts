import { supabase } from './supabaseClient';

const VAPID_PUBLIC_KEY =
  (import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined)?.trim() ?? '';

export interface PushSettings {
  enabled: boolean;
  taskRemindersEnabled: boolean;
  intervalHours: number;
}

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window &&
    Boolean(VAPID_PUBLIC_KEY)
  );
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function getExistingPushSubscription(): Promise<PushSubscriptionJSON | null> {
  if (!isPushSupported()) return null;
  try {
    const registration = await navigator.serviceWorker.ready;
    const sub = await registration.pushManager.getSubscription();
    return sub ? sub.toJSON() : null;
  } catch {
    return null;
  }
}

export async function subscribeToPush(): Promise<{
  subscription: PushSubscriptionJSON | null;
  error?: string;
}> {
  if (!isPushSupported()) {
    return {
      subscription: null,
      error: 'Bu tarayıcı/cihaz Web Push bildirimlerini desteklemiyor.',
    };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return {
      subscription: null,
      error: 'Bildirim izni verilmedi. Tarayıcı veya telefon ayarlarından izin verebilirsin.',
    };
  }

  const registration = await navigator.serviceWorker.ready;
  let sub = await registration.pushManager.getSubscription();
  if (!sub) {
    const applicationServerKey = urlBase64ToUint8Array(VAPID_PUBLIC_KEY);
    sub = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: applicationServerKey.buffer as ArrayBuffer,
    });
  }

  return { subscription: sub.toJSON() };
}

export async function loadPushSettings(userId: string): Promise<PushSettings> {
  if (!supabase) {
    return { enabled: false, taskRemindersEnabled: false, intervalHours: 6 };
  }
  const { data } = await supabase
    .from('push_subscriptions')
    .select('enabled, task_reminders_enabled, interval_hours')
    .eq('user_id', userId)
    .maybeSingle<{
      enabled: boolean;
      task_reminders_enabled?: boolean | null;
      interval_hours: number;
    }>();

  if (!data) {
    return { enabled: false, taskRemindersEnabled: false, intervalHours: 6 };
  }
  return {
    enabled: Boolean(data.enabled),
    taskRemindersEnabled: Boolean(data.task_reminders_enabled),
    intervalHours: data.interval_hours || 6,
  };
}

export async function savePushSettings(
  userId: string,
  settings: PushSettings,
  subscription: PushSubscriptionJSON | null,
  journeyStartedAt?: string | null
): Promise<{ error?: string }> {
  if (!supabase) return { error: 'Supabase yapılandırılmamış.' };

  const existingSub = subscription ?? (await getExistingPushSubscription());

  const { error } = await supabase.from('push_subscriptions').upsert(
    {
      user_id: userId,
      subscription: existingSub ?? {},
      interval_hours: settings.intervalHours,
      enabled: settings.enabled,
      task_reminders_enabled: settings.taskRemindersEnabled,
      timezone_offset_min: new Date().getTimezoneOffset(),
      journey_started_at: journeyStartedAt ?? null,
    },
    { onConflict: 'user_id' }
  );

  if (error) return { error: error.message };
  return {};
}

export async function sendTestPush(
  subscription: PushSubscriptionJSON,
  journeyStartedAt?: string | null
): Promise<{ error?: string }> {
  const res = await fetch('/api/push', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'test',
      subscription,
      journeyStartedAt,
    }),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    return { error: data.error || 'Test bildirimi gönderilemedi.' };
  }
  return {};
}

export async function sendTaskPush(
  subscription: PushSubscriptionJSON,
  taskTitle: string,
  startTime: string
): Promise<{ error?: string }> {
  const res = await fetch('/api/push', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'task',
      subscription,
      taskTitle,
      startTime,
    }),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    return { error: data.error || 'Görev bildirimi gönderilemedi.' };
  }
  return {};
}
