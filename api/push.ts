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

export default async function handler(req: ReqLike, res: ResLike) {
  const publicKey = process.env.VAPID_PUBLIC_KEY || process.env.VITE_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || 'mailto:tarotafrodit@gmail.com';

  if (!publicKey || !privateKey) {
    return res.status(500).json({ error: 'VAPID keys not configured' });
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);

  // POST: Anlık Test Bildirimi
  if (req.method === 'POST') {
    try {
      const body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body) as {
        action?: string;
        subscription?: PushSubscription;
        journeyStartedAt?: string | null;
      };

      if (!body?.subscription) {
        return res.status(400).json({ error: 'Missing subscription' });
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

  // GET: Vercel Cron ile zamanlanmış sayaç bildirimleri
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
      .select('user_id, subscription, interval_hours, journey_started_at, last_notified_at')
      .eq('enabled', true);

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    const nowMs = Date.now();
    let sent = 0;

    for (const row of rows ?? []) {
      if (!row.journey_started_at || !row.subscription) continue;
      const intervalMs = Math.max(1, row.interval_hours || 6) * 3600 * 1000;
      const lastMs = row.last_notified_at ? new Date(row.last_notified_at).getTime() : 0;

      if (nowMs - lastMs < intervalMs - 120_000) continue;

      try {
        const message = formatCounterMessage(row.journey_started_at);
        await webpush.sendNotification(
          row.subscription as PushSubscription,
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
        sent += 1;
      } catch {
        // Süresi dolmuş veya iptal edilmiş aboneliklerde diğer kullanıcılara devam et
      }
    }

    return res.status(200).json({ ok: true, sent });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
