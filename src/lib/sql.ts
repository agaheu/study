// sql.js helpers for the SQL sandbox. Comparison logic is ported 1:1 from legacy norm()/check.
import initSqlJs from 'sql.js';
import type { Database, SqlValue } from 'sql.js';

export interface Result {
  columns: string[];
  values: SqlValue[][];
}

export async function createDb(seedSql: string, locateFile?: (file: string) => string): Promise<Database> {
  const SQL = await initSqlJs(locateFile ? { locateFile } : undefined);
  const db = new SQL.Database();
  db.run(seedSql);
  return db;
}

/** Runs one or more statements and returns the last result set (legacy runSQL). */
export function runSQL(db: Database, sql: string): Result {
  const res = db.exec(sql);
  return res.length ? res[res.length - 1] : { columns: [], values: [] };
}

/** Lower-cased column names + rows with numbers rounded to 2 decimals, rows sorted (order independent). */
export function norm(res: Result): { c: string[]; r: SqlValue[][] } {
  const rows = res.values.map((r) => r.map((v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)));
  rows.sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1));
  return { c: res.columns.map((c) => c.toLowerCase()), r: rows };
}

export type CheckOutcome =
  | { kind: 'ok' }
  | { kind: 'columns' }
  | {
      kind: 'mismatch';
      expectedRows: number;
      actualRows: number;
      /** Lower-cased column lists; equal when only the data differs. */
      expectedColumns: string[];
      actualColumns: string[];
      columnsMatch: boolean;
      /** Rows of the reference result also found in yours (multiset, order-independent). Only meaningful when columnsMatch. */
      matchingRows: number;
    };

function countMatchingRows(mine: SqlValue[][], ref: SqlValue[][]): number {
  const pool = new Map<string, number>();
  for (const r of mine) pool.set(JSON.stringify(r), (pool.get(JSON.stringify(r)) ?? 0) + 1);
  let n = 0;
  for (const r of ref) {
    const k = JSON.stringify(r);
    const left = pool.get(k) ?? 0;
    if (left > 0) {
      pool.set(k, left - 1);
      n++;
    }
  }
  return n;
}

export function compare(mine: Result, ref: Result): CheckOutcome {
  const a = norm(mine);
  const b = norm(ref);
  const okCols = JSON.stringify(a.c) === JSON.stringify(b.c);
  const okRows = JSON.stringify(a.r) === JSON.stringify(b.r);
  if (okCols && okRows) return { kind: 'ok' };
  if (okRows) return { kind: 'columns' };
  return {
    kind: 'mismatch',
    expectedRows: ref.values.length,
    actualRows: mine.values.length,
    expectedColumns: b.c,
    actualColumns: a.c,
    columnsMatch: okCols,
    matchingRows: okCols ? countMatchingRows(a.r, b.r) : 0,
  };
}

/** User-facing text for a failed check. Never reveals expected values, only shape. */
export function mismatchMessage(out: Extract<CheckOutcome, { kind: 'mismatch' }>): string {
  const rows = `Beklenen: ${out.expectedRows} satır, senin: ${out.actualRows} satır.`;
  if (!out.columnsMatch) {
    return (
      `Eşleşmedi. Sütunlar farklı — beklenen: ${out.expectedColumns.join(', ') || '(yok)'} · senin: ` +
      `${out.actualColumns.join(', ') || '(yok)'}. ${rows}`
    );
  }
  return (
    `Eşleşmedi. Sütunlar doğru; beklenen satırların ${out.matchingRows}/${out.expectedRows} tanesi sonucunda var. ${rows} ` +
    'Grain, filtre ve NULL mantığını kontrol et.'
  );
}

export function tableCounts(db: Database, tables: string[]): Record<string, number> {
  return Object.fromEntries(tables.map((t) => [t, Number(runSQL(db, `SELECT COUNT(*) FROM ${t}`).values[0][0])]));
}

export function listTables(db: Database): string[] {
  return runSQL(db, "SELECT name FROM sqlite_master WHERE type='table' ORDER BY rowid").values.map((r) => String(r[0]));
}

const csvCell = (v: SqlValue) => {
  if (v === null) return '';
  const s = String(v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};

export function toCSV(res: Result): string {
  return [res.columns.join(','), ...res.values.map((r) => r.map(csvCell).join(','))].join('\n');
}
