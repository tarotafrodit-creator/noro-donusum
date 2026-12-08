import React, { useEffect, useState } from 'react';
import { Bell, BellOff, Clock, Send } from 'lucide-react';
import {
  isPushSupported,
  loadPushSettings,
  savePushSettings,
  sendTaskPush,
  sendTestPush,
  subscribeToPush,
} from '../services/pushService';

interface NotificationSettingsCardProps {
  userId: string;
  journeyStartedAt?: string | null;
  sampleTask?: { title: string; startTime: string } | null;
  onSettingsChanged?: (taskRemindersEnabled: boolean) => void;
}

const INTERVAL_OPTIONS = [3, 6, 12, 24];

export const NotificationSettingsCard: React.FC<NotificationSettingsCardProps> = ({
  userId,
  journeyStartedAt,
  sampleTask,
  onSettingsChanged,
}) => {
  const [enabled, setEnabled] = useState(false);
  const [taskRemindersEnabled, setTaskRemindersEnabled] = useState(false);
  const [intervalHours, setIntervalHours] = useState(6);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const supported = isPushSupported();

  useEffect(() => {
    void loadPushSettings(userId).then((s) => {
      setEnabled(s.enabled);
      setTaskRemindersEnabled(s.taskRemindersEnabled);
      setIntervalHours(s.intervalHours);
      onSettingsChanged?.(s.taskRemindersEnabled);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const handleToggleCounter = async () => {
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
          { enabled: true, taskRemindersEnabled, intervalHours },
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
          { enabled: false, taskRemindersEnabled, intervalHours },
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

  const handleToggleTaskReminders = async () => {
    setStatusMsg(null);
    setBusy(true);
    try {
      const nextTaskFlag = !taskRemindersEnabled;
      let subscription: PushSubscriptionJSON | null = null;
      if (nextTaskFlag) {
        const subRes = await subscribeToPush();
        if (subRes.error || !subRes.subscription) {
          setStatusMsg(subRes.error || 'Bildirim izni verilmedi.');
          return;
        }
        subscription = subRes.subscription;
      }

      const saved = await savePushSettings(
        userId,
        { enabled, taskRemindersEnabled: nextTaskFlag, intervalHours },
        subscription,
        journeyStartedAt
      );
      if (saved.error) {
        setStatusMsg(saved.error);
        return;
      }
      setTaskRemindersEnabled(nextTaskFlag);
      onSettingsChanged?.(nextTaskFlag);
      setStatusMsg(
        nextTaskFlag
          ? 'Saati gelen görev bildirimleri açıldı!'
          : 'Saati gelen görev bildirimleri kapatıldı.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleIntervalChange = async (hours: number) => {
    setIntervalHours(hours);
    setStatusMsg(null);
    if (!enabled && !taskRemindersEnabled) return;

    const subRes = await subscribeToPush();
    if (subRes.subscription) {
      await savePushSettings(
        userId,
        { enabled, taskRemindersEnabled, intervalHours: hours },
        subRes.subscription,
        journeyStartedAt
      );
      setStatusMsg(`Sayaç bildirim sıklığı ${hours} saat olarak güncellendi.`);
    }
  };

  const handleTestCounter = async () => {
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
        setStatusMsg('Sayaç test bildirimi telefonuna gönderildi!');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleTestTask = async () => {
    setStatusMsg(null);
    setBusy(true);
    try {
      const subRes = await subscribeToPush();
      if (subRes.error || !subRes.subscription) {
        setStatusMsg(subRes.error || 'Bildirim izni gerekli.');
        return;
      }
      const title = sampleTask?.title || '15 Dakikalık Boyun, Omuz ve Bel Açıcı Esneme Akışı';
      const startTime = sampleTask?.startTime || '13:50';
      const res = await sendTaskPush(subRes.subscription, title, startTime);
      if (res.error) {
        setStatusMsg(res.error);
      } else {
        setStatusMsg('Örnek görev bildirimi telefonuna gönderildi!');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* 1. Sayaç Bildirimleri */}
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
          onClick={() => void handleToggleCounter()}
          disabled={busy || !supported}
        >
          {busy ? '...' : enabled ? 'Açık (Kapat)' : 'Bildirimleri Aç'}
        </button>
      </div>

      <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
        Seçtiğin saat aralığında <em>&quot;2 gün 6 saattir devam ediyorsunuz, devam edin!&quot;</em>{' '}
        bildirimi gönderir.
      </p>

      <div>
        <div
          style={{
            fontSize: '0.78rem',
            fontWeight: 600,
            color: 'var(--text-muted)',
            marginBottom: 6,
          }}
        >
          Sayaç Bildirim Sıklığı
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

      {/* 2. Saati Gelen Görev Bildirimleri */}
      <div
        style={{
          paddingTop: 12,
          borderTop: '1px solid var(--border)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 180 }}>
          <Clock
            size={18}
            color={taskRemindersEnabled ? 'var(--emerald)' : 'var(--text-muted)'}
          />
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>
              Saati Gelen Görev Bildirimleri
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
              Planındaki aktivitenin saati geldiğinde bildirim düşürür.
            </div>
          </div>
        </div>

        <button
          type="button"
          className={`btn btn-sm ${taskRemindersEnabled ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => void handleToggleTaskReminders()}
          disabled={busy || !supported}
        >
          {busy ? '...' : taskRemindersEnabled ? 'Açık (Kapat)' : 'Görev Bildirimini Aç'}
        </button>
      </div>

      {/* Test Butonları */}
      {supported && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => void handleTestCounter()}
            disabled={busy}
          >
            <Send size={13} />
            Sayaç Testi
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => void handleTestTask()}
            disabled={busy}
          >
            <Send size={13} />
            Görev Bildirimi Testi
          </button>
        </div>
      )}

      {statusMsg && (
        <p style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--accent-primary)' }}>
          {statusMsg}
        </p>
      )}
    </section>
  );
};
