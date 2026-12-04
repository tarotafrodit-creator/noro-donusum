import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  ChefHat,
  Dumbbell,
  ExternalLink,
  Film,
  Home,
  Layers,
  Palette,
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

const FILTERS: { key: FilterKey; label: string; icon: React.ReactNode }[] = [
  { key: 'all', label: 'Tümü', icon: <Layers size={22} /> },
  { key: 'media', label: 'Dizi & Film', icon: <Film size={22} /> },
  { key: 'unexpected_home', label: 'Ev İlhamı', icon: <Home size={22} /> },
  { key: 'kitchen', label: 'Mutfak', icon: <ChefHat size={22} /> },
  { key: 'learn_read', label: 'Bilgi & Kitap', icon: <BookOpen size={22} /> },
  { key: 'creative', label: 'Yaratıcılık', icon: <Palette size={22} /> },
  { key: 'body_mind_social', label: 'Beden & Sosyal', icon: <Dumbbell size={22} /> },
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
        sourceTag: a.meta || 'Kürasyon',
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Üst Arama Barı + Rastgele İlham / Canlı Yenile */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div className="search-bar-pill" style={{ flex: 1 }}>
          <Search size={17} color="var(--text-muted)" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Çiçek bak, dizi, kitap, yemek..."
          />
        </div>

        <button
          type="button"
          className="icon-circle-btn"
          onClick={pickRandomSpotlight}
          title="Rastgele İlham Ver"
        >
          <Sparkles size={18} color="var(--accent-primary)" />
        </button>

        <button
          type="button"
          className="icon-circle-btn"
          onClick={onRefreshLive}
          disabled={loadingLive}
          title="Wikipedia ve Dizileri Yenile"
        >
          <RefreshCw size={18} className={loadingLive ? 'spinner' : ''} />
        </button>
      </div>

      {/* Yatay Kaydırılabilir Kategori İkon Kutucukları */}
      <div className="cat-scroll">
        {FILTERS.map((f) => {
          const active = filter === f.key;
          return (
            <button
              key={f.key}
              type="button"
              className={`cat-tile ${active ? 'cat-tile-active' : ''}`}
              onClick={() => setFilter(f.key)}
            >
              <div className="cat-tile-box">{f.icon}</div>
              <span className="cat-tile-label">{f.label}</span>
            </button>
          );
        })}
      </div>

      {/* Sürpriz İlham Kartı */}
      {spotlight && (
        <section
          className="card"
          style={{
            backgroundColor: 'var(--accent-primary-soft)',
            borderColor: 'var(--accent-primary)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="badge badge-accent">
              <Sparkles size={12} /> Anlık İlham • {spotlight.durationMinutes} dk
            </span>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => setSpotlight(null)}
              style={{ fontSize: '0.76rem' }}
            >
              Kapat
            </button>
          </div>
          <h3 style={{ fontSize: '1rem' }}>{spotlight.title}</h3>
          <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            {spotlight.description}
          </p>
          <button
            type="button"
            className="btn btn-dark"
            onClick={() => onAddToPlan(spotlight)}
          >
            <Plus size={15} /> Bugünkü Plana Ekle
          </button>
        </section>
      )}

      {/* Öneri Kartları */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {filtered.map((item) => {
          const energyBars = Math.min(5, item.points + 2);

          return (
            <article key={item.id} className="task-card">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <span className="badge badge-stone">{item.sourceTag}</span>
                <span className="badge badge-accent">~{item.durationMinutes} dk</span>
              </div>

              <div>
                <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: 4 }}>
                  {item.title}
                </h3>
                <p style={{ fontSize: '0.83rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                  {item.description}
                </p>
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                  paddingTop: 10,
                  borderTop: '1px solid var(--border)',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div className="five-bars" aria-label={`Etki puanı ${item.points}/3`}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <span
                        key={n}
                        className={`five-bar-pill ${n <= energyBars ? 'filled' : ''}`}
                      />
                    ))}
                  </div>
                  <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                    +{item.points} Puan
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {item.externalUrl && (
                    <a
                      href={item.externalUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-secondary btn-sm"
                      style={{ textDecoration: 'none' }}
                    >
                      <ExternalLink size={13} /> Aç
                    </a>
                  )}
                  <button
                    type="button"
                    className="btn btn-dark btn-sm"
                    onClick={() => onAddToPlan(item)}
                  >
                    <Plus size={14} /> Plana Ekle
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
