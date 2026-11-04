import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const checks = [
  'package.json',
  'apps/api/package.json',
  'apps/web/package.json',
  'apps/web/public/manifest.webmanifest',
  'apps/web/public/sw.js',
];

for (const file of checks) {
  const fullPath = path.join(root, file);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Missing required file: ${file}`);
  }
}

console.log('Preflight checks passed. StudyLink project readiness is confirmed.');
