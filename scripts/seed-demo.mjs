import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const outputPath = path.join(root, 'docs', 'demo-seed-report.txt');

const seed = {
  generatedAt: new Date().toISOString(),
  demoUsers: ['student', 'moderator', 'admin'],
  demoGroups: 3,
  demoSessions: 6,
};

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, JSON.stringify(seed, null, 2));
console.log(`Demo seed created at ${outputPath}`);
