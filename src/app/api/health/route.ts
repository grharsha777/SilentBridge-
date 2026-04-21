import type { NextRequest } from 'next/server';

export const dynamic = 'force-dynamic';

async function checkModel(name: string, url: string, apiKey: string, body: object): Promise<'operational' | 'degraded' | 'down'> {
  if (!apiKey) return 'down';
  try {
    const ctrl = new AbortController();
    setTimeout(() => ctrl.abort(), 4000);
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (res.ok) return 'operational';
    if (res.status >= 500) return 'degraded';
    return 'down';
  } catch {
    return 'down';
  }
}

export async function GET(_req: NextRequest) {
  const groqKey = process.env.GROQ_API_KEY ?? '';
  const mistralKey = process.env.MISTRAL_API_KEY ?? '';
  const geminiKey = process.env.GEMINI_API_KEY ?? '';

  const [groq, mistral] = await Promise.all([
    checkModel('groq', 'https://api.groq.com/openai/v1/chat/completions', groqKey, {
      model: 'llama-3.3-70b-versatile',
      messages: [{ role: 'user', content: 'ping' }],
      max_tokens: 1,
    }),
    checkModel('mistral', 'https://api.mistral.ai/v1/chat/completions', mistralKey, {
      model: 'mistral-small-latest',
      messages: [{ role: 'user', content: 'ping' }],
      max_tokens: 1,
    }),
  ]);

  // Gemini uses different auth (key in URL)
  let gemini: 'operational' | 'degraded' | 'down' = 'down';
  if (geminiKey) {
    try {
      const ctrl = new AbortController();
      setTimeout(() => ctrl.abort(), 4000);
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: 'ping' }] }] }),
          signal: ctrl.signal,
        }
      );
      gemini = res.ok ? 'operational' : 'degraded';
    } catch {
      gemini = 'down';
    }
  }

  return Response.json({ groq, mistral, gemini, checkedAt: Date.now() });
}
