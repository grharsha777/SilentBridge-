'use client';

import { createContext, useContext, useReducer, useEffect, useState, type ReactNode } from 'react';

/* ──────────────────────────────────────────────
   Settings Schema
   ────────────────────────────────────────────── */

export type PrivacyMode = 'ephemeral' | 'local-storage';
export type VisionModel = 'gemini-2.0-flash' | 'groq-llama';
export type GlossModel = 'mistral-large' | 'groq-llama';
export type RerankerModel = 'groq-llama' | 'gemini-2.0-flash';

export interface AppSettings {
  // Privacy
  privacyMode: PrivacyMode;

  // Models
  visionModel: VisionModel;
  glossModel: GlossModel;
  rerankerModel: RerankerModel;

  // Detection
  confidenceThreshold: number;   // 0.0 – 1.0, default 0.4
  fallbackThreshold: number;     // 0.0 – 1.0, default 0.25
  smoothingWindowSize: number;   // frames, default 5

  // Animation
  animationSpeed: number;        // multiplier, default 1.0
  smoothAnimations: boolean;

  // Debug
  showLandmarkOverlay: boolean;
  showConfidenceOverlay: boolean;

  // Benchmark
  benchmarkAutoRun: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  privacyMode: 'ephemeral',
  visionModel: 'gemini-2.0-flash',
  glossModel: 'mistral-large',
  rerankerModel: 'groq-llama',
  confidenceThreshold: 0.4,
  fallbackThreshold: 0.25,
  smoothingWindowSize: 5,
  animationSpeed: 1.0,
  smoothAnimations: true,
  showLandmarkOverlay: false,
  showConfidenceOverlay: true,
  benchmarkAutoRun: false,
};

/* ──────────────────────────────────────────────
   Reducer
   ────────────────────────────────────────────── */

type SettingsAction =
  | { type: 'SET'; key: keyof AppSettings; value: AppSettings[keyof AppSettings] }
  | { type: 'RESET' }
  | { type: 'HYDRATE'; payload: Partial<AppSettings> };

function settingsReducer(state: AppSettings, action: SettingsAction): AppSettings {
  switch (action.type) {
    case 'SET':
      return { ...state, [action.key]: action.value };
    case 'RESET':
      return { ...DEFAULT_SETTINGS };
    case 'HYDRATE':
      return { ...state, ...action.payload };
    default:
      return state;
  }
}

/* ──────────────────────────────────────────────
   LocalStorage helpers
   ────────────────────────────────────────────── */

const STORAGE_KEY = 'sb-settings-v1';

function loadSettings(): Partial<AppSettings> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    // Basic validation — only accept known keys
    const valid: Partial<AppSettings> = {};
    for (const key of Object.keys(DEFAULT_SETTINGS) as (keyof AppSettings)[]) {
      if (key in parsed && typeof parsed[key] === typeof DEFAULT_SETTINGS[key]) {
        (valid as Record<string, unknown>)[key] = parsed[key];
      }
    }
    return valid;
  } catch {
    return {};
  }
}

function saveSettings(settings: AppSettings): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // localStorage full or blocked — silently fail
  }
}

/* ──────────────────────────────────────────────
   Context
   ────────────────────────────────────────────── */

interface SettingsContextValue {
  settings: AppSettings;
  setSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
  resetSettings: () => void;
  isHydrated: boolean;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, dispatch] = useReducer(settingsReducer, DEFAULT_SETTINGS);
  const [isHydrated, setIsHydrated] = useState(false);

  // Hydrate from localStorage on mount
  useEffect(() => {
    const saved = loadSettings();
    if (Object.keys(saved).length > 0) {
      dispatch({ type: 'HYDRATE', payload: saved });
    }
    setIsHydrated(true);
  }, []);

  // Persist on every change (after hydration)
  useEffect(() => {
    if (isHydrated) {
      saveSettings(settings);
    }
  }, [settings, isHydrated]);

  const setSetting = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    dispatch({ type: 'SET', key, value });
  };

  const resetSettings = () => {
    dispatch({ type: 'RESET' });
  };

  return (
    <SettingsContext.Provider value={{ settings, setSetting, resetSettings, isHydrated }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used within SettingsProvider');
  return ctx;
}

