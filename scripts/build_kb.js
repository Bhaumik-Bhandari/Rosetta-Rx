/**
 * @file scripts/build_kb.js - Converts the supplied demo CSV rows into browser knowledge-base JSON.
 * @explain The browser needs JSON to load the demo knowledge base offline. This script reads the two CSV files, checks their source and severity fields, and writes the browser copies. The supplied rows remain marked unverified.
 * @dependsOn data/drugs.source.csv, data/interactions.source.csv
 * @usedBy client public data and npm run build:kb
 * @contract shared/schemas/drug.schema.json, shared/schemas/interaction.schema.json
 * @status real
 */
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Severity } from '../shared/constants/enums.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function parseRow(line) {
  const cells = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"' && quoted && line[index + 1] === '"') { cell += '"'; index += 1; }
    else if (char === '"') quoted = !quoted;
    else if (char === ',' && !quoted) { cells.push(cell); cell = ''; }
    else cell += char;
  }
  if (quoted) throw new Error('Unclosed CSV quote.');
  cells.push(cell);
  return cells;
}

async function readRows(path, demoOnly = true) {
  const lines = (await readFile(resolve(root, path), 'utf8')).trim().split(/\r?\n/);
  const headers = parseRow(lines.shift());
  return lines.filter(Boolean).map((line, index) => {
    const cells = parseRow(line);
    if (cells.length !== headers.length) throw new Error(`${path} row ${index + 2} has the wrong number of columns.`);
    const row = Object.fromEntries(headers.map((header, i) => [header, cells[i]]));
    if (demoOnly && (!row.source || row.verified !== 'false')) throw new Error(`${path} row ${index + 2} must have a source and verified=false.`);
    return row;
  });
}

const drugs = (await readRows('data/drugs.source.csv')).map((row) => {
  const salts = [{ salt: row.salt1, strengthMg: Number(row.strength1Mg) }];
  if (row.salt2) salts.push({ salt: row.salt2, strengthMg: Number(row.strength2Mg) });
  const maxDailyMgBySalt = {};
  if (row.maxDailyMg_salt1) maxDailyMgBySalt[row.salt1] = Number(row.maxDailyMg_salt1);
  if (row.salt2 && row.maxDailyMg_salt2) maxDailyMgBySalt[row.salt2] = Number(row.maxDailyMg_salt2);
  return { drugId: row.drugId, brand: row.brand, aliases: row.aliases.split('|').filter(Boolean), salts, form: row.form, maxDailyMgBySalt, source: row.source, verified: false };
});
const interactions = (await readRows('data/interactions.source.csv')).map((row) => {
  if (!Severity.includes(row.severity)) throw new Error(`Unknown interaction severity: ${row.severity}`);
  return { a: row.saltA, b: row.saltB, severity: row.severity, mechanism: row.mechanism, ...(row.spacingHours ? { spacingHours: Number(row.spacingHours) } : {}), source: row.source, verified: false };
});
const ingredients = (await readRows('data/ingredients.source.csv', false)).map((row) => {
  if (!row.id || !row.name || !row.source) throw new Error(`Ingredient ${row.id || row.name} needs id, name and source.`);
  if (Boolean(row.reviewedBy) !== Boolean(row.reviewedOn)) throw new Error(`Ingredient ${row.id} needs both reviewedBy and reviewedOn, or neither.`);
  return { id: row.id, name: row.name, classIds: row.classIds.split('|').filter(Boolean), source: row.source,
    ...(row.reviewedBy ? { reviewedBy: row.reviewedBy, reviewedOn: row.reviewedOn } : {}) };
});
const output = resolve(root, 'client/public/data');
await mkdir(output, { recursive: true });
await writeFile(resolve(output, 'drugs.json'), `${JSON.stringify(drugs, null, 2)}\n`);
await writeFile(resolve(output, 'interactions.json'), `${JSON.stringify(interactions, null, 2)}\n`);
await writeFile(resolve(output, 'ingredients.json'), `${JSON.stringify(ingredients, null, 2)}\n`);
console.log(`Built ${ingredients.length} ingredients.`);
console.log(`Built ${drugs.length} demo drugs and ${interactions.length} demo interactions.`);
