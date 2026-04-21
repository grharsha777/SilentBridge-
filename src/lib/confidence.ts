import type { ConfidenceLevel, ConfidenceResult } from './types';

/** Map 0-1 score → ConfidenceLevel */
export function scoreToLevel(score: number): ConfidenceLevel {
  if (score >= 0.85) return 'HIGH';
  if (score >= 0.65) return 'MEDIUM';
  if (score >= 0.40) return 'LOW';
  return 'INSUFFICIENT';
}

/** Full ConfidenceResult from score */
export function buildConfidence(score: number): ConfidenceResult {
  const level = scoreToLevel(score);
  const map: Record<ConfidenceLevel, { label: string; color: ConfidenceResult['color'] }> = {
    HIGH:         { label: 'High confidence',   color: 'green'  },
    MEDIUM:       { label: 'Medium confidence', color: 'yellow' },
    LOW:          { label: 'Low — approximate', color: 'orange' },
    INSUFFICIENT: { label: 'Insufficient',      color: 'red'    },
  };
  return { score, level, ...map[level] };
}

/** Sentence-level conf = geometric mean of token confs */
export function aggregateConfidence(scores: number[]): number {
  if (!scores.length) return 0;
  const logSum = scores.reduce((acc, s) => acc + Math.log(Math.max(s, 0.001)), 0);
  return Math.exp(logSum / scores.length);
}

/** Should we output? Insufficient = never output */
export function shouldOutput(score: number): boolean {
  return score >= 0.40;
}

/** Parse Gemini confidence string → number */
export function parseGeminiConfidence(raw: string): number {
  switch (raw?.toLowerCase()) {
    case 'high':   return 0.87;
    case 'medium': return 0.67;
    case 'low':    return 0.42;
    default:       return 0.35;
  }
}
