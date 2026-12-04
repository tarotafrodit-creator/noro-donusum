import React, { useMemo, useState } from 'react';
import {
  Compass,
  ExternalLink,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
} from 'lucide-react';
import { ALL_CATALOG_ACTIVITIES } from '../data/activityCatalog';
import type {
  ActivityDomain,
  LiveShow,
  WikiTopic,
} from '../types';

export interface ExplorerAddPayload {
  title: string;
  description: string;
  domain: ActivityDomain;
  points: 1 | 2 | 3;
  durationMinutes: number;
  meta?: string;
  externalUrl?: string;
  sourceTag: string;
}

interface DiscoveryExplorerProps {
  wikiTopics: WikiTopic[];
  liveShows: LiveShow[];
  loadingLive: boolean;
  onRefreshLive: () => void;
  onAddToPlan: (item: ExplorerAddPayload) => void;
}

type FilterKey =
  | 'all'
  | 'media'
  | 'unexpected_home'
  | 'kitchen'
  | 'learn_read'
  | 'creative'
  | 'body_mind_social';

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'Tümü' },
  { key: 'media', label: 'Film / Dizi / Belgesel' },
  { key: 'unexpected_home', label: 'Sıra Dışı Ev ("Çiçek Bak")' },
  { key: 'kitchen', label: 'Mutfak & Keyif' },
  { key: 'learn_read', label: 'Kitap & Wikipedia (Canlı)' },
  { key: 'creative', label: 'Yaratıcılık' },
  { key: 'body_mind_social', label: 'Beden & Sosyal' },
];

export const DiscoveryExplorer: React.FC<DiscoveryExplorerProps> = ({
  wikiTopics,
  liveShows,
  loadingLive,
  onRefreshLive,
  onAddToPlan,
}) => {
  const [filter, setFilter] = useState<FilterKey>('all');
  const [query, setQuery] = useState('');
  const [spotlight, setSpotlight] = useState<ExplorerAddPayload | null>(null);

  const combinedItems = useMemo(() => {
    const items: (ExplorerAddPayload & { id: string; filterGroup: FilterKey })[] = [];

    for (const w of wikiTopics) {
      items.push({
        id: `wiki-${w.title}`,
        filterGroup: 'learn_read',
        title: `Wikipedia Keşfi: ${w.title}`,
        description: w.extract,
        domain: 'learn_read',
        points: 1,
        durationMinutes: 15,
        meta: 'Rastgele Türkçe Bilgi',
        externalUrl: w.url,
        sourceTag: 'Canlı Wikipedia',
      });
    }

    for (const s of liveShows) {
      items.push({
        id: `show-${s.title}`,
        filterGroup: 'media',
        title: `Dizi Önerisi (1 Bölüm): ${s.title}`,
        description: `Türler: ${s.genres.join(', ') || 'Genel'}${s.rating ? ` • Puan: ${s.rating}/10` : ''}`,
        domain: 'media',
        points: 2,
        durationMinutes: s.runtime,
        meta: `~${s.runtime} dk`,
        externalUrl: s.url,
        sourceTag: 'TVMaze Canlı',
      });
    }

    for (const a of ALL_CATALOG_ACTIVITIES) {
      const group: FilterKey =
        a.domain === 'body_mind' || a.domain === 'social'
          ? 'body_mind_social'
          : (a.domain as FilterKey);

      items.push({
        id: a.id,
        filterGroup: group,
        title: a.title,
        description: a.description,
        domain: a.domain,
        points: a.points,
        durationMinutes: Math.round((a.minMinutes + a.maxMinutes) / 2),
        meta: a.meta,
        externalUrl: a.externalUrl,
        sourceTag: a.meta || 'Kürasyonlu Havuz',
      });
    }

    return items;
  }, [wikiTopics, liveShows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return combinedItems.filter((item) => {
      if (filter !== 'all' && item.filterGroup !== filter) return false;
      if (
        q &&
        !item.title.toLowerCase().includes(q) &&
        !item.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [combinedItems, filter, query]);

  const pickRandomSpotlight = () => {
    const pool = filtered.length > 0 ? filtered : combinedItems;
    if (pool.length === 0) return;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    setSpotlight(chosen);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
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
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <Compass size={20} color="var(--accent-primary)" />
              <h2 style={{ fontSize: '1.2rem' }}>
                Ev & Kültür Havuzu ({combinedItems.length} Öneri)
              </h2>
            </div>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
              Gerçek film, dizi, belgesel, kitap, canlı Wikipedia konuları ve "kalkıp çiçek bak" tarzı sıra dışı ev aktiviteleri. (Dış mekanlar için <strong>Mekan & Harita Keşfi</strong> sekmesini kullanabilirsin.)
            </p>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" onClick={pickRandomSpotlight}>
              <Sparkles size={15} />
              Rastgele İlham Ver
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onRefreshLive}
              disabled={loadingLive}
            >
              <RefreshCw size={15} />
              {loadingLive ? 'Çekiliyor...' : 'Wikipedia & Dizileri Yenile'}
            </button>
          </div>
        </div>

        {spotlight && (
          <div
            style={{
              padding: 16,
              borderRadius: 14,
              backgroundColor: 'var(--accent-soft)',
              border: '1px solid var(--accent-primary)',
              marginBottom: 14,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ flex: 1, minWidth: 220 }}>
              <span className="badge badge-accent" style={{ marginBottom: 6 }}>
                Anlık Sürpriz Öneri • {spotlight.durationMinutes} dk
              </span>
              <div style={{ fontWeight: 700, fontSize: '1rem' }}>{spotlight.title}</div>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                {spotlight.description}
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onAddToPlan(spotlight)}
            >
              <Plus size={15} /> Bugünkü Plana Ekle
            </button>
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, marginBottom: 12, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
            <Search
              size={16}
              style={{
                position: 'absolute',
                left: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
              }}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Örn: çiçek, belgesel, kitap, yemek, çizim..."
              style={{ width: '100%', paddingLeft: 36 }}
            />
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              className={`chip ${filter === f.key ? 'selected' : ''}`}
              onClick={() => setFilter(f.key)}
              style={{ padding: '7px 12px', fontSize: '0.82rem' }}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
          gap: 14,
        }}
      >
        {filtered.map((item) => (
          <div
            key={item.id}
            className="card"
            style={{
              padding: 16,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 6,
                  marginBottom: 8,
                }}
              >
                <span className="badge badge-accent">{item.sourceTag}</span>
                <span className="badge badge-amber">
                  ~{item.durationMinutes} dk • +{item.points} Puan
                </span>
              </div>
              <h3 style={{ fontSize: '0.96rem', fontWeight: 700, marginBottom: 6 }}>
                {item.title}
              </h3>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                {item.description}
              </p>
            </div>

            <div style={{ display: 'flex', gap: 8, paddingTop: 8, borderTop: '1px solid var(--border)' }}>
              <button
                type="button"
                className="btn btn-primary"
                style={{ flex: 1, padding: '8px 12px', fontSize: '0.82rem' }}
                onClick={() => onAddToPlan(item)}
              >
                <Plus size={14} /> Plana Ekle
              </button>
              {item.externalUrl && (
                <a
                  href={item.externalUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-secondary"
                  style={{ padding: '8px 12px', fontSize: '0.82rem', textDecoration: 'none' }}
                >
                  <ExternalLink size={14} />
                </a>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
