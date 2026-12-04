import React, { useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Clock,
  Plus,
  RefreshCw,
  Sparkles,
  Target,
} from 'lucide-react';
import type { DailyTask, TaskCategory, TimeBlock } from '../types';

interface DailyPlanViewProps {
  tasks: DailyTask[];
  habitName: string;
  onToggleTask: (taskId: string) => void;
  onAddTask: (title: string, points: 1 | 2 | 3, timeBlock: TimeBlock, category: TaskCategory) => void;
  onStartNewDay: () => void;
}

const TIME_BLOCKS: TimeBlock[] = [
  'Sabah Rutini',
  'Gün İçi Geçiş',
  'Yüksek Risk / Akşam',
];

const CATEGORY_BADGE: Record<TaskCategory, string> = {
  Fiziksel: 'badge-emerald',
  Zihinsel: 'badge-indigo',
  Sosyal: 'badge-amber',
  Çevresel: 'badge-accent',
};

export const DailyPlanView: React.FC<DailyPlanViewProps> = ({
  tasks,
  habitName,
  onToggleTask,
  onAddTask,
  onStartNewDay,
}) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newPoints, setNewPoints] = useState<1 | 2 | 3>(1);
  const [newBlock, setNewBlock] = useState<TimeBlock>('Gün İçi Geçiş');
  const [newCategory, setNewCategory] = useState<TaskCategory>('Fiziksel');

  const totalPoints = tasks.reduce((sum, t) => sum + t.points, 0);
  const earnedPoints = tasks
    .filter((t) => t.completed)
    .reduce((sum, t) => sum + t.points, 0);
  const completionPct = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0;
  const thresholdMet = completionPct >= 55;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onAddTask(newTitle.trim(), newPoints, newBlock, newCategory);
    setNewTitle('');
    setShowAddForm(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Esnek Başarı Barajı Kartı */}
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
              <Target size={18} color="var(--accent-primary)" />
              <h2 style={{ fontSize: '1.15rem' }}>Bugünün Nöro-Plastik Planı</h2>
            </div>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
              Hedef: <strong>{habitName}</strong> yerine sağlıklı alternatifler inşa etmek
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              className="btn btn-secondary"
              onClick={() => setShowAddForm(!showAddForm)}
              style={{ padding: '8px 12px', fontSize: '0.84rem' }}
            >
              <Plus size={15} />
              Görev Ekle
            </button>
            <button
              className="btn btn-ghost"
              onClick={onStartNewDay}
              title="Yeni gün başlat (temiz gün sayacını ilerletir ve günlük görevleri yeniler)"
              style={{ padding: '8px 12px', fontSize: '0.84rem' }}
            >
              <RefreshCw size={15} />
              Yeni Güne Geç
            </button>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 8,
            fontSize: '0.85rem',
          }}
        >
          <span>
            Günlük Puan: <strong>{earnedPoints}</strong> / {totalPoints} Puan ({completionPct}%)
          </span>
          <span
            className={`badge ${thresholdMet ? 'badge-emerald' : 'badge-amber'}`}
          >
            {thresholdMet ? (
              <>
                <Sparkles size={13} /> %55 Esnek Baraj Aşıldı!
              </>
            ) : (
              'Ödül Barajı: %55'
            )}
          </span>
        </div>

        <div className="progress-track" style={{ height: 12 }}>
          <div className="progress-fill" style={{ width: `${completionPct}%` }} />
          {/* %55 eşik çizgisi */}
          <div
            style={{
              position: 'absolute',
              left: '55%',
              top: 0,
              bottom: 0,
              width: 2,
              backgroundColor: 'var(--amber)',
              opacity: 0.9,
            }}
            title="Esnek Başarı Barajı (%55)"
          />
        </div>
        <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 8 }}>
          Mükemmeliyetçilik yok: Ödül kilidini açmak ve yeni sinaptik yolu güçlendirmek için görevlerin %55'ini tamamlaman yeterli.
        </p>

        {showAddForm && (
          <form
            onSubmit={handleCreate}
            style={{
              marginTop: 16,
              paddingTop: 16,
              borderTop: '1px solid var(--border)',
              display: 'flex',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Yeni sağlıklı görev başlığı..."
              style={{ flex: 1, minWidth: 200 }}
            />
            <select value={newBlock} onChange={(e) => setNewBlock(e.target.value as TimeBlock)}>
              {TIME_BLOCKS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as TaskCategory)}
            >
              <option value="Fiziksel">Fiziksel</option>
              <option value="Zihinsel">Zihinsel</option>
              <option value="Sosyal">Sosyal</option>
              <option value="Çevresel">Çevresel</option>
            </select>
            <select
              value={newPoints}
              onChange={(e) => setNewPoints(Number(e.target.value) as 1 | 2 | 3)}
            >
              <option value={1}>Kolay (1 Puan)</option>
              <option value={2}>Orta (2 Puan)</option>
              <option value={3}>Derin Odak (3 Puan)</option>
            </select>
            <button type="submit" className="btn btn-primary">
              Ekle
            </button>
          </form>
        )}
      </div>

      {/* Zaman Bloklu Görev Listesi */}
      {TIME_BLOCKS.map((block) => {
        const blockTasks = tasks.filter((t) => t.timeBlock === block);
        if (blockTasks.length === 0) return null;

        return (
          <div key={block} className="card" style={{ padding: 18 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 12,
              }}
            >
              <h3 style={{ fontSize: '0.98rem', fontWeight: 700 }}>{block}</h3>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                {blockTasks.filter((t) => t.completed).length} / {blockTasks.length} tamamlandı
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {blockTasks.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => onToggleTask(task.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 12,
                    padding: '12px 14px',
                    borderRadius: 12,
                    backgroundColor: task.completed ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                    border: `1px solid ${task.completed ? 'var(--accent-primary)' : 'var(--border)'}`,
                    textAlign: 'left',
                    width: '100%',
                    transition: 'all 0.16s ease',
                  }}
                >
                  <div style={{ marginTop: 2, color: task.completed ? 'var(--accent-primary)' : 'var(--text-muted)' }}>
                    {task.completed ? <CheckCircle2 size={20} /> : <Circle size={20} />}
                  </div>

                  <div style={{ flex: 1 }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        flexWrap: 'wrap',
                      }}
                    >
                      <span
                        style={{
                          fontWeight: 600,
                          fontSize: '0.94rem',
                          textDecoration: task.completed ? 'line-through' : 'none',
                          opacity: task.completed ? 0.8 : 1,
                        }}
                      >
                        {task.title}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span className={`badge ${CATEGORY_BADGE[task.category]}`}>
                          {task.category}
                        </span>
                        <span className="badge badge-amber">+{task.points} Puan</span>
                      </div>
                    </div>
                    <p
                      style={{
                        fontSize: '0.82rem',
                        color: 'var(--text-secondary)',
                        marginTop: 4,
                      }}
                    >
                      {task.description}
                    </p>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 5,
                        fontSize: '0.75rem',
                        color: 'var(--text-muted)',
                        marginTop: 6,
                      }}
                    >
                      <Clock size={12} />
                      <span>Önerilen saat: {task.suggestedTime}</span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
};
