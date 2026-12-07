import React from 'react';
import type { User } from '@supabase/supabase-js';
import { CheckCircle2, Cloud, CloudOff, LogOut, RefreshCw } from 'lucide-react';

interface AccountSyncCardProps {
  user: User | null;
  isConfigured: boolean;
  syncStatus: 'idle' | 'saving' | 'saved' | 'error';
  lastSyncedAt: string | null;
  authBusy: boolean;
  onGoogleSignIn: () => void;
  onSignOut: () => void;
  onManualSync: () => void;
}

const GoogleMark: React.FC = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#EA4335"
      d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-2H12Z"
    />
    <path
      fill="#34A853"
      d="M3.6 7.5 6.8 9.8C7.7 7.6 9.7 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5c-3.7 0-6.9 2.1-8.4 5Z"
    />
    <path
      fill="#FBBC05"
      d="M12 21.5c2.5 0 4.6-.8 6.1-2.3l-2.8-2.3c-.8.5-1.8.9-3.3.9-3.9 0-5.2-2.6-5.5-3.9l-3.2 2.5c1.5 3 4.6 5.1 8.7 5.1Z"
    />
    <path
      fill="#4285F4"
      d="M21.1 12.2c0-.6-.1-1.1-.2-2H12v3.9h5.5c-.3 1.2-1 2.2-2.2 2.9l2.8 2.3c1.7-1.6 3-3.9 3-7.1Z"
    />
  </svg>
);

export const AccountSyncCard: React.FC<AccountSyncCardProps> = ({
  user,
  isConfigured,
  syncStatus,
  lastSyncedAt,
  authBusy,
  onGoogleSignIn,
  onSignOut,
  onManualSync,
}) => {
  const meta = user?.user_metadata as Record<string, unknown> | undefined;
  const displayName =
    (typeof meta?.full_name === 'string' && meta.full_name) ||
    (typeof meta?.name === 'string' && meta.name) ||
    user?.email?.split('@')[0] ||
    'Kullanıcı';
  const avatarUrl = typeof meta?.avatar_url === 'string' ? meta.avatar_url : null;
  const initials = displayName.slice(0, 2).toUpperCase();

  const formattedTime = lastSyncedAt
    ? new Intl.DateTimeFormat('tr-TR', {
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(lastSyncedAt))
    : null;

  if (!user) {
    return (
      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <CloudOff size={18} color="var(--text-muted)" />
            <h3 style={{ fontSize: '1.02rem' }}>Misafir Modu (Yalnızca Bu Cihaz)</h3>
          </div>
          <span className="badge badge-stone">Bulut Kapalı</span>
        </div>

        <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: 1.48 }}>
          Verilerin şu an sadece bu cihazın tarayıcı hafızasında tutuluyor. Google hesabını
          bağladığında planın, ödüllerin ve ilerlemen PostgreSQL veritabanına yedeklenir;
          telefon ve bilgisayar arasında senkronize kalır.
        </p>

        {isConfigured ? (
          <button
            type="button"
            className="btn btn-dark"
            onClick={onGoogleSignIn}
            disabled={authBusy}
            style={{ width: '100%' }}
          >
            <GoogleMark />
            <span>{authBusy ? 'Google’a yönlendiriliyor...' : 'Google ile Giriş Yap & Yedekle'}</span>
          </button>
        ) : (
          <div
            style={{
              padding: '10px 12px',
              borderRadius: 14,
              backgroundColor: 'var(--bg-elevated)',
              fontSize: '0.78rem',
              color: 'var(--text-secondary)',
            }}
          >
            Bulut senkronizasyonu için Vercel ortam değişkenlerine{' '}
            <code>VITE_SUPABASE_URL</code> ve <code>VITE_SUPABASE_ANON_KEY</code> eklenmesi gerekir.
          </div>
        )}
      </section>
    );
  }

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
