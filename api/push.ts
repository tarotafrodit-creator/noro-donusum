import * as webpushNs from 'web-push';
import type { PushSubscription } from 'web-push';
import { createClient } from '@supabase/supabase-js';

const webpush =
  typeof webpushNs.setVapidDetails === 'function'
    ? webpushNs
    : (webpushNs as unknown as { default: typeof webpushNs }).default;

interface ReqLike {
  method?: string;
  body?: unknown;
}

interface ResLike {
  status: (code: number) => ResLike;
  json: (data: unknown) => void;
}

interface StoredBlock {
  id: string;
  startTime: string;
  endTime: string;
  kind: 'fixed' | 'essential' | 'planned';
  title: string;
  completed: boolean;
}

function formatCounterMessage(journeyStartedAt?: string | null): string {
  if (!journeyStartedAt) {
    return 'Nöro-Dönüşüm sayacınız aktif — harika gidiyorsunuz, devam edin!';
  }
  const startMs = new Date(journeyStartedAt).getTime();
  if (Number.isNaN(startMs)) {
    return 'Nöro-Dönüşüm sayacınız aktif — harika gidiyorsunuz, devam edin!';
  }
  const diffSec = Math.max(0, Math.floor((Date.now() - startMs) / 1000));
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const mins = Math.max(1, Math.floor((diffSec % 3600) / 60));

  if (days > 0 && hours > 0) {
    return `${days} gün ${hours} saattir devam ediyorsunuz, devam edin!`;
  }
  if (days > 0) {
    return `${days} gündür devam ediyorsunuz, devam edin!`;
  }
  if (hours > 0) {
    return `${hours} saattir devam ediyorsunuz, devam edin!`;
  }
  return `${mins} dakikadır devam ediyorsunuz, harika bir başlangıç!`;
}

function parseMinutes(hhmm: string): number {
  const [h, m] = (hhmm || '').split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return -1;
  return h * 60 + m;
}

function getLocalClockForOffset(timezoneOffsetMin: number): {
  dateKey: string;
  minuteOfDay: number;
} {
  // JS getTimezoneOffset() = UTC - Local (örn. Türkiye UTC+3 için -180)
  const localMs = Date.now() - timezoneOffsetMin * 60_000;
  const d = new Date(localMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return {
    dateKey: `${y}-${m}-${day}`,
    minuteOfDay: d.getUTCHours() * 60 + d.getUTCMinutes(),
  };
}

export default async function handler(req: ReqLike, res: ResLike) {
  const publicKey = process.env.VAPID_PUBLIC_KEY || process.env.VITE_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || 'mailto:tarotafrodit@gmail.com';

  if (!publicKey || !privateKey) {
    return res.status(500).json({ error: 'VAPID keys not configured' });
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);

  // POST: Anlık Sayaç veya Görev Test Bildirimi
  if (req.method === 'POST') {
    try {
      const body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body) as {
        action?: string;
        subscription?: PushSubscription;
        journeyStartedAt?: string | null;
        taskTitle?: string;
        startTime?: string;
      };

      if (!body?.subscription) {
        return res.status(400).json({ error: 'Missing subscription' });
      }

      if (body.action === 'task' && body.taskTitle) {
        const title = `⏰ ${body.startTime || 'Şimdi'} • Sıradaki Görevin`;
        await webpush.sendNotification(
          body.subscription,
          JSON.stringify({
            title,
            body: body.taskTitle,
            url: '/',
          })
        );
        return res.status(200).json({ ok: true, title, message: body.taskTitle });
      }

      const message = formatCounterMessage(body.journeyStartedAt);
      await webpush.sendNotification(
        body.subscription,
        JSON.stringify({
          title: 'Nöro-Dönüşüm Sayacı',
          body: message,
          url: '/',
        })
      );
      return res.status(200).json({ ok: true, message });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Push failed';
      return res.status(500).json({ error: msg });
    }
  }

  // GET: Zamanlanmış Sayaç + Saati Gelen Görev Bildirimleri
  if (req.method === 'GET') {
    const supabaseUrl = process.env.VITE_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      return res.status(200).json({
        ok: true,
        skipped: true,
        reason: 'SUPABASE_SERVICE_ROLE_KEY not configured',
      });
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);
    const { data: rows, error } = await supabaseAdmin
      .from('push_subscriptions')
      .select(
        'user_id, subscription, interval_hours, enabled, task_reminders_enabled, timezone_offset_min, notified_task_keys, journey_started_at, last_notified_at'
      )
      .or('enabled.eq.true,task_reminders_enabled.eq.true');

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    const nowMs = Date.now();
    let counterSent = 0;
    let taskSent = 0;

    for (const row of rows ?? []) {
      const sub = row.subscription as PushSubscription | null;
      if (!sub || !sub.endpoint) continue;

      // 1. Sayaç Bildirimi (3 / 6 / 12 / 24 saatte bir)
      if (row.enabled && row.journey_started_at) {
        const intervalMs = Math.max(1, row.interval_hours || 6) * 3600 * 1000;
        const lastMs = row.last_notified_at ? new Date(row.last_notified_at).getTime() : 0;

        if (nowMs - lastMs >= intervalMs - 120_000) {
          try {
            const message = formatCounterMessage(row.journey_started_at);
            await webpush.sendNotification(
              sub,
              JSON.stringify({
                title: 'Nöro-Dönüşüm Sayacı',
                body: message,
                url: '/',
              })
            );
            await supabaseAdmin
              .from('push_subscriptions')
              .update({ last_notified_at: new Date().toISOString() })
              .eq('user_id', row.user_id);
            counterSent += 1;
          } catch {
            // Devam et
          }
        }
      }

      // 2. Saati Gelen Görev Bildirimi
      if (row.task_reminders_enabled) {
        const { dateKey, minuteOfDay } = getLocalClockForOffset(
          typeof row.timezone_offset_min === 'number' ? row.timezone_offset_min : -180
        );

        const { data: stateRow } = await supabaseAdmin
          .from('user_states')
          .select('schedule, last_task_date')
          .eq('user_id', row.user_id)
          .maybeSingle<{ schedule: StoredBlock[] | null; last_task_date: string | null }>();

        const schedule = Array.isArray(stateRow?.schedule) ? stateRow.schedule : [];
        const existingKeys = Array.isArray(row.notified_task_keys)
          ? (row.notified_task_keys as string[]).filter((k) => k.startsWith(`${dateKey}:`))
          : [];

        const dueTasks = schedule.filter((b) => {
          if (b.completed || b.kind === 'fixed') return false;
          const startMin = parseMinutes(b.startTime);
          if (startMin < 0) return false;
          const key = `${dateKey}:${b.id}`;
          if (existingKeys.includes(key)) return false;
          return minuteOfDay >= startMin - 1 && minuteOfDay <= startMin + 6;
        });

        if (dueTasks.length > 0) {
          const updatedKeys = [...existingKeys];
          for (const task of dueTasks) {
            try {
              await webpush.sendNotification(
                sub,
                JSON.stringify({
                  title: `⏰ ${task.startTime} • Sıradaki Görevin`,
                  body: task.title,
                  url: '/',
                })
              );
              updatedKeys.push(`${dateKey}:${task.id}`);
              taskSent += 1;
            } catch {
              // Devam et
            }
          }

          await supabaseAdmin
            .from('push_subscriptions')
            .update({ notified_task_keys: updatedKeys })
            .eq('user_id', row.user_id);
        }
      }
    }

    return res.status(200).json({ ok: true, counterSent, taskSent });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
