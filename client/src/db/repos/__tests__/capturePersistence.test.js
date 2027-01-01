/**
 * @file client/src/db/repos/__tests__/capturePersistence.test.js - Checks saved image recovery.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain A captured image and its draft must be available after IndexedDB reopens. The test uses a fictional image payload.
 * @dependsOn fake-indexeddb, Dexie and images.js
 * @usedBy client test command
 * @contract local prescription draft
 * @status real
 */
import 'fake-indexeddb/auto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { db } from '../../db.js';
import { getImage, saveCapturedDraft } from '../images.js';

beforeAll(async () => { await db.open(); });
afterAll(async () => { await db.delete(); });

it('retains the image and its linked draft after reopening IndexedDB', async () => {
  const image = new Blob(['fictional scan'], { type: 'image/png' });
  const draft = await saveCapturedDraft(image, 'demo-patient', 'demo-user');
  db.close();
  await db.open();

  expect(await db.prescriptions.get(draft.id)).toMatchObject({ imageRef: draft.imageRef, status: 'draft' });
  const saved = await getImage(draft.imageRef);
  expect(saved.prescriptionId).toBe(draft.id);
  expect(saved.blob.type).toBe('image/png');
  expect(await saved.blob.text()).toBe('fictional scan');
});
