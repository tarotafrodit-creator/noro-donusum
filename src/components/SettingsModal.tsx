import React, { useMemo, useState } from 'react';
import {
  Clock,
  LocateFixed,
  MapPin,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
  Utensils,
  X,
} from 'lucide-react';
import type {
  DailyTimeBudget,
  EnergyProfile,
  HabitTarget,
  InterestArea,
  LocationProfile,
  TriggerEmotion,
  TriggerEnvironment,
  UserProfile,
  WorkStatus,
} from '../types';
import {
  computeFreeWindows,
  getDefaultFixedBlocks,
} from '../engine/scheduleBuilder';
import { DEFAULT_TIME_BUDGET } from '../engine/personalization';
import {
  POPULAR_TR_LOCATIONS,
  reverseGeocode,
  searchLocation,
} from '../services/liveDiscovery';
import { TimeBudgetChart } from './TimeBudgetChart';

interface SettingsModalProps {
  profile: UserProfile;
  habitTarget: HabitTarget;
  onClose: () => void;
  onSave: (nextProfile: UserProfile, nextHabit: HabitTarget) => void;
  onResetCounter?: () => void;
}

const WORK_STATUSES: { value: WorkStatus; label: string }[] = [
  { value: 'full_time', label: 'Tam zamanlı iş' },
  { value: 'student', label: 'Öğrenci' },
  { value: 'remote', label: 'Evden çalışma' },
  { value: 'flexible', label: 'Esnek / Boş zaman' },
];

const EMOTION_OPTIONS: TriggerEmotion[] = [
  'Can Sıkıntısı',
  'Stres / Kaygı',
  'Yalnızlık',
  'Aşırı Yorgunluk',
];

const ENV_OPTIONS: TriggerEnvironment[] = [
  'Yatakta telefon',
  'Gece bilgisayar başı',
  'Evde yalnızken',
  'İş/okul molası',
];

const INTEREST_OPTIONS: InterestArea[] = [
  'Spor / Yürüyüş',
  'Müzik',
  'Okuma',
  'Üretim / Kodlama',
  'Yemek Yapma',
  'Sosyalleşme',
];

const ENERGY_PROFILES: { value: EnergyProfile; label: string }[] = [
  { value: 'balanced', label: 'Dengeli Akış' },
  { value: 'physical', label: 'Hareket Odaklı' },
  { value: 'mental', label: 'Sakin & Zihinsel' },
];

