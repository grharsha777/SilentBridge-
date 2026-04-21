import type { NextRequest } from 'next/server';
import { resolveGlossTokens, computeCoverage, normalizeForISL, resolveTextToGlossSequence } from '@/lib/gloss';
import { aggregateConfidence } from '@/lib/confidence';
import lexiconData from '@/data/isl-lexicon.json';

const AVAILABLE_GLOSSES = lexiconData.signs.map((s: any) => s.gloss).join(', ');

export const dynamic = 'force-dynamic';

const MISTRAL_SYSTEM = `You are a strict ISL (Indian Sign Language) gloss translator.

CRITICAL INSTRUCTION: You MUST strictly enforce ISL grammar and vocabulary rules. NEVER output English SVO order.

ISL strict grammar rules:
1. Structure: Subject-Object-Verb (e.g., "I eat apple" -> "I APPLE EAT").
2. Drop all particles, articles (a, an, the), and prepositions (to, in, on, at, for, of, with, and).
3. Drop all 'be' verbs / copulas (am, is, are, was, were, been, being).
4. Verbs are always in base root form (e.g., "running" -> "RUN", "went" -> "GO", "meeting" -> "MEET").
5. Question words go at the END (e.g., "how are you" -> "YOU HOW").
6. Negation goes at the END (e.g., "do not like" -> "LIKE NOT").
7. Time markers go at the BEGINNING (e.g., "I will go tomorrow" -> "TOMORROW I GO").

Output ONLY a valid JSON array. No markdown, no explanation.
Format: [{"surface":"<original_word_or_phrase>","gloss":"<ISL_GLOSS_SYMBOL_UPPERCASE>","isSignable":true|false}]

Never invent signs. If a word has no standard ISL sign, set isSignable to false and use the uppercase English word as gloss.`;

const GROQ_SYSTEM = `You are a compact router and gloss normalizer. Rewrite the user input into a sequence of ISL gloss surface forms using the available dictionary entries. Output only valid JSON matching the same array format as the primary gloss model. Do not invent new ISL signs.`;

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

