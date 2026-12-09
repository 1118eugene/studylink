import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(scriptDir, '..', '..', '..');

if (process.env.DATABASE_URL?.trim()) {
  const migration = spawnSync(
    process.execPath,
    [path.join(scriptDir, 'migrate-pg.js')],
    { cwd: rootDir, env: process.env, stdio: 'inherit' },
  );
  if (migration.error) throw migration.error;
  if (migration.status !== 0) process.exit(migration.status ?? 1);
}

const server = spawn(
  process.execPath,
  [path.join(rootDir, 'apps', 'api', 'backend', 'server.js')],
  { cwd: rootDir, env: process.env, stdio: 'inherit' },
);

server.once('error', (error) => {
  console.error('Could not start StudyLink API:', error);
  process.exitCode = 1;
});

server.once('exit', (code) => {
  process.exitCode = code ?? 1;
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.kill(signal));
}
