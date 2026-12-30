/**
 * @file client/src/features/review/readingLines.js - Prepares editable review lines.
 * @owner A
 * @author A (written with ChatGPT)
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
  if (!lines.length) return { lines: [newReviewLine()], empty: true, parseFailed: false };
  let parseFailed = false;
  const prepared = await Promise.all(lines.map(async (line) => {
    const draft = { ...newReviewLine(), text: line.text, confidence: line.confidence, frequency: line.text };
    try {
      const result = await parseLine(line.text);
      // Suggestions are for comparison only. Require the person to choose a brand.
      const frequency = result.parseTrace?.pattern || result.parseTrace?.frequency;
      const duration = result.durationDays ? ` x ${result.durationDays} days` : '';
      return { ...draft, candidates: result.candidates.slice(0, 3), drugId: '',
        recognizedStrengthMg: result.strengthMg ?? null,
        frequency: frequency ? frequency + duration : draft.frequency };
    } catch {
      parseFailed = true;
      return draft;
    }
  }));
  return { lines: prepared, empty: false, parseFailed };
}
