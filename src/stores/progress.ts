import { defineStore } from 'pinia';
import { computed, ref, watch } from 'vue';
import { getTrack, tracks, type TrackContent } from '../lib/content';
import { auditFlags } from '../lib/audit';
import { dayLocal, isoLocal, isoWeekKey } from '../lib/dates';
import { applyReviewOutcome, pickReview } from '../lib/spaced';
import { evidencedPercent, evidenceParts, evidenceStatus, moduleStatus } from '../lib/evidence';
import { place, type PlacementResult } from '../lib/placement';
import {
  emptyProgress,
  emptyTrackProgress,
  exportFileName,
  mergeProgress,
  migrate,
  passCountsAsEvidence,
  type ProgressData,
  type StoredModuleStatus,
  type TrackProgress,
} from '../lib/progress-format';
import type { TrackMeta } from '../types';

const KEY = 'vkm:progress';
const META_KEY = 'vkm:meta';
const EMPTY: TrackProgress = Object.freeze(emptyTrackProgress()) as TrackProgress;

function readStorage<T>(key: string): T | null {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
}
function writeStorage(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* storage full or blocked: keep in memory */
  }
}

function loadInitial(): ProgressData {
  const raw = readStorage<unknown>(KEY);
  if (!raw) return emptyProgress();
  try {
    return migrate(raw);
  } catch {
    return emptyProgress();
  }
}

