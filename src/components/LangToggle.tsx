'use client';
import styles from './LangToggle.module.css';

interface Props {
  lang: 'en' | 'hi';
  onChange: (lang: 'en' | 'hi') => void;
}

export default function LangToggle({ lang, onChange }: Props) {
  return (
    <div className={styles.wrap} role="group" aria-label="Input language">
      <button
        className={`${styles.btn} ${lang === 'en' ? styles.active : ''}`}
        onClick={() => onChange('en')}
        aria-pressed={lang === 'en'}
        id="lang-en"
      >
        EN
      </button>
      <button
        className={`${styles.btn} ${lang === 'hi' ? styles.active : ''}`}
        onClick={() => onChange('hi')}
        aria-pressed={lang === 'hi'}
        id="lang-hi"
      >
        हि
      </button>
    </div>
  );
}
