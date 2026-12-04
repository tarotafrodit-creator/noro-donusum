import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Gift,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  EnergyProfile,
  HabitTarget,
  InterestArea,
  PrimaryLocation,
  RewardItem,
  RiskWindow,
  TriggerEmotion,
  TriggerEnvironment,
  UserProfile,
  WorkStatus,
} from '../types';

interface OnboardingWizardProps {
  initialProfile: UserProfile;
  initialHabit: HabitTarget;
  initialRewards: RewardItem[];
  onComplete: (
    profile: UserProfile,
    habit: HabitTarget,
    rewards: RewardItem[]
  ) => void;
}

const WORK_OPTIONS: { value: WorkStatus; label: string }[] = [
  { value: 'full_time', label: 'Tam zamanlı iş' },
  { value: 'student', label: 'Öğrenci' },
  { value: 'remote', label: 'Evden çalışma' },
  { value: 'flexible', label: 'Esnek / Boş zaman ağırlıklı' },
];

const LOCATION_OPTIONS: { value: PrimaryLocation; label: string }[] = [
  { value: 'home_alone', label: 'Evde yalnız' },
  { value: 'office_school', label: 'Ofiste / Okulda' },
  { value: 'outside', label: 'Çoğunlukla dışarıda' },
  { value: 'mixed', label: 'Karışık' },
];

const RISK_WINDOWS: { value: RiskWindow; label: string }[] = [
  { value: 'morning', label: 'Sabah uyanınca' },
  { value: 'afternoon_return', label: 'İş / okul dönüşü' },
  { value: 'late_evening', label: 'Akşam saatleri' },
  { value: 'night_bed', label: 'Gece yatmadan önce' },
  { value: 'weekends', label: 'Hafta sonları' },
];

const EMOTIONS: TriggerEmotion[] = [
  'Can Sıkıntısı',
  'Stres / Kaygı',
  'Yalnızlık',
  'Aşırı Yorgunluk',
];

const ENVIRONMENTS: TriggerEnvironment[] = [
  'Yatakta telefon',
  'Gece bilgisayar başı',
  'Evde yalnızken',
  'İş/okul molası',
];

const INTERESTS: InterestArea[] = [
  'Spor / Yürüyüş',
  'Müzik',
  'Okuma',
  'Üretim / Kodlama',
  'Yemek Yapma',
  'Sosyalleşme',
];

