import Link from 'next/link';
import styles from './page.module.css';

export default function Home() {
  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.logo}>
          <div className={styles.logoDot} />
          SilentBridge
        </div>
        <nav className={styles.nav}>
          <Link href="#features" className={styles.navLink}>Features</Link>
          <Link href="#eval" className={styles.navLink}>Evaluation</Link>
          <Link href="/dashboard" className={styles.btnPrimary}>Enter Workspace</Link>
        </nav>
      </header>

      <main className={styles.main}>
        <section className={styles.hero}>
          <h1 className={styles.title}>
            SilentBridge translates between spoken language and Indian Sign Language in real time.
          </h1>
          <p className={styles.subtitle}>
            Built for deaf and hard-of-hearing users, professional interpreters, and enterprises that need accessible communication infrastructure.
          </p>
          <div className={styles.heroActions}>
            <Link href="/dashboard" className={`${styles.btnPrimary} ${styles.btnLarge}`}>
              Launch Workspace
            </Link>
          </div>
        </section>

        <section id="features" className={styles.features}>
          <div className={styles.featureGrid}>
            <div className={styles.featCard}>
              <div className={styles.fIcon}>✓</div>
              <h3>Real-time Processing</h3>
              <p>Designed for live interaction. We process camera streams frame-by-frame and generate text-to-gloss sequences with minimal latency.</p>
            </div>
            
            <div className={styles.featCard}>
               <div className={styles.fIcon}>±</div>
               <h3>Confidence-Aware</h3>
               <p>We never hide uncertainty. Every translation includes a confidence score. If we are unsure, we show fallbacks, not hallucinations.</p>
            </div>
            
            <div className={styles.featCard}>
               <div className={styles.fIcon}>🔒</div>
               <h3>Privacy First</h3>
               <p>What we do with your data: landmark geometry only — not video. Processed in real time. Not stored by default. You control retention.</p>
            </div>
          </div>
        </section>

        <section id="eval" className={styles.evalSection}>
          <div className={styles.evalHeader}>
            <h2>System Benchmarks (Draft)</h2>
            <p>We believe in transparent evaluation. These are our current metrics against standard ISL datasets.</p>
          </div>
          
          <div className={styles.metricsGrid}>
            <div className={styles.metricCard}>
               <span className={styles.metaLabel}>Gloss Generation Acc</span>
               <span className={styles.metaValPending}>Pending Eval</span>
               <span className={styles.metaNote}>Evaluation against ISLRTC baseline pending.</span>
            </div>
            <div className={styles.metricCard}>
               <span className={styles.metaLabel}>Sentence Accuracy</span>
               <span className={styles.metaValPending}>Pending Eval</span>
               <span className={styles.metaNote}>Requires labeled ISL video test set.</span>
            </div>
            <div className={styles.metricCard}>
               <span className={styles.metaLabel}>Fingerspell Fallback</span>
               <span className={styles.metaVal}>100%</span>
               <span className={styles.metaNote}>Full English alphabet supported.</span>
            </div>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.footContent}>
          <div className={styles.footBrand}>
            <div className={styles.logoDot} />
            SilentBridge
          </div>
          <p className={styles.footText}>An enterprise Indian Sign Language platform.</p>
        </div>
      </footer>
    </div>
  );
}
