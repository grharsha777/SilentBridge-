import type { NextRequest } from 'next/server';
import { parseGeminiConfidence, buildConfidence, shouldOutput } from '@/lib/confidence';

export const dynamic = 'force-dynamic';

const GEMINI_PROMPT = `You are analyzing an image for Indian Sign Language (ISL) hand gestures for the SilentBridge accessibility platform.

Carefully examine the image and respond ONLY with valid JSON in this exact format:
{
  "sign_detected": true|false,
  "description": "<specific description of hand position, finger configuration, and any movement cues visible>",
  "possible_gloss": "<ISL gloss in uppercase, or empty string if unknown>",
  "confidence": "high"|"medium"|"low",
  "hands_visible": true|false,
  "both_hands": true|false,
  "quality_issues": ["<list any: occlusion, blur, poor_lighting, hands_out_of_frame, or empty array>"],
  "english_interpretation": "<English word or phrase this may represent, or 'unknown'>",
  "notes": "<any important caveats about this interpretation>"
}

Rules:
- If no hands are clearly visible, set sign_detected to false
- Never guess wildly — if uncertain, lower confidence accordingly
- Do not invent ISL signs you are not sure about
- Note any image quality issues that affect recognition
- This is Gemini vision analysis, NOT a dedicated ISL model — be appropriately cautious`;

export async function POST(request: NextRequest) {
  const geminiKey = process.env.GEMINI_API_KEY;
  const groqKey = process.env.GROQ_API_KEY;

  let body: { frames?: string[]; frame?: string; lang?: string; visionModel?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const frames = body.frames || (body.frame ? [body.frame] : []);
  if (frames.length === 0) {
    return Response.json({ error: 'frames array required (base64 JPEGs)' }, { status: 400 });
  }

  const lang = body.lang ?? 'en';
  const selectedVisionModel = body.visionModel === 'groq-llama' ? 'groq' : 'gemini';
  const providerTrace: Array<{ provider: string; stage: string; status: string; detail?: string }> = [
    { provider: 'session-analysis', stage: 'Frame processing', status: 'done', detail: `${frames.length} frames received` },
  ];

  // For session analysis, use the middle frame as representative
  const representativeFrame = frames[Math.floor(frames.length / 2)];
  const base64Data = representativeFrame.replace(/^data:image\/[a-z]+;base64,/, '');

  let geminiResponse: {
    sign_detected: boolean;
    description: string;
    possible_gloss: string;
    confidence: string;
    hands_visible: boolean;
    both_hands: boolean;
    quality_issues: string[];
    english_interpretation: string;
    notes: string;
  };

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [
              { inlineData: { mimeType: 'image/jpeg', data: base64Data } },
              { text: GEMINI_PROMPT },
            ],
          }],
          generationConfig: { temperature: 0.1, maxOutputTokens: 512 },
        }),
      }
    );

    if (!res.ok) {
      const errText = await res.text();
      console.error('Gemini error:', res.status, errText);
      return Response.json({ error: 'Vision analysis failed', code: 'GEMINI_ERROR', status: res.status }, { status: 502 });
    }

    const data = await res.json();
    const content = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';

    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.error('Gemini non-JSON:', content);
      return Response.json({ error: 'Unexpected model response', code: 'PARSE_ERROR' }, { status: 502 });
    }

    geminiResponse = JSON.parse(jsonMatch[0]);
  } catch (err) {
    console.error('isl-to-text error:', err);
    return Response.json({ error: 'Internal server error', code: 'INTERNAL' }, { status: 500 });
  }

  const confScore = parseGeminiConfidence(geminiResponse.confidence);
  const confResult = buildConfidence(confScore);
  const canOutput = shouldOutput(confScore) && geminiResponse.sign_detected;

  // Build output text — English or Hindi (Hindi via note only in Phase 1)
  let outputText = '';
  let fallbackReason: string | undefined;

  if (!geminiResponse.hands_visible) {
    fallbackReason = 'No hands detected in frame';
  } else if (!geminiResponse.sign_detected) {
    fallbackReason = 'No recognizable ISL sign detected';
  } else if (!canOutput) {
    fallbackReason = `Confidence too low (${geminiResponse.confidence}) — need clearer signing`;
  } else {
    outputText = geminiResponse.english_interpretation !== 'unknown'
      ? geminiResponse.english_interpretation
      : geminiResponse.possible_gloss || 'Sign detected but interpretation unclear';
  }

  return Response.json({
    type: 'verified',
    text: outputText,
    lang,
    confidence: confScore,
    confidenceLevel: confResult.level,
    signDetected: geminiResponse.sign_detected,
    handsVisible: geminiResponse.hands_visible,
    bothHands: geminiResponse.both_hands,
    gloss: geminiResponse.possible_gloss,
    description: geminiResponse.description,
    qualityIssues: geminiResponse.quality_issues ?? [],
    notes: geminiResponse.notes,
    fallbackReason,
    canOutput,
    disclaimer: 'This result is from Gemini vision analysis — not a dedicated ISL landmark model. Accuracy may vary. Treat as approximate.',
    timestamp: Date.now(),
  });
}
