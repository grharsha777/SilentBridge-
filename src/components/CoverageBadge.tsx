import type { CoverageType } from '@/lib/types';
import styles from './CoverageBadge.module.css';

const MAP: Record<CoverageType, { label: string; cls: string; title: string }> = {
  official:    { label: 'Official',     cls: 'official',    title: 'Certified ISL sign from validated source' },
  probable:    { label: 'Probable',     cls: 'probable',    title: 'Commonly used sign, not yet ISLRTC-certified' },
  educational: { label: 'Educational',  cls: 'educational', title: 'Educational fallback — use for learning only' },
  fingerspell: { label: 'Fingerspell',  cls: 'fingerspell', title: 'No sign available — spelling letter by letter' },
  unsupported: { label: 'Unsupported',  cls: 'unsupported', title: 'No sign or fingerspell mapping available' },
};

interface Props { type: CoverageType; }

export default function CoverageBadge({ type }: Props) {
  const { label, cls, title } = MAP[type] ?? MAP.unsupported;
  return (
    <span className={`${styles.badge} ${styles[cls]}`} title={title} aria-label={`Coverage: ${label}`}>
      {label}
    </span>
  );
}
