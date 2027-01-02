/**
 * @file scripts/build_kb.js - Converts the supplied demo CSV rows into browser knowledge-base JSON.
 * @explain The browser needs JSON to load the demo knowledge base offline. This script reads the two CSV files, checks their source and severity fields, and writes the browser copies. A row is verified only with a reviewer, date and real source.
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

const isDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

function checkReview(row, where) {
  if (!row.source || !['true', 'false'].includes(row.verified)) throw new Error(`${where} needs a source and verified=true or false.`);
  if (Boolean(row.reviewedBy) !== Boolean(row.reviewedOn)) throw new Error(`${where} needs both reviewedBy and reviewedOn, or neither.`);
  if (row.reviewedOn && !isDate(row.reviewedOn)) throw new Error(`${where} reviewedOn must be YYYY-MM-DD.`);
  if (row.verified === 'true' && (!row.reviewedBy || row.source.startsWith('DEMO'))) throw new Error(`${where} cannot be verified without a reviewer, date and real source.`);
}

const review = (row) => ({ source: row.source, verified: row.verified === 'true',
  ...(row.reviewedBy ? { reviewedBy: row.reviewedBy, reviewedOn: row.reviewedOn } : {}) });

function positive(value, where) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) throw new Error(`${where} must be a number above 0.`);
  return number;
}

async function readRows(path, safety = true) {
  const lines = (await readFile(resolve(root, path), 'utf8')).replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  const headers = parseRow(lines.shift());
  return lines.filter(Boolean).map((line, index) => {
    const cells = parseRow(line);
    if (cells.length !== headers.length) throw new Error(`${path} row ${index + 2} has the wrong number of columns.`);
    const row = Object.fromEntries(headers.map((header, i) => [header, cells[i]]));
    if (safety) checkReview(row, `${path} row ${index + 2}`);
    return row;
  });
}

const drugs = (await readRows('data/drugs.source.csv')).map((row) => {
  const salts = [];
  const maxDailyMgBySalt = {};
  // Any number of salt1, salt2, salt3 ... columns.
  for (let n = 1; `salt${n}` in row; n += 1) {
    const salt = row[`salt${n}`];
    const strength = row[`strength${n}Mg`];
    const limit = row[`maxDailyMg_salt${n}`];
    if (!salt) {
      if (strength || limit) throw new Error(`${row.drugId}: salt${n} has values but no name.`);
      continue;
    }
    salts.push({ salt, strengthMg: positive(strength, `${row.drugId} strength${n}Mg`) });
    if (limit) maxDailyMgBySalt[salt] = positive(limit, `${row.drugId} maxDailyMg_salt${n}`);
  }
  if (!salts.length) throw new Error(`${row.drugId} needs at least one salt.`);
  return { drugId: row.drugId, brand: row.brand, aliases: row.aliases.split('|').filter(Boolean), salts, form: row.form, maxDailyMgBySalt, ...review(row) };
});
const interactions = (await readRows('data/interactions.source.csv')).map((row) => {
  if (!Severity.includes(row.severity)) throw new Error(`Unknown interaction severity: ${row.severity}`);
  return { a: row.saltA, b: row.saltB, severity: row.severity, mechanism: row.mechanism, ...(row.spacingHours ? { spacingHours: Number(row.spacingHours) } : {}), ...review(row) };
});
const ingredients = (await readRows('data/ingredients.source.csv', false)).map((row) => {
  if (!row.id || !row.name || !row.source) throw new Error(`Ingredient ${row.id || row.name} needs id, name and source.`);
  if (Boolean(row.reviewedBy) !== Boolean(row.reviewedOn)) throw new Error(`Ingredient ${row.id} needs both reviewedBy and reviewedOn, or neither.`);
  if (row.reviewedOn && !isDate(row.reviewedOn)) throw new Error(`Ingredient ${row.id} reviewedOn must be YYYY-MM-DD.`);
  return { id: row.id, name: row.name, classIds: row.classIds.split('|').filter(Boolean), source: row.source,
    ...(row.reviewedBy ? { reviewedBy: row.reviewedBy, reviewedOn: row.reviewedOn } : {}) };
});
if (new Set(ingredients.map((row) => row.id)).size !== ingredients.length ||
    new Set(ingredients.map((row) => row.name.trim().toLowerCase())).size !== ingredients.length)
  throw new Error('Duplicate ingredient id or name.');
const known = new Set(ingredients.map((row) => row.name.toLowerCase()));
for (const name of [...drugs.flatMap((d) => d.salts.map((x) => x.salt)), ...interactions.flatMap((i) => [i.a, i.b])]) {
  if (!known.has(name.toLowerCase())) throw new Error(`"${name}" is missing from ingredients.source.csv.`);
}
// One name must never point to two medicines, and ids must be unique.
const owners = new Map();
for (const drug of drugs) {
  for (const name of [drug.brand, ...drug.aliases]) {
    const key = name.toLowerCase().replace(/[^a-z0-9]+/g, '');
    if (owners.has(key) && owners.get(key) !== drug.drugId) throw new Error(`Name "${name}" is used by two medicines.`);
    owners.set(key, drug.drugId);
  }
}
if (new Set(drugs.map((d) => d.drugId)).size !== drugs.length) throw new Error('Duplicate drugId.');
const output = resolve(root, 'client/public/data');
await mkdir(output, { recursive: true });
await writeFile(resolve(output, 'drugs.json'), `${JSON.stringify(drugs, null, 2)}\n`);
await writeFile(resolve(output, 'interactions.json'), `${JSON.stringify(interactions, null, 2)}\n`);
await writeFile(resolve(output, 'ingredients.json'), `${JSON.stringify(ingredients, null, 2)}\n`);
console.log(`Built ${ingredients.length} ingredients.`);
console.log(`Built ${drugs.length} demo drugs and ${interactions.length} demo interactions.`);
