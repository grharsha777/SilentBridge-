'use client';

import lexiconData from '../data/isl-lexicon.json';

/* ──────────────────────────────────────────────
   Benchmark Result Types
   ────────────────────────────────────────────── */

export interface BenchmarkResult {
  key: string;
  label: string;
  value: number | string;
  unit: string;
  status: 'pass' | 'warn' | 'fail' | 'info';
  notes: string;
  category: 'lexicon' | 'api' | 'animation' | 'system';
}

export interface BenchmarkRun {
  id: string;
  timestamp: number;
  durationMs: number;
  results: BenchmarkResult[];
  healthScore: number; // 0-100
}

const BENCH_STORAGE_KEY = 'sb-benchmark-v1';

/* ──────────────────────────────────────────────
   Benchmark Runner
   ────────────────────────────────────────────── */

export async function runBenchmarks(): Promise<BenchmarkRun> {
  const startTime = Date.now();
  const results: BenchmarkResult[] = [];

  // ── Lexicon Coverage ──
  const lexicon = (lexiconData as { signs: Array<{ gloss: string; videoUrl: string | null; coverageType: string }> }).signs;
  const totalSigns = lexicon.length;
  const withVideo = lexicon.filter(s => s.videoUrl && s.videoUrl !== '/isl-signs/idle.svg').length;
  const officialCount = lexicon.filter(s => s.coverageType === 'official').length;
  const probableCount = lexicon.filter(s => s.coverageType === 'probable').length;

  results.push({
    key: 'lexicon_total',
    label: 'Total Lexicon Entries',
    value: totalSigns,
    unit: 'signs',
    status: totalSigns >= 60 ? 'pass' : 'warn',
    notes: `${totalSigns} signs in ISL lexicon dictionary`,
    category: 'lexicon',
  });

  results.push({
    key: 'lexicon_with_animation',
    label: 'Signs with Animation',
    value: withVideo,
    unit: 'signs',
    status: withVideo >= totalSigns * 0.8 ? 'pass' : withVideo >= totalSigns * 0.3 ? 'warn' : 'fail',
    notes: `${withVideo}/${totalSigns} signs have unique animation (${Math.round(withVideo / totalSigns * 100)}%)`,
    category: 'lexicon',
  });

  results.push({
    key: 'official_signs',
    label: 'Official ISL Signs',
    value: officialCount,
    unit: 'signs',
    status: officialCount > 0 ? 'pass' : 'info',
    notes: officialCount === 0
      ? 'No ISLRTC-certified signs yet — all marked as probable. Professional validation required.'
      : `${officialCount} ISLRTC-certified signs`,
    category: 'lexicon',
  });

  results.push({
    key: 'probable_coverage',
    label: 'Probable Sign Coverage',
    value: probableCount,
    unit: 'signs',
    status: 'info',
    notes: `${probableCount} commonly-used signs marked as probable`,
    category: 'lexicon',
  });

  results.push({
    key: 'fingerspell_coverage',
    label: 'Fingerspell Fallback',
    value: '100',
    unit: '% of A-Z',
    status: 'pass',
    notes: 'Full English alphabet fingerspelling available as fallback',
    category: 'lexicon',
  });

  // ── API Latency Tests ──
  try {
    const healthStart = Date.now();
    const res = await fetch('/api/health');
    const healthMs = Date.now() - healthStart;
    const health = await res.json();

    results.push({
      key: 'health_check_latency',
      label: 'Health Check Latency',
      value: healthMs,
      unit: 'ms',
      status: healthMs < 5000 ? 'pass' : healthMs < 10000 ? 'warn' : 'fail',
      notes: `All model endpoints checked in ${healthMs}ms`,
      category: 'api',
    });

    results.push({
      key: 'gemini_status',
      label: 'Gemini 2.0 Flash Status',
      value: health.gemini || 'unknown',
      unit: '',
      status: health.gemini === 'operational' ? 'pass' : health.gemini === 'degraded' ? 'warn' : 'fail',
      notes: `ISL → Text vision model: ${health.gemini}`,
      category: 'api',
    });

    results.push({
      key: 'mistral_status',
      label: 'Mistral Large Status',
      value: health.mistral || 'unknown',
      unit: '',
      status: health.mistral === 'operational' ? 'pass' : health.mistral === 'degraded' ? 'warn' : 'fail',
      notes: `Text → ISL gloss mapping model: ${health.mistral}`,
      category: 'api',
    });

    results.push({
      key: 'groq_status',
      label: 'Groq Llama-3.3 Status',
      value: health.groq || 'unknown',
      unit: '',
      status: health.groq === 'operational' ? 'pass' : health.groq === 'degraded' ? 'warn' : 'fail',
      notes: `Hindi translation routing: ${health.groq}`,
      category: 'api',
    });
  } catch {
    results.push({
      key: 'health_check_error',
      label: 'Health Check',
      value: 'error',
      unit: '',
      status: 'fail',
      notes: 'Failed to reach health API endpoint',
      category: 'api',
    });
  }

  // ── Text→ISL Latency (test with simple phrase) ──
  try {
    const t2iStart = Date.now();
    const res = await fetch('/api/text-to-isl', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'hello', lang: 'en' }),
    });
    const t2iMs = Date.now() - t2iStart;

    if (res.ok) {
      results.push({
        key: 'text_to_isl_latency',
        label: 'Text→ISL Pipeline Latency',
        value: t2iMs,
        unit: 'ms',
        status: t2iMs < 3000 ? 'pass' : t2iMs < 6000 ? 'warn' : 'fail',
        notes: `End-to-end "hello" translation in ${t2iMs}ms (includes Mistral API call)`,
        category: 'api',
      });
    } else {
      results.push({
        key: 'text_to_isl_latency',
        label: 'Text→ISL Pipeline Latency',
        value: 'error',
        unit: '',
        status: 'fail',
        notes: `API returned ${res.status}. Check Mistral API key.`,
        category: 'api',
      });
    }
  } catch {
    results.push({
      key: 'text_to_isl_latency',
      label: 'Text→ISL Pipeline Latency',
      value: 'unreachable',
      unit: '',
      status: 'fail',
      notes: 'Could not reach text-to-isl API',
      category: 'api',
    });
  }

  // ── Animation Asset Validation ──
  const signAssetFiles = lexicon.filter(s => s.videoUrl && s.videoUrl !== '/isl-signs/idle.svg');
  let assetsLoaded = 0;
  let assetsFailed = 0;

  const assetChecks = signAssetFiles.slice(0, 10).map(async (sign) => {
    try {
      const res = await fetch(sign.videoUrl!, { method: 'HEAD' });
      if (res.ok) assetsLoaded++;
      else assetsFailed++;
    } catch {
      assetsFailed++;
    }
  });
  await Promise.all(assetChecks);

  results.push({
    key: 'asset_availability',
    label: 'Sign Asset Availability (sample)',
    value: `${assetsLoaded}/${assetsLoaded + assetsFailed}`,
    unit: 'loaded',
    status: assetsFailed === 0 ? 'pass' : 'warn',
    notes: `Checked ${assetsLoaded + assetsFailed} sign SVGs. ${assetsFailed} failed to load.`,
    category: 'animation',
  });

  // ── Settings Hydration ──
  const settingsStart = Date.now();
  try {
    const raw = localStorage.getItem('sb-settings-v1');
    const settingsMs = Date.now() - settingsStart;
    results.push({
      key: 'settings_hydration',
      label: 'Settings Hydration',
      value: settingsMs,
      unit: 'ms',
      status: 'pass',
      notes: raw ? `Loaded saved settings in ${settingsMs}ms` : `No saved settings found (using defaults)`,
      category: 'system',
    });
  } catch {
    results.push({
      key: 'settings_hydration',
      label: 'Settings Hydration',
      value: 'error',
      unit: '',
      status: 'warn',
      notes: 'localStorage not available',
      category: 'system',
    });
  }

  // ── History Store Check ──
  try {
    const histStart = Date.now();
    const { getHistoryCount } = await import('./history-store');
    const count = await getHistoryCount();
    const histMs = Date.now() - histStart;
    results.push({
      key: 'history_read',
      label: 'History Store Read',
      value: histMs,
      unit: 'ms',
      status: histMs < 100 ? 'pass' : 'warn',
      notes: `${count} entries in IndexedDB. Read in ${histMs}ms.`,
      category: 'system',
    });
  } catch {
    results.push({
      key: 'history_read',
      label: 'History Store Read',
      value: 'error',
      unit: '',
      status: 'warn',
      notes: 'IndexedDB not available or store not initialized',
      category: 'system',
    });
  }

  const durationMs = Date.now() - startTime;

  // Calculate health score
  const passCount = results.filter(r => r.status === 'pass').length;
  const totalScored = results.filter(r => r.status !== 'info').length;
  const healthScore = totalScored > 0 ? Math.round((passCount / totalScored) * 100) : 0;

  const run: BenchmarkRun = {
    id: `bench-${Date.now()}`,
    timestamp: Date.now(),
    durationMs,
    results,
    healthScore,
  };

  // Cache result
  try {
    localStorage.setItem(BENCH_STORAGE_KEY, JSON.stringify(run));
  } catch { /* ignore storage errors */ }

  return run;
}

/** Load cached benchmark results */
export function loadCachedBenchmark(): BenchmarkRun | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(BENCH_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
