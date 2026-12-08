import React, { useEffect, useState } from 'react';
import { Flame, Play } from 'lucide-react';
import { RECOVERY_PHASES } from '../engine/personalization';

interface NeuroCounterCardProps {
  journeyStartedAt?: string | null;
  cleanDays: number;
  currentPhase: 1 | 2 | 3 | 4;
  onStartJourney: () => void;
}

const MILESTONES = [7, 21, 45, 90];

export const NeuroCounterCard: React.FC<NeuroCounterCardProps> = ({
  journeyStartedAt,
  cleanDays,
  currentPhase,
  onStartJourney,
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!journeyStartedAt) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [journeyStartedAt]);

  const phaseInfo = RECOVERY_PHASES.find((p) => p.phase === currentPhase);

  if (!journeyStartedAt) {
    return (
      <section
        style={{
          backgroundColor: 'var(--nav-bg)',
          color: 'var(--nav-ink)',
          borderRadius: 24,
          padding: '18px 18px',
          boxShadow: 'var(--shadow-md)',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              backgroundColor: 'rgba(242, 139, 91, 0.2)',
              color: 'var(--accent-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Flame size={20} />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.98rem' }}>
              Nöro-Dönüşümün Başlamaya Hazır
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--nav-muted)' }}>
              Beynini sıfırladığın anı kaydet; geçen her günü ve saati canlı takip et.
            </div>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={onStartJourney}
          style={{ width: '100%', padding: '12px 16px' }}
        >
          <Play size={16} fill="currentColor" />
          Nöro-Dönüşüm Sayacını Başlat
        </button>
      </section>
    );
  }

  const startMs = new Date(journeyStartedAt).getTime();
  const diffSec = Math.max(0, Math.floor((nowMs - startMs) / 1000));
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;

  const displayDay = Math.max(cleanDays, days + 1);
  const nextMilestone = MILESTONES.find((m) => displayDay <= m) ?? 90;
  const milestonePct = Math.min(100, Math.round((displayDay / nextMilestone) * 100));

  const startedLabel = new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'short',
  }).format(new Date(startMs));

  return (
    <section
      style={{
        backgroundColor: 'var(--nav-bg)',
        color: 'var(--nav-ink)',
        borderRadius: 24,
        padding: '16px 18px',
        boxShadow: 'var(--shadow-md)',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
          <span
            style={{
              width: 9,
              height: 9,
              borderRadius: '50%',
              backgroundColor: 'var(--accent-primary)',
              boxShadow: '0 0 0 4px rgba(242, 139, 91, 0.25)',
            }}
          />
          <span
            style={{
              fontSize: '0.75rem',
              fontWeight: 700,
              letterSpacing: '0.02em',
              color: 'var(--accent-primary)',
            }}
          >
            NÖRO-DÖNÜŞÜM AKTİF
          </span>
        </div>

        <span
          style={{
            fontSize: '0.72rem',
            fontWeight: 600,
            padding: '3px 9px',
            borderRadius: 999,
            backgroundColor: 'rgba(255, 255, 255, 0.1)',
            color: 'var(--nav-ink)',
          }}
        >
          {startedLabel} tarihinde başladı
        </span>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          gap: 10,
          flexWrap: 'wrap',
        }}
      >
        <div
          style={{
            fontFamily: "'Plus Jakarta Sans', sans-serif",
            fontSize: '1.65rem',
            fontWeight: 800,
            letterSpacing: '-0.02em',
            lineHeight: 1.1,
          }}
        >
          {displayDay}. Gün
        </div>

        <div
          style={{
            fontFamily: "'Inter', monospace",
            fontVariantNumeric: 'tabular-nums',
            fontSize: '0.84rem',
            fontWeight: 700,
            color: 'rgba(255, 255, 255, 0.85)',
          }}
        >
          {days > 0 ? `${days}g · ` : ''}
          {String(hours).padStart(2, '0')} sa {String(mins).padStart(2, '0')} dk{' '}
          {String(secs).padStart(2, '0')} sn
        </div>
      </div>

      <div>
        <div
          style={{
            width: '100%',
            height: 6,
            borderRadius: 999,
            backgroundColor: 'rgba(255, 255, 255, 0.14)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${milestonePct}%`,
              height: '100%',
              borderRadius: 999,
              backgroundColor: 'var(--accent-primary)',
              transition: 'width 0.35s ease',
            }}
          />
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '0.73rem',
            color: 'var(--nav-muted)',
            marginTop: 6,
            gap: 8,
          }}
        >
          <span>{phaseInfo?.title ?? `Faz ${currentPhase}`}</span>
          <span>Hedef: {nextMilestone}. Gün</span>
        </div>
      </div>
    </section>
  );
};
