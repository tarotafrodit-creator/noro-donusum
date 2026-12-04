import React, { useState } from 'react';
import { Award, Check, Gift, Lock, Plus, Unlock } from 'lucide-react';
import type { RewardItem } from '../types';

interface RewardsPanelProps {
  rewards: RewardItem[];
  totalPointsEarned: number;
  dailyCompletionPct: number;
  onRedeemReward: (rewardId: string) => void;
  onAddReward: (title: string, type: 'Ara Ödül' | 'Ana Ödül') => void;
}

export const RewardsPanel: React.FC<RewardsPanelProps> = ({
  rewards,
  totalPointsEarned,
  dailyCompletionPct,
  onRedeemReward,
  onAddReward,
}) => {
  const [title, setTitle] = useState('');
  const [type, setType] = useState<'Ara Ödül' | 'Ana Ödül'>('Ara Ödül');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddReward(title.trim(), type);
    setTitle('');
  };

  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Gift size={19} color="var(--amber)" />
          <h3 style={{ fontSize: '1.05rem' }}>Olumlu Pekiştirme & Ödüller</h3>
        </div>
        <span className="badge badge-amber">{totalPointsEarned} Toplam Puan</span>
      </div>

      <p style={{ fontSize: '0.83rem', color: 'var(--text-secondary)' }}>
        Sağlıklı alternatifleri tamamladıkça gerçek hayattan ödüllerinin kilidi açılır.
        Bugünkü tamamlama oranın: <strong>%{dailyCompletionPct}</strong>
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {rewards.map((rew) => {
          const isUnlocked =
            rew.unlocked ||
            (totalPointsEarned >= rew.requiredPoints &&
              dailyCompletionPct >= rew.requiredCompletionRate) ||
            totalPointsEarned >= rew.requiredPoints + 4;

          const progressPct = Math.min(
            100,
            Math.round((totalPointsEarned / rew.requiredPoints) * 100)
          );

          return (
            <div
              key={rew.id}
              style={{
                padding: '12px 14px',
                borderRadius: 12,
                backgroundColor: 'var(--bg-elevated)',
                border: `1px solid ${
                  rew.redeemed
                    ? 'var(--border)'
                    : isUnlocked
                    ? 'var(--emerald)'
                    : 'var(--border)'
                }`,
                opacity: rew.redeemed ? 0.65 : 1,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                  marginBottom: 8,
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontWeight: 600, fontSize: '0.92rem' }}>
                      {rew.title}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 2 }}>
                    {rew.type} • Hedef: {rew.requiredPoints} Puan (%{rew.requiredCompletionRate}+ günlük baraj)
                  </div>
                </div>

                {rew.redeemed ? (
                  <span className="badge badge-emerald">
                    <Check size={13} /> Kullanıldı
                  </span>
                ) : isUnlocked ? (
                  <button
                    className="btn btn-primary"
                    onClick={() => onRedeemReward(rew.id)}
                    style={{ padding: '7px 12px', fontSize: '0.8rem' }}
                  >
                    <Unlock size={14} />
                    Ödülü Kullan
                  </button>
                ) : (
                  <span className="badge" style={{ backgroundColor: 'var(--bg-hover)', color: 'var(--text-muted)' }}>
                    <Lock size={12} /> Kilitli
                  </span>
                )}
              </div>

              {!rew.redeemed && (
                <div className="progress-track" style={{ height: 6 }}>
                  <div className="progress-fill" style={{ width: `${progressPct}%` }} />
                </div>
              )}
            </div>
          );
        })}
      </div>

      <form onSubmit={handleAdd} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Yeni ödül ekle..."
          style={{ flex: 1, minWidth: 160, padding: '8px 12px', fontSize: '0.86rem' }}
        />
        <select
          value={type}
          onChange={(e) => setType(e.target.value as 'Ara Ödül' | 'Ana Ödül')}
          style={{ padding: '8px 10px', fontSize: '0.86rem' }}
        >
          <option value="Ara Ödül">Ara Ödül</option>
          <option value="Ana Ödül">Ana Ödül</option>
        </select>
        <button type="submit" className="btn btn-secondary" style={{ padding: '8px 12px', fontSize: '0.86rem' }}>
          <Plus size={15} />
        </button>
      </form>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          fontSize: '0.78rem',
          color: 'var(--text-muted)',
          paddingTop: 6,
          borderTop: '1px solid var(--border)',
        }}
      >
        <Award size={15} color="var(--accent-primary)" />
        <span>Ödüller suçluluk duymadan, bilinçli keyif alma kasını güçlendirir.</span>
      </div>
    </div>
  );
};
