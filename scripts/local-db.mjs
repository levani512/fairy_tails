import EmbeddedPostgres from 'embedded-postgres';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const databaseDir = resolve('.local/postgres-utf8');
const pg = new EmbeddedPostgres({
  databaseDir,
  user: 'fairytails',
  password: 'local-development-only',
  port: 55432,
  persistent: true,
  initdbFlags: ['--encoding=UTF8', '--locale=C'],
  postgresFlags: ['-h', '127.0.0.1'],
  onLog: (message) => {
    if (process.env.DEBUG_POSTGRES) console.log(message);
  },
  onError: console.error,
});
if (!existsSync(resolve(databaseDir, 'PG_VERSION'))) await pg.initialise();
// The embedded wrapper uses forced process-tree termination on Windows.
// Use PostgreSQL's own service control for a clean checkpoint on shutdown.
const windows = process.platform === 'win32';
if (windows) {
  const library = createRequire(import.meta.resolve('embedded-postgres'));
  const binaries = library.resolve('@embedded-postgres/windows-x64');
  const { pg_ctl: pgCtl } = await import(pathToFileURL(binaries).href);
  const control = (...args) =>
    execFileSync(pgCtl, ['-D', databaseDir, '-w', ...args], {
      windowsHide: true,
      stdio: 'inherit',
    });
  control('start', '-l', resolve('.local/postgres.log'), '-o', '-h 127.0.0.1 -p 55432');
  process.once('exit', () => control('stop', '-m', 'fast'));
} else {
  await pg.start();
}
let stopping = false;
let keepAlive;
const stop = async () => {
  if (stopping) return;
  stopping = true;
  clearInterval(keepAlive);
  if (!windows) await pg.stop();
  if (process.connected) process.disconnect();
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
if (process.send) {
  process.once('disconnect', stop);
  if (!process.connected) await stop();
}
const client = pg.getPgClient();
await client.connect();
const result = await client.query(
  "SELECT 1 FROM pg_database WHERE datname='fairytails'",
);
if (!result.rows.length) await client.query('CREATE DATABASE fairytails');
await client.end();
console.log(
  'Local PostgreSQL ready on 127.0.0.1:55432. Ctrl+C stops it; data stays in .local/postgres-utf8.',
);
if (!stopping) keepAlive = setInterval(() => {}, 60000);
