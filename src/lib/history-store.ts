'use client';

import type { GlossToken } from './types';

/* ──────────────────────────────────────────────
   History Entry Schema
   ────────────────────────────────────────────── */

export interface HistoryEntry {
  id: string;
  type: 'text-to-isl' | 'isl-to-text';
  timestamp: number;
  input: string;
  output: string;
  glossSequence?: GlossToken[];
  confidence: number;
  model: string;
  coveragePercent?: number;
  fallbacksUsed: string[];
  durationMs: number;
  error?: string;
}

/* ──────────────────────────────────────────────
   IndexedDB Wrapper
   Uses plain IndexedDB API — no external dependencies
   ────────────────────────────────────────────── */

const DB_NAME = 'silentbridge-history';
const DB_VERSION = 1;
const STORE_NAME = 'translations';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') {
      reject(new Error('IndexedDB not available in SSR'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('timestamp', 'timestamp', { unique: false });
        store.createIndex('type', 'type', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/* ──────────────────────────────────────────────
   CRUD Operations
   ────────────────────────────────────────────── */

export async function addHistoryEntry(entry: HistoryEntry): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(entry);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

export async function getHistoryEntries(
  limit = 50,
  filterType?: 'text-to-isl' | 'isl-to-text'
): Promise<HistoryEntry[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const index = store.index('timestamp');
    const entries: HistoryEntry[] = [];

    const request = index.openCursor(null, 'prev'); // newest first

    request.onsuccess = () => {
      const cursor = request.result;
      if (cursor && entries.length < limit) {
        const entry = cursor.value as HistoryEntry;
        if (!filterType || entry.type === filterType) {
          entries.push(entry);
        }
        cursor.continue();
      } else {
        db.close();
        resolve(entries);
      }
    };
    request.onerror = () => { db.close(); reject(request.error); };
  });
}

export async function deleteHistoryEntry(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

export async function clearHistory(): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).clear();
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

export async function getHistoryCount(): Promise<number> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const request = tx.objectStore(STORE_NAME).count();
    request.onsuccess = () => { db.close(); resolve(request.result); };
    request.onerror = () => { db.close(); reject(request.error); };
  });
}

/** Generate unique ID for history entries */
export function generateHistoryId(): string {
  return `sb-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
