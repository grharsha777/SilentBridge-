'use client';
import { useState, useEffect } from 'react';
import { useSettings } from '@/lib/settings-context';
import type { AppSettings } from '@/lib/settings-context';
import styles from './page.module.css';

export default function Settings() {
  const { settings, setSetting, resetSettings, isHydrated } = useSettings();
  const [saved, setSaved] = useState(false);

  // Flash "saved" indicator
  useEffect(() => {
    if (saved) {
      const t = setTimeout(() => setSaved(false), 1500);
      return () => clearTimeout(t);
    }
  }, [saved]);

  const handleChange = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    setSetting(key, value);
    setSaved(true);
  };

  if (!isHydrated) {
    return <div className={styles.dash}><div className={styles.loading}>Loading settings...</div></div>;
  }

  return (
    <div className={styles.dash}>
      <div className={styles.header}>
        <div className={styles.headerTop}>
          <div>
            <h1 className={styles.title}>Workspace Settings</h1>
            <p className={styles.sub}>Configure model routing, privacy policies, and display preferences.</p>
          </div>
          {saved && <span className={styles.savedBadge}>✓ Settings saved</span>}
        </div>
      </div>

      <div className={styles.grid}>
        {/* Privacy & Storage */}
        <div className={styles.card}>
          <h2 className={styles.cardTitle}>Privacy & Storage</h2>
          <p className={styles.cardDesc}>Controls how SilentBridge handles translation data.</p>
          <div className={styles.optionGroup}>
            <label className={styles.radioLabel}>
              <input
                type="radio"
                name="privacy"
                checked={settings.privacyMode === 'ephemeral'}
                onChange={() => handleChange('privacyMode', 'ephemeral')}
              />
              <div>
                <span className={styles.optionName}>Ephemeral Mode</span>
                <span className={styles.optionHint}>No translation data is stored. Session vanishes on close. History disabled.</span>
              </div>
              <span className={styles.recommended}>Recommended</span>
            </label>

            <label className={styles.radioLabel}>
              <input
                type="radio"
                name="privacy"
                checked={settings.privacyMode === 'local-storage'}
                onChange={() => handleChange('privacyMode', 'local-storage')}
              />
              <div>
                <span className={styles.optionName}>Local Storage</span>
                <span className={styles.optionHint}>Save translation history in browser IndexedDB. Data stays on your device only.</span>
              </div>
            </label>

            <div className={styles.disabledOption}>
              <input type="radio" name="privacy" disabled />
              <div>
                <span className={styles.optionName}>Enterprise Audit Log</span>
                <span className={styles.optionHint}>Server-side compliance logging. This feature requires a backend audit service that is not yet implemented.</span>
                <span className={styles.honestBadge}>Not implemented</span>
              </div>
            </div>
          </div>
        </div>

        {/* Model Configuration */}
        <div className={styles.card}>
          <h2 className={styles.cardTitle}>Model Configuration</h2>
          <p className={styles.cardDesc}>Select which AI models power each pipeline stage.</p>
          <div className={styles.optionGroup}>
            <div className={styles.selectGroup}>
              <label className={styles.selectLabel}>ISL → Text Vision Model</label>
              <select
                className={styles.select}
                value={settings.visionModel}
                onChange={e => handleChange('visionModel', e.target.value as AppSettings['visionModel'])}
              >
                <option value="gemini-2.0-flash">Gemini 2.0 Flash (Recommended)</option>
                <option value="groq-llama">Groq Llama (text description only)</option>
              </select>
              <span className={styles.selectHint}>Analyzes camera frames to detect ISL signs via multimodal vision API.</span>
            </div>

            <div className={styles.selectGroup}>
              <label className={styles.selectLabel}>Text → ISL Gloss Mapping</label>
              <select
                className={styles.select}
                value={settings.glossModel}
                onChange={e => handleChange('glossModel', e.target.value as AppSettings['glossModel'])}
              >
                <option value="mistral-large">Mistral Large (Primary)</option>
                <option value="groq-llama">Groq Llama-3.3 (Fast fallback)</option>
              </select>
              <span className={styles.selectHint}>Converts English/Hindi text into ISL gloss sequences using LLM. Groq is faster but less structured.</span>
            </div>

            <div className={styles.selectGroup}>
              <label className={styles.selectLabel}>Gloss Reranker / Router</label>
              <select
                className={styles.select}
                value={settings.rerankerModel}
                onChange={e => handleChange('rerankerModel', e.target.value as AppSettings['rerankerModel'])}
              >
                <option value="groq-llama">Groq Llama-3.3 (Active)</option>
                <option value="gemini-2.0-flash">Gemini 2.0 Flash</option>
              </select>
              <span className={styles.selectHint}>Used for Hindi normalization, fast routing, and lightweight fallback gloss reranking.</span>
            </div>
          </div>
        </div>

        {/* Detection Settings */}
        <div className={styles.card}>
          <h2 className={styles.cardTitle}>Detection & Confidence</h2>
          <p className={styles.cardDesc}>Fine-tune hand detection sensitivity and confidence gating.</p>
          <div className={styles.optionGroup}>
            <div className={styles.sliderGroup}>
              <div className={styles.sliderHeader}>
                <label className={styles.selectLabel}>Confidence Threshold</label>
                <span className={styles.sliderValue}>{Math.round(settings.confidenceThreshold * 100)}%</span>
              </div>
              <input
                type="range"
                min="10"
                max="90"
                value={Math.round(settings.confidenceThreshold * 100)}
                onChange={e => handleChange('confidenceThreshold', Number(e.target.value) / 100)}
                className={styles.slider}
              />
              <span className={styles.selectHint}>Minimum confidence required before showing translation output. Higher = more strict.</span>
            </div>

            <div className={styles.sliderGroup}>
              <div className={styles.sliderHeader}>
                <label className={styles.selectLabel}>Smoothing Window</label>
                <span className={styles.sliderValue}>{settings.smoothingWindowSize} frames</span>
              </div>
              <input
                type="range"
                min="1"
                max="15"
                value={settings.smoothingWindowSize}
                onChange={e => handleChange('smoothingWindowSize', Number(e.target.value))}
                className={styles.slider}
              />
              <span className={styles.selectHint}>Number of consecutive frames required to confirm hand detection state change.</span>
            </div>
          </div>
        </div>

        {/* Display Preferences */}
        <div className={styles.card}>
          <h2 className={styles.cardTitle}>Display Preferences</h2>
          <p className={styles.cardDesc}>Customize animation and debug overlays.</p>
          <div className={styles.optionGroup}>
            <div className={styles.sliderGroup}>
              <div className={styles.sliderHeader}>
                <label className={styles.selectLabel}>Animation Speed</label>
                <span className={styles.sliderValue}>{settings.animationSpeed.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min="5"
                max="20"
                value={Math.round(settings.animationSpeed * 10)}
                onChange={e => handleChange('animationSpeed', Number(e.target.value) / 10)}
                className={styles.slider}
              />
            </div>

            <label className={styles.toggleLabel}>
              <span>Smooth Animations</span>
              <input
                type="checkbox"
                checked={settings.smoothAnimations}
                onChange={e => handleChange('smoothAnimations', e.target.checked)}
              />
              <span className={styles.toggleTrack}><span className={styles.toggleThumb} /></span>
            </label>

            <label className={styles.toggleLabel}>
              <span>Show Confidence Overlay</span>
              <input
                type="checkbox"
                checked={settings.showConfidenceOverlay}
                onChange={e => handleChange('showConfidenceOverlay', e.target.checked)}
              />
              <span className={styles.toggleTrack}><span className={styles.toggleThumb} /></span>
            </label>

            <label className={styles.toggleLabel}>
              <span>Show Landmark Debug Overlay</span>
              <input
                type="checkbox"
                checked={settings.showLandmarkOverlay}
                onChange={e => handleChange('showLandmarkOverlay', e.target.checked)}
              />
              <span className={styles.toggleTrack}><span className={styles.toggleThumb} /></span>
            </label>

            <label className={styles.toggleLabel}>
              <span>Auto-run Benchmarks on Load</span>
              <input
                type="checkbox"
                checked={settings.benchmarkAutoRun}
                onChange={e => handleChange('benchmarkAutoRun', e.target.checked)}
              />
              <span className={styles.toggleTrack}><span className={styles.toggleThumb} /></span>
            </label>
          </div>
        </div>
      </div>

      <div className={styles.dangerZone}>
        <h3 className={styles.dangerTitle}>Danger Zone</h3>
        <button className={styles.dangerBtn} onClick={resetSettings}>
          Reset All Settings to Defaults
        </button>
      </div>
    </div>
  );
}
