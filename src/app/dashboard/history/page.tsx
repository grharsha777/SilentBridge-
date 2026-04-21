'use client';
import { useState, useEffect, useCallback } from 'react';
import { useSettings } from '@/lib/settings-context';
import { getHistoryEntries, deleteHistoryEntry, clearHistory, type HistoryEntry } from '@/lib/history-store';
import styles from './page.module.css';

export default function History() {
  const { settings } = useSettings();
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [filter, setFilter] = useState<'all' | 'text-to-isl' | 'isl-to-text'>('all');
  const [loading, setLoading] = useState(true);

  const loadEntries = useCallback(async () => {
    setLoading(true);
    try {
      const filterType = filter === 'all' ? undefined : filter;
      const data = await getHistoryEntries(100, filterType);
      setEntries(data);
    } catch (err) {
      console.error('Failed to load history:', err);
      setEntries([]);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    if (settings.privacyMode === 'ephemeral') {
      setLoading(false);
      setEntries([]);
      return;
    }
    loadEntries();
  }, [settings.privacyMode, loadEntries]);

  const handleDelete = async (id: string) => {
    await deleteHistoryEntry(id);
    setEntries(prev => prev.filter(e => e.id !== id));
  };

  const handleClearAll = async () => {
    if (!confirm('Delete all translation history? This cannot be undone.')) return;
    await clearHistory();
    setEntries([]);
  };

  const formatTime = (ts: number) => {
    const d = new Date(ts);
    return d.toLocaleString(undefined, {
      month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  };

  const confClass = (c: number) => c >= 0.85 ? styles.confHigh : c >= 0.65 ? styles.confMed : styles.confLow;

  // Ephemeral mode — honest empty state
  if (settings.privacyMode === 'ephemeral') {
    return (
      <div className={styles.dash}>
        <div className={styles.header}>
          <h1 className={styles.title}>Session History</h1>
          <p className={styles.sub}>Translation logs and pipeline traces.</p>
        </div>
        <div className={styles.card}>
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>🔒</div>
            <p className={styles.emptyTitle}>History is disabled in Ephemeral Mode</p>
            <p className={styles.emptyDesc}>
              Your privacy setting prevents storing translation history.
              Switch to &quot;Local Storage&quot; mode in Settings to enable history.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.dash}>
      <div className={styles.header}>
        <div className={styles.headerRow}>
          <div>
            <h1 className={styles.title}>Session History</h1>
            <p className={styles.sub}>{entries.length} translation{entries.length !== 1 ? 's' : ''} recorded</p>
          </div>
          <div className={styles.headerActions}>
            <div className={styles.filterGroup}>
              {(['all', 'text-to-isl', 'isl-to-text'] as const).map(f => (
                <button
                  key={f}
                  className={`${styles.filterBtn} ${filter === f ? styles.filterActive : ''}`}
                  onClick={() => setFilter(f)}
                >
                  {f === 'all' ? 'All' : f === 'text-to-isl' ? 'Text→ISL' : 'ISL→Text'}
                </button>
              ))}
            </div>
            {entries.length > 0 && (
              <button className={styles.clearBtn} onClick={handleClearAll}>Clear All</button>
            )}
          </div>
        </div>
      </div>

      {loading ? (
        <div className={styles.card}>
          <div className={styles.emptyState}>
            <span className={styles.spinner} />
            <p>Loading history...</p>
          </div>
        </div>
      ) : entries.length === 0 ? (
        <div className={styles.card}>
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>📋</div>
            <p className={styles.emptyTitle}>No translations yet</p>
            <p className={styles.emptyDesc}>
              Completed translations will appear here. Go to Text → ISL or ISL → Text to start translating.
            </p>
          </div>
        </div>
      ) : (
        <div className={styles.entryList}>
          {entries.map(entry => (
            <div key={entry.id} className={styles.entryCard}>
              <div className={styles.entryHeader}>
                <span className={`${styles.typeBadge} ${entry.type === 'text-to-isl' ? styles.badgeT2I : styles.badgeI2T}`}>
                  {entry.type === 'text-to-isl' ? 'Text→ISL' : 'ISL→Text'}
                </span>
                <span className={styles.entryTime}>{formatTime(entry.timestamp)}</span>
                <button className={styles.deleteBtn} onClick={() => handleDelete(entry.id)} title="Delete">×</button>
              </div>
              <div className={styles.entryBody}>
                <div className={styles.entryField}>
                  <span className={styles.fieldLabel}>Input</span>
                  <span className={styles.fieldValue}>{entry.input || '(camera frame)'}</span>
                </div>
                <div className={styles.entryField}>
                  <span className={styles.fieldLabel}>Output</span>
                  <span className={styles.fieldValue}>{entry.output || '—'}</span>
                </div>
              </div>
              <div className={styles.entryFooter}>
                <span className={`${styles.confBadge} ${confClass(entry.confidence)}`}>
                  {Math.round(entry.confidence * 100)}% confidence
                </span>
                <span className={styles.entryMeta}>
                  {entry.model} • {entry.durationMs}ms
                </span>
                {entry.fallbacksUsed.length > 0 && (
                  <span className={styles.fallbackNote}>
                    Fallback: {entry.fallbacksUsed.join(', ')}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
