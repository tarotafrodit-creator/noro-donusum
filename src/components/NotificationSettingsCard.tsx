import React, { useEffect, useState } from 'react';
import { Bell, BellOff, Send } from 'lucide-react';
import {
  isPushSupported,
  loadPushSettings,
  savePushSettings,
  sendTestPush,
  subscribeToPush,
} from '../services/pushService';

interface NotificationSettingsCardProps {
  userId: string;
  journeyStartedAt?: string | null;
}

const INTERVAL_OPTIONS = [3, 6, 12, 24];

export const NotificationSettingsCard: React.FC<NotificationSettingsCardProps> = ({
  userId,
  journeyStartedAt,
}) => {
  const [enabled, setEnabled] = useState(false);
  const [intervalHours, setIntervalHours] = useState(6);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const supported = isPushSupported();

  useEffect(() => {
    void loadPushSettings(userId).then((s) => {
      setEnabled(s.enabled);
      setIntervalHours(s.intervalHours);
    });
  }, [userId]);

  const handleToggle = async () => {
    setStatusMsg(null);
    setBusy(true);
    try {
      if (!enabled) {
        const subRes = await subscribeToPush();
        if (subRes.error || !subRes.subscription) {
          setStatusMsg(subRes.error || 'Bildirim aboneliği başlatılamadı.');
          return;
        }
        const saved = await savePushSettings(
          userId,
          { enabled: true, intervalHours },
          subRes.subscription,
          journeyStartedAt
        );
        if (saved.error) {
          setStatusMsg(saved.error);
          return;
        }
        setEnabled(true);
        setStatusMsg(`Sayaç bildirimleri açıldı (her ${intervalHours} saatte bir).`);
      } else {
        await savePushSettings(
          userId,
          { enabled: false, intervalHours },
          null,
          journeyStartedAt
        );
        setEnabled(false);
        setStatusMsg('Sayaç bildirimleri kapatıldı.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleIntervalChange = async (hours: number) => {
    setIntervalHours(hours);
    setStatusMsg(null);
    if (!enabled) return;

    const subRes = await subscribeToPush();
    if (subRes.subscription) {
      await savePushSettings(
        userId,
        { enabled: true, intervalHours: hours },
        subRes.subscription,
        journeyStartedAt
      );
      setStatusMsg(`Bildirim sıklığı ${hours} saat olarak güncellendi.`);
    }
  };

  const handleTest = async () => {
    setStatusMsg(null);
    setBusy(true);
    try {
      const subRes = await subscribeToPush();
      if (subRes.error || !subRes.subscription) {
        setStatusMsg(subRes.error || 'Bildirim izni gerekli.');
        return;
      }
      const res = await sendTestPush(subRes.subscription, journeyStartedAt);
      if (res.error) {
        setStatusMsg(res.error);
      } else {
        setStatusMsg('Test bildirimi telefonuna gönderildi!');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {enabled ? (
            <Bell size={18} color="var(--accent-primary)" />
          ) : (
            <BellOff size={18} color="var(--text-muted)" />
          )}
          <h3 style={{ fontSize: '1.02rem' }}>Sayaç Bildirimleri</h3>
        </div>

        <button
          type="button"
          className={`btn btn-sm ${enabled ? 'btn-primary' : 'btn-dark'}`}
          onClick={() => void handleToggle()}
          disabled={busy || !supported}
        >
          {busy ? '...' : enabled ? 'Açık (Kapat)' : 'Bildirimleri Aç'}
        </button>
      </div>

      <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
        Seçtiğin saat aralığında telefonuna{' '}
        <em>&quot;2 gün 6 saattir devam ediyorsunuz, devam edin!&quot;</em> şeklinde sayaç
        hatırlatması gönderir. (iPhone&apos;da Ana Ekrana Ekle sonrası çalışır.)
      </p>

      <div>
        <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: 6 }}>
          Bildirim Sıklığı
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {INTERVAL_OPTIONS.map((hrs) => (
            <button
              key={hrs}
              type="button"
              className={`chip ${intervalHours === hrs ? 'chip-selected' : ''}`}
              onClick={() => void handleIntervalChange(hrs)}
              style={{ padding: '6px 12px', fontSize: '0.8rem' }}
            >
              {hrs} saatte bir
            </button>
          ))}
        </div>
      </div>

      {supported && (
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => void handleTest()}
          disabled={busy}
          style={{ alignSelf: 'flex-start' }}
        >
          <Send size={13} />
          Test Bildirimi Gönder
        </button>
      )}

      {statusMsg && (
        <p style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--accent-primary)' }}>
          {statusMsg}
        </p>
      )}
    </section>
  );
};
