import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Clock,
  CloudRain,
  ExternalLink,
  Lock,
  MapPin,
  Plus,
  RefreshCw,
  Shuffle,
  Sparkles,
  Sun,
  Trash2,
  Utensils,
} from 'lucide-react';
import { computeFreeWindows } from '../engine/scheduleBuilder';
import type {
  ActivityDomain,
  FixedBlock,
  NearbyPlace,
  ScheduleBlock,
  UserProfile,
  WeatherSnapshot,
} from '../types';

interface DailyScheduleViewProps {
  profile: UserProfile;
  schedule: ScheduleBlock[];
  weather: WeatherSnapshot | null;
  nearbyPlaces: NearbyPlace[];
  loadingLive: boolean;
  onToggleBlock: (blockId: string) => void;
  onSwapBlock: (blockId: string) => void;
  onRegenerateAll: () => void;
  onRefreshLive: () => void;
  onChangeRadiusKm: (km: number) => void;
  onUpdateFixedBlocks: (blocks: FixedBlock[]) => void;
  onAddCustomBlock: (
    title: string,
    startTime: string,
    endTime: string,
    points: 1 | 2 | 3
  ) => void;
  onStartNewDay: () => void;
}

const DOMAIN_BADGE: Record<ActivityDomain, string> = {
  essential: 'badge-amber',
  outdoor_local: 'badge-emerald',
  media: 'badge-indigo',
  unexpected_home: 'badge-accent',
  kitchen: 'badge-amber',
  creative: 'badge-indigo',
  body_mind: 'badge-emerald',
  social: 'badge-rose',
  learn_read: 'badge-accent',
};

