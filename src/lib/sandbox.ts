// Lazily loads sql.js (wasm served from this site, no CDN) and the frozen seed data. Shared by Lab pages.
import type { Database } from 'sql.js';

let dbPromise: Promise<Database> | null = null;

export function getSandboxDb(): Promise<Database> {
  dbPromise ??= (async () => {
    const [{ createDb }, wasm, seed] = await Promise.all([
      import('./sql'),
      import('sql.js/dist/sql-wasm.wasm?url'),
      import('../../content/sql-seed.sql?raw'),
    ]);
    return createDb(seed.default, () => wasm.default);
  })();
  dbPromise.catch(() => (dbPromise = null));
  return dbPromise;
}