const HABIT_PRESETS = [
  'Gece aşırı sosyal medya / kısa video kaydırma',
  'Geç saatlerde kontrolsüz abur cubur yeme',
  'Stres anında aşırı oyun / ekran kaçışı',
  'Erteleme ve plansız dijital tüketim',
];

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  initialProfile,
  initialHabit,
  initialRewards,
  onComplete,
}) => {
  const [step, setStep] = useState(1);
  const [profile, setProfile] = useState<UserProfile>(initialProfile);
  const [habit, setHabit] = useState<HabitTarget>(initialHabit);
  const [rewards, setRewards] = useState<RewardItem[]>(initialRewards);
  const [newRewardTitle, setNewRewardTitle] = useState('');
  const [newRewardType, setNewRewardType] = useState<'Ara Ödül' | 'Ana Ödül'>('Ara Ödül');

  const toggleItem = <T,>(list: T[], item: T): T[] =>
    list.includes(item) ? list.filter((i) => i !== item) : [...list, item];

  const handleAddReward = () => {
    const trimmed = newRewardTitle.trim();
    if (!trimmed) return;
    const item: RewardItem = {
      id: `rew-${Date.now()}`,
      title: trimmed,
      type: newRewardType,
      requiredPoints: newRewardType === 'Ara Ödül' ? 6 : 30,
      requiredCompletionRate: 55,
      unlocked: false,
      redeemed: false,
    };
    setRewards([...rewards, item]);
    setNewRewardTitle('');
  };

  const progress = (step / 5) * 100;

  return (
    <div
      className="container"
      style={{
        maxWidth: 740,
        paddingTop: 36,
        paddingBottom: 60,
      }}
    >
      <div style={{ marginBottom: 24 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 10,
          }}
        >
          <span className="badge badge-accent">Adım {step} / 5</span>
          <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            Yargısız & Bilimsel Kurulum
          </span>
        </div>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <div className="card" style={{ padding: 28 }}>
        {step === 1 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div>
              <h2 style={{ fontSize: '1.4rem', marginBottom: 6 }}>
                1. Hedef Alışkanlık Tanımı
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.93rem' }}>
                Bırakmak veya azaltmak istediğin yüksek uyaranlı davranış nedir?
                Bunu sadece yasaklamak yerine sağlıklı bir alternatifle yer değiştireceğiz.
              </p>
            </div>

            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  marginBottom: 8,
                  color: 'var(--text-secondary)',
                }}
              >
                Hedef Davranış
              </label>
              <input
                type="text"
                value={habit.habitName}
                onChange={(e) => setHabit({ ...habit, habitName: e.target.value })}
                placeholder="Örn: Gece yatakta saatlerce telefon kaydırma"
                style={{ width: '100%' }}
              />
            </div>

            <div>
              <p
                style={{
                  fontSize: '0.82rem',
                  color: 'var(--text-muted)',
                  marginBottom: 8,
                }}
              >
                Hızlı örnek seçebilirsin:
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {HABIT_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className={`chip ${habit.habitName === preset ? 'selected' : ''}`}
                    onClick={() => setHabit({ ...habit, habitName: preset })}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div>
              <h2 style={{ fontSize: '1.4rem', marginBottom: 6 }}>
                2. Günlük Yaşam Rutini
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.93rem' }}>
                Görevlerini uyanma, çalışma ve uyku saatlerine göre zaman bloklarına yerleştireceğiz.
              </p>
            </div>

            <div>
              <p style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: 8 }}>
                Çalışma / Okul Durumu
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {WORK_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`chip ${profile.workStatus === opt.value ? 'selected' : ''}`}
                    onClick={() => setProfile({ ...profile, workStatus: opt.value })}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: 14,
              }}
            >
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>
                  Uyanma Saati
                </label>
                <input
                  type="time"
                  value={profile.wakeTime}
                  onChange={(e) => setProfile({ ...profile, wakeTime: e.target.value })}
                  style={{ width: '100%' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>
                  Uyuma Saati
                </label>
                <input
                  type="time"
                  value={profile.sleepTime}
                  onChange={(e) => setProfile({ ...profile, sleepTime: e.target.value })}
                  style={{ width: '100%' }}
                />
              </div>
            </div>

            <div>
              <p style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: 8 }}>
                Vaktinin çoğunu nerede geçiriyorsun?
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {LOCATION_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`chip ${profile.primaryLocation === opt.value ? 'selected' : ''}`}
                    onClick={() => setProfile({ ...profile, primaryLocation: opt.value })}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div>
              <h2 style={{ fontSize: '1.4rem', marginBottom: 6 }}>
                3. Tetikleyici ve Risk Analizi
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.93rem' }}>
                İstek (craving) dalgalarının ne zaman ve hangi duyguyla geldiğini bilmek koruyucu planı güçlendirir.
              </p>
            </div>

            <div>
              <p style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: 8 }}>
                En çok hangi zaman diliminde zorlanıyorsun?
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {RISK_WINDOWS.map((w) => (
                  <button
                    key={w.value}
                    type="button"
                    className={`chip ${profile.highRiskWindows.includes(w.value) ? 'selected' : ''}`}
                    onClick={() =>
                      setProfile({
                        ...profile,
                        highRiskWindows: toggleItem(profile.highRiskWindows, w.value),
                      })
                    }
                  >
                    {w.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: 8 }}>
                En sık hangi duygu durumu tetikliyor?
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {EMOTIONS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    className={`chip ${habit.triggerEmotions.includes(em) ? 'selected' : ''}`}
                    onClick={() =>
                      setHabit({
                        ...habit,
                        triggerEmotions: toggleItem(habit.triggerEmotions, em),
                      })
                    }
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: 8 }}>
                Tetiklenmenin gerçekleştiği temel ortam / cihaz
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {ENVIRONMENTS.map((env) => (
                  <button
                    key={env}
                    type="button"
                    className={`chip ${habit.triggerEnvironments.includes(env) ? 'selected' : ''}`}
                    onClick={() =>
                      setHabit({
                        ...habit,
                        triggerEnvironments: toggleItem(habit.triggerEnvironments, env),
                      })
                    }
                  >
                    {env}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 4 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div>
              <h2 style={{ fontSize: '1.4rem', marginBottom: 6 }}>
                4. İlgi Alanları ve Enerji Profili
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.93rem' }}>
                Eski alışkanlığın bıraktığı boşluğu senin gerçekten keyif alacağın doğal aktivitelerle dolduralım.
              </p>
            </div>

            <div>
              <p style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: 8 }}>
                Denemek veya sürdürmek istediğin sağlıklı aktiviteler
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {INTERESTS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`chip ${profile.interests.includes(item) ? 'selected' : ''}`}
                    onClick={() =>
                      setProfile({
                        ...profile,
                        interests: toggleItem(profile.interests, item),
                      })
                    }
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: 8 }}>
                Gün sonunda hangi yorgunluk daha ağır basıyor?
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {(
                  [
                    { value: 'mental', label: 'Zihinsel yorgunluk (ekran/odak yorgunluğu)' },
                    { value: 'physical', label: 'Fiziksel yorgunluk' },
                    { value: 'balanced', label: 'Dengeli / Değişken' },
                  ] as { value: EnergyProfile; label: string }[]
                ).map((e) => (
                  <button
                    key={e.value}
                    type="button"
                    className={`chip ${profile.energyProfile === e.value ? 'selected' : ''}`}
                    onClick={() => setProfile({ ...profile, energyProfile: e.value })}
                  >
                    {e.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 5 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div>
              <h2 style={{ fontSize: '1.4rem', marginBottom: 6 }}>
                5. Ödül Kataloğu Kurulumu
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.93rem' }}>
                Olumlu pekiştirme için görevlerin sadece <strong>%55'ini</strong> tamamlaman yeterli.
                Kendine gerçek hayattan keyifli ara ve ana ödüller tanımla.
              </p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {rewards.map((rew) => (
                <div
                  key={rew.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 14px',
                    borderRadius: 12,
                    backgroundColor: 'var(--bg-elevated)',
                    border: '1px solid var(--border)',
                    gap: 12,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Gift size={18} color="var(--amber)" />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>{rew.title}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {rew.type} • {rew.requiredPoints} Puan
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => setRewards(rewards.filter((r) => r.id !== rew.id))}
                    style={{ padding: 6 }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                type="text"
                value={newRewardTitle}
                onChange={(e) => setNewRewardTitle(e.target.value)}
                placeholder="Yeni ödül ekle (ör. Sevdiğim kitapçıda kahve)"
                style={{ flex: 1, minWidth: 200 }}
              />
              <select
                value={newRewardType}
                onChange={(e) => setNewRewardType(e.target.value as 'Ara Ödül' | 'Ana Ödül')}
              >
                <option value="Ara Ödül">Ara Ödül (6 Puan)</option>
                <option value="Ana Ödül">Ana Ödül (30 Puan)</option>
              </select>
              <button type="button" className="btn btn-secondary" onClick={handleAddReward}>
                <Plus size={16} />
                Ekle
              </button>
            </div>
          </div>
        )}

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginTop: 28,
            paddingTop: 18,
            borderTop: '1px solid var(--border)',
          }}
        >
          {step > 1 ? (
            <button type="button" className="btn btn-secondary" onClick={() => setStep(step - 1)}>
              <ArrowLeft size={16} />
              Geri
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => onComplete(profile, habit, rewards)}
            >
              <Sparkles size={16} />
              Varsayılan Planla Hızlı Başla
            </button>
          )}

          {step < 5 ? (
            <button type="button" className="btn btn-primary" onClick={() => setStep(step + 1)}>
              Devam Et
              <ArrowRight size={16} />
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onComplete(profile, habit, rewards)}
            >
              <Check size={16} />
              Kişisel Planımı Oluştur
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
