import { describe, expect, it } from 'vitest';
import { getTrack } from '../src/lib/content';
import { place, type Levels } from '../src/lib/placement';
import { ablative } from '../src/lib/dates';

const track = getTrack('da-ae');
const assessment = track.assessment!;
const order = track.modules.map((m) => m.id);
const lv = (o: Levels = {}): Levels => ({ temel: 0, py: 0, sql: 0, excel: 0, model: 0, bi: 0, stat: 0, mds: 0, ...o });
const everything = () => true;
const nothing = () => false;

describe('placement (legacy calc() kuralı + K2)', () => {
  it('eksik cevapta sonuç yok', () => {
    const r = place(assessment, order, { sql: 2 });
    expect(r.complete).toBe(false);
    expect(r.answered).toBe(1);
    expect(r.total).toBe(8);
  });

  it('tümü 0 → Modül 0 / Hafta 1', () => {
    const r = place(assessment, order, lv(), everything);
    expect(r).toMatchObject({ complete: true, start: 0, startWeek: 1, declaredStart: 0, skippable: [], durationWeeks: 20 });
    expect(r.gaps).toHaveLength(8);
  });

  it('sql=2 (temel/py ≥ 2 ile) → Modül 2 / Hafta 5', () => {
    const r = place(assessment, order, lv({ temel: 2, py: 2, sql: 2 }), everything);
    expect(r).toMatchObject({ start: 2, startWeek: 5, skippable: [0, 1] });
  });

  it('sql=2 diğerleri 0 → legacy kuralında Modül 0 kalır (Modül 0 temel ve py ≥ 2 ister)', () => {
    const r = place(assessment, order, lv({ sql: 2 }), everything);
    expect(r).toMatchObject({ declaredStart: 0, start: 0, startWeek: 1 });
  });

  it('güçlü analist profili → Modül 8 / Hafta 13', () => {
    const strong = lv({ temel: 3, py: 3, sql: 3, excel: 3, model: 3, bi: 3, stat: 3, mds: 0 });
    const r = place(assessment, order, strong, everything);
    expect(r).toMatchObject({ declaredStart: 8, start: 8, startWeek: 13, durationWeeks: 8 });
    expect(r.skippable).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(r.gaps).toEqual(['dbt / warehouse / Airflow']);
  });

  it('sql=3 ama kanıt yok → atlanamaz', () => {
    const levels = lv({ temel: 2, py: 2, sql: 3 });
    const noEvidence = place(assessment, order, levels, nothing);
    expect(noEvidence.declaredStart).toBe(3);
    expect(noEvidence.blocked).toEqual([0, 1, 2]);
    expect(noEvidence).toMatchObject({ start: 0, startWeek: 1 });

    const onlyModule0 = place(assessment, order, levels, (m) => m === 0);
    expect(onlyModule0.blocked).toEqual([1, 2]);
    expect(onlyModule0).toMatchObject({ start: 1, startWeek: 3 });

    const all = place(assessment, order, levels, (m) => m <= 2);
    expect(all).toMatchObject({ blocked: [], start: 3, startWeek: 7 });
  });

  it('kuralı boş modül (8, 12) beyanla atlanamaz', () => {
    const max = lv({ temel: 3, py: 3, sql: 3, excel: 3, model: 3, bi: 3, stat: 3, mds: 3 });
    expect(place(assessment, order, max, everything).start).toBe(8);
  });
});

describe('placement: DE yolu', () => {
  const de = getTrack('de');
  const a = de.assessment!;
  const deOrder = de.modules.map((m) => m.id);
  const lvDe = (o: Levels = {}): Levels => ({
    py: 0,
    ops: 0,
    aws: 0,
    model: 0,
    spark: 0,
    orch: 0,
    dq: 0,
    stream: 0,
    design: 0,
    ...o,
  });

  it('9 beceri, 11 modülün hepsi için başlangıç haftası', () => {
    expect(a.skills).toHaveLength(9);
    expect(Object.keys(a.moduleStartWeek).map(Number)).toEqual(deOrder);
  });

  it('tümü 0 → Modül 0 / Hafta 1, program 16 hafta', () => {
    expect(place(a, deOrder, lvDe(), everything, 16)).toMatchObject({ start: 0, startWeek: 1, durationWeeks: 16 });
  });

  it('py=2, ops=2 → Modül 2 (AWS) / Hafta 4', () => {
    expect(place(a, deOrder, lvDe({ py: 2, ops: 2 }), everything, 16)).toMatchObject({
      start: 2,
      startWeek: 4,
      skippable: [0, 1],
    });
  });

  it('her şey ≥ 2 → Capstone (Modül 9) / Hafta 14; capstone ve sertifika beyanla atlanamaz', () => {
    const all = lvDe({ py: 3, ops: 2, aws: 2, model: 3, spark: 2, orch: 2, dq: 2, stream: 2, design: 3 });
    expect(place(a, deOrder, all, everything, 16)).toMatchObject({ start: 9, startWeek: 14, durationWeeks: 3 });
  });

  it('kanıt yoksa atlanamaz (K2)', () => {
    const r = place(a, deOrder, lvDe({ py: 3, ops: 3, aws: 2 }), (m) => m === 0, 16);
    expect(r).toMatchObject({ declaredStart: 3, blocked: [1, 2], start: 1, startWeek: 3 });
  });
});

describe('Türkçe ayrılma eki', () => {
  it('sayının okunuşuna göre', () => {
    expect(
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((n) => `${n}${ablative(n)}`),
    ).toEqual([
      "0'dan",
      "1'den",
      "2'den",
      "3'ten",
      "4'ten",
      "5'ten",
      "6'dan",
      "7'den",
      "8'den",
      "9'dan",
      "10'dan",
      "11'den",
      "12'den",
      "20'den",
      "30'dan",
      "40'tan",
      "50'den",
      "60'tan",
      "70'ten",
      "80'den",
      "90'dan",
      "100'den",
    ]);
  });
});
