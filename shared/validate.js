/**
 * @file    shared/validate.js - Validates data against a shared JSON Schema.
 * @owner   A
 * @author  A (written with ChatGPT during the foundation task)
 * @explain This helper gives server routes and scripts one Ajv-based validation function. It returns validation details instead of throwing so callers can create the project's standard error response. Ajv validators are cached per schema object.
 * @dependsOn ajv, ajv-formats
 * @usedBy    scripts/validate_contracts.js, server request middleware
 * @contract  docs/CONTRACTS.md
 * @status    real
 */
import { readFileSync, readdirSync } from 'node:fs';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);
// Register referenced contracts before compiling a nested prescription.
const schemaDir = new URL('./schemas/', import.meta.url);
for (const file of readdirSync(schemaDir).filter((name) => name.endsWith('.schema.json'))) {
  const schema = JSON.parse(readFileSync(new URL(file, schemaDir), 'utf8'));
  ajv.addSchema(schema);
}

const compiled = new WeakMap();

/**
 * Check a value against a JSON Schema and return a stable, readable result.
 * @param {object} schema JSON Schema object.
 * @param {unknown} value Data to validate.
 * @returns {{valid: boolean, errors: Array<{path: string, message: string}>}}
 */
export function validateAgainstSchema(schema, value) {
  let validator = compiled.get(schema);
  if (!validator) {
    validator = (schema.$id && ajv.getSchema(schema.$id)) || ajv.compile(schema);
    compiled.set(schema, validator);
  }

  const valid = validator(value);
  const errors = (validator.errors ?? []).map((error) => ({
    path: error.instancePath || '/',
    message: error.message ?? 'does not match the schema',
  }));

  return { valid: Boolean(valid), errors };
}
