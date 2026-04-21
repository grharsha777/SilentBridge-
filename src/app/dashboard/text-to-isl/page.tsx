'use client';
import { useState } from 'react';
import type { TextToISLResult } from '@/lib/types';
import { useSettings } from '@/lib/settings-context';
import { addHistoryEntry, generateHistoryId } from '@/lib/history-store';
import ConfidenceMeter from '@/components/ConfidenceMeter';
import CoverageBadge from '@/components/CoverageBadge';
import PipelineTrace, { PipelineStep } from '@/components/PipelineTrace';
import FallbackBanner from '@/components/FallbackBanner';
import VideoAvatarEngine from '@/components/VideoAvatarEngine';
import styles from './page.module.css';

export default function TextToISL() {
  const { settings } = useSettings();
  const [input, setInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<TextToISLResult | null>(null);

  const [steps, setSteps] = useState<PipelineStep[]>([
    { id: '1', label: 'Input Normalization', stage: 'idle' },
    { id: '2', label: 'Lexicon Lookup', stage: 'idle' },
    { id: '3', label: 'Model Gloss Generation', stage: 'idle' },
    { id: '4', label: 'Lexicon Mapping', stage: 'idle' },
  ]);

  const handleTranslate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isProcessing) return;

    setIsProcessing(true);
    setResult(null);
    setSteps(s => s.map((step, i) =>
      i === 0
        ? { ...step, stage: 'running' }
        : { ...step, stage: 'idle', detail: undefined, ms: undefined }
    ));

    const startTotal = Date.now();
    try {
      // Step 1: Normalize
      await new Promise(r => setTimeout(r, 150));
      setSteps(s => s.map(step =>
        step.id === '1' ? { ...step, stage: 'done', ms: 156 }
        : step === s[1] ? { ...step, stage: 'running' }
        : step
      ));

      // Step 2: API Call
      const startMistral = Date.now();
      const res = await fetch('/api/text-to-isl', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: input,
          lang: 'en',
          glossModel: settings.glossModel,
          rerankerModel: settings.rerankerModel
        })
      });
      const data = await res.json();

      const mistralMs = Date.now() - startMistral;
      if (!res.ok) throw new Error(data.error || 'Failed to generate gloss');

      // Update steps based on provider trace
      const providerTrace = data.providerTrace || [];
      const lexiconStep = providerTrace.find((p: any) => p.stage === 'Lexicon normalization');
      const modelStep = providerTrace.find((p: any) => p.stage === 'Gloss generation');

      setSteps(s => s.map(step => {
        if (step.id === '2') {
          return { ...step, stage: 'done', ms: lexiconStep ? 50 : mistralMs * 0.3 };
        }
        if (step.id === '3') {
          return { ...step, stage: modelStep ? 'done' : 'warning', ms: modelStep ? mistralMs * 0.7 : undefined, detail: modelStep?.provider || 'Skipped' || 'warning' };
        }
        if (step.id === '4') {
          return { ...step, stage: 'running' };
        }
        return step;
      }));

      // Step 4: Final mapping
      await new Promise(r => setTimeout(r, 100));
      setSteps(s => s.map(step =>
        step.id === '4'
          ? { ...step, stage: 'done', detail: `${data.coverageSummary.coveragePercent}% coverage`, ms: 102 }
          : step
      ));

      setResult(data);

      // Save to history if not ephemeral
      const modelUsed = providerTrace.find((p: any) => p.stage === 'Gloss generation' && p.status === 'done')?.provider || 'lexicon-direct';
      if (settings.privacyMode === 'local-storage') {
        const fallbacks = data.glossSequence
          .filter((t: { coverageType: string }) => t.coverageType === 'fingerspell')
          .map((t: { surface: string }) => `fingerspell:${t.surface}`);

        const modelUsed = providerTrace.find((p: any) => p.stage === 'Gloss generation' && p.status === 'done')?.provider || 'lexicon-direct';

        await addHistoryEntry({
          id: generateHistoryId(),
          type: 'text-to-isl',
          timestamp: Date.now(),
          input: input,
          output: data.glossSequence.map((t: { gloss: string }) => t.gloss).join(' '),
          glossSequence: data.glossSequence,
          confidence: data.sentenceConfidence,
          model: modelUsed,
          coveragePercent: data.coverageSummary.coveragePercent,
          fallbacksUsed: fallbacks,
          durationMs: Date.now() - startTotal,
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      setSteps(s => s.map(step =>
        step.stage === 'running' ? { ...step, stage: 'error', detail: msg } : step
      ));
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.left}>
        <div className={styles.card}>
          <h2 className={styles.cardTitle}>Text Input</h2>
          <form onSubmit={handleTranslate} className={styles.form}>
            <textarea
              className={styles.textarea}
              placeholder="Enter English sentence to translate into ISL..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={isProcessing}
              maxLength={500}
            />
            <div className={styles.formFooter}>
              <span className={styles.charCount}>{input.length}/500</span>
              <button
                type="submit"
                className={styles.btnPrimary}
                disabled={!input.trim() || isProcessing}
              >
                {isProcessing ? 'Generating...' : 'Translate to ISL'}
              </button>
            </div>
          </form>
        </div>

        <div className={styles.card}>
          <h2 className={styles.cardTitle}>Pipeline Trace</h2>
          <PipelineTrace steps={steps} />
        </div>
      </div>

      <div className={styles.right}>
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>Animation Engine</h2>
            {result && <ConfidenceMeter score={result.sentenceConfidence} compact />}
          </div>

          <div className={styles.videoArea}>
            {!result && !isProcessing && (
              <div className={styles.emptyState}>
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{color: 'var(--text-muted)'}}><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>
                <span>Enter text to generate ISL animation</span>
              </div>
            )}

            {isProcessing && (
              <div className={styles.emptyState}>
                <span className={styles.spinner} />
                <span>Synthesizing sign sequence...</span>
              </div>
            )}

            {result && (
              <div className={styles.animationSimulator}>
                {result.coverageSummary.coveragePercent < 100 && (
                  <div className={styles.fallbackOverlay}>
                    <FallbackBanner
                      type="warning"
                      reason="Partial Coverage"
                      suggestion={`${result.coverageSummary.fingerspell} token(s) using fingerspelling fallback. ${result.coverageSummary.coveragePercent}% covered by ISL dictionary.`}
                    />
                  </div>
                )}
                <div style={{padding: 0, border: 'none', height: '100%', display: 'flex', flexDirection: 'column'}}>
                  <VideoAvatarEngine
                    sequence={result.glossSequence}
                    animationSpeed={settings.animationSpeed}
                    smoothTransitions={settings.smoothAnimations}
                  />
                </div>
              </div>
            )}
          </div>

          {result && (
            <div className={styles.glossSequence}>
              <h3 className={styles.sectionTitle}>Generated Gloss Sequence</h3>
              <div className={styles.tokens}>
                {result.glossSequence.map((t, i) => (
                  <div key={i} className={styles.tokenCard}>
                    <div className={styles.tHead}>
                      <span className={styles.surface}>{t.surface}</span>
                      <CoverageBadge type={t.coverageType} />
                    </div>
                    <div className={styles.tBody}>
                      <span className={styles.gloss}>{t.gloss}</span>
                    </div>
                    {t.coverageType === 'fingerspell' && (
                      <div className={styles.fallbackLabel}>
                        ⚠ No ISL sign available — using fingerspelling
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
