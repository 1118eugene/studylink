import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const mobileRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(mobileRoot);
const require = createRequire(import.meta.url);
const expoCli = require.resolve('expo/bin/cli');
const localNodeModules = path.join(mobileRoot, 'node_modules');
const existingNodePath = process.env.NODE_PATH ? [process.env.NODE_PATH] : [];
const nodePath = [localNodeModules, ...existingNodePath].join(path.delimiter);
const cliArgs = process.argv.slice(2);

for (let index = 0; index < cliArgs.length - 1; index += 1) {
  if (cliArgs[index] === '--config' || cliArgs[index] === '--entry-file') {
    cliArgs[index + 1] = path.resolve(mobileRoot, cliArgs[index + 1]);
  }
}

const result = spawnSync(process.execPath, [expoCli, ...cliArgs, mobileRoot], {
  stdio: 'inherit',
  env: { ...process.env, NODE_PATH: nodePath },
});

if (result.error) {
  console.error('Could not start the Expo CLI:', result.error.message);
  process.exit(1);
}

process.exit(result.status ?? 1);
