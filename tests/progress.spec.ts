import { readFileSync } from 'node:fs';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { auditFlags } from '../src/lib/audit';
import { getTrack, tracks } from '../src/lib/content';
import { evidencedPercent, evidenceStatus, moduleStatus, parseHours } from '../src/lib/evidence';
import {
  emptyProgress,
  emptyTrackProgress,
  exportFileName,
  mergeProgress,
  migrate,
  passCountsAsEvidence,
  type ProgressData,
} from '../src/lib/progress-format';
import { buildReviewText } from '../src/lib/review';
import { useProgress } from '../src/stores/progress';

const da = getTrack('da-ae');
const T1 = '2026-11-18T10:00:00+03:00';
const T2 = '2026-11-19T10:00:00+03:00';
const H = 60 * 60 * 1000;

function sample(updatedAt: string): ProgressData {
  return { ...emptyProgress(), updatedAt, tracks: { 'da-ae': emptyTrackProgress() } };
}
const LINK = 'https://github.com/agaheu/portfolyo/blob/main/README.md';

beforeEach(() => setActivePinia(createPinia()));

describe('progress format v2', () => {
  it('export → import round-trip', () => {
    const p = useProgress();
    p.setLevel('sql', 2);
    p.recordSqlCheck('1', false);
    p.recordSqlCheck('1', true);
    p.markSolutionViewed('2');
    p.recordSqlCheck('2', true);
    p.answerQuiz('q01', 1);
    p.toggleProgram('3-1', true);
    p.setMock('m01', 'adım 3 eksik');
    p.setDiagAnswer(0, 1, 'csv ve json düz metin');
    p.setManualApproval(3, { date: '2026-11-19', note: 'onaylandı', link: LINK });
    p.addWeeklyNote(1, 'ilk hafta');
    const { filename, json } = p.exportData(new Date(2026, 10, 19, 11, 0, 0));
    expect(filename).toBe('2026-11-19.json');
    expect(Object.keys(JSON.parse(json))).toEqual(['version', 'exportedAt', 'updatedAt', 'activeTrack', 'tracks', 'weeklyNotes']);

    setActivePinia(createPinia());
    const q = useProgress();
    q.importData(JSON.parse(json));
    const strip = (s: string) => ({ ...JSON.parse(s), exportedAt: undefined });
    expect(strip(q.snapshot())).toEqual(strip(json));
    expect(q.tp.sqlTasks['1']).toMatchObject({ attempts: 2 });
    expect(q.tp.sqlTasks['1'].evidenceAt).toBeTruthy();
    expect(q.tp.sqlTasks['2'].evidenceAt).toBeNull();
    expect(q.meta.lastExportAt).toBeTruthy();
  });

  it('çakışmada daha yeni updatedAt kazanır; tek tarafta olan anahtarlar ve yollar korunur', () => {
    const old = sample(T1);
    old.tracks['da-ae'].program = { '1-0': true, '1-1': true };
    old.tracks['da-ae'].quiz = { q01: { answer: 0, correct: false, at: T1 } };
    old.tracks['da-ae'].assessment = { sql: 1 };
    old.tracks.de = { ...emptyTrackProgress(), program: { '1-0': true } };
    const fresh = sample(T2);
    fresh.tracks['da-ae'].program = { '1-1': false, '2-0': true };
    fresh.tracks['da-ae'].quiz = { q01: { answer: 1, correct: true, at: T2 } };
    fresh.tracks['da-ae'].assessment = { sql: 3 };
    for (const merged of [mergeProgress(old, fresh), mergeProgress(fresh, old)]) {
      expect(merged.tracks['da-ae'].program).toEqual({ '1-0': true, '1-1': false, '2-0': true });
      expect(merged.tracks['da-ae'].quiz.q01.correct).toBe(true);
      expect(merged.tracks['da-ae'].assessment).toEqual({ sql: 3 });
      expect(merged.tracks.de.program).toEqual({ '1-0': true });
      expect(merged.updatedAt).toBe(T2);
    }
  });

  it('geçilmiş SQL görevi ve kanıtı birleştirmede kaybolmaz', () => {
    const old = sample(T1);
    old.tracks['da-ae'].sqlTasks = { '3': { passedAt: T1, evidenceAt: T1, solutionViewedAt: null, attempts: 4 } };
    const fresh = sample(T2);
    fresh.tracks['da-ae'].sqlTasks = { '3': { passedAt: null, evidenceAt: null, solutionViewedAt: T2, attempts: 1 } };
    expect(mergeProgress(old, fresh).tracks['da-ae'].sqlTasks['3']).toEqual({
      passedAt: T1,
      evidenceAt: T1,
      solutionViewedAt: T2,
      attempts: 4,
    });
  });

  it('haftalık notlar birleşir, tekrarlar atılır', () => {
    const a = sample(T1);
    a.weeklyNotes = [{ week: 1, date: '2026-11-18', note: 'x', track: 'da-ae' }];
    const b = sample(T2);
    b.weeklyNotes = [
      { week: 1, date: '2026-11-18', note: 'x', track: 'da-ae' },
      { week: 2, date: '2026-11-25', note: 'y', track: 'da-ae' },
    ];
    expect(mergeProgress(a, b).weeklyNotes).toHaveLength(2);
  });

  it('v1 dosyası da-ae yoluna taşınır; v1 SQL geçişleri işaretli kanıt, linksiz manuel onay kanıt değil', () => {
    const v1 = {
      version: 1,
      exportedAt: T1,
      assessment: { sql: 2 },
      program: { '1-0': true },
      sqlTasks: { '1': { passedAt: T1, attempts: 2 }, '2': { passedAt: null, attempts: 1 } },
      modules: { '0': { status: 'self-done', manualApproval: { date: '2026-11-18', note: 'ok' } } },
      weeklyNotes: [{ week: 1, date: '2026-11-18', note: 'x' }],
    };
    const p = migrate(v1);
    expect(p.version).toBe(2);
    expect(p.activeTrack).toBe('da-ae');
    expect(p.updatedAt).toBe(T1);
    const t = p.tracks['da-ae'];
    expect(t.program).toEqual({ '1-0': true });
    expect(t.assessment).toEqual({ sql: 2 });
    expect(t.sqlTasks['1']).toEqual({ attempts: 2, passedAt: T1, evidenceAt: T1, solutionViewedAt: null, fromV1: true });
    expect(t.sqlTasks['2']).toEqual({ attempts: 1, passedAt: null, evidenceAt: null, solutionViewedAt: null });
    expect(t.modules['0'].manualApproval).toEqual({ date: '2026-11-18', note: 'ok', link: '', auditedAt: null });
    expect(evidenceStatus(da.modules[0], t)).toMatchObject({ ok: false, manualMissingLink: true });
    expect(p.weeklyNotes).toHaveLength(1);
  });

  it('version alanı olmayan dosya v1 kabul edilir', () => {
    expect(migrate({ program: { '2-0': true } }).tracks['da-ae'].program).toEqual({ '2-0': true });
  });

  it('daha yeni sürüm ve geçersiz girdi reddedilir', () => {
    expect(() => migrate({ version: 3 })).toThrow(/daha yeni/);
    expect(() => migrate([1, 2])).toThrow();
    expect(() => migrate('x')).toThrow();
  });

  it('repodaki örnek dosya geçerli ve export ile aynı anahtarlara sahip', () => {
    const raw = JSON.parse(readFileSync(new URL('../progress/2026-11-19.json', import.meta.url), 'utf8'));
    expect(migrate(raw).version).toBe(2);
    expect(Object.keys(raw)).toEqual(Object.keys(JSON.parse(useProgress().snapshot())));
  });

  it('dosya adı YYYY-MM-DD.json', () => {
    expect(exportFileName(new Date(2026, 0, 5))).toBe('2026-01-05.json');
  });
});