const RADIUS_CHIPS = [3, 5, 10, 25, 50];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  profile,
  habitTarget,
  onClose,
  onSave,
  onResetCounter,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const [wakeTime, setWakeTime] = useState(profile.wakeTime || '08:00');
  const [sleepTime, setSleepTime] = useState(profile.sleepTime || '23:30');
  const [workStatus, setWorkStatus] = useState<WorkStatus>(profile.workStatus);
  const [includeMealsAndBasics, setIncludeMealsAndBasics] = useState(
    profile.includeMealsAndBasics ?? true,
  );
  const [timeBudget, setTimeBudget] = useState<DailyTimeBudget>(
    profile.timeBudget ?? DEFAULT_TIME_BUDGET,
  );

  const [location, setLocation] = useState<LocationProfile>(profile.location);
  const [searchRadiusKm, setSearchRadiusKm] = useState<number>(
    profile.location.searchRadiusKm ?? 15,
  );
  const [locQuery, setLocQuery] = useState('');
  const [locResults, setLocResults] = useState<LocationProfile[]>([]);
  const [locLoading, setLocLoading] = useState(false);
  const [locError, setLocError] = useState('');

  const [habitName, setHabitName] = useState(habitTarget.habitName);
  const [triggerEmotions, setTriggerEmotions] = useState<TriggerEmotion[]>(
    habitTarget.triggerEmotions,
  );
  const [triggerEnvironments, setTriggerEnvironments] = useState<
    TriggerEnvironment[]
  >(habitTarget.triggerEnvironments);
  const [interests, setInterests] = useState<InterestArea[]>(profile.interests);
  const [energyProfile, setEnergyProfile] = useState<EnergyProfile>(
    profile.energyProfile,
  );

  const fixedBlocks = useMemo(() => {
    if (workStatus === profile.workStatus && profile.fixedBlocks?.length) {
      return profile.fixedBlocks;
    }
    return getDefaultFixedBlocks(workStatus);
  }, [workStatus, profile.workStatus, profile.fixedBlocks]);

  const freeSummary = useMemo(
    () => computeFreeWindows(wakeTime, sleepTime, fixedBlocks),
    [wakeTime, sleepTime, fixedBlocks],
  );

  const toggleItem = <T extends string>(
    list: T[],
    item: T,
    setter: React.Dispatch<React.SetStateAction<T[]>>,
  ) => {
    setter(
      list.includes(item)
        ? list.length > 1
          ? list.filter((x) => x !== item)
          : list
        : [...list, item],
    );
  };

  const handleSearchLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = locQuery.trim();
    if (!q) return;
    setLocLoading(true);
    setLocError('');
    try {
      const results = await searchLocation(q);
      setLocResults(results);
      if (results.length === 0) {
        setLocError('Sonuç bulunamadı, farklı bir şehir/ilçe dene.');
      }
    } catch {
      setLocError('Konum aranırken bir sorun oluştu.');
    } finally {
      setLocLoading(false);
    }
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setLocError('Tarayıcın konum erişimini desteklemiyor.');
      return;
    }
    setLocLoading(true);
    setLocError('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        const cityLabel = await reverseGeocode(latitude, longitude);
        setLocation({
          cityLabel,
          lat: latitude,
          lon: longitude,
          searchRadiusKm,
        });
        setLocResults([]);
        setLocLoading(false);
      },
      () => {
        setLocError('Konum izni verilmedi. Şehir arayabilir veya seçebilirsin.');
        setLocLoading(false);
      },
      { enableHighAccuracy: false, timeout: 8000 },
    );
  };

  const handleSave = () => {
    const nextProfile: UserProfile = {
      ...profile,
      wakeTime,
      sleepTime,
      workStatus,
      fixedBlocks,
      includeMealsAndBasics,
      timeBudget,
      location: {
        ...location,
        searchRadiusKm,
      },
      interests,
      energyProfile,
    };
    const nextHabit: HabitTarget = {
      ...habitTarget,
      habitName: habitName.trim() || habitTarget.habitName,
      triggerEmotions,
      triggerEnvironments,
    };
    onSave(nextProfile, nextHabit);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 55,
        backgroundColor: 'rgba(17, 17, 15, 0.54)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 12,
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 560,
          maxHeight: '90vh',
          backgroundColor: 'var(--bg-app)',
          border: '1px solid var(--border)',
          borderRadius: 26,
          boxShadow: 'var(--shadow-md)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Header */}
        <div
          style={{
            padding: '16px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            backgroundColor: 'var(--bg-card)',
            borderBottom: '1px solid var(--border)',
          }}
        >
          <div>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)' }}>
              Ayarlar
            </h2>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>
              Uyku saatlerin, zaman dağılımın ve tercihlerini dilediğin an güncelle.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Ayarları kapat"
            className="icon-circle-btn"
            style={{ width: 38, height: 38 }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: 14,
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          {/* Section 1: Uyku, Uyanış & Temel Rutinler */}
          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="badge badge-accent">
                <Clock size={13} />
                Uyku, Uyanış & Tempo
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    color: 'var(--text-secondary)',
                    marginBottom: 6,
                  }}
                >
                  Uyanış Saati
                </label>
                <input
                  type="time"
                  className="input"
                  value={wakeTime}
                  onChange={(e) => setWakeTime(e.target.value)}
                />
              </div>
              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    color: 'var(--text-secondary)',
                    marginBottom: 6,
                  }}
                >
                  Uyku Saati
                </label>
                <input
                  type="time"
                  className="input"
                  value={sleepTime}
                  onChange={(e) => setSleepTime(e.target.value)}
                />
              </div>
            </div>

            <div>
              <p
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  color: 'var(--text-secondary)',
                  marginBottom: 8,
                }}
              >
                Günlük Çalışma / Yaşam Temposu
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {WORK_STATUSES.map((ws) => (
                  <button
                    key={ws.value}
                    type="button"
                    onClick={() => setWorkStatus(ws.value)}
                    className={`chip ${workStatus === ws.value ? 'chip-selected' : ''}`}
                  >
                    {ws.label}
                  </button>
                ))}
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                padding: '12px 14px',
                borderRadius: 16,
                backgroundColor: 'var(--bg-elevated)',
                border: '1px solid var(--border)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                <Utensils
                  size={16}
                  color="var(--accent-primary)"
                  style={{ marginTop: 2, flexShrink: 0 }}
                />
                <div>
                  <p style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    Öğün & Öz-Bakım Önerilerini Dahil Et
                  </p>
                  <p style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    Kahvaltı, öğle/akşam yemeği ve temel rutinleri plana ekler.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIncludeMealsAndBasics((v) => !v)}
                className={`chip ${includeMealsAndBasics ? 'chip-selected' : ''}`}
                style={{ flexShrink: 0 }}
              >
                {includeMealsAndBasics ? 'Açık' : 'Kapalı'}
              </button>
            </div>
          </section>

          {/* Section 2: Günlük Zaman Dağılımı */}
          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                flexWrap: 'wrap',
              }}
            >
              <span className="badge badge-accent">
                <Sparkles size={13} />
                Günlük Zaman Dağılımı
              </span>
              <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                Boş alan: {Math.floor(freeSummary.totalFreeMinutes / 60)} sa{' '}
                {freeSummary.totalFreeMinutes % 60} dk
              </span>
            </div>

            <TimeBudgetChart
              value={timeBudget}
              totalFreeMinutes={freeSummary.totalFreeMinutes}
              onChange={setTimeBudget}
            />
          </section>

          {/* Section 3: Konum & Keşif Yarıçapı */}
          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                flexWrap: 'wrap',
              }}
            >
              <span className="badge badge-accent">
                <MapPin size={13} />
                Konum & Keşif Yarıçapı
              </span>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                {location.cityLabel} • {searchRadiusKm} km
              </span>
            </div>

            <div>
              <button
                type="button"
                onClick={handleUseGps}
                disabled={locLoading}
                className="btn btn-secondary btn-sm"
              >
                <LocateFixed size={14} color="var(--accent-primary)" />
                {locLoading ? 'Konum alınıyor...' : 'GPS Konumumu Kullan'}
              </button>
            </div>

            <form
              onSubmit={handleSearchLocation}
              style={{ display: 'flex', alignItems: 'center', gap: 8 }}
            >
              <div style={{ position: 'relative', flex: 1 }}>
                <Search
                  size={15}
                  color="var(--text-muted)"
                  style={{
                    position: 'absolute',
                    left: 12,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    pointerEvents: 'none',
                  }}
                />
                <input
                  type="text"
                  className="input"
                  style={{ paddingLeft: 36 }}
                  value={locQuery}
                  onChange={(e) => setLocQuery(e.target.value)}
                  placeholder="Şehir veya ilçe ara (ör. Kadıköy, Çankaya)"
                />
              </div>
              <button
                type="submit"
                disabled={locLoading}
                className="btn btn-dark btn-sm"
                style={{ padding: '10px 16px' }}
              >
                Ara
              </button>
            </form>

            {locError && (
              <p style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--accent-primary)' }}>
                {locError}
              </p>
            )}

            {locResults.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {locResults.map((res, idx) => (
                  <button
                    key={`${res.cityLabel}-${idx}`}
                    type="button"
                    onClick={() => {
                      setLocation(res);
                      setLocResults([]);
                      setLocQuery('');
                    }}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      padding: '9px 12px',
                      borderRadius: 12,
                      backgroundColor: 'var(--bg-elevated)',
                      border: '1px solid var(--border)',
                      color: 'var(--text-primary)',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                    }}
                  >
                    {res.cityLabel}
                  </button>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {POPULAR_TR_LOCATIONS.map((city) => (
                <button
                  key={city.cityLabel}
                  type="button"
                  onClick={() => setLocation(city)}
                  className={`chip ${location.cityLabel === city.cityLabel ? 'chip-selected' : ''}`}
                  style={{ padding: '6px 12px', fontSize: '0.78rem' }}
                >
                  {city.cityLabel}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 4 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                <span style={{ fontWeight: 700, color: 'var(--text-secondary)' }}>
                  Keşif Yarıçapı
                </span>
                <span style={{ fontWeight: 800, color: 'var(--accent-primary)' }}>
                  {searchRadiusKm} km
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={100}
                step={0.5}
                value={searchRadiusKm}
                onChange={(e) => setSearchRadiusKm(Number(e.target.value))}
                style={{ width: '100%', accentColor: 'var(--accent-primary)' }}
              />
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {RADIUS_CHIPS.map((km) => (
                  <button
                    key={km}
                    type="button"
                    onClick={() => setSearchRadiusKm(km)}
                    className={`chip ${searchRadiusKm === km ? 'chip-selected' : ''}`}
                    style={{ padding: '5px 11px', fontSize: '0.76rem' }}
                  >
                    {km} km
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Section 4: Alışkanlık, Tetikleyiciler & İlgi Alanları */}
          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="badge badge-accent">
                <Target size={13} />
                Alışkanlık, Tetikleyiciler & İlgi
              </span>
            </div>

            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  color: 'var(--text-secondary)',
                  marginBottom: 6,
                }}
              >
                Hedef Alışkanlık / Dönüştürmek İstediğin Davranış
              </label>
              <input
                type="text"
                className="input"
                value={habitName}
                onChange={(e) => setHabitName(e.target.value)}
              />
            </div>

            <div>
              <p
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  color: 'var(--text-secondary)',
                  marginBottom: 8,
                }}
              >
                Tetikleyici Duygular
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {EMOTION_OPTIONS.map((emo) => (
                  <button
                    key={emo}
                    type="button"
                    onClick={() => toggleItem(triggerEmotions, emo, setTriggerEmotions)}
                    className={`chip ${triggerEmotions.includes(emo) ? 'chip-selected' : ''}`}
                    style={{ padding: '6px 12px', fontSize: '0.78rem' }}
                  >
                    {emo}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  color: 'var(--text-secondary)',
                  marginBottom: 8,
                }}
              >
                Tetikleyici Ortamlar
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {ENV_OPTIONS.map((env) => (
                  <button
                    key={env}
                    type="button"
                    onClick={() =>
                      toggleItem(triggerEnvironments, env, setTriggerEnvironments)
                    }
                    className={`chip ${triggerEnvironments.includes(env) ? 'chip-selected' : ''}`}
                    style={{ padding: '6px 12px', fontSize: '0.78rem' }}
                  >
                    {env}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  color: 'var(--text-secondary)',
                  marginBottom: 8,
                }}
              >
                İlgi Alanların
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {INTEREST_OPTIONS.map((area) => (
                  <button
                    key={area}
                    type="button"
                    onClick={() => toggleItem(interests, area, setInterests)}
                    className={`chip ${interests.includes(area) ? 'chip-selected' : ''}`}
                    style={{ padding: '6px 12px', fontSize: '0.78rem' }}
                  >
                    {area}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  color: 'var(--text-secondary)',
                  marginBottom: 8,
                }}
              >
                Enerji Profili
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {ENERGY_PROFILES.map((ep) => (
                  <button
                    key={ep.value}
                    type="button"
                    onClick={() => setEnergyProfile(ep.value)}
                    className={`chip ${energyProfile === ep.value ? 'chip-selected' : ''}`}
                    style={{ padding: '6px 12px', fontSize: '0.78rem' }}
                  >
                    {ep.label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {onResetCounter && (
            <section
              className="card"
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                borderColor: 'rgba(217, 91, 91, 0.3)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <p style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    Nöro-Dönüşüm Sayacı
                  </p>
                  <p style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    İstersen sayacı 1. günden ve şu andan itibaren yeniden başlatabilirsin.
                  </p>
                </div>
                {!confirmReset && (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="btn btn-secondary btn-sm"
                    style={{ color: 'var(--rose)' }}
                  >
                    <RotateCcw size={13} />
                    Sayacı Sıfırla
                  </button>
                )}
              </div>

              {confirmReset && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    flexWrap: 'wrap',
                    padding: '10px 12px',
                    borderRadius: 14,
                    backgroundColor: 'var(--rose-soft)',
                  }}
                >
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--rose)' }}>
                    Sayacın sıfırlanıp şu andan itibaren başlayacak. Emin misin?
                  </span>
                  <div style={{ display: 'flex', gap: 6, marginLeft: 'auto' }}>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="btn btn-ghost btn-sm"
                    >
                      İptal
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmReset(false);
                        onResetCounter();
                      }}
                      className="btn btn-danger btn-sm"
                    >
                      Evet, Sıfırla
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>

        {/* Sticky Footer */}
        <div
          style={{
            padding: '12px 16px',
            backgroundColor: 'var(--bg-card)',
            borderTop: '1px solid var(--border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <ShieldCheck size={16} color="var(--emerald)" style={{ flexShrink: 0 }} />
            <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>
              Sayacın ve ilerlemen etkilenmez.
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginLeft: 'auto' }}>
            <button type="button" onClick={onClose} className="btn btn-ghost btn-sm">
              Vazgeç
            </button>
            <button type="button" onClick={handleSave} className="btn btn-dark btn-sm">
              Kaydet & Planı Güncelle
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
