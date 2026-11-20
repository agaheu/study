import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { auditFlags } from '../src/lib/audit';
import { getTrack } from '../src/lib/content';
import { isoWeekKey } from '../src/lib/dates';
import { evidenceStatus, moduleStatus } from '../src/lib/evidence';
import { emptyTrackProgress, mergeProgress, migrate, emptyProgress } from '../src/lib/progress-format';
import { pickReview, reviewPool } from '../src/lib/spaced';
import { useProgress } from '../src/stores/progress';

const da = getTrack('da-ae');
const day = (d: number) => new Date(2026, 10, d, 10, 0, 0); // November 2026
const iso = (d: Date) => d.toISOString();

beforeEach(() => setActivePinia(createPinia()));

describe('ISO hafta anahtarı', () => {
  it('yıl sınırları dahil', () => {
    expect(isoWeekKey(new Date(2026, 10, 19))).toBe('2026-W47');
    expect(isoWeekKey(new Date(2026, 10, 23))).toBe('2026-W48'); // Monday
    expect(isoWeekKey(new Date(2026, 10, 22))).toBe('2026-W47'); // Sunday
    expect(isoWeekKey(new Date(2026, 0, 1))).toBe('2026-W01');
    expect(isoWeekKey(new Date(2027, 0, 1))).toBe('2026-W53');
    expect(isoWeekKey(new Date(2024, 11, 30))).toBe('2025-W01');
  });
});

describe('tekrar havuzu ve seçim', () => {
  it('yalnızca 7+ gün önce doğrulanmış, askıda olmayan kanıtlı görevler', () => {
    const t = emptyTrackProgress();
    t.sqlTasks = {
      '1': { attempts: 1, passedAt: iso(day(1)), evidenceAt: iso(day(1)), solutionViewedAt: null },
      '2': { attempts: 1, passedAt: iso(day(15)), evidenceAt: iso(day(15)), solutionViewedAt: null },
      '3': {
        attempts: 1,
        passedAt: iso(day(1)),
        evidenceAt: iso(day(1)),
        solutionViewedAt: null,
        suspended: true,
        reviewFails: 2,
      },
      '4': { attempts: 1, passedAt: iso(day(1)), evidenceAt: null, solutionViewedAt: iso(day(1)) },
    };
    t.python = { py01: { attempts: 1, passedAt: iso(day(3)), evidenceAt: iso(day(3)), solutionViewedAt: null } };
    expect(reviewPool(da, t, day(19)).map((c) => c.id)).toEqual(['1', 'py01']);
    expect(pickReview(da, t, day(19))?.id).toBe('1');
    t.python.py01.reviewFails = 1;
    expect(pickReview(da, t, day(19))?.id).toBe('py01');
    t.sqlTasks['1'].lastReviewAt = iso(day(18));
    expect(reviewPool(da, t, day(19)).map((c) => c.id)).toEqual(['py01']);
  });
});