describe('Z1: kanıtlı ilerleme', () => {
  it('saat ayrıştırma', () => {
    expect(parseHours('12-15 saat')).toBe(13.5);
    expect(parseHours('10-12 saat + başvurular')).toBe(11);
    expect(parseHours('6 saat')).toBe(6);
  });

  it('ana yüzde yalnızca kanıtlı modüllerin saat payı; beyan ve program işaretleri etkilemez', () => {
    const p = useProgress();
    for (let i = 0; i < 4; i++) p.toggleProgram(`1-${i}`, true);
    for (const m of da.modules) p.setModuleStatus(m.id, 'self-done');
    p.answerQuiz('q01', da.quiz[0].answerIndex);
    expect(p.stats.pct).toBe(0);
    expect(p.stats).toMatchObject({ programDone: 4, selfDone: 13, quizCorrect: 1, modulesEvidenced: 0 });

    for (const id of ['1', '2', '3', '4', '5']) p.recordSqlCheck(id, true);
    const total = da.modules.reduce((s, m) => s + parseHours(m.hours), 0);
    expect(p.stats.pct).toBe(Math.round((100 * parseHours(da.modules[1].hours)) / total));
    expect(p.stats.pct).toBe(evidencedPercent(da.modules, p.tp));
    expect(p.stats).toMatchObject({ modulesEvidenced: 1, sqlEvidenced: 5, selfDone: 12 });
  });
});

