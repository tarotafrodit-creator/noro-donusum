import React, { useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  HeartHandshake,
  Pause,
  Play,
  ShieldAlert,
  Wind,
  X,
} from 'lucide-react';
import type { HabitTarget, TriggerEmotion, UserProfile } from '../types';
import { getCrisisMicroActions } from '../engine/personalization';

interface CrisisModalProps {
  profile: UserProfile;
  habitTarget: HabitTarget;
  onClose: () => void;
  onLogCraving: (
    triggerEmotion: TriggerEmotion,
    outcome: 'survived' | 'lapse',
    actionTaken: string
  ) => void;
}

const TRIGGERS: TriggerEmotion[] = [
  'Can Sıkıntısı',
  'Stres / Kaygı',
  'Yalnızlık',
  'Aşırı Yorgunluk',
];

export const CrisisModal: React.FC<CrisisModalProps> = ({
  profile,
  habitTarget,
  onClose,
  onLogCraving,
}) => {
  // 15 dakikalık (900 sn) Dürtü Dalgası Sayacı
  const [secondsLeft, setSecondsLeft] = useState(15 * 60);
  const [running, setRunning] = useState(true);
  const [selectedTrigger, setSelectedTrigger] = useState<TriggerEmotion>('Can Sıkıntısı');
  const [selectedAction, setSelectedAction] = useState<string>('Dürtü Dalgası Nefes Rehberi');
  const [breathPhase, setBreathPhase] = useState<'Nefes Al (4 sn)' | 'Tut (4 sn)' | 'Yavaşça Ver (6 sn)'>('Nefes Al (4 sn)');

  const microActions = getCrisisMicroActions(profile, habitTarget);

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [running]);

  useEffect(() => {
    const cycle = setInterval(() => {
      setBreathPhase((prev) => {
        if (prev === 'Nefes Al (4 sn)') return 'Tut (4 sn)';
        if (prev === 'Tut (4 sn)') return 'Yavaşça Ver (6 sn)';
        return 'Nefes Al (4 sn)';
      });
    }, 4500);
    return () => clearInterval(cycle);
  }, []);

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        backgroundColor: 'rgba(6, 10, 14, 0.78)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: 660,
          maxHeight: '92vh',
          overflowY: 'auto',
          padding: 26,
          boxShadow: 'var(--shadow-md)',
          borderColor: 'var(--rose)',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            marginBottom: 18,
          }}
        >
          <div>
            <span className="badge badge-rose" style={{ marginBottom: 6 }}>
              <ShieldAlert size={13} /> Acil Müdahale Modu
            </span>
            <h2 style={{ fontSize: '1.35rem' }}>Dürtü Dalgasını Sörf Ederek Atlat</h2>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginTop: 4 }}>
              Bilimsel olarak bir istek dalgası ortalama 15–20 dakika içinde zirve yapıp kendiliğinden sönümlenir.
            </p>
          </div>
          <button className="btn btn-ghost" onClick={onClose} style={{ padding: 6 }}>
            <X size={20} />
          </button>
        </div>

        {/* 1. Dürtü Dalgası Sayacı + Nefes Rehberi */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 16,
            padding: 18,
            borderRadius: 14,
            backgroundColor: 'var(--bg-elevated)',
            border: '1px solid var(--border)',
            marginBottom: 18,
            alignItems: 'center',
          }}
        >
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 4 }}>
              Dürtü Sönümlenme Sayacı
            </div>
            <div
              style={{
                fontSize: '2.4rem',
                fontWeight: 800,
                fontFamily: 'Plus Jakarta Sans, sans-serif',
                color: 'var(--accent-primary)',
                letterSpacing: '0.02em',
              }}
            >
              {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
            </div>
            <button
              className="btn btn-secondary"
              onClick={() => setRunning(!running)}
              style={{ marginTop: 8, padding: '6px 14px', fontSize: '0.82rem' }}
            >
              {running ? <Pause size={14} /> : <Play size={14} />}
              {running ? 'Duraklat' : 'Devam Et'}
            </button>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
            }}
          >
            <div
              className="breathe-circle"
              style={{
                width: 82,
                height: 82,
                borderRadius: '50%',
                backgroundColor: 'var(--accent-soft)',
                border: '2px solid var(--accent-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--accent-primary)',
              }}
            >
              <Wind size={28} />
            </div>
            <div style={{ fontSize: '0.9rem', fontWeight: 600 }}>{breathPhase}</div>
          </div>
        </div>

        {/* 2. Anlık Ortam Değiştirici Mikro Eylemler */}
        <div style={{ marginBottom: 18 }}>
          <h3 style={{ fontSize: '0.96rem', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
            <Activity size={16} color="var(--accent-primary)" />
            Şimdi Yapabileceğin 3 Dakikalık Mikro Eylemler
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {microActions.map((act) => {
              const active = selectedAction === act.title;
              return (
                <button
                  key={act.title}
                  type="button"
                  onClick={() => setSelectedAction(act.title)}
                  style={{
                    textAlign: 'left',
                    padding: '11px 14px',
                    borderRadius: 12,
                    backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                    border: `1px solid ${active ? 'var(--accent-primary)' : 'var(--border)'}`,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>{act.title}</span>
                    <span className="badge badge-accent">{act.duration}</span>
                  </div>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                    {act.reason}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Tetikleyici Kaydı & Sonuç */}
        <div
          style={{
            paddingTop: 16,
            borderTop: '1px solid var(--border)',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div>
            <p style={{ fontSize: '0.84rem', fontWeight: 600, marginBottom: 8 }}>
              Bu isteği en çok ne tetikledi?
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {TRIGGERS.map((tr) => (
                <button
                  key={tr}
                  type="button"
                  className={`chip ${selectedTrigger === tr ? 'selected' : ''}`}
                  onClick={() => setSelectedTrigger(tr)}
                  style={{ padding: '7px 12px', fontSize: '0.82rem' }}
                >
                  {tr}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 4 }}>
            <button
              type="button"
              className="btn btn-primary"
              style={{ flex: 1, minWidth: 200 }}
              onClick={() => onLogCraving(selectedTrigger, 'survived', selectedAction)}
            >
              <CheckCircle2 size={17} />
              Dalgayı Atlattım (+Direnç Puanı)
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ flex: 1, minWidth: 200 }}
              onClick={() => onLogCraving(selectedTrigger, 'lapse', selectedAction)}
            >
              <HeartHandshake size={17} />
              Sapma Oldu (Sıfırlamadan Devam Et)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
