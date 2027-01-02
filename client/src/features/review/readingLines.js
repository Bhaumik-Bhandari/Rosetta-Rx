/**
 * @file client/src/features/review/readingLines.js - Prepares editable review lines.
 * @explain Reader suggestions remain unconfirmed. Failed parsing preserves the recognized text for manual entry.
 * @dependsOn a prescription parser callback
 * @usedBy ReviewPage.jsx
 * @contract prescription review lines
 * @status real
 */
export function newReviewLine() {
  return { id: crypto.randomUUID(), text: '', drugId: '', frequency: '', confidence: 0, candidates: [], confirmed: false };
}

export function recognizedStrength(line) {
  if (line.recognizedStrengthMg != null) return line.recognizedStrengthMg;
  if (!line.confidence) return null;
  const match = line.text?.match(/\b(\d+(?:\.\d+)?)\s*mg\b/i);
  return match ? Number(match[1]) : null;
}

export async function prepareReviewLines(lines, parseLine) {
  lines = Array.isArray(lines) ? lines.filter((line) => typeof line?.text === 'string').slice(0, 50) : [];
  if (!lines.length) return { lines: [newReviewLine()], empty: true, parseFailed: false };
  let parseFailed = false;
  const prepared = await Promise.all(lines.map(async (line) => {
    const draft = { ...newReviewLine(), text: line.text, confidence: line.confidence, frequency: line.text };
    try {
      const result = await parseLine(line.text);
      // Suggestions are for comparison only. Require the person to choose a brand.
      const candidates = Array.isArray(result?.candidates) ? result.candidates.filter((candidate) =>
        typeof candidate?.drugId === 'string' && typeof candidate.label === 'string' &&
        Number.isFinite(candidate.score) && candidate.score >= 0 && candidate.score <= 1).slice(0, 3) : [];
      const frequency = result.parseTrace?.pattern || result.parseTrace?.frequency;
      const duration = result.durationDays ? ` x ${result.durationDays} days` : '';
      return { ...draft, candidates, drugId: '',
        recognizedStrengthMg: result.strengthMg ?? null,
        frequency: frequency ? frequency + duration : draft.frequency };
    } catch {
      parseFailed = true;
      return draft;
    }
  }));
  return { lines: prepared, empty: false, parseFailed };
}
