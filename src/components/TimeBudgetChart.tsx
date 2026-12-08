import React from 'react';
import { Minus, Plus } from 'lucide-react';
import type { DailyTimeBudget } from '../types';

interface TimeBudgetChartProps {
  value: DailyTimeBudget;
  totalFreeMinutes: number;
  onChange: (next: DailyTimeBudget) => void;
}

interface BudgetRowConfig {
  key: keyof DailyTimeBudget;
  question: string;
  shortLabel: string;
  color: string;
  max: number;
}

const BUDGET_ROWS: BudgetRowConfig[] = [
  {
    key: 'focusStudyHours',
    question: 'Günde kaç saat bir konu üzerinde çalışmak istersin?',
    shortLabel: 'Odak / Çalışma',
    color: '#2F8F6B',
    max: 6,
  },
  {
    key: 'outdoorSportHours',
    question: 'Günde kaç saat yürüyüş / dış mekan istersin?',
    shortLabel: 'Dışarı / Hareket',
    color: '#D97736',
    max: 4,
  },
  {
    key: 'mediaHours',
    question: 'Günde kaç saat dizi / film izlemek istersin?',
    shortLabel: 'Dizi / Film',
    color: '#6366F1',
    max: 4,
  },
  {
    key: 'socialMediaHours',
    question: 'Günde kaç saat telefon / sosyal medya kullanmak istersin?',
    shortLabel: 'Sosyal Medya',
    color: '#F28B5B',
    max: 3,
  },
];

function formatHours(h: number): string {
  if (h === 0) return '0 dk';
  if (Number.isInteger(h)) return `${h} sa`;
  return `${h.toFixed(1)} sa`;
}

export const TimeBudgetChart: React.FC<TimeBudgetChartProps> = ({
  value,
  totalFreeMinutes,
  onChange,
}) => {
  const freeHoursTotal = Math.max(0.5, Number((totalFreeMinutes / 60).toFixed(1)));
  const allocatedHours =
    value.focusStudyHours +
    value.outdoorSportHours +
    value.mediaHours +
    value.socialMediaHours;
  const remainingHours = Math.max(0, Number((freeHoursTotal - allocatedHours).toFixed(1)));
  const overAllocated = allocatedHours > freeHoursTotal;

  // SVG Ring (circumference = 2 * PI * 76)
  const radius = 76;
  const circumference = 2 * Math.PI * radius;
  const ringTotal = Math.max(allocatedHours + remainingHours, 1);

  const segments: { color: string; length: number; offset: number }[] = [];
  let cursor = 0;
  for (const row of BUDGET_ROWS) {
    const val = value[row.key];
    if (val > 0) {
      const segLen = (val / ringTotal) * circumference;
      segments.push({ color: row.color, length: segLen, offset: cursor });
      cursor += segLen;
    }
  }
  if (remainingHours > 0) {
    const remLen = (remainingHours / ringTotal) * circumference;
    segments.push({ color: 'var(--bg-stone)', length: remLen, offset: cursor });
  }

  const adjust = (key: keyof DailyTimeBudget, max: number, delta: number) => {
    const nextVal = Math.max(0, Math.min(max, Math.round((value[key] + delta) * 2) / 2));
    onChange({ ...value, [key]: nextVal });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Etkileşimli Halka Chart */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          padding: '14px 12px',
          borderRadius: 22,
          backgroundColor: 'var(--bg-elevated)',
          gap: 10,
        }}
      >
        <div style={{ position: 'relative', width: 196, height: 196 }}>
          <svg
            viewBox="0 0 220 220"
            style={{ width: '100%', height: '100%', transform: 'rotate(-90deg)' }}
            aria-label="Günlük zaman dağılımı grafiği"
          >
            <circle
              cx={110}
              cy={110}
              r={radius}
              fill="none"
              stroke="var(--bg-stone)"
              strokeWidth={24}
            />
            {segments.map((seg, idx) => (
              <circle
                key={idx}
                cx={110}
                cy={110}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={24}
                strokeDasharray={`${Math.max(0, seg.length - 3)} ${circumference}`}
                strokeDashoffset={-seg.offset}
                strokeLinecap="round"
                style={{ transition: 'stroke-dasharray 0.25s ease, stroke-dashoffset 0.25s ease' }}
              />
            ))}
          </svg>

          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              padding: 20,
            }}
          >
            <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)' }}>
              Planlanan
            </span>
            <span
              style={{
                fontFamily: "'Plus Jakarta Sans', sans-serif",
                fontSize: '1.65rem',
                fontWeight: 800,
                lineHeight: 1.1,
                color: overAllocated ? 'var(--amber)' : 'var(--text-primary)',
              }}
            >
              {formatHours(allocatedHours)}
            </span>
            <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-secondary)', marginTop: 2 }}>
              / {formatHours(freeHoursTotal)} boş
            </span>
          </div>
        </div>

        {/* Renkli Özet Etiketler */}
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>
          {BUDGET_ROWS.map((row) => (
            <span
              key={row.key}
              className="badge badge-stone"
              style={{ fontSize: '0.72rem', gap: 5 }}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  backgroundColor: row.color,
                  display: 'inline-block',
                }}
              />
              {row.shortLabel}: {formatHours(value[row.key])}
            </span>
          ))}
        </div>

        <p
          style={{
            fontSize: '0.77rem',
            fontWeight: 600,
            color: overAllocated ? 'var(--amber)' : 'var(--text-secondary)',
            textAlign: 'center',
          }}
        >
          {overAllocated
            ? `Seçtiğin toplam (${formatHours(allocatedHours)}) net boş zamanını aşıyor; planı önceliğine göre sığdıracağız.`
            : `Kalan ${formatHours(remainingHours)} diğer dinlenme, ev keşfi ve sürpriz bloklara ayrılacak.`}
        </p>
      </div>

      {/* Dokunmatik Mobil Kontroller (iPhone & Android uyumlu) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {BUDGET_ROWS.map((row) => {
          const val = value[row.key];
          return (
            <div
              key={row.key}
              style={{
                padding: '12px 14px',
                borderRadius: 18,
                backgroundColor: 'var(--bg-elevated)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1 }}>
                  <span
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: '50%',
                      backgroundColor: row.color,
                      flexShrink: 0,
                    }}
                  />
                  <span style={{ fontSize: '0.84rem', fontWeight: 600, lineHeight: 1.3 }}>
                    {row.question}
                  </span>
                </div>

                <span
                  className="badge"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border)',
                    color: 'var(--text-primary)',
                    fontWeight: 700,
                    minWidth: 54,
                    justifyContent: 'center',
                  }}
                >
                  {formatHours(val)}
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <button
                  type="button"
                  onClick={() => adjust(row.key, row.max, -0.5)}
                  disabled={val <= 0}
                  aria-label={`${row.shortLabel} azalt`}
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: '50%',
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: val <= 0 ? 0.45 : 1,
                    flexShrink: 0,
                  }}
                >
                  <Minus size={15} />
                </button>

                <input
                  type="range"
                  min={0}
                  max={row.max}
                  step={0.5}
                  value={val}
                  onChange={(e) =>
                    onChange({ ...value, [row.key]: Number(e.target.value) })
                  }
                  style={{ flex: 1, accentColor: row.color }}
                />

                <button
                  type="button"
                  onClick={() => adjust(row.key, row.max, 0.5)}
                  disabled={val >= row.max}
                  aria-label={`${row.shortLabel} artır`}
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: '50%',
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: val >= row.max ? 0.45 : 1,
                    flexShrink: 0,
                  }}
                >
                  <Plus size={15} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
