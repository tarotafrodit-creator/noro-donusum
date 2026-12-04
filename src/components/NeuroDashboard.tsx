import React, { useState } from 'react';
import {
  Activity,
  BrainCircuit,
  CalendarCheck,
  HeartHandshake,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import type { CravingLog, NeuroMetrics, TriggerEmotion } from '../types';
import { RECOVERY_PHASES } from '../engine/personalization';

interface NeuroDashboardProps {
  metrics: NeuroMetrics;
  cravingLogs: CravingLog[];
  todayCompletionPct: number;
  onRecordLapse: (trigger: TriggerEmotion) => void;
}

const TRIGGERS: TriggerEmotion[] = [
  'Can Sıkıntısı',
  'Stres / Kaygı',
  'Yalnızlık',
  'Aşırı Yorgunluk',
];

export const NeuroDashboard: React.FC<NeuroDashboardProps> = ({
  metrics,
  cravingLogs,
  todayCompletionPct,
  onRecordLapse,
}) => {
  const [showLapseBox, setShowLapseBox] = useState(false);
  const [lapseTrigger, setLapseTrigger] = useState<TriggerEmotion>('Stres / Kaygı');

  const overallTaskAvg =
    metrics.totalTasksAssigned > 0
      ? Math.round((metrics.totalCompletedTasks / metrics.totalTasksAssigned) * 100)
      : todayCompletionPct;

  // En sık tetikleyici analizi
  const triggerCounts = cravingLogs.reduce<Record<string, number>>((acc, log) => {
    acc[log.triggerEmotion] = (acc[log.triggerEmotion] || 0) + 1;
    return acc;
  }, {});
  const topTrigger = Object.entries(triggerCounts).sort((a, b) => b[1] - a[1])[0];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Üçlü Gösterge Paneli (Nöro-Adaptasyon Endeksi) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 14,
        }}
      >
        <div className="card" style={{ padding: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--accent-primary)', marginBottom: 8 }}>
            <CalendarCheck size={18} />
            <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>Uyarandan Uzak Kalma</span>
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800 }}>
            {metrics.cleanDays} Gün
          </div>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 4 }}>
            Eski sinaptik bağın zayıflama süresi (Sapmalar günü sıfırlamaz).
          </p>
        </div>

        <div className="card" style={{ padding: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--emerald)', marginBottom: 8 }}>
            <TrendingUp size={18} />
            <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>Alternatif Davranış Skoru</span>
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800 }}>
            %{Math.max(overallTaskAvg, todayCompletionPct)}
          </div>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 4 }}>
            Sağlıklı görevlerle yeni sinaptik yolların güçlenme oranı.
          </p>
        </div>

        <div className="card" style={{ padding: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--indigo)', marginBottom: 8 }}>
            <ShieldCheck size={18} />
            <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>Direnç / Kriz Yönetimi</span>
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800 }}>
            {metrics.crisesSurvived} Atlatılan Kriz
          </div>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 4 }}>
            Acil müdahale ile eyleme dönüşmeden sönümlenen istekler.
          </p>
        </div>
      </div>

      {/* 4 Aşamalı Bilimsel İyileşme Fazları */}
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
          <BrainCircuit size={20} color="var(--accent-primary)" />
          <h3 style={{ fontSize: '1.08rem' }}>4 Aşamalı Nöro-Adaptasyon Modeli</h3>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {RECOVERY_PHASES.map((p) => {
            const isCurrent = metrics.currentPhase === p.phase;
            const isCompleted = metrics.currentPhase > p.phase;
            return (
              <div
                key={p.phase}
                style={{
                  padding: '13px 16px',
                  borderRadius: 12,
                  backgroundColor: isCurrent ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                  border: `1px solid ${isCurrent ? 'var(--accent-primary)' : 'var(--border)'}`,
                  opacity: !isCurrent && !isCompleted ? 0.72 : 1,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    flexWrap: 'wrap',
                    marginBottom: 4,
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>
                    Faz {p.phase}: {p.title}
                  </div>
                  <span className={`badge ${isCurrent ? 'badge-accent' : isCompleted ? 'badge-emerald' : 'badge-indigo'}`}>
                    {isCurrent ? `Aktif • ${p.dayRange}` : isCompleted ? 'Tamamlandı' : p.dayRange}
                  </span>
                </div>
                <p style={{ fontSize: '0.83rem', color: 'var(--text-secondary)' }}>
                  <strong>Odak:</strong> {p.focus}
                </p>
                <p style={{ fontSize: '0.79rem', color: 'var(--text-muted)', marginTop: 3 }}>
                  {p.neuroExplanation}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Kayma vs. Nüks Koruması + Tetikleyici Özeti */}
      <div className="card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <HeartHandshake size={19} color="var(--amber)" />
              <h3 style={{ fontSize: '1.02rem' }}>"Kayma vs. Nüks" Koruması</h3>
            </div>
            <p style={{ fontSize: '0.83rem', color: 'var(--text-secondary)' }}>
              Tek bir hata tüm emeğini silmez. Sapma yaşarsan bunu yargısızca analiz edip kaldığın yerden devam et.
            </p>
          </div>
          <button
            className="btn btn-secondary"
            onClick={() => setShowLapseBox(!showLapseBox)}
            style={{ fontSize: '0.84rem' }}
          >
            Sapma (Lapse) Kaydet
          </button>
        </div>

        {showLapseBox && (
          <div
            style={{
              marginTop: 14,
              paddingTop: 14,
              borderTop: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <p style={{ fontSize: '0.84rem', fontWeight: 600 }}>
              O anki temel tetikleyici neydi? (İlerlemen sıfırlanmayacak)
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {TRIGGERS.map((tr) => (
                <button
                  key={tr}
                  type="button"
                  className={`chip ${lapseTrigger === tr ? 'selected' : ''}`}
                  onClick={() => setLapseTrigger(tr)}
                  style={{ padding: '7px 12px', fontSize: '0.82rem' }}
                >
                  {tr}
                </button>
              ))}
            </div>
            <div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  onRecordLapse(lapseTrigger);
                  setShowLapseBox(false);
                }}
              >
                Analiz Olarak Kaydet ve Devam Et
              </button>
            </div>
          </div>
        )}

        {(cravingLogs.length > 0 || metrics.lapsesCount > 0) && (
          <div
            style={{
              marginTop: 14,
              padding: '10px 14px',
              borderRadius: 10,
              backgroundColor: 'var(--bg-elevated)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 8,
              fontSize: '0.82rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Activity size={15} color="var(--accent-primary)" />
              <span>
                Kayıtlı Kriz/Sapma: <strong>{cravingLogs.length}</strong> • Kaydedilen Sapma:{' '}
                <strong>{metrics.lapsesCount}</strong>
              </span>
            </div>
            {topTrigger && (
              <span className="badge badge-amber">
                En Sık Tetikleyici: {topTrigger[0]} ({topTrigger[1]}x)
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
