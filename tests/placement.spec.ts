import { describe, expect, it } from 'vitest';
import { getTrack } from '../src/lib/content';
import { place, type Levels } from '../src/lib/placement';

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
