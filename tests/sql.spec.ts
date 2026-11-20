import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Database } from 'sql.js';
import { generateSeed } from '../scripts/gen-seed.mjs';
import { getTrack } from '../src/lib/content';
import { compare, createDb, listTables, mismatchMessage, norm, runSQL, tableCounts, toCSV } from '../src/lib/sql';

const seed = readFileSync(new URL('../content/sql-seed.sql', import.meta.url), 'utf8');
const sqlTasks = getTrack('da-ae').sqlTasks;
let db: Database;

beforeAll(async () => {
  db = await createDb(seed);
});

describe('seed', () => {
  it('legacy seedDB() çıktısıyla birebir aynı', () => {
    const body = seed
      .split('\n')
      .filter((l) => !l.startsWith('--'))
      .join('\n')
      .trim();
    expect(body).toBe(generateSeed().trim());
  });

  it('tablo sayıları legacy ile aynı', () => {
    expect(tableCounts(db, listTables(db))).toEqual({
      depots: 8,
      customers: 7,
      containers: 24,
      shipments: 48,
      damage_reports: 36,
    });
  });
});

describe('görevler', () => {
  it('10 görev var', () => expect(sqlTasks).toHaveLength(10));

  it.each(sqlTasks.map((t) => [t.id, t] as const))('görev %s referans çözümü hatasız çalışır ve kendisiyle eşleşir', (_id, t) => {
    const res = runSQL(db, t.solution);
    expect(res.columns).toEqual(t.expectedColumns);
    expect(res.values.length).toBeGreaterThan(0);
    expect(compare(res, runSQL(db, t.solution))).toEqual({ kind: 'ok' });
  });

  it('görev 1: alternatif doğru sorgu (GROUP BY 1 ORDER BY 1) doğru sayılır', () => {
    const t = sqlTasks.find((x) => x.id === '1')!;
    const alt = runSQL(db, 'SELECT country, COUNT(*) AS depot_count FROM depots GROUP BY 1 ORDER BY 1');
    expect(compare(alt, runSQL(db, t.solution))).toEqual({ kind: 'ok' });
  });

  it('yanlış sorgu "eşleşmedi" + satır sayıları', () => {
    const t = sqlTasks.find((x) => x.id === '1')!;
    const wrong = runSQL(db, "SELECT country, COUNT(*) AS depot_count FROM depots WHERE country <> 'TR' GROUP BY country");
    const out = compare(wrong, runSQL(db, t.solution));
    expect(out.kind).toBe('mismatch');
    if (out.kind === 'mismatch') {
      expect(out.expectedRows).toBe(runSQL(db, t.solution).values.length);
      expect(out.actualRows).toBe(wrong.values.length);
    }
  });

  it('veri doğru ama sütun adı farklı → "columns"', () => {
    const t = sqlTasks.find((x) => x.id === '1')!;
    const alias = runSQL(db, 'SELECT country, COUNT(*) AS n FROM depots GROUP BY country');
    expect(compare(alias, runSQL(db, t.solution))).toEqual({ kind: 'columns' });
  });
});

describe('DE yolu SQL görevleri (taslak)', () => {
  const de = getTrack('de').sqlTasks;
  it('3 görev', () => expect(de.map((t) => t.id)).toEqual(['de1', 'de2', 'de3']));
  it.each(de.map((t) => [t.id, t] as const))('%s çalışır, sütunlar beklenenle aynı, sonuç boş değil', (_id, t) => {
    const res = runSQL(db, t.solution);
    expect(res.columns).toEqual(t.expectedColumns);
    expect(res.values.length).toBeGreaterThan(0);
  });
  it('de1 gerçekten boşluklu seriler içerir (konteyner sayısından fazla satır)', () => {
    const rows = runSQL(db, de[0].solution).values;
    expect(new Set(rows.map((r) => r[0])).size).toBeLessThan(rows.length);
  });
  it('de3: her konteynerin son kaydında valid_to NULL', () => {
    const rows = runSQL(db, de[2].solution).values;
    const last = new Map(rows.map((r) => [r[0], r[3]]));
    expect([...last.values()].every((v) => v === null)).toBe(true);
  });
});

