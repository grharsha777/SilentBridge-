export const dynamic = 'force-dynamic';

export async function GET() {
  // Benchmark data schema — all metrics currently pending (no real eval done yet)
  // Status 'pending' + value null = honest "no data" state displayed in UI
  const benchmark = {
    version: 'v0.1-stub',
    lastUpdated: '2026-04-20',
    dataset: 'Not yet evaluated',
    provenance: 'Benchmark evaluation pending. Will use ISLRTC-CSLRT corpus when available.',
    metrics: [
      // ISL → Text metrics
      { key: 'sentence_accuracy', label: 'Sentence Accuracy', value: null, unit: '%', status: 'pending', notes: 'Requires labeled ISL video test set' },
      { key: 'word_error_rate', label: 'Word Error Rate (WER)', value: null, unit: '%', status: 'pending', notes: 'Lower is better' },
      { key: 'gloss_accuracy', label: 'Gloss Sequence Accuracy', value: null, unit: '%', status: 'pending', notes: null },
      { key: 'inference_latency_p50', label: 'Inference Latency (p50)', value: null, unit: 'ms', status: 'pending', notes: null },
      { key: 'inference_latency_p95', label: 'Inference Latency (p95)', value: null, unit: 'ms', status: 'pending', notes: null },
      { key: 'frame_quality_tolerance', label: 'Frame Quality Tolerance', value: null, unit: 'min score', status: 'pending', notes: null },
      // Text → ISL metrics
      { key: 'gloss_gen_accuracy', label: 'Gloss Generation Accuracy', value: null, unit: '%', status: 'pending', notes: null },
      { key: 'official_coverage', label: 'Official ISL Coverage', value: 0, unit: '%', status: 'measured', notes: 'Zero certified official signs in stub v1 — all marked probable' },
      { key: 'probable_coverage', label: 'Probable Sign Coverage', value: 60, unit: 'signs', status: 'measured', notes: '60 probable signs in stub lexicon v1' },
      { key: 'fingerspell_fallback', label: 'Fingerspell Fallback', value: 100, unit: '% of alphabet', status: 'measured', notes: 'Full A-Z fingerspell available' },
      { key: 'unsupported_rate', label: 'Unsupported Token Rate', value: null, unit: '%', status: 'pending', notes: 'Depends on input domain' },
    ],
    environmentBreakdown: {
      webcam: { status: 'pending' },
      mobileFront: { status: 'pending' },
      lowLight: { status: 'pending' },
      occlusionScenario: { status: 'pending' },
    },
  };

  return Response.json(benchmark);
}
