import React from 'react';
import { Flame, Sparkles } from 'lucide-react';

interface SegmentedArcGaugeProps {
  earnedPoints: number;
  totalPoints: number;
  completionPct: number;
  dateLabel: string;
  freeHoursText: string;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function createWedgePath(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startDeg: number,
  endDeg: number
) {
  const p1 = polarToCartesian(cx, cy, rOuter, startDeg);
  const p2 = polarToCartesian(cx, cy, rOuter, endDeg);
  const p3 = polarToCartesian(cx, cy, rInner, endDeg);
  const p4 = polarToCartesian(cx, cy, rInner, startDeg);

  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 0 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 0 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export const SegmentedArcGauge: React.FC<SegmentedArcGaugeProps> = ({
  earnedPoints,
  totalPoints,
  completionPct,
  dateLabel,
  freeHoursText,
}) => {
  const segments = 10;
  const filledCount = Math.min(segments, Math.round((completionPct / 100) * segments));
  const rewardUnlocked = completionPct >= 55;

  const cx = 160;
  const cy = 154;
  const rInner = 92;
  const rOuter = 123;
  const startBase = -187;
  const step = 20;
  const segSpan = 11.5;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        padding: '6px 8px 4px',
        position: 'relative',
      }}
    >
      <svg
        viewBox="0 0 320 182"
        style={{ width: '100%', maxWidth: 320, height: 'auto', overflow: 'visible' }}
        aria-label={`Günlük ilerleme: %${completionPct}`}
      >
        {Array.from({ length: segments }).map((_, idx) => {
          const s = startBase + idx * step;
          const e = s + segSpan;
          const isFilled = idx < filledCount;
          const fillColor = isFilled ? 'var(--accent-primary)' : 'var(--bg-stone)';

          return (
            <path
              key={idx}
              d={createWedgePath(cx, cy, rInner, rOuter, s, e)}
              fill={fillColor}
              stroke={fillColor}
              strokeWidth={10}
              strokeLinejoin="round"
              style={{
                transition: 'fill 0.28s ease, stroke 0.28s ease',
              }}
            />
          );
        })}
      </svg>

      {/* Merkez Bilgi Bloğu */}
      <div
        style={{
          marginTop: -96,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          paddingBottom: 10,
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            color: rewardUnlocked ? 'var(--emerald)' : 'var(--accent-primary)',
            marginBottom: 2,
          }}
        >
          {rewardUnlocked ? <Sparkles size={15} /> : <Flame size={15} />}
          <span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
            {dateLabel}
          </span>
        </div>

        <div
          style={{
            fontFamily: "'Plus Jakarta Sans', sans-serif",
            fontSize: '2.05rem',
            fontWeight: 800,
            lineHeight: 1.08,
            letterSpacing: '-0.03em',
            color: 'var(--text-primary)',
          }}
        >
          %{completionPct}
        </div>

        <div
          style={{
            fontSize: '0.8rem',
            fontWeight: 600,
            color: rewardUnlocked ? 'var(--emerald)' : 'var(--accent-primary)',
            marginTop: 3,
          }}
        >
          {earnedPoints} / {totalPoints} Puan • {rewardUnlocked ? 'Ödül Açık!' : 'Baraj %55'}
        </div>

        <div
          style={{
            fontSize: '0.72rem',
            color: 'var(--text-muted)',
            marginTop: 2,
          }}
        >
          Boş zaman: {freeHoursText}
        </div>
      </div>
    </div>
  );
};
