'use client';
import { useState, useRef, useEffect, useCallback } from 'react';
import type { ISLToTextResult } from '@/lib/types';
import { useCamera } from '@/hooks/useCamera';
import { useMediaPipe } from '@/hooks/useMediaPipe';
import { useSettings } from '@/lib/settings-context';
import { addHistoryEntry, generateHistoryId } from '@/lib/history-store';
import ConfidenceMeter from '@/components/ConfidenceMeter';
import PipelineTrace, { PipelineStep } from '@/components/PipelineTrace';
import FallbackBanner from '@/components/FallbackBanner';
import styles from './page.module.css';

type AppState = 'idle' | 'recording' | 'processing' | 'analyzed' | 'failed';

const INITIAL_STEPS: PipelineStep[] = [
  { id: '1', label: 'Hand Detection (Real-time)', stage: 'idle' },
  { id: '2', label: 'Session Recording', stage: 'idle' },
  { id: '3', label: 'Temporal Analysis', stage: 'idle' },
  { id: '4', label: 'Vision Model Processing', stage: 'idle' },
];

const MAX_RECORD_SECS = 5;
const FRAME_INTERVAL_MS = 500;

export default function ISLToText() {
  const { settings } = useSettings();
  const { stream, error: camError, videoRef, startCam, stopCam } = useCamera();
  const { isReady: mpReady, landmarks, quality, captureFrame } = useMediaPipe(videoRef, {
    confidenceThreshold: settings.confidenceThreshold,
    smoothingWindowSize: settings.smoothingWindowSize,
  });

  const [appState, setAppState] = useState<AppState>('idle');
  const [result, setResult] = useState<ISLToTextResult | null>(null);
  const [steps, setSteps] = useState<PipelineStep[]>(INITIAL_STEPS);
  // Use ref for frame collection to avoid stale closure bug
  const framesRef = useRef<string[]>([]);
  const [frameCount, setFrameCount] = useState(0);
  const [recordingElapsed, setRecordingElapsed] = useState(0);

  const recordingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const elapsedIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Update pipeline trace reactively
  useEffect(() => {
    if (!stream || !mpReady) {
      setSteps(s => s.map(step =>
        step.id === '1' || step.id === '2'
          ? { ...step, stage: 'idle', detail: undefined }
          : step
      ));
      return;
    }
    if (appState !== 'idle') return;

    setSteps(s => s.map(step => {
      if (step.id === '1') return {
        ...step,
        stage: 'running',
        detail: landmarks
          ? landmarks.handsVisible
            ? `Hands detected (score: ${landmarks.score.toFixed(2)})`
            : 'Monitoring — no hands visible'
          : 'Initializing...',
      };
      if (step.id === '2') return {
        ...step,
        stage: 'running',
        detail: quality
          ? quality.sendable
            ? 'Ready — press Record'
            : `Issues: ${quality.issues.join(', ') || 'waiting'}`
          : 'Waiting...',
      };
      return step;
    }));
  }, [stream, mpReady, landmarks, quality, appState]);

  // analyzeFrames — stable, no stale closure dependencies on mutable state
  const analyzeFrames = useCallback(async (frames: string[]) => {
    if (frames.length === 0) {
      setAppState('failed');
      setSteps(s => s.map(step =>
        step.id === '2' ? { ...step, stage: 'error', detail: 'No frames captured' } : step
      ));
      return;
    }

    setAppState('processing');
    setSteps(s => s.map(step => {
      if (step.id === '2') return { ...step, stage: 'done', detail: `${frames.length} frames captured` };
      if (step.id === '3') return { ...step, stage: 'running', detail: 'Analyzing temporal sequence...' };
      return step;
    }));

    await new Promise(r => setTimeout(r, 400));

    setSteps(s => s.map(step =>
      step.id === '3' ? { ...step, stage: 'done', detail: `${frames.length} frames processed` }
        : step.id === '4' ? { ...step, stage: 'running', detail: 'Sending to Gemini 2.0 Flash...' }
          : step
    ));

    const startMs = Date.now();
    try {
      const res = await fetch('/api/isl-to-text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ frames, lang: 'en' }),
      });
      const data: ISLToTextResult = await res.json();
      const elapsed = Date.now() - startMs;

      if (!res.ok) throw new Error((data as unknown as { error: string }).error || 'Inference failed');

      setSteps(s => s.map(step =>
        step.id === '4' ? { ...step, stage: 'done', ms: elapsed, detail: 'Gemini 2.0 Flash' } : step
      ));
      setResult(data);
      setAppState('analyzed');

      if (settings.privacyMode === 'local-storage') {
        await addHistoryEntry({
          id: generateHistoryId(),
          type: 'isl-to-text',
          timestamp: Date.now(),
          input: `(${frames.length} frames)`,
          output: data.text || data.gloss || 'No sign detected',
          confidence: data.confidence,
          model: 'gemini-2.0-flash',
          fallbacksUsed: data.fallbackReason ? [data.fallbackReason] : [],
          durationMs: elapsed,
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      setSteps(s => s.map(step =>
        step.id === '4' ? { ...step, stage: 'error', detail: msg } : step
      ));
      setAppState('failed');
    }
  }, [settings]);

  // triggerStop reads from ref — no stale closure
  const triggerStop = useCallback(() => {
    if (recordingIntervalRef.current) {
      clearInterval(recordingIntervalRef.current);
      recordingIntervalRef.current = null;
    }
    if (elapsedIntervalRef.current) {
      clearInterval(elapsedIntervalRef.current);
      elapsedIntervalRef.current = null;
    }
    const lastFrame = captureFrame();
    if (lastFrame && !framesRef.current.includes(lastFrame)) {
      framesRef.current.push(lastFrame);
      setFrameCount(framesRef.current.length);
    }
    analyzeFrames([...framesRef.current]);
  }, [captureFrame, analyzeFrames]);

  const startRecording = useCallback(() => {
    if (!stream || appState !== 'idle') return;
    framesRef.current = [];
    setFrameCount(0);
    setRecordingElapsed(0);
    setAppState('recording');
    setResult(null);

    setSteps(s => s.map(step =>
      step.id === '2' ? { ...step, stage: 'running', detail: 'Recording session...' } : step
    ));

    recordingIntervalRef.current = setInterval(() => {
      const frame = captureFrame();
      if (frame) {
        framesRef.current.push(frame);
        setFrameCount(framesRef.current.length);
      }
    }, FRAME_INTERVAL_MS);

    let elapsed = 0;
    elapsedIntervalRef.current = setInterval(() => {
      elapsed += 1;
      setRecordingElapsed(elapsed);
      if (elapsed >= MAX_RECORD_SECS) {
        triggerStop();
      }
    }, 1000);
  }, [stream, appState, captureFrame, triggerStop]);

  const handleStopAndAnalyze = useCallback(() => {
    if (appState !== 'recording') return;
    triggerStop();
  }, [appState, triggerStop]);

  const handleReset = useCallback(() => {
    if (recordingIntervalRef.current) clearInterval(recordingIntervalRef.current);
    if (elapsedIntervalRef.current) clearInterval(elapsedIntervalRef.current);
    framesRef.current = [];
    setAppState('idle');
    setResult(null);
    setFrameCount(0);
    setRecordingElapsed(0);
    setSteps(INITIAL_STEPS);
  }, []);

  const isRecording = appState === 'recording';
  const isProcessing = appState === 'processing';
  const canRecord = !!stream && appState === 'idle' && !!quality?.sendable;

  return (
    <div className={styles.container}>
      <div className={styles.left}>
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>Live Input</h2>
            <button
              className={stream ? styles.btnDanger : styles.btnPrimary}
              onClick={stream ? stopCam : startCam}
              disabled={isRecording || isProcessing}
            >
              {stream ? 'Stop Camera' : 'Start Camera'}
            </button>
          </div>

          <div className={styles.videoArea}>
            <video ref={videoRef} autoPlay playsInline muted className={styles.video} />

            {!stream && (
              <div className={styles.emptyVideo}>
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M23 7l-7 5 7 5V7z" /><rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
                </svg>
                <span>Camera feed inactive</span>
              </div>
            )}

            {stream && landmarks && (
              <div className={styles.overlays}>
                <div className={`${styles.statusPill} ${landmarks.handsVisible ? styles.pillGreen : styles.pillRed}`}>
                  {landmarks.handsVisible ? 'Hands Detected' : 'No Hands Visible'}
                </div>

                {isRecording && (
                  <div className={styles.recordingBadge}>
                    <span className={styles.recDot} />
                    REC {recordingElapsed}/{MAX_RECORD_SECS}s · {frameCount} frames
                  </div>
                )}

                {settings.showLandmarkOverlay && landmarks.debugInfo && (
                  <div className={styles.debugOverlay}>
                    <div>Skin: {(landmarks.debugInfo.skinPixelRatio * 100).toFixed(1)}%</div>
                    <div>Motion: {landmarks.debugInfo.motionScore.toFixed(3)}</div>
                    <div>Frames: {landmarks.debugInfo.frameCount}</div>
                    <div>Score: {landmarks.score.toFixed(2)}</div>
                  </div>
                )}
              </div>
            )}

            {camError && (
              <div className={styles.overlayError}>{camError}</div>
            )}
          </div>

          <div className={styles.actionArea}>
            {appState === 'idle' && (
              <>
                <button
                  id="record-session-btn"
                  className={styles.btnAction}
                  onClick={startRecording}
                  disabled={!canRecord}
                >
                  ● Record Session ({MAX_RECORD_SECS}s)
                </button>
                {stream && !canRecord && quality && !quality.sendable && (
                  <span className={styles.warningText}>
                    {quality.issues.includes('no_hands_detected')
                      ? 'No hands detected — show hands clearly in frame'
                      : 'Sign unclear or out of frame'}
                  </span>
                )}
              </>
            )}

            {isRecording && (
              <button
                id="stop-analyze-btn"
                className={styles.btnDanger}
                onClick={handleStopAndAnalyze}
              >
                ■ Stop & Analyze
              </button>
            )}

            {isProcessing && (
              <div className={styles.processingHint}>
                <span className={styles.spinner} /> Analyzing {frameCount} captured frames...
              </div>
            )}

            {(appState === 'analyzed' || appState === 'failed') && (
              <button
                id="reset-recording-btn"
                className={styles.btnPrimary}
                onClick={handleReset}
              >
                ↺ New Recording
              </button>
            )}
          </div>
        </div>

        <div className={styles.card}>
          <h2 className={styles.cardTitle}>Pipeline Trace</h2>
          <PipelineTrace steps={steps} />
        </div>
      </div>

      <div className={styles.right}>
        <div className={styles.card}>
          <h2 className={styles.cardTitle}>Translation Output</h2>

          <div className={styles.outputBox}>
            {appState === 'idle' && !result && (
              <div className={styles.stateMachine}>
                <div className={`${styles.stateStep} ${stream ? styles.stateActive : ''}`}>
                  <span className={styles.stateNum}>1</span>
                  <span>{stream ? 'Camera active' : 'Start camera'}</span>
                </div>
                <div className={`${styles.stateStep} ${canRecord ? styles.stateActive : ''}`}>
                  <span className={styles.stateNum}>2</span>
                  <span>{canRecord ? 'Hands detected — ready to record' : 'Show hands in frame'}</span>
                </div>
                <div className={styles.stateStep}>
                  <span className={styles.stateNum}>3</span>
                  <span>Press Record → Sign → Auto-analyzes after {MAX_RECORD_SECS}s</span>
                </div>
              </div>
            )}

            {isRecording && (
              <div className={styles.recordingState}>
                <div className={styles.recordPulse} />
                <p>Recording... {recordingElapsed}/{MAX_RECORD_SECS}s · {frameCount} frames</p>
                <p className={styles.recordHint}>Sign clearly — auto-analyzes when done</p>
              </div>
            )}

            {isProcessing && (
              <div className={styles.loadingState}>
                <span className={styles.spinner} />
                <span>Gemini processing {frameCount} frames...</span>
              </div>
            )}

            {result && result.canOutput && (
              <>
                <div className={styles.resultText}>{result.text}</div>
                <div className={styles.metricsBox}>
                  <ConfidenceMeter score={result.confidence} label="Overall Confidence" />
                </div>
              </>
            )}

            {result && !result.canOutput && (
              <div className={styles.fallbackWrap}>
                <FallbackBanner
                  type="error"
                  reason="Insufficient Confidence"
                  suggestion={result.fallbackReason || 'Please try signing again more clearly.'}
                />
              </div>
            )}

            {appState === 'failed' && !result && (
              <div className={styles.fallbackWrap}>
                <FallbackBanner
                  type="error"
                  reason="Analysis Failed"
                  suggestion="Check your camera and API key configuration."
                />
              </div>
            )}
          </div>

          {result && (
            <div className={styles.metaBox}>
              <h3 className={styles.metaTitle}>Analysis Metadata</h3>
              <div className={styles.metaGrid}>
                <div className={styles.metaItem}>
                  <span className={styles.mLabel}>Frames Analyzed</span>
                  <span className={styles.mVal}>{frameCount}</span>
                </div>
                <div className={styles.metaItem}>
                  <span className={styles.mLabel}>Detected Gloss</span>
                  <span className={styles.mVal}>{result.gloss || 'None'}</span>
                </div>
                <div className={styles.metaItem}>
                  <span className={styles.mLabel}>Hands Visible</span>
                  <span className={styles.mVal}>{result.handsVisible ? 'Yes' : 'No'}</span>
                </div>
                <div className={styles.metaItem}>
                  <span className={styles.mLabel}>Vision Model</span>
                  <span className={styles.mVal}>Gemini 2.0 Flash</span>
                </div>
              </div>
              {result.description && (
                <div className={styles.metaItem} style={{ marginTop: '0.5rem' }}>
                  <span className={styles.mLabel}>Pose Description</span>
                  <span className={styles.mValDesc}>{result.description}</span>
                </div>
              )}
              {result.qualityIssues.length > 0 && (
                <div className={styles.metaItem} style={{ marginTop: '0.5rem' }}>
                  <span className={styles.mLabel}>Quality Issues</span>
                  <span className={styles.mValError}>{result.qualityIssues.join(', ')}</span>
                </div>
              )}
              <p className={styles.disclaimer}>{result.disclaimer}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
