/** @file server/src/services/hashChain.js - Canonicalizes and hashes accepted sync changes. @owner A @author A (written with ChatGPT during the foundation task) @explain Object keys are sorted recursively before JSON serialization so devices and servers hash the same content. Each new hash includes the previous hash and the change without its hash fields. @dependsOn Node crypto @usedBy sync service, audit routes @contract shared/schemas/change.schema.json @status real @nextOwner B */
import { createHash } from 'node:crypto';

export const GENESIS_HASH = '0'.repeat(64);

export function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`);
    return `{${entries.join(',')}}`;
  }
  return JSON.stringify(value);
}

export function hashChange(change, prevHash) {
  const fields = ['id', 'entity', 'recordId', 'field', 'value', 'op', 'deviceId', 'userId', 'lamport', 'baseVersion', 'ts', 'priority'];
  const content = Object.fromEntries(fields.filter((field) => change[field] !== undefined).map((field) => [field, change[field]]));
  content.prevHash = prevHash;
  return createHash('sha256').update(prevHash + canonicalJson(content)).digest('hex');
}
