import React from 'react';
import type { User } from '@supabase/supabase-js';
import { CheckCircle2, Cloud, CloudOff, LogOut, RefreshCw } from 'lucide-react';

interface AccountSyncCardProps {
  user: User | null;
  syncStatus: 'idle' | 'saving' | 'saved' | 'error';
  lastSyncedAt: string | null;
  authBusy: boolean;
  onSignOut: () => void;
  onManualSync: () => void;
}

export const AccountSyncCard: React.FC<AccountSyncCardProps> = ({
  user,
  syncStatus,
  lastSyncedAt,
  authBusy,
  onSignOut,
  onManualSync,
}) => {
  if (!user) return null;

  const meta = user.user_metadata as Record<string, unknown> | undefined;
  const displayName =
    (typeof meta?.full_name === 'string' && meta.full_name) ||
    (typeof meta?.name === 'string' && meta.name) ||
    user.email?.split('@')[0] ||
    'Kullanıcı';
  const avatarUrl = typeof meta?.avatar_url === 'string' ? meta.avatar_url : null;
  const initials = displayName.slice(0, 2).toUpperCase();

  const formattedTime = lastSyncedAt
    ? new Intl.DateTimeFormat('tr-TR', {
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(lastSyncedAt))
    : null;

  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={displayName}
              referrerPolicy="no-referrer"
              style={{
                width: 42,
                height: 42,
                borderRadius: '50%',
                objectFit: 'cover',
                border: '1px solid var(--border)',
              }}
            />
          ) : (
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: '50%',
                backgroundColor: 'var(--accent-primary-soft)',
                color: 'var(--accent-primary)',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {initials}
            </div>
          )}
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: '0.96rem' }}>{displayName}</div>
            <div
              style={{
                fontSize: '0.76rem',
                color: 'var(--text-muted)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {user.email}
            </div>
          </div>
        </div>

        <span
          className={`badge ${
            syncStatus === 'error'
              ? 'badge-rose'
              : syncStatus === 'saving'
              ? 'badge-amber'
              : 'badge-emerald'
          }`}
        >
          {syncStatus === 'saving' ? (
            <RefreshCw size={12} className="spinner" />
          ) : syncStatus === 'error' ? (
            <CloudOff size={12} />
          ) : (
            <CheckCircle2 size={12} />
          )}
          {syncStatus === 'saving'
            ? 'Kaydediliyor...'
            : syncStatus === 'error'
            ? 'Eşitleme Hatası'
            : formattedTime
            ? `Bulutla Eşitlendi (${formattedTime})`
            : 'Bulutla Eşitlendi'}
        </span>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={onManualSync}
          disabled={syncStatus === 'saving'}
          style={{ flex: 1 }}
        >
          <Cloud size={14} />
          Şimdi Eşitle
        </button>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={onSignOut}
          disabled={authBusy}
        >
          <LogOut size={14} />
          Çıkış Yap
        </button>
      </div>
    </section>
  );
};
