'use client';

import type { PipelineStage } from '@/lib/types';
import styles from './PipelineTrace.module.css';

export interface PipelineStep {
  id: string;
  label: string;
  stage: PipelineStage;
  detail?: string;
  ms?: number;
}

interface Props { steps: PipelineStep[]; }

const ICONS: Record<PipelineStage, string> = {
  idle:    '–',
  running: '…',
  done:    '✓',
  error:   '✕',
  warning: '⚠',
};

export default function PipelineTrace({ steps }: Props) {
  return (
    <div className={styles.trace} role="list" aria-label="Pipeline stages">
      {steps.map((step, i) => (
        <div key={step.id} className={styles.row} role="listitem">
          <div className={`${styles.icon} ${styles[step.stage]}`} aria-label={step.stage}>
            {step.stage === 'running'
              ? <span className={styles.spinner} aria-hidden="true" />
              : ICONS[step.stage]}
          </div>
          <div className={styles.body}>
            <span className={styles.label}>{step.label}</span>
            {step.detail && <span className={styles.detail}>{step.detail}</span>}
          </div>
          {step.ms !== undefined && (
            <span className={styles.ms}>{step.ms}ms</span>
          )}
          {i < steps.length - 1 && <div className={styles.connector} aria-hidden="true" />}
        </div>
      ))}
    </div>
  );
}
