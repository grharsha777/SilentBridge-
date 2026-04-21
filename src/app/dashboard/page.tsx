'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { PipelineHealth } from '@/lib/types';
import { useSettings } from '@/lib/settings-context';
import { getHistoryEntries, getHistoryCount, type HistoryEntry } from '@/lib/history-store';
import { loadCachedBenchmark } from '@/lib/benchmark-runner';
import styles from './page.module.css';

export default function Dashboard() {
  const { settings } = useSettings();
  const [health, setHealth] = useState<PipelineHealth | null>(null);
  const [recentEntries, setRecentEntries] = useState<HistoryEntry[]>([]);
  const [historyCount, setHistoryCount] = useState(0);
  const [benchScore, setBenchScore] = useState<number | null>(null);

  useEffect(() => {
    fetch('/api/health')
      .then(r => r.json())
      .then(setHealth)
      .catch(() => setHealth({ mistral: 'down', gemini: 'down', groq: 'down', checkedAt: Date.now() }));
  }, []);

  useEffect(() => {
    if (settings.privacyMode === 'local-storage') {
      getHistoryEntries(5).then(setRecentEntries).catch(() => {});
      getHistoryCount().then(setHistoryCount).catch(() => {});
    }
    const cached = loadCachedBenchmark();
    if (cached) setBenchScore(cached.healthScore);
  }, [settings.privacyMode]);

  const StatusDot = ({ status }: { status?: string }) => {
    if (status === 'operational') return <span className={`${styles.dot} ${styles.up}`} />;
    if (status === 'degraded') return <span className={`${styles.dot} ${styles.warn}`} />;
    return <span className={`${styles.dot} ${styles.down}`} />;
  };

  const formatTime = (ts: number) => {
    return new Date(ts).toLocaleString(undefined, {
      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
    });
  };

  return (
    <div className={styles.dash}>
      <div className={styles.header}>
        <h1 className={styles.title}>Workspace Overview</h1>
        <p className={styles.sub}>System health, recent activity, and benchmark snapshot.</p>
      </div>

      <div className={styles.grid}>
        {/* Pipeline Health */}
        <div className={styles.card}>
          <h2 className={styles.cardTitle}>Pipeline Health</h2>
          <div className={styles.healthList}>
            <div className={styles.healthItem}>
              <StatusDot status={health?.gemini} />
              <div className={styles.hInfo}>
                <span className={styles.hName}>Gemini 2.0 Flash</span>
                <span className={styles.hDesc}>ISL → Text Vision</span>
              </div>
              <span className={styles.hState}>{health?.gemini ?? 'checking...'}</span>
            </div>

            <div className={styles.healthItem}>
              <StatusDot status={health?.mistral} />
              <div className={styles.hInfo}>
                <span className={styles.hName}>Mistral Large</span>
                <span className={styles.hDesc}>Text → ISL Gloss</span>
              </div>
              <span className={styles.hState}>{health?.mistral ?? 'checking...'}</span>
            </div>

            <div className={styles.healthItem}>
              <StatusDot status={health?.groq} />
              <div className={styles.hInfo}>
                <span className={styles.hName}>Groq Llama-3.3</span>
                <span className={styles.hDesc}>Hindi Routing</span>
              </div>
              <span className={styles.hState}>{health?.groq ?? 'checking...'}</span>
            </div>
          </div>
        </div>

        {/* Benchmark Snapshot */}
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>Benchmark Snapshot</h2>
            <Link href="/dashboard/benchmarks" className={styles.cardLink}>View All →</Link>
          </div>
          {benchScore !== null ? (
            <div className={styles.benchSnap}>
              <div className={styles.benchScore}>
                <span className={styles.benchNum}>{benchScore}</span>
                <span className={styles.benchLabel}>Health Score</span>
              </div>
              <p className={styles.benchHint}>
                Run full benchmarks to update. Measures lexicon coverage, API health, and asset availability.
              </p>
            </div>
          ) : (
            <div className={styles.emptyState}>
              <p className={styles.emptyTitle}>No benchmark data</p>
              <p className={styles.emptyDesc}>
                <Link href="/dashboard/benchmarks" className={styles.inlineLink}>Run benchmarks</Link> to see system health score.
              </p>
            </div>
          )}
        </div>

        {/* Recent Activity */}
        <div className={`${styles.card} ${styles.cardWide}`}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>Recent Activity</h2>
            <span className={styles.sessionPolicy}>
              Mode: {settings.privacyMode === 'ephemeral' ? '🔒 Ephemeral' : '💾 Local Storage'}
            </span>
          </div>

          {settings.privacyMode === 'ephemeral' ? (
            <div className={styles.emptyState}>
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{color: 'var(--text-muted)'}}><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
              <p className={styles.emptyTitle}>Ephemeral mode active</p>
              <p className={styles.emptyDesc}>
                Translations are not stored. Switch to Local Storage in{' '}
                <Link href="/dashboard/settings" className={styles.inlineLink}>Settings</Link> to enable history.
              </p>
            </div>
          ) : recentEntries.length === 0 ? (
            <div className={styles.emptyState}>
              <p className={styles.emptyTitle}>No translations yet</p>
              <p className={styles.emptyDesc}>Complete a translation to see recent activity.</p>
            </div>
          ) : (
            <div className={styles.activityList}>
              {recentEntries.map(entry => (
                <div key={entry.id} className={styles.activityItem}>
                  <span className={`${styles.actBadge} ${entry.type === 'text-to-isl' ? styles.actT2I : styles.actI2T}`}>
                    {entry.type === 'text-to-isl' ? 'T→I' : 'I→T'}
                  </span>
                  <span className={styles.actText}>{entry.input || entry.output || '—'}</span>
                  <span className={styles.actConf}>{Math.round(entry.confidence * 100)}%</span>
                  <span className={styles.actTime}>{formatTime(entry.timestamp)}</span>
                </div>
              ))}
              {historyCount > 5 && (
                <Link href="/dashboard/history" className={styles.viewAll}>
                  View all {historyCount} entries →
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