export const useProgress = defineStore('progress', () => {
  const data = ref<ProgressData>(loadInitial());
  const meta = ref<{ lastExportAt: string | null }>(readStorage(META_KEY) ?? { lastExportAt: null });

  watch(data, (v) => writeStorage(KEY, v), { deep: true });
  watch(meta, (v) => writeStorage(META_KEY, v), { deep: true });

  const touch = () => {
    data.value.updatedAt = isoLocal();
  };

  // ---- tracks ----
  const progressOf = (id: string): TrackProgress => data.value.tracks[id] ?? EMPTY;
  const ensure = (id: string = activeTrack.value): TrackProgress => (data.value.tracks[id] ??= emptyTrackProgress());

  function trackUnlocked(m: TrackMeta): boolean {
    if (!m.unlock) return true;
    const target = getTrack(m.unlock.track);
    const tp = progressOf(m.unlock.track);
    return m.unlock.evidencedModules.every((id) => {
      const mod = target.modules.find((x) => x.id === id);
      return !!mod && evidenceStatus(mod, tp).ok;
    });
  }
  const canActivate = (m: TrackMeta) => trackUnlocked(m) && getTrack(m.id).modules.length > 0;

  const activeTrack = computed(() => {
    const t = tracks.find((x) => x.meta.id === data.value.activeTrack);
    return t && canActivate(t.meta) ? t.meta.id : getTrack('').meta.id;
  });
  const tc = computed<TrackContent>(() => getTrack(activeTrack.value));
  const tp = computed<TrackProgress>(() => progressOf(activeTrack.value));

  function setActiveTrack(id: string) {
    const t = tracks.find((x) => x.meta.id === id);
    if (!t || !canActivate(t.meta)) return;
    data.value.activeTrack = id;
    touch();
  }

  const mod = (id: number) => (ensure().modules[id] ??= { status: 'not-started', practiceDone: [], manualApproval: null });

  // ---- derived ----
  const levels = computed(() => {
    const a = tp.value.assessment ?? {};
    return Object.fromEntries(
      (tc.value.assessment?.skills ?? []).map((s) => [s.key, typeof a[s.key] === 'number' ? (a[s.key] as number) : undefined]),
    );
  });
  const isEvidenced = (id: number) => {
    const m = tc.value.modules.find((x) => x.id === id);
    return !!m && evidenceStatus(m, tp.value).ok;
  };
  const placement = computed<PlacementResult | null>(() =>
    tc.value.assessment && tc.value.modules.length
      ? place(
          tc.value.assessment,
          tc.value.modules.map((m) => m.id),
          levels.value,
          isEvidenced,
          tc.value.program?.weeks.length ?? 20,
        )
      : null,
  );
  const placed = computed(() => (placement.value?.complete ? placement.value : null));
  const startWeek = computed(() => placed.value?.startWeek ?? 1);
  const startModule = computed(() => placed.value?.start ?? tc.value.modules[0]?.id ?? 0);

  const stats = computed(() => {
    const c = tc.value;
    const p = tp.value;
    const weeks = c.program?.weeks ?? [];
    const status = c.modules.map((m) => moduleStatus(m, p));
    return {
      /** Z1: the headline number — evidenced share of module hours. */
      pct: evidencedPercent(c.modules, p),
      modulesEvidenced: status.filter((s) => s === 'evidenced').length,
      modulesTotal: c.modules.length,
      sqlEvidenced: c.sqlTasks.filter((t) => p.sqlTasks[t.id]?.evidenceAt).length,
      sqlPassed: c.sqlTasks.filter((t) => p.sqlTasks[t.id]?.passedAt).length,
      sqlTotal: c.sqlTasks.length,
      pyEvidenced: c.pythonExercises.filter((x) => p.python[x.id]?.evidenceAt).length,
      pyTotal: c.pythonExercises.length,
      // activity (self-reported, not part of pct)
      programDone: Object.values(p.program).filter(Boolean).length,
      programTotal: weeks.reduce((a, w) => a + w.items.length, 0),
      selfDone: status.filter((s) => s === 'self-done').length,
      quizCorrect: c.quiz.filter((q) => p.quiz[q.id]?.correct).length,
      quizTotal: c.quiz.length,
    };
  });

  /** First week at/after the start week that still has unchecked items. */
  const currentWeek = computed(() => {
    const weeks = tc.value.program?.weeks ?? [];
    const w = weeks.find((w) => w.n >= startWeek.value && w.items.some((_, i) => !tp.value.program[`${w.n}-${i}`]));
    return w?.n ?? weeks[weeks.length - 1]?.n ?? 1;
  });
  /** First module at/after the start module that is not done. */
  const currentModule = computed(() => {
    const ms = tc.value.modules;
    const idx = Math.max(
      0,
      ms.findIndex((m) => m.id === startModule.value),
    );
    const m = ms.slice(idx).find((m) => !['self-done', 'evidenced'].includes(moduleStatus(m, tp.value)));
    return (m ?? ms[ms.length - 1])?.id ?? 0;
  });

  const audit = computed(() => auditFlags(tc.value, tp.value));

  function contextLine(moduleId: number = currentModule.value): string {
    const last = meta.value.lastExportAt ? meta.value.lastExportAt.slice(0, 10) : 'yok';
    return `[VKM] Yol ${activeTrack.value} · Modül ${moduleId} · Hafta ${currentWeek.value} · Kanıtlı ilerleme %${stats.value.pct} · Son export: ${last}`;
  }

  // ---- actions ----
  function syncAssessment() {
    const a = tp.value.assessment;
    const r = placement.value;
    if (!a || !r?.complete) return;
    if (a.startModule !== r.start || a.startWeek !== r.startWeek || !a.takenAt) {
      a.startModule = r.start;
      a.startWeek = r.startWeek;
      a.takenAt = isoLocal();
    }
  }
  function setLevel(skill: string, level: number) {
    const t = ensure();
    t.assessment ??= {};
    t.assessment[skill] = level;
    syncAssessment();
    touch();
  }
  function resetAssessment() {
    ensure().assessment = null;
    touch();
  }

  function setModuleStatus(id: number, status: StoredModuleStatus) {
    mod(id).status = status;
    touch();
  }
  function togglePractice(id: number, idx: number, done: boolean) {
    const m = mod(id);
    m.practiceDone = done
      ? [...new Set([...m.practiceDone, idx])].sort((a, b) => a - b)
      : m.practiceDone.filter((i) => i !== idx);
    if (done && m.status === 'not-started') m.status = 'in-progress';
    touch();
  }
  /** Saving (or editing) an approval clears its audit mark; Claude must re-check it. */
  function setManualApproval(id: number, approval: { date: string; note: string; link: string } | null) {
    mod(id).manualApproval = approval ? { ...approval, link: approval.link.trim(), auditedAt: null } : null;
    syncAssessment();
    touch();
  }
  function markAudited(id: number, now: Date = new Date()) {
    const a = mod(id).manualApproval;
    if (!a) return;
    a.auditedAt = isoLocal(now);
    touch();
  }

  type TaskKind = 'sqlTasks' | 'python';
  const task = (kind: TaskKind, id: string) =>
    (ensure()[kind][id] ??= { attempts: 0, passedAt: null, evidenceAt: null, solutionViewedAt: null });

  function markViewed(kind: TaskKind, id: string, now: Date = new Date()) {
    task(kind, id).solutionViewedAt = isoLocal(now);
    touch();
  }
  /** Returns whether this check produced (or already had) evidence. */
  function recordCheck(kind: TaskKind, id: string, passed: boolean, opts: { pasted?: boolean; now?: Date } = {}): boolean {
    const now = opts.now ?? new Date();
    const t = task(kind, id);
    t.attempts += 1;
    if (passed) {
      t.passedAt ??= isoLocal(now);
      if (!t.evidenceAt && passCountsAsEvidence(t, now)) {
        t.evidenceAt = isoLocal(now);
        if (opts.pasted) t.pastedPass = true;
      } else if (t.suspended && passCountsAsEvidence(t, now)) {
        // Z6: solving a suspended task again (solution not seen in 24h) lifts the suspension
        applyReviewOutcome(t, true, isoLocal(now));
      }
    }
    const partKind = kind === 'sqlTasks' ? 'sql-tasks' : 'python';
    const m = tc.value.modules.find((x) => evidenceParts(x).some((d) => d.kind === partKind && d.ref.includes(id)));
    if (m && mod(m.id).status === 'not-started') mod(m.id).status = 'in-progress';
    syncAssessment();
    touch();
    return !!t.evidenceAt;
  }
  // ---- Z6: weekly review ----
  /** Closes earlier weeks' pending reviews as missed (counted as a failure), then assigns this week's task. */
  function ensureWeeklyReview(now: Date = new Date()) {
    if (!tc.value.modules.length) return;
    const week = isoWeekKey(now);
    const existing = tp.value.reviews ?? {};
    let changed = false;
    for (const [w, r] of Object.entries(existing)) {
      if (w < week && r.status === 'pending') {
        const t = ensure();
        t.reviews[w] = { ...r, status: 'missed', doneAt: isoLocal(now) };
        const task = t[r.kind][r.id];
        if (task) applyReviewOutcome(task, false, isoLocal(now));
        changed = true;
      }
    }
    if (!existing[week]) {
      const c = pickReview(tc.value, tp.value, now);
      if (c) {
        ensure().reviews[week] = {
          kind: c.kind,
          id: c.id,
          assignedAt: isoLocal(now),
          status: 'pending',
          attempts: 0,
          doneAt: null,
        };
        changed = true;
      }
    }
    if (changed) touch();
  }
  const currentReview = computed(() => {
    const week = isoWeekKey();
    const r = tp.value.reviews?.[week];
    return r ? { week, ...r } : null;
  });
  function recordReviewCheck(passed: boolean, opts: { pasted?: boolean; now?: Date } = {}) {
    const now = opts.now ?? new Date();
    const week = isoWeekKey(now);
    const r = ensure().reviews[week];
    if (!r || r.status !== 'pending') return;
    r.attempts += 1;
    if (passed) {
      r.status = 'passed';
      r.doneAt = isoLocal(now);
      if (opts.pasted) r.pasted = true;
      const task = ensure()[r.kind][r.id];
      if (task) applyReviewOutcome(task, true, isoLocal(now));
    }
    touch();
  }
  /** Giving up shows the solution and counts as a failed review. */
  function giveUpReview(now: Date = new Date()) {
    const week = isoWeekKey(now);
    const r = ensure().reviews[week];
    if (!r || r.status !== 'pending') return;
    r.status = 'failed';
    r.gaveUp = true;
    r.doneAt = isoLocal(now);
    const task = ensure()[r.kind][r.id];
    if (task) applyReviewOutcome(task, false, isoLocal(now));
    touch();
  }

  const markSolutionViewed = (taskId: string, now?: Date) => markViewed('sqlTasks', taskId, now);
  const recordSqlCheck = (taskId: string, passed: boolean, opts: { pasted?: boolean; now?: Date } = {}) =>
    recordCheck('sqlTasks', taskId, passed, opts);
  const markPythonSolutionViewed = (id: string, now?: Date) => markViewed('python', id, now);
  const recordPythonCheck = (id: string, passed: boolean, opts: { pasted?: boolean; now?: Date } = {}) =>
    recordCheck('python', id, passed, opts);

  function answerQuiz(id: string, answer: number) {
    const t = ensure();
    if (t.quiz[id]) return;
    const q = tc.value.quiz.find((x) => x.id === id);
    if (!q) return;
    t.quiz[id] = { answer, correct: answer === q.answerIndex, at: isoLocal() };
    syncAssessment();
    touch();
  }
  function resetQuiz(ids?: string[]) {
    const t = ensure();
    if (!ids) t.quiz = {};
    else for (const id of ids) delete t.quiz[id];
    touch();
  }

  function setFlashcard(id: string, state: 'know' | 'again') {
    ensure().flashcards[id] = { state };
    touch();
  }

  function setMock(id: string, note: string | null) {
    const t = ensure();
    if (note === null) delete t.mock[id];
    else t.mock[id] = { ...t.mock[id], spokenAt: t.mock[id]?.spokenAt ?? isoLocal(), note };
    touch();
  }

  /** Saves a spoken answer's transcript; a new transcript needs a new Claude score. */
  function saveMockAnswer(id: string, transcript: string, durationSec: number) {
    const t = ensure();
    const prev = t.mock[id];
    t.mock[id] = {
      spokenAt: isoLocal(),
      note: prev?.note ?? '',
      transcript: transcript.trim(),
      durationSec: Math.round(durationSec),
      score: prev?.transcript === transcript.trim() ? (prev.score ?? null) : null,
    };
    touch();
  }
  function setMockScore(id: string, score: { structure: number; specificity: number; note: string } | null) {
    const m = ensure().mock[id];
    if (!m) return;
    m.score = score ? { ...score, at: isoLocal() } : null;
    touch();
  }

  function setDiagAnswer(moduleId: number, idx: number, text: string) {
    const d = (ensure().diagnostics[moduleId] ??= { answers: [], copiedAt: null });
    const answers = [...d.answers];
    while (answers.length <= idx) answers.push('');
    answers[idx] = text;
    d.answers = answers;
    touch();
  }
  function markDiagCopied(moduleId: number) {
    const d = (ensure().diagnostics[moduleId] ??= { answers: [], copiedAt: null });
    d.copiedAt = isoLocal();
    touch();
  }
  function clearDiag(moduleId: number) {
    delete ensure().diagnostics[moduleId];
    touch();
  }

  function toggleProgram(key: string, done: boolean) {
    const t = ensure();
    if (done) t.program[key] = true;
    else delete t.program[key];
    touch();
  }

  function addWeeklyNote(week: number, note: string) {
    data.value.weeklyNotes.push({ week, date: dayLocal(), note, track: activeTrack.value });
    touch();
  }
  function removeWeeklyNote(index: number) {
    data.value.weeklyNotes.splice(index, 1);
    touch();
  }

  /** Serialized progress in export format, without marking it as exported. */
  function snapshot(now: Date = new Date()): string {
    syncAssessment();
    const d = data.value;
    // key order as documented in progress/README.md
    const ordered = {
      version: d.version,
      exportedAt: isoLocal(now),
      updatedAt: d.updatedAt,
      activeTrack: activeTrack.value,
      tracks: d.tracks,
      weeklyNotes: d.weeklyNotes,
    };
    return JSON.stringify(ordered, null, 2) + '\n';
  }

  function exportData(now: Date = new Date()): { filename: string; json: string } {
    const json = snapshot(now);
    meta.value.lastExportAt = isoLocal(now);
    return { filename: exportFileName(now), json };
  }

  function importData(raw: unknown) {
    const incoming = migrate(raw);
    data.value = mergeProgress(data.value, incoming);
    if (incoming.exportedAt && (!meta.value.lastExportAt || incoming.exportedAt > meta.value.lastExportAt)) {
      meta.value.lastExportAt = incoming.exportedAt;
    }
  }

  function resetAll() {
    data.value = emptyProgress();
    meta.value = { lastExportAt: null };
  }

  return {
    data,
    meta,
    activeTrack,
    tc,
    tp,
    progressOf,
    trackUnlocked,
    canActivate,
    setActiveTrack,
    levels,
    placement,
    placed,
    startWeek,
    startModule,
    stats,
    currentWeek,
    currentModule,
    audit,
    contextLine,
    isEvidenced,
    setLevel,
    resetAssessment,
    setModuleStatus,
    togglePractice,
    setManualApproval,
    markAudited,
    ensureWeeklyReview,
    currentReview,
    recordReviewCheck,
    giveUpReview,
    markSolutionViewed,
    recordSqlCheck,
    markPythonSolutionViewed,
    recordPythonCheck,
    answerQuiz,
    resetQuiz,
    setFlashcard,
    setMock,
    saveMockAnswer,
    setMockScore,
    setDiagAnswer,
    markDiagCopied,
    clearDiag,
    toggleProgram,
    addWeeklyNote,
    removeWeeklyNote,
    snapshot,
    exportData,
    importData,
    resetAll,
  };
});
