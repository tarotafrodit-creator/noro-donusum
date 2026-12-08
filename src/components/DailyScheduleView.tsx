import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  CloudRain,
  Coffee,
  Dumbbell,
  ExternalLink,
  Film,
  GripVertical,
  Lock,
  MapPin,
  Moon,
  Plus,
  RefreshCw,
  Shuffle,
  Sliders,
  Sparkles,
  Sun,
  Trash2,
  Users,
  Utensils,
} from 'lucide-react';
import {
  computeFreeWindows,
  recalculateScheduleOrder,
  toWakeRelativeMinutes,
} from '../engine/scheduleBuilder';
import { NeuroCounterCard } from './NeuroCounterCard';
import { SegmentedArcGauge } from './SegmentedArcGauge';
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
  journeyStartedAt?: string | null;
  cleanDays: number;
  currentPhase: 1 | 2 | 3 | 4;
  onStartJourney: () => void;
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
  onStartNewDay?: () => void;
  onReorderSchedule?: (nextSchedule: ScheduleBlock[]) => void;
}

const DOMAIN_STYLE: Record<
  ActivityDomain,
  { bg: string; color: string; icon: React.ReactNode }
> = {
  essential: {
    bg: 'rgba(217, 119, 54, 0.14)',
    color: 'var(--amber)',
    icon: <Utensils size={20} />,
  },
  outdoor_local: {
    bg: 'rgba(47, 143, 107, 0.14)',
    color: 'var(--emerald)',
    icon: <MapPin size={20} />,
  },
  media: {
    bg: 'rgba(99, 102, 241, 0.13)',
    color: 'var(--indigo)',
    icon: <Film size={20} />,
  },
  unexpected_home: {
    bg: 'var(--accent-primary-soft)',
    color: 'var(--accent-primary)',
    icon: <Sparkles size={20} />,
  },
  kitchen: {
    bg: 'rgba(217, 119, 54, 0.14)',
    color: 'var(--amber)',
    icon: <Coffee size={20} />,
  },
  creative: {
    bg: 'rgba(99, 102, 241, 0.13)',
    color: 'var(--indigo)',
    icon: <Sparkles size={20} />,
  },
  body_mind: {
    bg: 'rgba(47, 143, 107, 0.14)',
    color: 'var(--emerald)',
    icon: <Dumbbell size={20} />,
  },
  social: {
    bg: 'rgba(217, 91, 91, 0.14)',
    color: 'var(--rose)',
    icon: <Users size={20} />,
  },
  learn_read: {
    bg: 'var(--accent-primary-soft)',
    color: 'var(--accent-primary)',
    icon: <BookOpen size={20} />,
  },
};

