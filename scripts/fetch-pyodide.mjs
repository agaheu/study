// Copies the Pyodide runtime from node_modules/pyodide into public/pyodide/ and downloads the
// package wheels the Python lab needs, verified against the sha256 in pyodide-lock.json.
// The site then serves everything itself (no CDN at runtime). Downloads are cached in .cache/pyodide.
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkgDir = join(root, 'node_modules', 'pyodide');
const outDir = join(root, 'public', 'pyodide');
const cacheDir = join(root, '.cache', 'pyodide');
/** Top-level packages the lab can load; dependencies are resolved from the lock file. */
export const PACKAGES = ['pandas', 'statsmodels'];
const CORE = ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json'];

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

export function closure(lock, names) {
  const out = [];
  const stack = [...names];
  while (stack.length) {
    const n = stack.pop();
    if (out.includes(n)) continue;
    if (!lock.packages[n]) throw new Error(`pyodide-lock.json içinde paket yok: ${n}`);
    out.push(n);
    stack.push(...(lock.packages[n].depends ?? []));
  }
  return out.sort();
}

async function main() {
  const version = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8')).version;
  const lock = JSON.parse(readFileSync(join(pkgDir, 'pyodide-lock.json'), 'utf8'));
  const base = `https://cdn.jsdelivr.net/pyodide/v${version}/full/`;
  mkdirSync(outDir, { recursive: true });
  mkdirSync(cacheDir, { recursive: true });
  for (const f of CORE) copyFileSync(join(pkgDir, f), join(outDir, f));

  let downloaded = 0;
  for (const name of closure(lock, PACKAGES)) {
    const { file_name: file, sha256: want } = lock.packages[name];
    const cached = join(cacheDir, file);
    let data = existsSync(cached) ? readFileSync(cached) : null;
    if (!data || sha256(data) !== want) {
      const res = await fetch(base + file);
      if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
      data = Buffer.from(await res.arrayBuffer());
      if (sha256(data) !== want) throw new Error(`${file}: sha256 uyuşmuyor`);
      writeFileSync(cached, data);
      downloaded++;
    }
    writeFileSync(join(outDir, file), data);
  }
  console.log(`fetch-pyodide: v${version}, ${closure(lock, PACKAGES).length} paket (${downloaded} indirildi) → public/pyodide/`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error('fetch-pyodide:', e.message);
    process.exit(1);
  });
}
