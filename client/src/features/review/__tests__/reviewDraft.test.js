/**
 * @file client/src/features/review/__tests__/reviewDraft.test.js - Checks local review recovery.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain Snapshots survive reopening and require fresh confirmation. Clearing a completed draft removes its snapshot.
 * @dependsOn fake-indexeddb, Dexie and reviewDraft.js
 * @usedBy client tests
 * @contract local review snapshot
 * @status real
 */
import 'fake-indexeddb/auto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '../../../db/db.js';
import { clearReviewDraft, loadReviewDraft, saveReviewDraft } from '../reviewDraft.js';

beforeAll(async () => { await db.open(); });
afterAll(async () => { await db.delete(); });

describe('review draft recovery', () => {
  it('restores edited lines after reopening and resets confirmation', async () => {
    const lines = [{ id: 'line', text: 'Demo text', confirmed: true, candidates: [] }];
    await saveReviewDraft('draft', lines, { engine: 'rapidocr', comparison: [] });
    db.close();
    await db.open();
    const snapshot = await loadReviewDraft('draft');
    expect(snapshot.lines).toEqual([{ ...lines[0], confirmed: false }]);
    expect(snapshot.readerInfo.engine).toBe('rapidocr');
  });

  it('clears only the completed draft snapshot', async () => {
    await saveReviewDraft('other', [], null);
    await clearReviewDraft('draft');
    expect(await loadReviewDraft('draft')).toBeNull();
    expect((await loadReviewDraft('other')).lines).toEqual([]);
  });
});