export async function POST(request: NextRequest) {
  const mistralKey = process.env.MISTRAL_API_KEY;
  const groqKey = process.env.GROQ_API_KEY;

  let body: { text?: string; lang?: string; glossModel?: string; rerankerModel?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const text = (body.text ?? '').trim();
  if (!text || text.length === 0) {
    return Response.json({ error: 'text field required' }, { status: 400 });
  }
  if (text.length > 500) {
    return Response.json({ error: 'Text too long. Max 500 chars.' }, { status: 400 });
  }

  const lang = body.lang ?? 'en';
  const normalizedText = normalizeForISL(text);
  const lexiconSequence = resolveTextToGlossSequence(text);
  const hasFingerspell = lexiconSequence.some(t => t.coverageType === 'fingerspell');
  const selectedGlossModel = body.glossModel === 'groq-llama' ? 'groq' : 'mistral';
  const providerTrace: Array<{ provider: string; stage: string; status: string; detail?: string }> = [
    { provider: 'lexicon-direct', stage: 'Lexicon normalization', status: 'done', detail: 'Phrase-first lookup completed' },
  ];

  let glossSequence = lexiconSequence;

  if (hasFingerspell) {
    if (selectedGlossModel === 'groq' && groqKey) {
      providerTrace.push({ provider: 'groq', stage: 'Gloss generation', status: 'running' });
      try {
        const groqRes = await fetch(GROQ_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${groqKey}`,
          },
          body: JSON.stringify({
            model: 'llama-3.3-70b-versatile',
            messages: [
              { role: 'system', content: GROQ_SYSTEM },
              { role: 'user', content: `Input (${lang === 'hi' ? 'Hindi' : 'English'}): "${text}"` },
            ],
            max_tokens: 800,
          }),
        });

        if (!groqRes.ok) {
          const errText = await groqRes.text();
          console.error('Groq error:', groqRes.status, errText);
          providerTrace.push({ provider: 'groq', stage: 'Gloss generation', status: 'failed', detail: `Groq returned ${groqRes.status}` });
        } else {
          const groqData = await groqRes.json();
          const content = groqData.choices?.[0]?.message?.content ?? '';
          const jsonMatch = content.match(/\[[\s\S]*\]/);
          if (jsonMatch) {
            const groqTokens = JSON.parse(jsonMatch[0]);
            glossSequence = resolveGlossTokens(groqTokens).map(token => {
              const local = lexiconSequence.find(t => normalizeForISL(t.surface) === normalizeForISL(token.surface) && t.coverageType !== 'fingerspell');
              return local ?? token;
            });
            providerTrace.push({ provider: 'groq', stage: 'Gloss generation', status: 'done', detail: 'Groq gloss generation applied' });
          } else {
            providerTrace.push({ provider: 'groq', stage: 'Gloss generation', status: 'failed', detail: 'Response parsing failed' });
          }
        }
      } catch (err) {
        providerTrace.push({ provider: 'groq', stage: 'Gloss generation', status: 'failed', detail: 'Groq request errored' });
        console.error('text-to-isl groq error:', err);
      }
    }

    if (glossSequence.some(t => t.coverageType === 'fingerspell') && mistralKey) {
      providerTrace.push({ provider: 'mistral', stage: 'Gloss generation', status: 'running' });
      try {
        const mistralRes = await fetch('https://api.mistral.ai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${mistralKey}`,
          },
          body: JSON.stringify({
            model: 'mistral-large-latest',
            messages: [
              {
                role: 'system',
                content: `${MISTRAL_SYSTEM}\n\nAvailable ISL Glosses in dictionary:\n${AVAILABLE_GLOSSES}\n\nIMPORTANT: Prefer direct lexicon matches. Only use fallback gloss labels when no direct sign exists.`,
              },
              { role: 'user', content: `Input (${lang === 'hi' ? 'Hindi' : 'English'}): "${text}"` },
            ],
            temperature: 0.1,
            max_tokens: 800,
          }),
        });

        if (!mistralRes.ok) {
          const errText = await mistralRes.text();
          console.error('Mistral error:', mistralRes.status, errText);
          providerTrace.push({ provider: 'mistral', stage: 'Gloss generation', status: 'failed', detail: `Mistral returned ${mistralRes.status}` });
        } else {
          const mistralData = await mistralRes.json();
          const content = mistralData.choices?.[0]?.message?.content ?? '';
          const jsonMatch = content.match(/\[[\s\S]*\]/);
          if (jsonMatch) {
            const mistralTokens = JSON.parse(jsonMatch[0]);
            const modelSequence = resolveGlossTokens(mistralTokens);
            glossSequence = modelSequence.map(token => {
              const local = lexiconSequence.find(t => normalizeForISL(t.surface) === normalizeForISL(token.surface) && t.coverageType !== 'fingerspell');
              return local ?? token;
            });
            providerTrace.push({ provider: 'mistral', stage: 'Gloss generation', status: 'done', detail: 'Mistral gloss generation applied' });
          } else {
            providerTrace.push({ provider: 'mistral', stage: 'Gloss generation', status: 'failed', detail: 'Response parsing failed' });
          }
        }
      } catch (err) {
        providerTrace.push({ provider: 'mistral', stage: 'Gloss generation', status: 'failed', detail: 'Mistral request errored' });
        console.error('text-to-isl error:', err);
      }
    }
  } else {
    providerTrace.push({ provider: 'lexicon-direct', stage: 'Gloss generation', status: 'done', detail: 'All tokens resolved from lexicon' });
  }

  const coverageSummary = computeCoverage(glossSequence);
  const sentenceConfidence = aggregateConfidence(glossSequence.map(t => t.confidence));

  return Response.json({
    originalText: text,
    normalizedText,
    lang,
    glossSequence,
    sentenceConfidence,
    coverageSummary,
    providerTrace,
  });
}
