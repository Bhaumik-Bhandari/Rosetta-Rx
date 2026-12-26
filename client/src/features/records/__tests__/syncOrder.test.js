/**
 * @file client/src/features/records/__tests__/syncOrder.test.js - Checks pending change order.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain The tests confirm priority and clock ordering. The test protects the patient records workflow.
 * @dependsOn Vitest and the patient records modules
 * @usedBy client test command
 * @contract Change and Prescription
 * @status real
 */
import { describe, expect, it } from 'vitest';
import { orderPending } from '../../../sync/syncService.js';

describe('pending change order', () => {
  it('prioritizes urgent changes, then clocks, and skips completed or conflicting changes', () => {
    const changes = [
      { id: 'n2', priority: 'normal', lamport: 3 },
      { id: 'b', priority: 'bulk', lamport: 1 },
      { id: 'u', priority: 'urgent', lamport: 5 },
      { id: 'n1', priority: 'normal', lamport: 2 },
      { id: 'done', priority: 'urgent', lamport: 1, synced: true },
      { id: 'conflict', priority: 'urgent', lamport: 1, conflictId: 'c' },
    ];
    expect(orderPending(changes).map((change) => change.id)).toEqual(['u', 'n1', 'n2', 'b']);
  });
});