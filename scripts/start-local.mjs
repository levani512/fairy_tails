import { spawn } from 'node:child_process';
import { createConnection } from 'node:net';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cms = resolve(root, 'apps/cms');
const client = resolve(root, 'apps/client');
const rootRequire = createRequire(resolve(root, 'package.json'));
const cmsRequire = createRequire(resolve(cms, 'package.json'));
const clientRequire = createRequire(resolve(client, 'package.json'));
const children = new Set();
let database;
let stopping = false;

function listening(port) {
  return new Promise((done) => {
    const socket = createConnection({ host: '127.0.0.1', port });
    const finish = (open) => { socket.destroy(); done(open); };
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
    socket.setTimeout(1000, () => finish(false));
  });
}

function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of children) {
    // The database has its own shutdown handler. Let PostgreSQL checkpoint
    // and release its port instead of terminating its process tree.
    if (child === database) {
      if (child.connected) child.disconnect();
      continue;
    }
    if (process.platform === 'win32') {
      // Stop Next/Expo child processes as well as their launchers.
      spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
        windowsHide: true, stdio: 'ignore',
      });
    } else child.kill('SIGTERM');
  }
}
process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());

function launch(name, args, cwd) {
  console.log(`Starting ${name}...`);
  const child = spawn(process.execPath, args, {
    cwd, env: { ...process.env, NODE_ENV: 'development' },
    stdio: name === 'database' ? ['inherit', 'inherit', 'inherit', 'ipc'] : 'inherit',
    windowsHide: true,
  });
  if (name === 'database') database = child;
  children.add(child);
  child.once('error', (error) => {
    children.delete(child);
    console.error(`${name} could not start: ${error.message}`);
    stop(1);
  });
  child.once('exit', (code, signal) => {
    children.delete(child);
    if (!stopping) {
      console.error(`${name} stopped (${code ?? signal}). Stopping local services; run pnpm dev again.`);
      stop(1);
    }
  });
}

async function waitFor(check, name) {
  const deadline = Date.now() + 120000;
  while (!stopping && Date.now() < deadline) {
    if (await check()) return;
    await new Promise((done) => setTimeout(done, 500));
  }
  throw new Error(stopping ? 'Local startup stopped.' : `${name} did not become ready within two minutes.`);
}

try {
  // Refuse a second stack rather than silently leaving an old server without a worker.
  if (await listening(3000) || await listening(8081))
    throw new Error('A local server is already running. Stop the existing backend/frontend before running pnpm dev.');
  if (!await listening(55432)) {
    launch('database', [resolve(root, 'scripts/local-db.mjs')], root);
    await waitFor(() => listening(55432), 'Database');
  }
  launch('backend', [cmsRequire.resolve('next/dist/bin/next'), 'dev', '--hostname', '127.0.0.1', '-p', '3000'], cms);
  // Initialize Payload before the worker connects to the same development schema.
  await waitFor(async () => {
    try { return (await fetch('http://127.0.0.1:3000/admin', { signal: AbortSignal.timeout(10000) })).ok; }
    catch { return false; }
  }, 'Backend');
  launch('audio/video processor', ['--import', pathToFileURL(rootRequire.resolve('tsx')).href, resolve(root, 'workers/media/src/worker.ts')], resolve(root, 'workers/media'));
  launch('frontend', [clientRequire.resolve('expo/bin/cli'), 'start', '--web', '--port', '8081'], client);
  await waitFor(() => listening(8081), 'Frontend');
  console.log('Local services started, including audio/video processing.\nLobby: http://localhost:8081\nAdmin: http://localhost:3000/admin\nCtrl+C stops this stack.');
} catch (error) {
  console.error(error.message);
  stop(1);
}