describe('eşleşmedi mesajı', () => {
  const ref = () => runSQL(db, sqlTasks.find((x) => x.id === '1')!.solution);
  const msg = (sql: string) => {
    const out = compare(runSQL(db, sql), ref());
    if (out.kind !== 'mismatch') throw new Error('mismatch bekleniyordu: ' + out.kind);
    return mismatchMessage(out);
  };

  it('sütunlar farklıysa beklenen ve senin sütunlarını gösterir (satır sayısı aynı olsa bile)', () => {
    expect(msg('SELECT * FROM depots group by country;')).toBe(
      'Eşleşmedi. Sütunlar farklı — beklenen: country, depot_count · senin: depot_id, name, country, city. Beklenen: 6 satır, senin: 6 satır.',
    );
  });

  it('sütunlar doğruysa tutan satır sayısını söyler, değerleri göstermez', () => {
    expect(msg("SELECT country, COUNT(*) AS depot_count FROM depots WHERE country <> 'TR' GROUP BY country")).toBe(
      'Eşleşmedi. Sütunlar doğru; beklenen satırların 5/6 tanesi sonucunda var. Beklenen: 6 satır, senin: 5 satır. Grain, filtre ve NULL mantığını kontrol et.',
    );
    expect(msg('SELECT country, 1 AS depot_count FROM depots GROUP BY country')).toContain('5/6 tanesi');
  });

  it('tekrar eden satırlar bir kez sayılır', () => {
    const out = compare({ columns: ['a'], values: [[1], [1], [1]] }, { columns: ['a'], values: [[1], [2]] });
    expect(out).toMatchObject({ kind: 'mismatch', columnsMatch: true, matchingRows: 1 });
  });
});

describe('norm() (legacy davranışı)', () => {
  it('sütun adları küçük harfe çevrilir', () => {
    expect(compare({ columns: ['COUNTRY'], values: [['TR']] }, { columns: ['country'], values: [['TR']] })).toEqual({
      kind: 'ok',
    });
  });
  it('satır sırası önemsiz, sütun sırası önemli', () => {
    const ref = {
      columns: ['a', 'b'],
      values: [
        [1, 'x'],
        [2, 'y'],
      ],
    };
    expect(
      compare(
        {
          columns: ['a', 'b'],
          values: [
            [2, 'y'],
            [1, 'x'],
          ],
        },
        ref,
      ).kind,
    ).toBe('ok');
    expect(
      compare(
        {
          columns: ['b', 'a'],
          values: [
            ['x', 1],
            ['y', 2],
          ],
        },
        ref,
      ).kind,
    ).toBe('mismatch');
  });
  it('sayılar 2 ondalığa yuvarlanır', () => {
    expect(norm({ columns: ['v'], values: [[0.6666666]] }).r).toEqual([[0.67]]);
    expect(compare({ columns: ['v'], values: [[0.6666]] }, { columns: ['v'], values: [[0.67]] }).kind).toBe('ok');
    expect(compare({ columns: ['v'], values: [[0.66]] }, { columns: ['v'], values: [[0.67]] }).kind).toBe('mismatch');
  });
});

describe('CSV', () => {
  it('başlık + satırlar; virgül/tırnak içeren hücreler tırnaklanır, NULL boş', () => {
    expect(
      toCSV({
        columns: ['a', 'b'],
        values: [
          ['x,y', null],
          ['say "hi"', 2],
        ],
      }),
    ).toBe('a,b\n"x,y",\n"say ""hi""",2');
  });
  it('damage_reports tüm satırları içerir', () => {
    expect(toCSV(runSQL(db, 'SELECT * FROM damage_reports')).split('\n')).toHaveLength(37);
  });
});
