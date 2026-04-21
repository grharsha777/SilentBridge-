// Shared types for SilentBridge ISL platform

export type CoverageType = 'official' | 'probable' | 'educational' | 'fingerspell' | 'unsupported';
export type ConfidenceLevel = 'HIGH' | 'MEDIUM' | 'LOW' | 'INSUFFICIENT';
export type OutputLang = 'en' | 'hi';
export type PipelineStage = 'idle' | 'running' | 'done' | 'error' | 'warning';

export interface GlossToken {
  surface: string;         // original word from input
  normalized: string;      // canonical form
  gloss: string;           // ISL gloss symbol
  coverageType: CoverageType;
  confidence: number;      // 0-1
  videoUrl: string | null; // null = not available
  notes?: string;
  source: string;
  fingerspell?: string[];  // char array for fingerspell fallback
}

export interface ConfidenceResult {
  score: number;           // 0-1
  level: ConfidenceLevel;
  label: string;
  color: 'green' | 'yellow' | 'orange' | 'red';
}

export interface FrameQuality {
  score: number;           // 0-1
  sendable: boolean;
  issues: FrameQualityIssue[];
}

export type FrameQualityIssue =
  | 'no_hands_detected'
  | 'hands_out_of_frame'
  | 'low_light'
  | 'motion_blur'
  | 'low_resolution';

export interface TranscriptSpan {
  text: string;
  confidence: number;
  type: 'draft' | 'verified' | 'final';
  isUncertain: boolean;
}

export interface ProviderTraceItem {
  provider: 'gemini' | 'mistral' | 'groq' | 'lexicon-direct';
  stage: string;
  status: 'selected' | 'running' | 'done' | 'fallback' | 'failed';
  detail?: string;
}

export interface ISLToTextResult {
  type: 'draft' | 'verified' | 'final';
  text: string;
  lang: OutputLang;
  confidence: number;
  confidenceLevel: ConfidenceLevel;
  spans: TranscriptSpan[];
  hypotheses: string[];
  frameQuality: number;
  fallbackReason?: string;
  disclaimer: string;
  timestamp: number;
  frameCount?: number;
  sessionDurationMs?: number;
  providerTrace?: ProviderTraceItem[];
  // Fields from Gemini API response
  signDetected?: boolean;
  handsVisible?: boolean;
  bothHands?: boolean;
  gloss?: string;
  description?: string;
  qualityIssues: string[];
  notes?: string;
  canOutput?: boolean;
}

export interface TextToISLResult {
  originalText: string;
  normalizedText: string;
  lang: OutputLang;
  glossSequence: GlossToken[];
  sentenceConfidence: number;
  coverageSummary: CoverageSummary;
  error?: string;
}

export interface CoverageSummary {
  total: number;
  official: number;
  probable: number;
  fingerspell: number;
  unsupported: number;
  coveragePercent: number; // (official + probable) / total * 100
}

export interface BenchmarkMetric {
  key: string;
  label: string;
  value: number | null;
  unit: string;
  status: 'measured' | 'pending' | 'estimated';
  notes?: string;
}

export interface PipelineHealth {
  mistral: 'operational' | 'degraded' | 'down' | 'unknown';
  gemini: 'operational' | 'degraded' | 'down' | 'unknown';
  groq: 'operational' | 'degraded' | 'down' | 'unknown';
  checkedAt: number;
}