describe('haftalık tekrar akışı', () => {
  it('pes etme ve kaçırma başarısız; üst üste 2 → askı, modül "Tekrar gerekli"; lab\'da yeniden çözünce askı kalkar', () => {
    const p = useProgress();
    for (const id of ['1', '2', '3', '4', '5']) p.recordSqlCheck(id, true, { now: day(1) });
    expect(moduleStatus(da.modules[1], p.tp)).toBe('evidenced');

    p.ensureWeeklyReview(day(9)); // 2026-W46
    const w46 = p.tp.reviews['2026-W46'];
    expect(w46).toMatchObject({ kind: 'sqlTasks', id: '1', status: 'pending', attempts: 0 });

    p.giveUpReview(day(10));
    expect(p.tp.reviews['2026-W46']).toMatchObject({ status: 'failed', gaveUp: true });
    expect(p.tp.sqlTasks['1'].reviewFails).toBe(1);

    p.ensureWeeklyReview(day(17)); // W47: the failed task comes first
    expect(p.tp.reviews['2026-W47']).toMatchObject({ id: '1', status: 'pending' });

    p.ensureWeeklyReview(day(24)); // W48 opens: W47 was not done → missed → 2nd failure
    expect(p.tp.reviews['2026-W47'].status).toBe('missed');
    expect(p.tp.sqlTasks['1']).toMatchObject({ reviewFails: 2, suspended: true });
    expect(moduleStatus(da.modules[1], p.tp)).toBe('review-needed');
    expect(evidenceStatus(da.modules[1], p.tp).parts[0].passed).toEqual(['2', '3', '4', '5']);
    expect(p.tp.reviews['2026-W48'].id).not.toBe('1'); // suspended tasks are not reviewed

    expect(p.recordSqlCheck('1', true, { now: day(25) })).toBe(true);
    expect(p.tp.sqlTasks['1'].suspended).toBeUndefined();
    expect(p.tp.sqlTasks['1'].reviewFails).toBeUndefined();
    expect(moduleStatus(da.modules[1], p.tp)).toBe('evidenced');
  });

  it('askıdaki görev çözüm görülerek geçilirse askı kalkmaz', () => {
    const p = useProgress();
    p.recordSqlCheck('1', true, { now: day(1) });
    p.tp.sqlTasks['1'].suspended = true;
    p.tp.sqlTasks['1'].reviewFails = 2;
    p.markSolutionViewed('1', day(20));
    p.recordSqlCheck('1', true, { now: day(20) });
    expect(p.tp.sqlTasks['1'].suspended).toBe(true);
  });

  it('başarılı tekrar kanıtı tazeler; bir sonraki tekrar 7 gün sonra', () => {
    const p = useProgress();
    p.recordSqlCheck('6', true, { now: day(1) });
    p.ensureWeeklyReview(day(9));
    p.recordReviewCheck(false, { now: day(9) });
    p.recordReviewCheck(true, { now: day(10), pasted: true });
    expect(p.tp.reviews['2026-W46']).toMatchObject({ status: 'passed', attempts: 2, pasted: true });
    expect(p.tp.sqlTasks['6'].lastReviewAt).toBeTruthy();
    expect(reviewPool(da, p.tp, day(16))).toEqual([]);
    expect(reviewPool(da, p.tp, day(17)).map((c) => c.id)).toEqual(['6']);
    expect(auditFlags(da, p.tp).map((f) => f.code)).toContain('review-pasted');
  });

  it('havuz boşsa tekrar atanmaz; aynı hafta ikinci kez atanmaz', () => {
    const p = useProgress();
    p.ensureWeeklyReview(day(19));
    expect(p.tp.reviews).toEqual({});
    p.recordSqlCheck('1', true, { now: day(1) });
    p.ensureWeeklyReview(day(19));
    p.ensureWeeklyReview(day(20));
    expect(Object.keys(p.tp.reviews)).toEqual(['2026-W47']);
  });
});

describe('dosya formatı', () => {
  it('tekrar alanları export/import ve birleştirmede korunur', () => {
    const a = { ...emptyProgress(), updatedAt: '2026-11-18T10:00:00Z', tracks: { 'da-ae': emptyTrackProgress() } };
    a.tracks['da-ae'].sqlTasks = {
      '1': {
        attempts: 3,
        passedAt: 'x',
        evidenceAt: '2026-11-01T10:00:00Z',
        solutionViewedAt: null,
        reviewFails: 2,
        suspended: true,
        lastReviewAt: '2026-11-10T10:00:00Z',
      },
    };
    a.tracks['da-ae'].reviews = {
      '2026-W47': { kind: 'sqlTasks', id: '1', assignedAt: 'x', status: 'missed', attempts: 0, doneAt: 'y' },
    };
    const b = { ...emptyProgress(), updatedAt: '2026-11-19T10:00:00Z', tracks: { 'da-ae': emptyTrackProgress() } };
    b.tracks['da-ae'].sqlTasks = {
      '1': { attempts: 1, passedAt: 'x', evidenceAt: '2026-11-01T10:00:00Z', solutionViewedAt: null },
    };
    const m = mergeProgress(a, b).tracks['da-ae'];
    expect(m.sqlTasks['1']).toMatchObject({ reviewFails: 2, suspended: true, lastReviewAt: '2026-11-10T10:00:00Z' });
    expect(m.reviews['2026-W47'].status).toBe('missed');
    const round = migrate(JSON.parse(JSON.stringify(a)));
    expect(round.tracks['da-ae'].sqlTasks['1']).toMatchObject({ suspended: true, reviewFails: 2 });
    expect(migrate({ version: 2, tracks: { 'da-ae': {} } }).tracks['da-ae'].reviews).toEqual({});
  });
});
