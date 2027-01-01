/**
 * @file scripts/verify_pwa_build.js - Checks the production offline shell.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain This checks the generated worker's precache and navigation fallback. It also verifies that referenced local build files exist.
 * @dependsOn client/dist and Node.js
 * @usedBy npm run verify:pwa
 * @contract Vite PWA build output
 * @status real
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../client/dist');
const errors = [];
const read = (name) => readFileSync(join(root, name), 'utf8');
const local = (url) => String(url).replace(/^\//, '').split(/[?#]/)[0];
const checkFile = (name) => {
  if (!existsSync(join(root, name))) errors.push('Missing build file: ' + name);
};

checkFile('sw.js');
if (errors.length) throw new Error(errors.join('\n') + '\nRun npm run build --workspace client first.');

let precache = [];
let navigation;
class NavigationRoute {
  constructor(handler) { this.handler = handler; }
}
const workbox = {
  clientsClaim() {},
  precacheAndRoute(entries) { precache = entries.map((entry) => local(entry.url)); },
  cleanupOutdatedCaches() {},
  createHandlerBoundToURL(url) { return local(url); },
  NavigationRoute,
  registerRoute(route) { if (route instanceof NavigationRoute) navigation = route.handler; },
};
const context = {
  skipWaiting() {},
  define(dependencies, factory) {
    for (const dependency of dependencies) {
      const name = local(dependency).replace(/^\.\//, '');
      checkFile(name.endsWith('.js') ? name : name + '.js');
    }
    factory(workbox);
  },
};
context.self = context;
runInNewContext(read('sw.js'), context, { timeout: 2000 });
const cached = new Set(precache);
if (navigation !== 'index.html') errors.push('Navigation fallback must point to index.html.');

function requireCached(name) {
  checkFile(name);
  if (!cached.has(name)) errors.push('Not precached: ' + name);
}
for (const name of cached) checkFile(name);
for (const name of ['index.html', 'manifest.webmanifest', 'data/drugs.json', 'data/interactions.json', 'demo-scan.png']) requireCached(name);
for (const match of read('index.html').matchAll(/(?:src|href)="([^"]+)"/g)) {
  if (match[1].startsWith('/')) requireCached(local(match[1]));
}
const manifest = JSON.parse(read('manifest.webmanifest'));
for (const icon of manifest.icons || []) requireCached(local(icon.src));
for (const file of readdirSync(join(root, 'assets'), { withFileTypes: true })) {
  if (file.isFile() && /\.(js|css)$/.test(file.name)) requireCached('assets/' + file.name);
}
if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else {
  console.log('PASS production offline shell, navigation fallback and ' + cached.size + ' cached files');
}
