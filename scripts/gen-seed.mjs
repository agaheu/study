// Runs legacy seedDB() once (seed 42) and freezes its output as content/sql-seed.sql.
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { readLegacy, getFunctionSource } from './lib/legacy.mjs';

export function generateSeed() {
  const { script } = readLegacy();
  const src = getFunctionSource(script, 'rng') + '\n' + getFunctionSource(script, 'seedDB') + '\nseedDB();';
  return vm.runInNewContext(src, { Math, Date, String });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const header =
    '-- Generated once from legacy/index.html seedDB() (seed 42) by scripts/gen-seed.mjs.\n' +
    '-- Data is frozen here; the site loads this file, no randomness at runtime.\n';
  writeFileSync(join(root, 'content/sql-seed.sql'), header + generateSeed() + '\n');
  console.log('gen-seed: content/sql-seed.sql written');
}
