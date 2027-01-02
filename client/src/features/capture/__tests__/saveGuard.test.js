import { expect, it } from 'vitest';
import { allowSaveRetry, beginSave } from '../saveGuard.js';

it('blocks duplicate save taps and allows retry after failure', () => {
  const guard = { current: false };
  expect(beginSave(guard)).toBe(true);
  expect(beginSave(guard)).toBe(false);
  allowSaveRetry(guard);
  expect(beginSave(guard)).toBe(true);
  expect(beginSave(guard)).toBe(false);
});
