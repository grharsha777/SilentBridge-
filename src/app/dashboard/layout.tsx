'use client';

import Sidebar from '@/components/Sidebar';
import ThemeToggle from '@/components/ThemeToggle';
import { SettingsProvider, useSettings } from '@/lib/settings-context';
import styles from './layout.module.css';

function DashboardContent({ children }: { children: React.ReactNode }) {
  const { settings } = useSettings();

  return (
    <div className={styles.shell}>
      <Sidebar />
      <div className={styles.main}>
        <header className={styles.topbar}>
          <div className={styles.searchWrap}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            <input
              type="search"
              placeholder="Search sessions, glosses, logs..."
              className={styles.search}
              aria-label="Search"
              id="dashboard-search"
            />
          </div>
          <div className={styles.topActions}>
            <div className={styles.modelStatus} title={`Vision: ${settings.visionModel}`}>
              <span className={styles.statusDot} />
              <span className={styles.modelLabel}>Gemini</span>
            </div>
            <div className={styles.modelStatus} title={`Gloss: ${settings.glossModel}`}>
              <span className={styles.statusDot} />
              <span className={styles.modelLabel}>Mistral</span>
            </div>
            <div className={styles.privacyBadge} title={`Privacy: ${settings.privacyMode}`}>
              {settings.privacyMode === 'ephemeral' ? '🔒' : '💾'}
              <span className={styles.modelLabel}>
                {settings.privacyMode === 'ephemeral' ? 'Ephemeral' : 'Local'}
              </span>
            </div>
            <ThemeToggle />
          </div>
        </header>
        <main className={styles.content}>
          {children}
        </main>
      </div>
    </div>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <SettingsProvider>
      <DashboardContent>{children}</DashboardContent>
    </SettingsProvider>
  );
}
