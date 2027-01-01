/**
 * @file client/src/db/repos/kb.js - Loads the generated demo knowledge base into IndexedDB.
 * @explain The browser reads the generated JSON once and stores it in Dexie. Later screens can read the same rows while offline. Every supplied row remains marked unverified.
 * @dependsOn db.js and client/public/data JSON files
 * @usedBy client/src/main.jsx and future prescription screens
 * @contract drug and interaction schemas
 * @status real
 */
import { db } from '../db.js';

// Existing installs may lack ingredients. A failed load must not block the other data.
async function loadIngredients() {
  if (await db.kb_ingredients.count()) return;
  try {
    const response = await fetch('/data/ingredients.json');
    if (response.ok) await db.kb_ingredients.bulkPut(await response.json());
  } catch {
    // Class allergies stay "cannot check" until a later load succeeds.
  }
}

export async function loadKnowledgeBase() {
  await loadIngredients();
  if ((await db.kb_drugs.count()) && (await db.kb_interactions.count())) return;
  const [drugResponse, interactionResponse] = await Promise.all([
    fetch('/data/drugs.json'), fetch('/data/interactions.json'),
  ]);
  if (!drugResponse.ok || !interactionResponse.ok) throw new Error('Demo knowledge base is unavailable.');
  const [drugs, interactions] = await Promise.all([drugResponse.json(), interactionResponse.json()]);
  await db.transaction('rw', db.kb_drugs, db.kb_interactions, async () => {
    await db.kb_drugs.bulkPut(drugs);
    await db.kb_interactions.bulkAdd(interactions);
  });
}

export function listIngredients() { return db.kb_ingredients.toArray(); }
export function listDrugs() { return db.kb_drugs.toArray(); }
export function listInteractions() { return db.kb_interactions.toArray(); }
