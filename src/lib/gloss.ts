import lexiconData from '../data/isl-lexicon.json';
import type { GlossToken, CoverageType, CoverageSummary } from './types';

interface LexiconEntry {
  gloss: string;
  english: string;
  hindi: string;
  coverageType: CoverageType;
  confidence: number;
  videoUrl: string | null;
  source: string;
  notes?: string;
  aliases?: string[];
}

/**
 * Convert a raw Google Drive share/download URL to a local proxy URL.
 * Returns the original if it's not a Drive URL.
 */
export function driveUrlToProxy(url: string | null | undefined): string | null {
  if (!url) return null;

  // Match both formats:
  // https://drive.google.com/uc?export=download&id=FILE_ID
  // https://drive.google.com/file/d/FILE_ID/view
  let fileId: string | null = null;

  const ucMatch = url.match(/[?&]id=([A-Za-z0-9_-]+)/);
  if (ucMatch) fileId = ucMatch[1];

  const fileMatch = url.match(/\/file\/d\/([A-Za-z0-9_-]+)/);
  if (!fileId && fileMatch) fileId = fileMatch[1];

  if (fileId) return `/api/proxy-video?id=${fileId}`;
  return url; // not a drive URL — return as-is
}

function normalizeLookupKey(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[_-]+/g, ' ')
    .replace(/["'''""]/g, '')
    .replace(/\s+/g, ' ');
}

const lexiconMap = new Map<string, LexiconEntry>();

function addLookupEntry(entry: LexiconEntry, key: string) {
  const normalized = normalizeLookupKey(key);
  if (normalized.length > 0) {
    lexiconMap.set(normalized, entry);
  }
}

for (const entry of (lexiconData as { signs: LexiconEntry[] }).signs) {
  addLookupEntry(entry, entry.english);
  addLookupEntry(entry, entry.gloss);
  addLookupEntry(entry, entry.hindi);

  if (entry.aliases?.length) {
    entry.aliases.forEach(alias => addLookupEntry(entry, alias));
  }

  addLookupEntry(entry, entry.english.replace(/[-_]/g, ' '));
  addLookupEntry(entry, entry.gloss.replace(/[-_]/g, ' '));
}

// Extra common-word aliases not in lexicon JSON
// Maps normalized surface → existing gloss key
const EXTRA_ALIASES: Record<string, string> = {
  'me': 'i',
  'my': 'i',
  'myself': 'i',
  'she': 'he/she',
  'her': 'he/she',
  'him': 'he/she',
  'he': 'he/she',
  'hungry': 'hungry',
  'thirsty': 'drink',    // fallback mapping — drinking implies thirst
  'ill': 'sick',
  'unwell': 'sick',
  'hospital': 'hospital',
  'price': 'cost',
  'fee': 'cost',
  'tell': 'say',
  'said': 'say',
  'speaking': 'say',
  'speak': 'say',
  'eating': 'eat',
  'ate': 'eat',
  'gone': 'go',
  'going': 'go',
  'coming': 'come',
  'came': 'come',
  'stopped': 'stop',
  'stopping': 'stop',
  'reading': 'read',
  'writing': 'write',
  'teaching': 'teach',
  'learning': 'learn',
  'working': 'work',
  'sleeping': 'sleep',
  'drinking': 'drink',
  'drank': 'drink',
  'really': 'very',
  'extremely': 'very',
  'so': 'very',
  'pretty': 'good',
  'great': 'good',
  'fine': 'good',
  'terrible': 'bad',
  'awful': 'bad',
  'house': 'home',
  'residence': 'home',
  'papa': 'father',
  'dad': 'father',
  'daddy': 'father',
  'mama': 'mother',
  'mom': 'mother',
  'mummy': 'mother',
  'rupee': 'money',
  'rupees': 'money',
  'cash': 'money',
  'morning': 'today',
  'sign': 'sign language',
  'isl': 'sign language',
};

for (const [alias, targetGloss] of Object.entries(EXTRA_ALIASES)) {
  const existing = lexiconMap.get(targetGloss) ?? lexiconMap.get(normalizeLookupKey(targetGloss));
  if (existing) {
    lexiconMap.set(normalizeLookupKey(alias), existing);
  }
}

function buildGlossTokenFromEntry(entry: LexiconEntry, surface: string, source = 'lexicon-direct'): GlossToken {
  return {
    surface,
    normalized: entry.gloss,
    gloss: entry.gloss,
    coverageType: entry.coverageType,
    confidence: entry.confidence,
    // Rewrite Drive URLs to local proxy — avoids CORS + redirect issues
    videoUrl: driveUrlToProxy(entry.videoUrl),
    notes: entry.notes,
    source,
  };
}

function buildFingerspellToken(surface: string): GlossToken {
  const normalized = surface.toUpperCase().replace(/[^A-Z]/g, '');
  const chars = normalized.split('');
  return {
    surface,
    normalized: normalized || surface.toUpperCase(),
    gloss: normalized || surface.toUpperCase(),
    coverageType: 'fingerspell',
    confidence: 0.35,
    videoUrl: null,
    source: 'fingerspell-fallback',
    fingerspell: chars.length > 0 ? chars : surface.toUpperCase().split(''),
  };
}

export function lookupWord(word: string): LexiconEntry | null {
  return lexiconMap.get(normalizeLookupKey(word)) ?? null;
}

export function resolveTextToGlossSequence(text: string): GlossToken[] {
  const normalized = normalizeForISL(text);
  const words = normalized.split(/\s+/).filter(Boolean);
  const resolved: GlossToken[] = [];

  let cursor = 0;
  while (cursor < words.length) {
    let matched = false;

    // Phrase-first: try 3-word, 2-word, then 1-word
    for (let size = 3; size >= 1; size--) {
      if (cursor + size > words.length) continue;
      const phrase = words.slice(cursor, cursor + size).join(' ');
      const entry = lookupWord(phrase);
      if (entry) {
        resolved.push(buildGlossTokenFromEntry(entry, phrase));
        cursor += size;
        matched = true;
        break;
      }
    }

    if (!matched) {
      const token = words[cursor];
      const entry = lookupWord(token);
      if (entry) {
        resolved.push(buildGlossTokenFromEntry(entry, token));
      } else {
        resolved.push(buildFingerspellToken(token));
      }
      cursor += 1;
    }
  }

  return resolved;
}

export function resolveGlossTokens(
  mistralTokens: Array<{ surface: string; gloss: string; isSignable?: boolean }>
): GlossToken[] {
  const resolved: GlossToken[] = [];

  for (const token of mistralTokens) {
    // Try surface, then gloss, then normalized surface
    const entry =
      lookupWord(token.surface) ??
      lookupWord(token.gloss) ??
      lookupWord(token.surface.toLowerCase()) ??
      lookupWord(token.gloss.toLowerCase());

    if (entry) {
      resolved.push(buildGlossTokenFromEntry(entry, token.surface, 'gloss-model'));
      continue;
    }

    resolved.push(buildFingerspellToken(token.surface));
  }

  return resolved;
}

export function computeCoverage(tokens: GlossToken[]): CoverageSummary {
  const total = tokens.length;
  if (total === 0) {
    return { total: 0, official: 0, probable: 0, fingerspell: 0, unsupported: 0, coveragePercent: 0 };
  }

  const counts = { official: 0, probable: 0, educational: 0, fingerspell: 0, unsupported: 0 };
  for (const t of tokens) {
    if (t.coverageType === 'official') counts.official++;
    else if (t.coverageType === 'probable') counts.probable++;
    else if (t.coverageType === 'educational') counts.educational++;
    else if (t.coverageType === 'fingerspell') counts.fingerspell++;
    else counts.unsupported++;
  }

  const covered = counts.official + counts.probable;
  return {
    total,
    official: counts.official,
    probable: counts.probable,
    fingerspell: counts.fingerspell,
    unsupported: counts.unsupported,
    coveragePercent: total > 0 ? Math.round((covered / total) * 100) : 0,
  };
}

/**
 * Normalize English text for ISL gloss lookup.
 * Drops stopwords that carry no semantic sign in ISL.
 * IMPORTANT: "i" (first-person pronoun) is NOT dropped — it maps to the I sign.
 */
export function normalizeForISL(text: string): string {
  // ISL drops: articles, auxiliary verbs, prepositions — but KEEPS content words + pronouns
  const stopwords = new Set([
    'a', 'an', 'the',
    'is', 'are', 'was', 'were', 'be', 'been', 'being', 'am',
    'do', 'does', 'did',
    'to', 'in', 'on', 'at', 'for', 'of', 'with', 'and', 'from',
    'that', 'this', 'it', 'its',
    'not',  // keep "no" — it has a sign
    'will', 'would', 'could', 'should', 'may', 'might', 'must', 'shall',
    'has', 'have', 'had',
    'but', 'or', 'so', 'yet', 'nor',
  ]);

  return text
    .toLowerCase()
    .replace(/[^a-zA-Z\u0900-\u097F\s]/g, '') // keep letters & Hindi chars
    .split(/\s+/)
    .filter(w => !stopwords.has(w) && w.length > 0)
    .join(' ');
}
