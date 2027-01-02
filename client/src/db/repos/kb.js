/**
 * @file client/src/db/repos/kb.js - Loads the generated demo knowledge base into IndexedDB.
 * @explain The browser reads the generated JSON on each load and replaces the Dexie copy. Later screens can read the same rows while offline. Every supplied row remains marked unverified.
 * @dependsOn db.js and client/public/data JSON files
 * @usedBy client/src/main.jsx and future prescription screens
 * @contract drug and interaction schemas
 * @status real
 */
import { db } from '../db.js';

async function fetchRows(path) {
  const response = await fetch(path, { cache: 'no-cache' });
  if (!response.ok) throw new Error('Demo knowledge base is unavailable.');
  const rows = await response.json();
  if (!Array.isArray(rows) || !rows.length) throw new Error('Demo knowledge base is empty.');
  return rows;
}

// Replaces all three tables together. If any file fails, the old cache stays.
export async function loadKnowledgeBase() {
  try {
    const [drugs, interactions, ingredients] = await Promise.all(
      ['drugs', 'interactions', 'ingredients'].map((name) => fetchRows(`/data/${name}.json`)));
    await db.transaction('rw', db.kb_drugs, db.kb_interactions, db.kb_ingredients, async () => {
      await Promise.all([db.kb_drugs.clear(), db.kb_interactions.clear(), db.kb_ingredients.clear()]);
      await db.kb_drugs.bulkAdd(drugs);
      await db.kb_interactions.bulkAdd(interactions);
      await db.kb_ingredients.bulkAdd(ingredients);
    });
  } catch (error) {
    if ((await db.kb_drugs.count()) && (await db.kb_interactions.count()) &&
        (await db.kb_ingredients.count())) return;
    throw error;
  }
}

export function listIngredients() { return db.kb_ingredients.toArray(); }
export function listDrugs() { return db.kb_drugs.toArray(); }
export function listInteractions() { return db.kb_interactions.toArray(); }
