'use client';
import { useState, useEffect } from 'react';
import { useSettings } from '@/lib/settings-context';
import { runBenchmarks, loadCachedBenchmark, type BenchmarkRun, type BenchmarkResult } from '@/lib/benchmark-runner';
import styles from './page.module.css';

export default function Benchmarks() {
  const { settings } = useSettings();
  const [run, setRun] = useState<BenchmarkRun | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load cached results or auto-run
  useEffect(() => {
    const cached = loadCachedBenchmark();
    if (cached) {
      setRun(cached);
    }
    if (settings.benchmarkAutoRun && !cached) {
      handleRun();
    }
  }, []);

  const handleRun = async () => {
    setIsRunning(true);
    setError(null);
    try {
      const result = await runBenchmarks();
      setRun(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Benchmark failed');
    } finally {
      setIsRunning(false);
    }
  };

  const formatTime = (ts: number) => {
    return new Date(ts).toLocaleString(undefined, {
      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
  };

  const statusIcon = (status: BenchmarkResult['status']) => {
    switch (status) {
      case 'pass': return '✓';
      case 'warn': return '⚠';
      case 'fail': return '✕';
      case 'info': return 'ℹ';
    }
  };

  const categories = ['lexicon', 'api', 'animation', 'system'] as const;
  const categoryLabels: Record<string, string> = {
    lexicon: 'ISL Lexicon Coverage',
    api: 'API & Model Health',
    animation: 'Animation Assets',
    system: 'System Performance',
  };

  return (
    <div className={styles.dash}>
      <div className={styles.header}>
        <div className={styles.headerRow}>
          <div>
            <h1 className={styles.title}>System Benchmarks</h1>
            <p className={styles.sub}>Real-time evaluation of SilentBridge pipeline components.</p>
          </div>
          <button
            className={styles.runBtn}
            onClick={handleRun}
            disabled={isRunning}
          >
            {isRunning ? (
              <><span className={styles.spinner} /> Running...</>
            ) : (
              '▶ Run Benchmarks'
            )}
          </button>
        </div>
      </div>

      {error && (
        <div className={styles.errorBanner}>
          <span>✕</span> {error}
        </div>
      )}

      {run && (
        <>
          {/* Health Score */}
          <div className={styles.scoreCard}>
            <div className={styles.scoreRing}>
              <svg viewBox="0 0 100 100" className={styles.scoreSvg}>
                <circle cx="50" cy="50" r="42" fill="none" stroke="var(--border)" strokeWidth="8" />
                <circle
                  cx="50" cy="50" r="42" fill="none"
                  stroke={run.healthScore >= 70 ? 'var(--conf-high)' : run.healthScore >= 40 ? 'var(--conf-medium)' : 'var(--conf-low)'}
                  strokeWidth="8" strokeLinecap="round"
                  strokeDasharray={`${run.healthScore * 2.64} 264`}
                  transform="rotate(-90 50 50)"
                  style={{ transition: 'stroke-dasharray 0.5s ease' }}
                />
              </svg>
              <span className={styles.scoreText}>{run.healthScore}</span>
            </div>
            <div className={styles.scoreMeta}>
              <span className={styles.scoreLabel}>Health Score</span>
              <span className={styles.scoreTime}>Last run: {formatTime(run.timestamp)} ({run.durationMs}ms)</span>
              <span className={styles.scoreBreakdown}>
                {run.results.filter(r => r.status === 'pass').length} pass,{' '}
                {run.results.filter(r => r.status === 'warn').length} warn,{' '}
                {run.results.filter(r => r.status === 'fail').length} fail
              </span>
            </div>
          </div>

          {/* Results by category */}
          {categories.map(cat => {
            const catResults = run.results.filter(r => r.category === cat);
            if (catResults.length === 0) return null;

            return (
              <div key={cat} className={styles.catSection}>
                <h2 className={styles.catTitle}>{categoryLabels[cat]}</h2>
                <div className={styles.metricsGrid}>
                  {catResults.map(r => (
                    <div key={r.key} className={`${styles.metricCard} ${styles[`status_${r.status}`]}`}>
                      <div className={styles.metricHeader}>
                        <span className={`${styles.statusIcon} ${styles[`icon_${r.status}`]}`}>
                          {statusIcon(r.status)}
                        </span>
                        <span className={styles.metricLabel}>{r.label}</span>
                      </div>
                      <div className={styles.metricValue}>
                        <span className={styles.metricNum}>{r.value}</span>
                        {r.unit && <span className={styles.metricUnit}>{r.unit}</span>}
                      </div>
                      <p className={styles.metricNotes}>{r.notes}</p>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          <div className={styles.provenanceNote}>
            <strong>Data Provenance:</strong> These benchmarks run real tests against your current environment.
            Lexicon coverage is computed from the local ISL dictionary. API latency tests make actual requests
            to configured model endpoints. All signs are marked &quot;probable&quot; until professional ISLRTC validation.
            This is an internal fixture benchmark, not a standardized evaluation.
          </div>
        </>
      )}

      {!run && !isRunning && (
        <div className={styles.emptyState}>
          <div className={styles.emptyIcon}>📊</div>
          <p className={styles.emptyTitle}>No benchmark results yet</p>
          <p className={styles.emptyDesc}>
            Click &quot;Run Benchmarks&quot; to evaluate system health, API latency, lexicon coverage, and more.
          </p>
        </div>
      )}
    </div>
  );
}
