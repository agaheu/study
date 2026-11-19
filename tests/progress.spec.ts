import { readFileSync } from 'node:fs';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { modules, quiz, sqlTasks } from '../src/lib/content';
import { evidenceStatus, moduleStatus } from '../src/lib/evidence';
import { emptyProgress, exportFileName, mergeProgress, migrate, type ProgressData } from '../src/lib/progress-format';
import { useProgress } from '../src/stores/progress';

const T1 = '2026-11-18T10:00:00+03:00';
const T2 = '2026-11-19T10:00:00+03:00';

function sample(updatedAt: string): ProgressData {
  return { ...emptyProgress(), updatedAt };
}

describe('progress format', () => {
  it('export → import round-trip', () => {
    setActivePinia(createPinia());
    const p = useProgress();
    p.setLevel('sql', 2);
    p.recordSqlCheck('1', false);
    p.recordSqlCheck('1', true);
    p.answerQuiz('q01', 1);
    p.toggleProgram('3-1', true);
    p.setMock('m01', 'adım 3 eksik');
    p.setDiagAnswer(0, 1, 'csv ve json düz metin');
    p.addWeeklyNote(1, 'ilk hafta');
    const { filename, json } = p.exportData(new Date(2026, 10, 19, 11, 0, 0));
    expect(filename).toBe('2026-11-19.json');

    setActivePinia(createPinia());
    const q = useProgress();
    q.importData(JSON.parse(json));
    const strip = (s: string) => ({ ...JSON.parse(s), exportedAt: undefined });
    expect(strip(q.snapshot())).toEqual(strip(json));
    expect(q.data.sqlTasks['1']).toMatchObject({ attempts: 2 });
    expect(q.data.sqlTasks['1'].passedAt).toBeTruthy();
    expect(q.meta.lastExportAt).toBeTruthy();
  });

  it('çakışmada daha yeni updatedAt kazanır; tek tarafta olan anahtarlar korunur', () => {
    const old = sample(T1);
    old.program = { '1-0': true, '1-1': true };
    old.quiz = { q01: { answer: 0, correct: false, at: T1 } };
    old.assessment = { sql: 1 };
    const fresh = sample(T2);
    fresh.program = { '1-1': false, '2-0': true };
    fresh.quiz = { q01: { answer: 1, correct: true, at: T2 } };
    fresh.assessment = { sql: 3 };
    for (const merged of [mergeProgress(old, fresh), mergeProgress(fresh, old)]) {
      expect(merged.program).toEqual({ '1-0': true, '1-1': false, '2-0': true });
      expect(merged.quiz.q01.correct).toBe(true);
      expect(merged.assessment).toEqual({ sql: 3 });
      expect(merged.updatedAt).toBe(T2);
    }
  });

  it('geçilmiş SQL görevi birleştirmede kaybolmaz', () => {
    const old = sample(T1);
    old.sqlTasks = { '3': { passedAt: T1, attempts: 4 } };
    const fresh = sample(T2);
    fresh.sqlTasks = { '3': { passedAt: null, attempts: 1 } };
    expect(mergeProgress(old, fresh).sqlTasks['3']).toEqual({ passedAt: T1, attempts: 4 });
  });

  it('haftalık notlar birleşir, tekrarlar atılır', () => {
    const a = sample(T1);
    a.weeklyNotes = [{ week: 1, date: '2026-11-18', note: 'x' }];
    const b = sample(T2);
    b.weeklyNotes = [
      { week: 1, date: '2026-11-18', note: 'x' },
      { week: 2, date: '2026-11-25', note: 'y' },
    ];
    expect(mergeProgress(a, b).weeklyNotes).toHaveLength(2);
  });

  it('eski sürüm uyumu: version alanı olmayan, eksik bölümlü dosya içe aktarılır', () => {
    const p = migrate({
      exportedAt: T1,
      program: { '1-0': true },
      sqlTasks: { '1': { passedAt: T1 } },
      modules: { '0': { status: 'self-done' } },
    });
    expect(p.version).toBe(1);
    expect(p.updatedAt).toBe(T1);
    expect(p.program).toEqual({ '1-0': true });
    expect(p.sqlTasks['1']).toEqual({ passedAt: T1, attempts: 0 });
    expect(p.modules['0']).toEqual({ status: 'self-done', practiceDone: [], manualApproval: null });
    expect(p.quiz).toEqual({});
    expect(p.weeklyNotes).toEqual([]);
  });

  it('daha yeni sürüm ve geçersiz girdi reddedilir', () => {
    expect(() => migrate({ version: 2 })).toThrow(/daha yeni/);
    expect(() => migrate([1, 2])).toThrow();
    expect(() => migrate('x')).toThrow();
  });

  it('repodaki örnek dosya geçerli', () => {
    const raw = JSON.parse(readFileSync(new URL('../progress/2026-11-19.json', import.meta.url), 'utf8'));
    const p = migrate(raw);
    expect(p.version).toBe(1);
    expect(Object.keys(raw)).toEqual(Object.keys(JSON.parse(useProgressSnapshot())));
  });

  it('dosya adı YYYY-MM-DD.json', () => {
    expect(exportFileName(new Date(2026, 0, 5))).toBe('2026-01-05.json');
  });
});