describe('Z5: çözümü görüp geçmek kanıt değil', () => {
  it('çözüm görüldükten sonraki 24 saat içindeki geçiş kanıt sayılmaz, sonrası sayılır', () => {
    const p = useProgress();
    const t0 = new Date(2026, 10, 19, 10, 0, 0);
    p.markSolutionViewed('6', t0);
    expect(p.recordSqlCheck('6', true, { now: new Date(t0.getTime() + 1 * H) })).toBe(false);
    expect(p.tp.sqlTasks['6'].passedAt).toBeTruthy();
    expect(p.tp.sqlTasks['6'].evidenceAt).toBeNull();
    expect(p.recordSqlCheck('6', true, { now: new Date(t0.getTime() + 23 * H) })).toBe(false);
    expect(p.recordSqlCheck('6', true, { now: new Date(t0.getTime() + 25 * H) })).toBe(true);
    expect(p.tp.sqlTasks['6'].attempts).toBe(3);
  });

  it('çözüme hiç bakılmadıysa geçiş kanıttır; kanıttan sonra çözüme bakmak kanıtı silmez', () => {
    const p = useProgress();
    expect(p.recordSqlCheck('7', true)).toBe(true);
    p.markSolutionViewed('7');
    expect(p.tp.sqlTasks['7'].evidenceAt).toBeTruthy();
  });

  it('passCountsAsEvidence', () => {
    const now = new Date('2026-11-20T12:00:00Z');
    expect(passCountsAsEvidence(undefined, now)).toBe(true);
    expect(passCountsAsEvidence({ solutionViewedAt: '2026-11-20T00:00:00Z' }, now)).toBe(false);
    expect(passCountsAsEvidence({ solutionViewedAt: '2026-11-19T11:00:00Z' }, now)).toBe(true);
  });

  it('Modül 1, çözüm görülerek geçilen görevle kanıtlı olmaz', () => {
    const p = useProgress();
    p.markSolutionViewed('5');
    for (const id of ['1', '2', '3', '4', '5']) p.recordSqlCheck(id, true);
    expect(moduleStatus(da.modules[1], p.tp)).not.toBe('evidenced');
    expect(evidenceStatus(da.modules[1], p.tp).parts[0].passed).toEqual(['1', '2', '3', '4']);
  });
});

