import concurrently from 'concurrently';
import { createServer } from 'node:net';

async function respondsAs(url, matches) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(3000) });
    return response.ok && matches(await response.text());
  } catch {
    return false;
  }
}

function portInUse(port) {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', (error) => error.code === 'EADDRINUSE' ? resolve(true) : reject(error));
    server.listen({ host: '127.0.0.1', port, exclusive: true }, () => server.close(() => resolve(false)));
  });
}

const services = [
  { name: 'client', port: 5173, color: 'cyan', command: 'npm:dev:client', url: 'http://127.0.0.1:5173/', matches: (body) => body.includes('<title>Rosetta Rx</title>') },
  { name: 'server', port: 4000, color: 'green', command: 'npm:dev:server', url: 'http://127.0.0.1:4000/api/health', matches: (body) => JSON.parse(body).service === 'rosetta-rx-server' },
  { name: 'reader', port: 8000, color: 'magenta', command: 'npm:dev:ai', url: 'http://127.0.0.1:8000/health', matches: (body) => { const health = JSON.parse(body); return health.status === 'ok' && typeof health.models?.ocr === 'string'; } },
];

const commands = [];
for (const service of services) {
  if (await respondsAs(service.url, service.matches)) {
    console.log(`[${service.name}] Reusing ${service.url}`);
  } else if (await portInUse(service.port)) {
    console.warn(`[${service.name}] Port ${service.port} is occupied. Skipping startup. Check ${service.url} to confirm the running service.`);
  } else {
    commands.push({ name: service.name, prefixColor: service.color, command: service.command });
  }
}

if (commands.length) {
  const { result } = concurrently(commands, { prefix: 'name', killOthersOn: ['failure', 'success'] });
  try { await result; } catch { process.exitCode = 1; }
} else {
  console.log('No new services started. Open http://127.0.0.1:5173/ after checking the services above.');
}