function useProgressSnapshot() {
  setActivePinia(createPinia());
  return useProgress().snapshot();
}

describe('store: ilerleme, kanıt, bağlam satırı', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('genel ilerleme formülü legacy ile aynı (0.5 program + 0.25 modül + 0.15 sql + 0.10 quiz)', () => {
    const p = useProgress();
    for (let i = 0; i < 4; i++) p.toggleProgram(`1-${i}`, true);
    p.setModuleStatus(0, 'self-done');
    p.recordSqlCheck('1', true);
    p.answerQuiz('q01', quiz[0].answerIndex);
    const expected = Math.round(100 * (0.5 * (4 / 80) + 0.25 * (1 / 13) + 0.15 * (1 / 10) + 0.1 * (1 / 21)));
    expect(p.stats.pct).toBe(expected);
    expect(p.stats).toMatchObject({ programDone: 4, programTotal: 80, modulesDone: 1, sqlPassed: 1, quizCorrect: 1 });
  });

  it('Modül 1 yalnızca görev 1-5 geçince "evidenced" olur', () => {
    const p = useProgress();
    const m1 = modules.find((m) => m.id === 1)!;
    p.setModuleStatus(1, 'self-done');
    expect(moduleStatus(m1, p.data)).toBe('self-done');
    for (const id of ['1', '2', '3', '4']) p.recordSqlCheck(id, true);
    expect(evidenceStatus(m1, p.data)).toMatchObject({ ok: false, passed: ['1', '2', '3', '4'] });
    p.recordSqlCheck('5', true);
    expect(moduleStatus(m1, p.data)).toBe('evidenced');
    expect(sqlTasks.filter((t) => t.moduleId === 1).map((t) => t.id)).toEqual(m1.evidence.ref);
  });

  it('manuel modül onay kaydıyla "evidenced" olur ve yerleştirmede atlanabilir', () => {
    const p = useProgress();
    for (const [k, v] of Object.entries({ temel: 2, py: 2, sql: 3, excel: 0, model: 0, bi: 0, stat: 0, mds: 0 }))
      p.setLevel(k, v);
    expect(p.placement).toMatchObject({ declaredStart: 3, start: 0 });
    p.setManualApproval(0, { date: '2026-11-19', note: 'Modül 0 kriteri karşılandı.' });
    expect(p.placement.start).toBe(1);
    for (const id of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']) p.recordSqlCheck(id, true);
    expect(p.placement).toMatchObject({ start: 3, startWeek: 7 });
    expect(p.data.assessment).toMatchObject({ startModule: 3, startWeek: 7 });
  });

  it('bağlam satırı formatı', () => {
    const p = useProgress();
    expect(p.contextLine(3)).toBe('[VKM] Modül 3 · Hafta 1 · İlerleme %0 · Son export: yok');
    p.exportData(new Date(2026, 10, 19, 9, 0, 0));
    expect(p.contextLine()).toBe('[VKM] Modül 0 · Hafta 1 · İlerleme %0 · Son export: 2026-11-19');
  });
});