describe('Z2: manuel onay link ister ve denetlenir', () => {
  it('link yoksa veya https değilse kanıt değil', () => {
    const p = useProgress();
    const m3 = da.modules[3];
    p.setManualApproval(3, { date: '2026-11-19', note: 'ok', link: '' });
    expect(evidenceStatus(m3, p.tp)).toMatchObject({ ok: false, manualMissingLink: true });
    p.setManualApproval(3, { date: '2026-11-19', note: 'ok', link: 'http://example.com/x' });
    expect(evidenceStatus(m3, p.tp).ok).toBe(false);
    p.setManualApproval(3, { date: '2026-11-19', note: 'ok', link: ` ${LINK} ` });
    expect(evidenceStatus(m3, p.tp)).toMatchObject({ ok: true, manualMissingLink: false });
    expect(p.tp.modules[3].manualApproval?.link).toBe(LINK);
  });

  it('denetim işareti kaydedilir; onay düzenlenince sıfırlanır', () => {
    const p = useProgress();
    p.setManualApproval(4, { date: '2026-11-19', note: 'ok', link: LINK });
    expect(p.tp.modules[4].manualApproval?.auditedAt).toBeNull();
    p.markAudited(4, new Date(2026, 10, 23, 9, 0, 0));
    expect(p.tp.modules[4].manualApproval?.auditedAt).toMatch(/^2026-11-23T09:00:00/);
    p.setManualApproval(4, { date: '2026-11-24', note: 'yeni not', link: LINK });
    expect(p.tp.modules[4].manualApproval?.auditedAt).toBeNull();
  });

  it('kanıtlı manuel modül seviye tespitinde atlanabilir', () => {
    const p = useProgress();
    for (const [k, v] of Object.entries({ temel: 2, py: 2, sql: 3, excel: 0, model: 0, bi: 0, stat: 0, mds: 0 }))
      p.setLevel(k, v);
    expect(p.placement).toMatchObject({ declaredStart: 3, start: 0 });
    p.setManualApproval(0, { date: '2026-11-19', note: 'Modül 0 kriteri karşılandı.', link: LINK });
    expect(p.placement?.start).toBe(0);
    p.recordPythonCheck('py01', true);
    expect(p.placement?.start).toBe(1);
    for (const id of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']) p.recordSqlCheck(id, true);
    expect(p.placement).toMatchObject({ start: 3, startWeek: 7 });
    expect(p.tp.assessment).toMatchObject({ startModule: 3, startWeek: 7 });
  });
});

describe('Faz 2: Python kanıtı', () => {
  it('Modül 0 = Python alıştırma 1 + manuel onay; ikisi de gerekli', () => {
    const p = useProgress();
    const m0 = da.modules[0];
    p.setManualApproval(0, { date: '2026-11-19', note: 'ok', link: LINK });
    expect(evidenceStatus(m0, p.tp)).toMatchObject({ ok: false, needsManual: true });
    p.recordPythonCheck('py01', true);
    expect(evidenceStatus(m0, p.tp).ok).toBe(true);
    p.setManualApproval(0, null);
    expect(evidenceStatus(m0, p.tp).ok).toBe(false);
  });

  it('Modül 6 = 6 alıştırma + manuel; Modül 7 = py06-py09 + manuel', () => {
    expect(da.modules[6].evidence).toEqual({
      kind: 'all',
      parts: [
        { kind: 'python', ref: ['py01', 'py02', 'py03', 'py04', 'py05', 'py06'] },
        { kind: 'manual', ref: [] },
      ],
    });
    const p = useProgress();
    for (const id of ['py01', 'py02', 'py03', 'py04', 'py05']) p.recordPythonCheck(id, true);
    p.setManualApproval(6, { date: '2026-11-19', note: 'ok', link: LINK });
    expect(moduleStatus(da.modules[6], p.tp)).not.toBe('evidenced');
    p.recordPythonCheck('py06', true);
    expect(moduleStatus(da.modules[6], p.tp)).toBe('evidenced');
    expect(evidenceStatus(da.modules[7], p.tp).parts[0].passed).toEqual(['py06']);
    expect(p.stats).toMatchObject({ pyEvidenced: 6, pyTotal: 9 });
  });

  it("Python'da da çözüm görülürse 24 saat kanıt yok", () => {
    const p = useProgress();
    const t0 = new Date(2026, 10, 19, 10, 0, 0);
    p.markPythonSolutionViewed('py02', t0);
    expect(p.recordPythonCheck('py02', true, { now: new Date(t0.getTime() + 2 * H) })).toBe(false);
    expect(p.recordPythonCheck('py02', true, { now: new Date(t0.getTime() + 25 * H) })).toBe(true);
  });

  it('Python geçişleri birleştirmede kaybolmaz; eski dosyada python alanı yoksa boş gelir', () => {
    const a = sample(T1);
    a.tracks['da-ae'].python = { py01: { attempts: 2, passedAt: T1, evidenceAt: T1, solutionViewedAt: null } };
    const b = sample(T2);
    b.tracks['da-ae'].python = { py01: { attempts: 1, passedAt: null, evidenceAt: null, solutionViewedAt: null } };
    expect(mergeProgress(a, b).tracks['da-ae'].python.py01).toMatchObject({ evidenceAt: T1, attempts: 2 });
    expect(migrate({ version: 2, tracks: { 'da-ae': { program: {} } } }).tracks['da-ae'].python).toEqual({});
  });

  it('denetim işaretleri Python için de çıkar', () => {
    const t = emptyTrackProgress();
    t.python = {
      py02: { attempts: 1, passedAt: T1, evidenceAt: null, solutionViewedAt: T1 },
      py03: { attempts: 1, passedAt: T1, evidenceAt: T1, solutionViewedAt: null, pastedPass: true },
    };
    const codes = auditFlags(da, t).map((f) => f.code);
    expect(codes).toEqual(expect.arrayContaining(['py-solution-viewed', 'py-pasted']));
  });
});

describe('Faz 3: sesli cevap', () => {
  it('transkript kaydedilir; değişince Claude puanı sıfırlanır; denetim işaretleri', () => {
    const p = useProgress();
    p.saveMockAnswer('m01', ' First, I would clarify the metric. ', 95.4);
    expect(p.tp.mock.m01).toMatchObject({
      transcript: 'First, I would clarify the metric.',
      durationSec: 95,
      score: null,
      note: '',
    });
    expect(auditFlags(da, p.tp).map((f) => f.code)).toContain('mock-unscored');
    p.setMockScore('m01', { structure: 3, specificity: 2, note: 'sayı yok' });
    expect(p.tp.mock.m01.score).toMatchObject({ structure: 3, specificity: 2, note: 'sayı yok' });
    const flags = auditFlags(da, p.tp);
    expect(flags.map((f) => f.code)).not.toContain('mock-unscored');
    expect(flags.find((f) => f.code === 'mock-scores')?.text).toBe(
      'Sesli cevap puan ortalaması (1 cevap): Yapı 3.0/5 · Spesifiklik 2.0/5.',
    );
    p.saveMockAnswer('m01', 'First, I would clarify the metric.', 100);
    expect(p.tp.mock.m01.score).not.toBeNull();
    p.saveMockAnswer('m01', 'First, clarify. Second, segment by depot.', 110);
    expect(p.tp.mock.m01.score).toBeNull();
    p.setMock('m01', 'öz not');
    expect(p.tp.mock.m01).toMatchObject({ note: 'öz not', transcript: 'First, clarify. Second, segment by depot.' });
  });

  it('transkript export/import ile korunur', () => {
    const p = useProgress();
    p.saveMockAnswer('cuma-1', 'Today I learned three things.', 170);
    const json = p.snapshot();
    setActivePinia(createPinia());
    const q = useProgress();
    q.importData(JSON.parse(json));
    expect(q.tp.mock['cuma-1']).toMatchObject({ transcript: 'Today I learned three things.', durationSec: 170 });
  });
});

describe('Z7: denetim işaretleri', () => {
  const at = (min: number) => new Date(Date.UTC(2026, 10, 19, 10, min)).toISOString();

  it('art arda hızlı geçiş, yapıştırma, v1 kaydı, çözüm görülen geçiş, linksiz/denetlenmemiş onay, kanıtsız beyan', () => {
    const t = emptyTrackProgress();
    t.sqlTasks = {
      '1': { attempts: 1, passedAt: at(0), evidenceAt: at(0), solutionViewedAt: null },
      '2': { attempts: 1, passedAt: at(1), evidenceAt: at(1), solutionViewedAt: null, pastedPass: true },
      '3': { attempts: 1, passedAt: at(3), evidenceAt: at(3), solutionViewedAt: null },
      '4': { attempts: 1, passedAt: at(30), evidenceAt: null, solutionViewedAt: at(29) },
      '5': { attempts: 1, passedAt: at(60), evidenceAt: at(60), solutionViewedAt: null, fromV1: true },
    };
    t.modules = {
      '3': {
        status: 'self-done',
        practiceDone: [],
        manualApproval: { date: '2026-11-19', note: 'ok', link: '', auditedAt: null },
      },
      '4': {
        status: 'in-progress',
        practiceDone: [],
        manualApproval: { date: '2026-11-19', note: 'ok', link: LINK, auditedAt: null },
      },
      '5': { status: 'self-done', practiceDone: [], manualApproval: null },
    };
    const codes = auditFlags(da, t).map((f) => f.code);
    expect(codes.filter((c) => c === 'sql-burst')).toHaveLength(1);
    expect(auditFlags(da, t).find((f) => f.code === 'sql-burst')?.text).toContain('1, 2, 3');
    for (const c of ['sql-pasted', 'sql-v1', 'sql-solution-viewed', 'manual-no-link', 'manual-unaudited', 'self-done']) {
      expect(codes).toContain(c);
    }
    t.modules['4'].manualApproval!.auditedAt = at(90);
    expect(auditFlags(da, t).map((f) => f.code)).not.toContain('manual-unaudited');
  });

  it('rapor metni prompt + işaretler + JSON içerir', () => {
    const text = buildReviewText('PROMPT', [{ level: 'warn', code: 'x', text: 'bir uyarı' }], '{"a":1}\n');
    expect(text).toBe(
      'PROMPT\n\nDenetim işaretleri (site tarafından otomatik çıkarıldı; kanıt değil, soru sorma sebebi):\n- [uyarı] bir uyarı\n\n```json\n{"a":1}\n```',
    );
    expect(buildReviewText('P', [], '{}\n')).toContain('\n- yok\n');
  });
});

describe('yollar (tracks)', () => {
  it('da-ae aktif, de taslak ve kilitli', () => {
    expect(tracks.map((t) => [t.meta.id, t.meta.status])).toEqual([
      ['da-ae', 'active'],
      ['de', 'draft'],
    ]);
    const p = useProgress();
    expect(p.activeTrack).toBe('da-ae');
    expect(p.trackUnlocked(getTrack('de').meta)).toBe(false);
  });

  it('de kilitliyken etkinleştirilemez; da-ae Modül 10 ve 11 kanıtlı olunca açılır ve taslak olarak etkinleşir', () => {
    const p = useProgress();
    const de = getTrack('de').meta;
    p.setActiveTrack('de');
    expect(p.activeTrack).toBe('da-ae');
    p.setManualApproval(10, { date: '2026-11-19', note: 'ok', link: LINK });
    expect(p.trackUnlocked(de)).toBe(false);
    p.setManualApproval(11, { date: '2026-11-19', note: 'ok', link: LINK });
    expect(p.trackUnlocked(de)).toBe(true);
    expect(p.canActivate(de)).toBe(true);
    p.setActiveTrack('de');
    expect(p.activeTrack).toBe('de');
    expect(p.tc.modules.every((m) => m.draft)).toBe(true);
    expect(p.placement).toMatchObject({ complete: false, answered: 0, total: 9 });
    expect(p.tc.program?.weeks).toHaveLength(16);
    expect(p.contextLine()).toMatch(/^\[VKM\] Yol de · Modül 0 · Hafta 1 /);
    p.recordPythonCheck('de-py01', true);
    expect(p.data.tracks.de.python['de-py01'].evidenceAt).toBeTruthy();
    expect(p.data.tracks['da-ae'].python['de-py01']).toBeUndefined();
  });

  it('bağlam satırı formatı', () => {
    const p = useProgress();
    expect(p.contextLine(3)).toBe('[VKM] Yol da-ae · Modül 3 · Hafta 1 · Kanıtlı ilerleme %0 · Son export: yok');
    p.exportData(new Date(2026, 10, 19, 9, 0, 0));
    expect(p.contextLine()).toBe('[VKM] Yol da-ae · Modül 0 · Hafta 1 · Kanıtlı ilerleme %0 · Son export: 2026-11-19');
  });
});