export const DailyScheduleView: React.FC<DailyScheduleViewProps> = ({
  profile,
  schedule,
  weather,
  nearbyPlaces,
  loadingLive,
  onToggleBlock,
  onSwapBlock,
  onRegenerateAll,
  onRefreshLive,
  onChangeRadiusKm,
  onUpdateFixedBlocks,
  onAddCustomBlock,
  onStartNewDay,
}) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [showFixedEditor, setShowFixedEditor] = useState(false);

  const [customTitle, setCustomTitle] = useState('');
  const [customStart, setCustomStart] = useState('20:00');
  const [customEnd, setCustomEnd] = useState('20:45');
  const [customPoints, setCustomPoints] = useState<1 | 2 | 3>(2);

  const [newFixTitle, setNewFixTitle] = useState('');
  const [newFixStart, setNewFixStart] = useState('14:00');
  const [newFixEnd, setNewFixEnd] = useState('15:00');

  const freeSummary = useMemo(
    () =>
      computeFreeWindows(profile.wakeTime, profile.sleepTime, profile.fixedBlocks),
    [profile.wakeTime, profile.sleepTime, profile.fixedBlocks]
  );

  const freeHours = Math.floor(freeSummary.totalFreeMinutes / 60);
  const freeMins = freeSummary.totalFreeMinutes % 60;

  const actionableBlocks = schedule.filter((b) => b.points > 0);
  const totalPoints = actionableBlocks.reduce((s, b) => s + b.points, 0);
  const earnedPoints = actionableBlocks
    .filter((b) => b.completed)
    .reduce((s, b) => s + b.points, 0);
  const completionPct =
    totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0;
  const thresholdMet = completionPct >= 55;

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTitle.trim()) return;
    onAddCustomBlock(customTitle.trim(), customStart, customEnd, customPoints);
    setCustomTitle('');
    setShowAddForm(false);
  };

  const handleAddFixed = () => {
    if (!newFixTitle.trim()) return;
    const next: FixedBlock[] = [
      ...profile.fixedBlocks,
      {
        id: `fix-${Date.now()}`,
        title: newFixTitle.trim(),
        startTime: newFixStart,
        endTime: newFixEnd,
        type: 'other',
      },
    ];
    onUpdateFixedBlocks(next);
    setNewFixTitle('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Canlı Konum, Hava, Boş Zaman & Başarı Barajı Kartı */}
      <div className="card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 12,
            flexWrap: 'wrap',
            marginBottom: 14,
          }}
        >
          <div>
            <h2 style={{ fontSize: '1.18rem', marginBottom: 6 }}>
              Tam Gün Zaman Çizelgen ({profile.wakeTime} – {profile.sleepTime})
            </h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <span className="badge badge-accent">
                <Clock size={13} />
                Net Boş Zaman: {freeHours} sa {freeMins} dk
              </span>
              <span className="badge badge-emerald">
                <MapPin size={13} />
                {profile.location.cityLabel} ({nearbyPlaces.length} gerçek mekan)
              </span>
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: '0.78rem',
                  color: 'var(--text-secondary)',
                }}
              >
                <span>Yarıçap:</span>
                <select
                  value={profile.location.searchRadiusKm}
                  onChange={(e) => onChangeRadiusKm(Number(e.target.value))}
                  style={{ padding: '4px 8px', fontSize: '0.78rem', borderRadius: 8 }}
                >
                  <option value={0.5}>500 m (Çok Yakın)</option>
                  <option value={1}>1 km (Yürüme)</option>
                  <option value={3}>3 km (Semt)</option>
                  <option value={10}>10 km (İlçe)</option>
                  <option value={15}>15 km (Şehir)</option>
                  <option value={25}>25 km</option>
                  <option value={50}>50 km (Göl/Doğa)</option>
                  <option value={100}>100 km (Günübirlik)</option>
                </select>
              </label>
              {weather && (
                <span className={`badge ${weather.isRainyOrBad ? 'badge-amber' : 'badge-indigo'}`}>
                  {weather.isRainyOrBad ? <CloudRain size={13} /> : <Sun size={13} />}
                  {weather.temperature}°C • {weather.description}
                </span>
              )}
              {loadingLive && (
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Çevre & canlı içerikler güncelleniyor...
                </span>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              className="btn btn-secondary"
              onClick={onRegenerateAll}
              style={{ padding: '8px 12px', fontSize: '0.82rem' }}
              title="Tüm boş saatlere yepyeni öneriler ata"
            >
              <Shuffle size={14} />
              Günü Yeniden Dağıt
            </button>
            <button
              className="btn btn-secondary"
              onClick={onRefreshLive}
              style={{ padding: '8px 12px', fontSize: '0.82rem' }}
            >
              <RefreshCw size={14} />
              Çevreyi Yenile
            </button>
            <button
              className="btn btn-secondary"
              onClick={() => setShowFixedEditor(!showFixedEditor)}
              style={{ padding: '8px 12px', fontSize: '0.82rem' }}
            >
              <Clock size={14} />
              Sabit Saatler
            </button>
            <button
              className="btn btn-secondary"
              onClick={() => setShowAddForm(!showAddForm)}
              style={{ padding: '8px 12px', fontSize: '0.82rem' }}
            >
              <Plus size={14} />
              Özel Blok
            </button>
            <button
              className="btn btn-ghost"
              onClick={onStartNewDay}
              style={{ padding: '8px 10px', fontSize: '0.82rem' }}
            >
              Yeni Güne Geç
            </button>
          </div>
        </div>

        {/* Esnek Başarı Barajı */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 7,
            fontSize: '0.84rem',
          }}
        >
          <span>
            Tamamlanan: <strong>{earnedPoints}</strong> / {totalPoints} Puan ({completionPct}%)
          </span>
          <span className={`badge ${thresholdMet ? 'badge-emerald' : 'badge-amber'}`}>
            {thresholdMet ? (
              <>
                <Sparkles size={13} /> %55 Esnek Baraj Aşıldı!
              </>
            ) : (
              'Ödül Barajı: %55'
            )}
          </span>
        </div>

        <div className="progress-track" style={{ height: 11 }}>
          <div className="progress-fill" style={{ width: `${completionPct}%` }} />
          <div
            style={{
              position: 'absolute',
              left: '55%',
              top: 0,
              bottom: 0,
              width: 2,
              backgroundColor: 'var(--amber)',
            }}
          />
        </div>

        {/* Sabit Saat Düzenleyici */}
        {showFixedEditor && (
          <div
            style={{
              marginTop: 16,
              paddingTop: 16,
              borderTop: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>
              Sabit Meşguliyet Blokları (değiştirince boş saatler otomatik yeniden planlanır)
            </div>
            {profile.fixedBlocks.map((fb) => (
              <div
                key={fb.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '8px 12px',
                  borderRadius: 10,
                  backgroundColor: 'var(--bg-elevated)',
                }}
              >
                <span style={{ fontSize: '0.86rem' }}>
                  <strong>{fb.title}</strong> ({fb.startTime} – {fb.endTime})
                </span>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() =>
                    onUpdateFixedBlocks(profile.fixedBlocks.filter((item) => item.id !== fb.id))
                  }
                  style={{ padding: 5 }}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                type="text"
                value={newFixTitle}
                onChange={(e) => setNewFixTitle(e.target.value)}
                placeholder="Sabit blok adı..."
                style={{ flex: 1, minWidth: 160 }}
              />
              <input type="time" value={newFixStart} onChange={(e) => setNewFixStart(e.target.value)} />
              <input type="time" value={newFixEnd} onChange={(e) => setNewFixEnd(e.target.value)} />
              <button type="button" className="btn btn-primary" onClick={handleAddFixed}>
                Ekle & Yenile
              </button>
            </div>
          </div>
        )}

        {/* Özel Blok Ekleme Formu */}
        {showAddForm && (
          <form
            onSubmit={handleAddCustom}
            style={{
              marginTop: 16,
              paddingTop: 16,
              borderTop: '1px solid var(--border)',
              display: 'flex',
              gap: 8,
              flexWrap: 'wrap',
            }}
          >
            <input
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder="Örn: Sahilde 45 dk yürüyüş..."
              style={{ flex: 1, minWidth: 180 }}
            />
            <input type="time" value={customStart} onChange={(e) => setCustomStart(e.target.value)} />
            <input type="time" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} />
            <select
              value={customPoints}
              onChange={(e) => setCustomPoints(Number(e.target.value) as 1 | 2 | 3)}
            >
              <option value={1}>1 Puan</option>
              <option value={2}>2 Puan</option>
              <option value={3}>3 Puan</option>
            </select>
            <button type="submit" className="btn btn-primary">
              Ekle
            </button>
          </form>
        )}
      </div>

      {/* Saat Saat Zaman Çizelgesi */}
      <div className="card" style={{ padding: 18 }}>
        <div className="timeline-list">
          {schedule.map((block) => {
            const isFixed = block.kind === 'fixed';
            const isEssential = block.kind === 'essential';

            return (
              <div key={block.id} className="timeline-row">
                <div className="timeline-time">
                  <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                    {block.startTime} – {block.endTime}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    {block.durationMinutes} dk
                  </div>
                </div>

                <div
                  className={`timeline-card ${isFixed ? 'fixed' : ''} ${
                    isEssential ? 'essential' : ''
                  } ${block.completed ? 'completed' : ''}`}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, flex: 1 }}>
                      {isFixed ? (
                        <div style={{ marginTop: 3, color: 'var(--text-muted)' }}>
                          <Lock size={17} />
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onToggleBlock(block.id)}
                          style={{
                            marginTop: 2,
                            color: block.completed
                              ? 'var(--accent-primary)'
                              : isEssential
                              ? 'var(--amber)'
                              : 'var(--text-muted)',
                            flexShrink: 0,
                          }}
                          title={block.completed ? 'Tamamlandı işaretini kaldır' : 'Tamamlandı olarak işaretle'}
                        >
                          {block.completed ? <CheckCircle2 size={21} /> : <Circle size={21} />}
                        </button>
                      )}

                      <div style={{ flex: 1 }}>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            flexWrap: 'wrap',
                            marginBottom: 4,
                          }}
                        >
                          <span
                            style={{
                              fontWeight: 700,
                              fontSize: '0.94rem',
                              textDecoration: block.completed ? 'line-through' : 'none',
                              opacity: block.completed ? 0.78 : 1,
                            }}
                          >
                            {isEssential && (
                              <Utensils
                                size={14}
                                style={{ display: 'inline', marginRight: 6, color: 'var(--amber)' }}
                              />
                            )}
                            {block.title}
                          </span>
                        </div>

                        <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                          {block.description}
                        </p>

                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 6,
                            flexWrap: 'wrap',
                            marginTop: 8,
                          }}
                        >
                          <span className={`badge ${DOMAIN_BADGE[block.domain]}`}>
                            {block.sourceTag}
                          </span>
                          {block.meta && (
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                              {block.meta}
                            </span>
                          )}
                          {block.points > 0 && (
                            <span className="badge badge-amber">+{block.points} Puan</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {!isFixed && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                        {block.externalUrl && (
                          <a
                            href={block.externalUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-secondary"
                            style={{ padding: '6px 10px', fontSize: '0.76rem', textDecoration: 'none' }}
                            title="Haritada veya kaynakta aç"
                          >
                            <ExternalLink size={13} />
                            <span className="hide-mobile">
                              {block.domain === 'outdoor_local' ? 'Yol Tarifi' : 'Aç'}
                            </span>
                          </a>
                        )}
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => onSwapBlock(block.id)}
                          style={{ padding: '6px 10px', fontSize: '0.76rem' }}
                          title="Bu saate başka bir fikir öner"
                        >
                          <Shuffle size={13} />
                          <span className="hide-mobile">Değiştir</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
