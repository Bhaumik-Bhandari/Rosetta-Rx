/**
 * @file client/src/features/review/__tests__/readingLines.test.js - Checks editable reader suggestions.
 * @explain Empty scans offer manual entry and parsed lines remain unconfirmed.
 * @dependsOn readingLines.js and Vitest
 * @usedBy client tests
 * @contract prescription review lines
 * @status real
 */
import { describe, expect, it, vi } from 'vitest';
import { prepareReviewLines } from '../readingLines.js';

describe('review lines', () => {
  it('offers a blank unconfirmed line when the reader finds nothing', async () => {
    const parse = vi.fn();
    const result = await prepareReviewLines([], parse);
    expect(result.empty).toBe(true);
    expect(result.lines).toHaveLength(1);
    expect(result.lines[0]).toMatchObject({ text: '', confirmed: false });
    expect(parse).not.toHaveBeenCalled();
  });

  it('keeps the top three candidates and requires confirmation', async () => {
    const candidates = ['a', 'b', 'c', 'd'].map((drugId) => ({ drugId, label: drugId, score: 0.8 }));
    const result = await prepareReviewLines([{ text: 'Demo line', confidence: 0.8 }], async () => ({ candidates }));
    expect(result.empty).toBe(false);
    expect(result.lines[0]).toMatchObject({ text: 'Demo line', drugId: '', confidence: 0.8, confirmed: false });
    expect(result.lines[0].candidates).toHaveLength(3);
    expect(result.lines[0].candidates[0].drugId).toBe('a');
  });
});

it('preserves recognized text when a line cannot be parsed', async () => {
  const result = await prepareReviewLines([
    { text: 'First demo line', confidence: 0.8 },
    { text: 'Second demo line', confidence: 0.7 },
  ], async (text) => {
    if (text.startsWith('Second')) throw new Error('Unavailable');
    return { candidates: [{ drugId: 'demo', label: 'Demo', score: 0.9 }] };
  });
  expect(result.parseFailed).toBe(true);
  expect(result.lines[0]).toMatchObject({ drugId: '', confirmed: false, candidates: [{ drugId: 'demo' }] });
  expect(result.lines[1]).toMatchObject({ text: 'Second demo line', drugId: '', confirmed: false });
});
