import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadPyodide, type PyodideAPI } from 'pyodide';
import { beforeAll, describe, expect, it } from 'vitest';
import { getTrack } from '../src/lib/content';
import { checkExercise, checkSpec, prepare, runUser } from '../src/lib/python-check';
import { createDb, runSQL, toCSV } from '../src/lib/sql';

// Needs public/pyodide (scripts/fetch-pyodide.mjs runs before `npm test`).
const exercises = getTrack('da-ae').pythonExercises;
const byId = (id: string) => exercises.find((e) => e.id === id)!;
let py: PyodideAPI;

beforeAll(async () => {
  const db = await createDb(readFileSync(new URL('../content/sql-seed.sql', import.meta.url), 'utf8'));
  const csv = (t: string) => toCSV(runSQL(db, `SELECT * FROM ${t}`));
  py = await loadPyodide({ indexURL: fileURLToPath(new URL('../public/pyodide/', import.meta.url)) });
  await py.loadPackage(['pandas']);
  await prepare(py, { 'damage_reports.csv': csv('damage_reports'), 'shipments.csv': csv('shipments') });
}, 120_000);

const check = (id: string, code: string) => checkExercise(py, code, checkSpec(byId(id), exercises)!);

const deEx = getTrack('de').pythonExercises;
const checkDe = (id: string, code: string) =>
  checkExercise(
    py,
    code,
    checkSpec(
      deEx.find((e) => e.id === id)!,
      deEx,
    )!,
  );

describe('DE yolu Python alıştırmaları (taslak)', () => {
  it.each(deEx.map((e) => [e.id] as const))('%s referans çözümü kendi kontrolünü geçer', async (id) => {
    const r = await checkDe(id, deEx.find((e) => e.id === id)!.solution);
    expect(r).toMatchObject({ ok: true, problems: [], error: null });
  });

  it('sözlük karşılaştırması: anahtar tipi ve değerler; liste karşılaştırması sırasız', async () => {
    const strKeys = await checkDe(
      'de-py01',
      'import csv\ntotals = {}\nfor r in csv.DictReader(open("shipments.csv")):\n    if r["status"] != "cancelled":\n        totals[r["origin_depot_id"]] = totals.get(r["origin_depot_id"], 0) + float(r["freight_usd"])',
    );
    expect(strKeys.problems[0]).toMatch(/^`totals` eşleşmedi: beklenen 8 anahtar, senin 8; 0 tanesi tutuyor\.$/);
    const notDict = await checkDe('de-py01', 'totals = [1, 2]');
    expect(notDict.problems[0]).toBe('`totals` bir sözlük olmalı, list bulundu.');
    const appendTwice = await checkDe(
      'de-py02',
      'import csv\nrows = list(csv.DictReader(open("shipments.csv")))\nstate = rows + rows\nn_rows = len(state)\ntotal_freight = sum(float(r["freight_usd"]) for r in state)',
    );
    expect(appendTwice.ok).toBe(false);
    expect(appendTwice.problems.join(' ')).toContain('`n_rows` = 96 beklenen değerle eşleşmedi');
  });
});

describe('Python alıştırmaları: otomatik kontrol', () => {
  it('9 alıştırmanın hepsinde kontrol tanımlı', () => {
    expect(exercises.map((e) => e.id)).toEqual(['py01', 'py02', 'py03', 'py04', 'py05', 'py06', 'py07', 'py08', 'py09']);
    expect(exercises.every((e) => e.check)).toBe(true);
  });

  it.each(exercises.map((e) => [e.id] as const))('%s referans çözümü kendi kontrolünü geçer', async (id) => {
    const r = await check(id, byId(id).solution);
    expect(r).toMatchObject({ ok: true, problems: [], error: null });
  });

  it('py06: statsmodels sonucu, berabere depoların her seçimi için kabul edilir (formül referansı statsmodels ile aynı)', async () => {
    const r = await check('py06', byId('py06').solution);
    expect(r.ok).toBe(true);
    expect(r.stdout).toMatch(/z=.*p=/);
  });

  it('alternatif doğru çözümler kabul edilir', async () => {
    const alt3 = `last = df.loc[df.sort_values(["report_date", "report_id"]).groupby("container_id").tail(1).index, ["container_id", "report_date", "component", "estimate_usd"]]`;
    expect((await check('py03', alt3)).ok).toBe(true);
    const alt2 = `out = df.groupby("depot_id").agg(approval_rate=("approved", "mean"), reports=("report_id", "size"))`;
    expect((await check('py02', alt2)).ok).toBe(true);
    const alt6 = [
      'import math',
      'g = df.groupby("depot_id")["approved"].agg(["sum", "count", "mean"]).sort_values("mean")',
      'lo, hi = g.iloc[0], g.iloc[-1]',
      'pp = (lo["sum"] + hi["sum"]) / (lo["count"] + hi["count"])',
      'stat = (lo["mean"] - hi["mean"]) / math.sqrt(pp * (1 - pp) * (1 / lo["count"] + 1 / hi["count"]))',
      'p = math.erfc(abs(stat) / math.sqrt(2))',
    ].join('\n');
    expect((await check('py06', alt6)).ok).toBe(true);
    expect(
      (
        await check(
          'py07',
          'import numpy as np\nimport pandas as pd\nx = pd.read_csv("damage_reports.csv")["estimate_usd"]\nmean_est, median_est, skew_est = x.mean(), np.median(x), x.skew()',
        )
      ).ok,
    ).toBe(true);
  });

  it('yanlış çözümler anlaşılır mesaj verir, beklenen değeri göstermez', async () => {
    const noBool = await check(
      'py01',
      'import pandas as pd\ndf = pd.read_csv("damage_reports.csv", parse_dates=["report_date"])',
    );
    expect(noBool.ok).toBe(false);
    expect(noBool.problems.join('\n')).toContain("`df['approved']` tipi bool olmalı");

    const missing = await check('py02', 'res = 1');
    expect(missing.problems).toEqual(['`out` bulunamadı: sonucu `out` adlı değişkene ata.']);

    const wrongCols = await check('py02', 'out = df.groupby("depot_id").agg(n=("report_id", "count"))');
    expect(wrongCols.problems[0]).toBe(
      '`out` sütunları farklı — beklenen: depot_id, reports, approval_rate · senin: depot_id, n',
    );

    const wrongRows = await check(
      'py02',
      'out = df[df.approved].groupby("depot_id").agg(reports=("report_id","count"), approval_rate=("approved","mean"))',
    );
    expect(wrongRows.problems[0]).toMatch(/^`out` değerleri eşleşmedi: beklenen 8 satır, senin 8 satır; \d satır tutuyor\.$/);

    const wrongNum = await check('py09', 'n_per_group = 100');
    expect(wrongNum.problems[0]).toBe('`n_per_group` = 100 beklenen değerle eşleşmedi (tolerans ±2).');
    expect(wrongNum.problems[0]).not.toContain('1251');
  });

  it('kullanıcı hatası ve çıktısı döner; hazırlık çıktısı karışmaz', async () => {
    const r = await runUser(py, 'print("merhaba")\nx = 1 / 0', checkSpec(byId('py02'), exercises)!.setups);
    expect(r.stdout).toBe('merhaba\n');
    expect(r.error).toContain('ZeroDivisionError');
    const syntax = await check('py02', 'out = (');
    expect(syntax.error).toContain('SyntaxError');
  });

  it('py09 beklenen değer formülle tutarlı (1251)', async () => {
    const r = await runUser(py, byId('py09').solution, []);
    expect(r.stdout.trim()).toBe('grup başına n = 1251');
  });
});
