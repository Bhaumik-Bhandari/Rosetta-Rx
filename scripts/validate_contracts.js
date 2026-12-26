/**
 * @file    scripts/validate_contracts.js - Validates the documented JSON contract examples.
 * @owner   A
 * @author  A (written with ChatGPT during the foundation task)
 * @explain This script reads the JSON examples embedded in docs/CONTRACTS.md and checks each one against its matching schema. It catches documentation and schema drift before a teammate builds an API or screen on the wrong shape.
 * @dependsOn docs/CONTRACTS.md, shared/schemas/*.schema.json, shared/validate.js
 * @usedBy    Stage 1 contract check
 * @contract  docs/CONTRACTS.md
 * @status    real
 */
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { validateAgainstSchema } from '../shared/validate.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const docs = await readFile(resolve(root, 'docs/CONTRACTS.md'), 'utf8');
const examplePattern = /<!-- example: ([a-zA-Z]+) -->\s*```json\s*([\s\S]*?)```/g;
const examples = [...docs.matchAll(examplePattern)];
const expected = [
  'patient',
  'prescriptionItem',
  'safetyReport',
  'prescription',
  'change',
  'conflict',
  'appointment',
  'notification',
  'doseLog',
  'drug',
  'interaction',
];
const found = new Set(examples.map((match) => match[1]));
const missing = expected.filter((name) => !found.has(name));

if (missing.length > 0) {
  console.error(`Missing contract examples: ${missing.join(', ')}`);
  process.exitCode = 1;
} else {
  let failures = 0;
  for (const [, name, json] of examples) {
    const schemaText = await readFile(resolve(root, `shared/schemas/${name}.schema.json`), 'utf8');
    const result = validateAgainstSchema(JSON.parse(schemaText), JSON.parse(json));
    if (result.valid) {
      console.log(`PASS ${name}`);
    } else {
      failures += 1;
      console.error(`FAIL ${name}: ${result.errors.map((error) => `${error.path} ${error.message}`).join('; ')}`);
    }
  }
  if (failures > 0) process.exitCode = 1;
}
