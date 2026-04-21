'use client';
import styles from './ConfidenceMeter.module.css';

interface Props {
  score: number;        // 0-1
  label?: string;
  compact?: boolean;
}

function getLevel(score: number) {
  if (score >= 0.85) return { label: 'High', cls: 'high',   color: 'var(--conf-high)'   };
  if (score >= 0.65) return { label: 'Med',  cls: 'medium', color: 'var(--conf-medium)' };
  if (score >= 0.40) return { label: 'Low',  cls: 'low',    color: 'var(--conf-low)'    };
  return               { label: 'Insuf', cls: 'insuf',  color: 'var(--conf-low)'    };
}

export default function ConfidenceMeter({ score, label, compact }: Props) {
  const pct = Math.round(score * 100);
  const level = getLevel(score);

  if (compact) {
    return (
      <span className={`${styles.pill} ${styles[level.cls]}`}>
        {pct}% {level.label}
      </span>
    );
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.header}>
        <span className={styles.labelText}>{label ?? 'Confidence'}</span>
        <span className={`${styles.pill} ${styles[level.cls]}`}>{pct}% {level.label}</span>
      </div>
      <div className={styles.track}>
        <div
          className={styles.fill}
          style={{ width: `${pct}%`, background: level.color }}
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          role="progressbar"
        />
      </div>
    </div>
  );
}
