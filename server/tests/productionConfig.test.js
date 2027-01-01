import { describe, expect, it } from '@jest/globals';
import { spawnSync } from 'node:child_process';
import { URL } from 'node:url';

const config = new URL('../src/config/index.js', import.meta.url).href;
function check(env) {
  return spawnSync(process.execPath, ['--input-type=module', '-e', `await import(${JSON.stringify(config)})`],
    { encoding: 'utf8', env: { ...process.env, NODE_ENV: 'production', MONGO_URI: '', JWT_SECRET: '', ...env } });
}
describe('production storage configuration', () => {
  it('requires MongoDB and a non-default secret before starting', () => {
    expect(check({}).status).not.toBe(0);
    expect(check({ MONGO_URI: 'mongodb://127.0.0.1:27017/demo', JWT_SECRET: 'change-me' }).status).not.toBe(0);
    expect(check({ MONGO_URI: 'mongodb://127.0.0.1:27017/demo', JWT_SECRET: 'test-only-unique-secret' }).status).toBe(0);
  });
});
