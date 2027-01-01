import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { db } from '../../db.js';
import { loadKnowledgeBase } from '../kb.js';

const serve = (drugId) => vi.stubGlobal('fetch', async (path) => ({ ok: true, json: async () =>
  path.includes('drugs') ? [{ drugId, brand: drugId }]
    : path.includes('interactions') ? [{ a: 'TestDrugA', b: 'TestDrugB' }]
      : [{ id: 'test-a', name: 'TestDrugA' }] }));

describe('knowledge base loading', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('replaces old data and keeps it when offline', async () => {
    serve('old');
    await loadKnowledgeBase();
    serve('new');
    await loadKnowledgeBase();
    expect((await db.kb_drugs.toArray()).map((row) => row.drugId)).toEqual(['new']);
    expect(await db.kb_interactions.count()).toBe(1);
    vi.stubGlobal('fetch', async () => { throw new Error('offline'); });
    await loadKnowledgeBase();
    expect(await db.kb_drugs.count()).toBe(1);
  });
});
