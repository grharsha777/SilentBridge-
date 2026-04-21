import styles from './FallbackBanner.module.css';

interface Props {
  reason: string;
  suggestion?: string;
  type?: 'warning' | 'info' | 'error';
}

export default function FallbackBanner({ reason, suggestion, type = 'warning' }: Props) {
  return (
    <div className={`${styles.banner} ${styles[type]}`} role="alert" aria-live="polite">
      <div className={styles.icon} aria-hidden="true">
        {type === 'error' ? '✕' : type === 'info' ? 'ℹ' : '⚠'}
      </div>
      <div className={styles.body}>
        <span className={styles.reason}>{reason}</span>
        {suggestion && <span className={styles.suggestion}>{suggestion}</span>}
      </div>
    </div>
  );
}