export const DailyScheduleView: React.FC<DailyScheduleViewProps> = ({
  profile,
  schedule,
  weather,
  nearbyPlaces,
  loadingLive,
  journeyStartedAt,
  cleanDays,
  currentPhase,
  onStartJourney,
  onToggleBlock,
  onSwapBlock,
  onRegenerateAll,
  onRefreshLive,
  onChangeRadiusKm,
  onUpdateFixedBlocks,
  onAddCustomBlock,
  onReorderSchedule,
}) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [showFixedEditor, setShowFixedEditor] = useState(false);

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [previewSchedule, setPreviewSchedule] = useState<ScheduleBlock[] | null>(null);
  const cardRefs = useRef<Map<string, HTMLElement>>(new Map());
  const longPressTimerRef = useRef<number | null>(null);
  const pressStartPosRef = useRef<{ x: number; y: number } | null>(null);
  const draggingIdRef = useRef<string | null>(null);
  const previewScheduleRef = useRef<ScheduleBlock[] | null>(null);
  const didReorderRef = useRef(false);
  const lastClientYRef = useRef<number | null>(null);
  const autoScrollRafRef = useRef<number | null>(null);
  const wakeTimeRef = useRef(profile.wakeTime);
  wakeTimeRef.current = profile.wakeTime;
  const onReorderRef = useRef(onReorderSchedule);
  onReorderRef.current = onReorderSchedule;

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

  const sortedSchedule = useMemo(
    () =>
      [...schedule].sort(
        (a, b) =>
          toWakeRelativeMinutes(a.startTime, profile.wakeTime) -
          toWakeRelativeMinutes(b.startTime, profile.wakeTime)
      ),
    [schedule, profile.wakeTime]
  );

  const sortedScheduleRef = useRef(sortedSchedule);
  sortedScheduleRef.current = sortedSchedule;

  const clearLongPressTimer = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pressStartPosRef.current = null;
  };

  useEffect(() => {
    return () => {
      clearLongPressTimer();
      if (autoScrollRafRef.current !== null) {
        window.cancelAnimationFrame(autoScrollRafRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!draggingId) return;

    document.body.classList.add('is-reordering');
    window.getSelection()?.removeAllRanges();

    const handleSelectStart = (e: Event) => {
      e.preventDefault();
    };
    document.addEventListener('selectstart', handleSelectStart);

    const runAutoScroll = () => {
      const y = lastClientYRef.current;
      if (y !== null && draggingIdRef.current) {
        if (y < 85) {
          window.scrollBy(0, -10);
        } else if (y > window.innerHeight - 85) {
          window.scrollBy(0, 10);
        }
        autoScrollRafRef.current = window.requestAnimationFrame(runAutoScroll);
      } else {
        autoScrollRafRef.current = null;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (draggingIdRef.current) {
        e.preventDefault();
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      const activeId = draggingIdRef.current;
      const curList = previewScheduleRef.current;
      if (!activeId || !curList) return;

      lastClientYRef.current = e.clientY;
      if (autoScrollRafRef.current === null && (e.clientY < 85 || e.clientY > window.innerHeight - 85)) {
        autoScrollRafRef.current = window.requestAnimationFrame(runAutoScroll);
      }

      const currentIdx = curList.findIndex((b) => b.id === activeId);
      if (currentIdx === -1) return;

      let targetIdx = currentIdx;
      for (let i = 0; i < curList.length; i++) {
        if (i === currentIdx) continue;
        const el = cardRefs.current.get(curList[i].id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        const mid = rect.top + rect.height / 2;
        if (i < currentIdx && e.clientY < mid) {
          targetIdx = i;
          break;
        }
        if (i > currentIdx && e.clientY > mid) {
          targetIdx = i;
        }
      }

      if (targetIdx !== currentIdx) {
        const moved = [...curList];
        const [item] = moved.splice(currentIdx, 1);
        moved.splice(targetIdx, 0, item);
        const recalculated = recalculateScheduleOrder(moved, wakeTimeRef.current);
        previewScheduleRef.current = recalculated;
        didReorderRef.current = true;
        setPreviewSchedule(recalculated);
      }
    };

    const finishDrag = () => {
      if (!draggingIdRef.current) return;
      if (autoScrollRafRef.current !== null) {
        window.cancelAnimationFrame(autoScrollRafRef.current);
        autoScrollRafRef.current = null;
      }
      lastClientYRef.current = null;

      const committed = previewScheduleRef.current;
      const changed = didReorderRef.current;

      draggingIdRef.current = null;
      previewScheduleRef.current = null;
      didReorderRef.current = false;
      document.body.classList.remove('is-reordering');
      window.getSelection()?.removeAllRanges();
      setDraggingId(null);
      setPreviewSchedule(null);

      if (changed && committed) {
        onReorderRef.current?.(committed);
      }
    };

    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
    window.addEventListener('touchend', finishDrag);
    window.addEventListener('touchcancel', finishDrag);

    return () => {
      document.body.classList.remove('is-reordering');
      document.removeEventListener('selectstart', handleSelectStart);
      window.getSelection()?.removeAllRanges();
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
      window.removeEventListener('touchend', finishDrag);
      window.removeEventListener('touchcancel', finishDrag);
      if (autoScrollRafRef.current !== null) {
        window.cancelAnimationFrame(autoScrollRafRef.current);
        autoScrollRafRef.current = null;
      }
    };
  }, [draggingId]);

  const beginDrag = (blockId: string) => {
    navigator.vibrate?.(18);
    window.getSelection()?.removeAllRanges();
    const snapshot = sortedScheduleRef.current;
    draggingIdRef.current = blockId;
    previewScheduleRef.current = snapshot;
    didReorderRef.current = false;
    setDraggingId(blockId);
    setPreviewSchedule(snapshot);
  };

  const handleCardPointerDown = (
    e: React.PointerEvent<HTMLElement>,
    block: ScheduleBlock
  ) => {
    if (block.kind === 'fixed') return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-drag-handle="true"]')) {
      e.preventDefault();
      clearLongPressTimer();
      beginDrag(block.id);
      return;
    }
    if (target?.closest('button, a, input, select, textarea')) return;

    clearLongPressTimer();
    pressStartPosRef.current = { x: e.clientX, y: e.clientY };

    longPressTimerRef.current = window.setTimeout(() => {
      longPressTimerRef.current = null;
      pressStartPosRef.current = null;
      beginDrag(block.id);
    }, 250);
  };

  const handleCardPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!pressStartPosRef.current || longPressTimerRef.current === null) return;
    const dx = e.clientX - pressStartPosRef.current.x;
    const dy = e.clientY - pressStartPosRef.current.y;
    if (Math.hypot(dx, dy) > 10) {
      clearLongPressTimer();
    }
  };

  const displayedSchedule =
    draggingId && previewSchedule ? previewSchedule : sortedSchedule;

  const freeHours = Math.floor(freeSummary.totalFreeMinutes / 60);
  const freeMins = freeSummary.totalFreeMinutes % 60;

  const actionableBlocks = schedule.filter((b) => b.points > 0);
  const totalPoints = actionableBlocks.reduce((s, b) => s + b.points, 0);
  const earnedPoints = actionableBlocks
    .filter((b) => b.completed)
    .reduce((s, b) => s + b.points, 0);
  const completionPct =
    totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0;

  const todayFormatted = new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'short',
  }).format(new Date());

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
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Canlı Nöro-Dönüşüm Sayacı */}
      <NeuroCounterCard
        journeyStartedAt={journeyStartedAt}
        cleanDays={cleanDays}
        currentPhase={currentPhase}
        onStartJourney={onStartJourney}
      />

      {/* Üst Yarım Daire Gauge ve Hızlı Bilgi Şeridi */}
      <section className="card" style={{ padding: '14px 16px 18px' }}>
        <SegmentedArcGauge
          earnedPoints={earnedPoints}
          totalPoints={totalPoints}
          completionPct={completionPct}
          dateLabel={`Bugün • ${todayFormatted}`}
          freeHoursText={`${freeHours} sa ${freeMins} dk`}
        />

        {/* Konum, Yarıçap & Hava Durumu Pill Şeridi */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: 8,
            marginTop: 4,
            marginBottom: 14,
          }}
        >
          <span className="badge badge-stone">
            <MapPin size={12} color="var(--accent-primary)" />
            {profile.location.cityLabel} ({nearbyPlaces.length})
          </span>

          <label
            className="badge badge-stone"
            style={{ cursor: 'pointer', gap: 4 }}
          >
            <span>Yarıçap:</span>
            <select
              value={profile.location.searchRadiusKm}
              onChange={(e) => onChangeRadiusKm(Number(e.target.value))}
              style={{
                border: 'none',
                background: 'transparent',
                fontWeight: 700,
                fontSize: '0.74rem',
                color: 'var(--text-primary)',
                outline: 'none',
                cursor: 'pointer',
              }}
            >
              <option value={0.5}>500 m</option>
              <option value={1}>1 km</option>
              <option value={3}>3 km</option>
              <option value={10}>10 km</option>
              <option value={15}>15 km</option>
              <option value={25}>25 km</option>
              <option value={50}>50 km</option>
              <option value={100}>100 km</option>
            </select>
          </label>

          {weather && (
            <span className="badge badge-stone">
              {weather.isRainyOrBad ? (
                <CloudRain size={12} color="var(--amber)" />
              ) : (
                <Sun size={12} color="var(--accent-primary)" />
              )}
              {weather.temperature}°C • {weather.description}
            </span>
          )}
        </div>

        {/* Referanstaki Tam Genişlik Stone '+' Aksiyon Çubuğu */}
        <button
          type="button"
          className="btn-stone"
          onClick={() => {
            setShowAddForm((v) => !v);
            setShowFixedEditor(false);
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            fontSize: '1.05rem',
          }}
          title="Kendi aktiviteni plana ekle"
        >
          <Plus size={19} />
          <span style={{ fontSize: '0.88rem' }}>Plana Kendi Aktiviteni Ekle</span>
        </button>

        {/* İkincil Hızlı İşlemler */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            flexWrap: 'wrap',
            gap: 8,
            marginTop: 12,
          }}
        >
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onRegenerateAll}
          >
            <Shuffle size={13} />
            Günü Yenile
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onRefreshLive}
            disabled={loadingLive}
          >
            <RefreshCw size={13} className={loadingLive ? 'spinner' : ''} />
            {loadingLive ? 'Güncelleniyor' : 'Çevreyi Tara'}
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setShowFixedEditor((v) => !v);
              setShowAddForm(false);
            }}
          >
            <Sliders size={13} />
            Sabit Saatler
          </button>
        </div>

        {/* Açılır Özel Aktivite Formu */}
        {showAddForm && (
          <form
            onSubmit={handleAddCustom}
            style={{
              marginTop: 14,
              padding: 14,
              borderRadius: 18,
              backgroundColor: 'var(--bg-elevated)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <input
              className="input"
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder="Örn: Sahilde 45 dk yürüyüş veya yeni tarif denemesi"
            />
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                className="input"
                type="time"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                style={{ width: 112 }}
              />
              <input
                className="input"
                type="time"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                style={{ width: 112 }}
              />
              <select
                className="select"
                value={customPoints}
                onChange={(e) => setCustomPoints(Number(e.target.value) as 1 | 2 | 3)}
                style={{ flex: 1, minWidth: 100 }}
              >
                <option value={1}>+1 Puan</option>
                <option value={2}>+2 Puan</option>
                <option value={3}>+3 Puan</option>
              </select>
              <button type="submit" className="btn btn-dark">
                Ekle
              </button>
            </div>
          </form>
        )}

        {/* Açılır Sabit Saat Düzenleyici */}
        {showFixedEditor && (
          <div
            style={{
              marginTop: 14,
              padding: 14,
              borderRadius: 18,
              backgroundColor: 'var(--bg-elevated)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>
              Sabit İş / Okul / Rutin Saatleri ({profile.fixedBlocks.length})
            </div>
            {profile.fixedBlocks.map((fb) => (
              <div
                key={fb.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '8px 12px',
                  borderRadius: 12,
                  backgroundColor: 'var(--bg-card)',
                }}
              >
                <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                  {fb.startTime}–{fb.endTime} • {fb.title}
                </span>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() =>
                    onUpdateFixedBlocks(profile.fixedBlocks.filter((b) => b.id !== fb.id))
                  }
                  style={{ padding: 4 }}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                className="input"
                type="text"
                value={newFixTitle}
                onChange={(e) => setNewFixTitle(e.target.value)}
                placeholder="Yeni sabit blok (örn: Spor Salonu)"
                style={{ flex: 1, minWidth: 160 }}
              />
              <input
                className="input"
                type="time"
                value={newFixStart}
                onChange={(e) => setNewFixStart(e.target.value)}
                style={{ width: 110 }}
              />
              <input
                className="input"
                type="time"
                value={newFixEnd}
                onChange={(e) => setNewFixEnd(e.target.value)}
                style={{ width: 110 }}
              />
              <button type="button" className="btn btn-dark btn-sm" onClick={handleAddFixed}>
                Ekle
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Günlük Zaman Akışı (Minimal Beyaz Kartlar) */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {draggingId ? (
          <div
            style={{
              padding: '8px 14px',
              borderRadius: 999,
              backgroundColor: 'var(--accent-primary)',
              color: '#ffffff',
              fontSize: '0.78rem',
              fontWeight: 700,
              textAlign: 'center',
              boxShadow: '0 6px 18px var(--accent-glow)',
            }}
          >
            Sürükleyip bırak — saatler otomatik güncellenir
          </div>
        ) : (
          <p
            style={{
              fontSize: '0.74rem',
              color: 'var(--text-muted)',
              textAlign: 'center',
              margin: '0 0 2px',
            }}
          >
            Sırasını ve saatini değiştirmek istediğin karta basılı tutup kaydırabilirsin.
          </p>
        )}

        {displayedSchedule.map((block) => {
          const isFixed = block.kind === 'fixed';
          const isSleep = block.id === 'ess-sleep';
          const isDragging = draggingId === block.id;
          const isJiggling = Boolean(draggingId) && !isFixed && !isDragging;
          const visual = DOMAIN_STYLE[block.domain];

          return (
            <article
              key={block.id}
              ref={(el) => {
                if (el) {
                  cardRefs.current.set(block.id, el);
                } else {
                  cardRefs.current.delete(block.id);
                }
              }}
              onPointerDown={(e) => handleCardPointerDown(e, block)}
              onPointerMove={handleCardPointerMove}
              onPointerUp={clearLongPressTimer}
              onPointerCancel={clearLongPressTimer}
              onContextMenu={(e) => {
                if (!isFixed) e.preventDefault();
              }}
              className={`task-card ${!isFixed ? 'task-card-movable' : ''} ${
                isDragging ? 'task-card-dragging' : isJiggling ? 'task-card-jiggle' : ''
              } ${block.completed ? 'completed' : ''}`}
              style={{
                opacity: isFixed ? 0.78 : block.completed ? 0.85 : 1,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                {/* Sol Kategori İkonu */}
                <div
                  className="task-avatar"
                  style={{
                    backgroundColor: isFixed
                      ? 'var(--bg-elevated)'
                      : isSleep
                      ? 'rgba(99, 102, 241, 0.13)'
                      : visual.bg,
                    color: isFixed
                      ? 'var(--text-muted)'
                      : isSleep
                      ? 'var(--indigo)'
                      : visual.color,
                  }}
                >
                  {isFixed ? <Lock size={18} /> : isSleep ? <Moon size={20} /> : visual.icon}
                </div>

                {/* Orta İçerik */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: 8,
                    }}
                  >
                    <h3
                      style={{
                        fontSize: '0.96rem',
                        lineHeight: 1.3,
                        textDecoration: block.completed ? 'line-through' : 'none',
                      }}
                    >
                      {block.title}
                    </h3>

                    {!isFixed && (
                      <button
                        type="button"
                        onClick={() => onToggleBlock(block.id)}
                        aria-label={
                          block.completed ? 'Tamamlandı işaretini kaldır' : 'Tamamlandı işaretle'
                        }
                        style={{
                          flexShrink: 0,
                          height: 32,
                          minWidth: 32,
                          padding: block.points > 0 ? '0 10px' : '0',
                          borderRadius: 999,
                          backgroundColor: block.completed
                            ? 'var(--emerald)'
                            : 'var(--bg-elevated)',
                          color: block.completed ? '#ffffff' : 'var(--text-primary)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 4,
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          border: block.completed ? 'none' : '1px solid var(--border)',
                        }}
                      >
                        <Check size={14} strokeWidth={2.5} />
                        {block.points > 0 && <span>+{block.points}p</span>}
                      </button>
                    )}
                  </div>

                  <div
                    style={{
                      fontSize: '0.77rem',
                      fontWeight: 600,
                      color: 'var(--text-muted)',
                      marginTop: 2,
                    }}
                  >
                    {block.startTime} – {block.endTime} • {block.durationMinutes} dk
                  </div>

                  <p
                    style={{
                      fontSize: '0.83rem',
                      color: 'var(--text-secondary)',
                      marginTop: 6,
                      lineHeight: 1.42,
                    }}
                  >
                    {block.description}
                  </p>

                  {/* Alt Meta & Aksiyon Satırı */}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 8,
                      marginTop: 10,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span className="badge badge-stone">{block.sourceTag}</span>
                      {block.meta && (
                        <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                          {block.meta}
                        </span>
                      )}
                    </div>

                    {!isFixed && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span
                          data-drag-handle="true"
                          title="Sürükleyerek sırayı değiştir"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: '6px 8px',
                            borderRadius: 10,
                            cursor: 'grab',
                            touchAction: 'none',
                          }}
                        >
                          <GripVertical
                            size={16}
                            color={
                              isDragging
                                ? 'var(--accent-primary)'
                                : 'var(--text-muted)'
                            }
                            style={{ opacity: isDragging ? 1 : 0.65 }}
                          />
                        </span>
                        {block.externalUrl && (
                          <a
                            href={block.externalUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-secondary btn-sm"
                            style={{ textDecoration: 'none' }}
                          >
                            <ExternalLink size={12} />
                            {block.domain === 'outdoor_local' ? 'Yol Tarifi' : 'Aç'}
                          </a>
                        )}
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => onSwapBlock(block.id)}
                          title="Alternatif öner"
                        >
                          <Shuffle size={12} />
                          Değiştir
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
};
