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

export type CheckOutcome = { kind: 'ok' } | { kind: 'columns' } | { kind: 'mismatch'; expectedRows: number; actualRows: number };

export function compare(mine: Result, ref: Result): CheckOutcome {
  const a = norm(mine);
  const b = norm(ref);
  const okCols = JSON.stringify(a.c) === JSON.stringify(b.c);
  const okRows = JSON.stringify(a.r) === JSON.stringify(b.r);
  if (okCols && okRows) return { kind: 'ok' };
  if (okRows) return { kind: 'columns' };
  return { kind: 'mismatch', expectedRows: ref.values.length, actualRows: mine.values.length };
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
