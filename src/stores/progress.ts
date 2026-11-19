import { defineStore } from 'pinia';
import { computed, ref, watch } from 'vue';
import { assessment, modules, program, quiz, sqlTasks } from '../lib/content';
import { dayLocal, isoLocal } from '../lib/dates';
import { evidenceStatus, moduleStatus } from '../lib/evidence';
import { place } from '../lib/placement';
import {
  emptyProgress,
  exportFileName,
  mergeProgress,
  migrate,
  type ProgressData,
  type StoredModuleStatus,
} from '../lib/progress-format';

const KEY = 'vkm:progress';
const META_KEY = 'vkm:meta';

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
  const mod = (id: number) => (data.value.modules[id] ??= { status: 'not-started', practiceDone: [], manualApproval: null });

  // ---- derived ----
  const levels = computed(() => {
    const a = data.value.assessment ?? {};
    return Object.fromEntries(
      assessment.skills.map((s) => [s.key, typeof a[s.key] === 'number' ? (a[s.key] as number) : undefined]),
    );
  });
  const isEvidenced = (id: number) => {
    const m = modules.find((x) => x.id === id);
    return !!m && evidenceStatus(m, data.value).ok;
  };
  const placement = computed(() =>
    place(
      assessment,
      modules.map((m) => m.id),
      levels.value,
      isEvidenced,
      program.weeks.length,
    ),
  );
  const startWeek = computed(() => (placement.value.complete ? placement.value.startWeek : 1));
  const startModule = computed(() => (placement.value.complete ? placement.value.start : modules[0].id));

  const programTotal = program.weeks.reduce((a, w) => a + w.items.length, 0);
  const stats = computed(() => {
    const p = data.value;
    const programDone = Object.values(p.program).filter(Boolean).length;
    const modulesDone = modules.filter((m) => ['self-done', 'evidenced'].includes(moduleStatus(m, p))).length;
    const modulesEvidenced = modules.filter((m) => moduleStatus(m, p) === 'evidenced').length;
    const sqlPassed = sqlTasks.filter((t) => p.sqlTasks[t.id]?.passedAt).length;
    const quizCorrect = quiz.filter((q) => p.quiz[q.id]?.correct).length;
    const pct = Math.round(
      100 *
        (0.5 * (programDone / programTotal) +
          0.25 * (modulesDone / modules.length) +
          0.15 * (sqlPassed / sqlTasks.length) +
          0.1 * (quizCorrect / quiz.length)),
    );
    return {
      pct,
      programDone,
      programTotal,
      modulesDone,
      modulesEvidenced,
      modulesTotal: modules.length,
      sqlPassed,
      sqlTotal: sqlTasks.length,
      quizCorrect,
      quizTotal: quiz.length,
    };
  });

  /** First week at/after the start week that still has unchecked items. */
  const currentWeek = computed(() => {
    const w = program.weeks.find((w) => w.n >= startWeek.value && w.items.some((_, i) => !data.value.program[`${w.n}-${i}`]));
    return w?.n ?? program.weeks[program.weeks.length - 1].n;
  });
  /** First module at/after the start module that is not done. */
  const currentModule = computed(() => {
    const idx = Math.max(
      0,
      modules.findIndex((m) => m.id === startModule.value),
    );
    const m = modules.slice(idx).find((m) => !['self-done', 'evidenced'].includes(moduleStatus(m, data.value)));
    return (m ?? modules[modules.length - 1]).id;
  });

  function contextLine(moduleId: number = currentModule.value): string {
    const last = meta.value.lastExportAt ? meta.value.lastExportAt.slice(0, 10) : 'yok';
    return `[VKM] Modül ${moduleId} · Hafta ${currentWeek.value} · İlerleme %${stats.value.pct} · Son export: ${last}`;
  }

  // ---- actions ----
  function setLevel(skill: string, level: number) {
    data.value.assessment ??= {};
    data.value.assessment[skill] = level;
    syncAssessment();
    touch();
  }
  function syncAssessment() {
    const a = data.value.assessment;
    if (!a) return;
    const r = placement.value;
    if (r.complete) {
      if (a.startModule !== r.start || a.startWeek !== r.startWeek || !a.takenAt) {
        a.startModule = r.start;
        a.startWeek = r.startWeek;
        a.takenAt = isoLocal();
      }
    }
  }
  function resetAssessment() {
    data.value.assessment = null;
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
  function setManualApproval(id: number, approval: { date: string; note: string } | null) {
    mod(id).manualApproval = approval;
    touch();
  }

  function recordSqlCheck(taskId: string, passed: boolean) {
    const t = (data.value.sqlTasks[taskId] ??= { passedAt: null, attempts: 0 });
    t.attempts += 1;
    if (passed && !t.passedAt) t.passedAt = isoLocal();
    const m = modules.find((x) => x.evidence.kind === 'sql-tasks' && x.evidence.ref.includes(taskId));
    if (m && mod(m.id).status === 'not-started') mod(m.id).status = 'in-progress';
    syncAssessment();
    touch();
  }

  function answerQuiz(id: string, answer: number) {
    if (data.value.quiz[id]) return;
    const q = quiz.find((x) => x.id === id);
    if (!q) return;
    data.value.quiz[id] = { answer, correct: answer === q.answerIndex, at: isoLocal() };
    syncAssessment();
    touch();
  }
  function resetQuiz(ids?: string[]) {
    if (!ids) data.value.quiz = {};
    else for (const id of ids) delete data.value.quiz[id];
    touch();
  }

  function setFlashcard(id: string, state: 'know' | 'again') {
    data.value.flashcards[id] = { state };
    touch();
  }

  function setMock(id: string, note: string | null) {
    if (note === null) delete data.value.mock[id];
    else data.value.mock[id] = { spokenAt: data.value.mock[id]?.spokenAt ?? isoLocal(), note };
    touch();
  }

  function setDiagAnswer(moduleId: number, idx: number, text: string) {
    const d = (data.value.diagnostics[moduleId] ??= { answers: [], copiedAt: null });
    const answers = [...d.answers];
    while (answers.length <= idx) answers.push('');
    answers[idx] = text;
    d.answers = answers;
    touch();
  }
  function markDiagCopied(moduleId: number) {
    const d = (data.value.diagnostics[moduleId] ??= { answers: [], copiedAt: null });
    d.copiedAt = isoLocal();
    touch();
  }
  function clearDiag(moduleId: number) {
    delete data.value.diagnostics[moduleId];
    touch();
  }

  function toggleProgram(key: string, done: boolean) {
    if (done) data.value.program[key] = true;
    else delete data.value.program[key];
    touch();
  }

  function addWeeklyNote(week: number, note: string) {
    data.value.weeklyNotes.push({ week, date: dayLocal(), note });
    touch();
  }
  function removeWeeklyNote(index: number) {
    data.value.weeklyNotes.splice(index, 1);
    touch();
  }

  /** Serialized progress in export format, without marking it as exported. */
  function snapshot(now: Date = new Date()): string {
    syncAssessment();
    const exportedAt = isoLocal(now);
    const out: ProgressData = { ...data.value, exportedAt };
    // key order as documented in progress/README.md
    const ordered = {
      version: out.version,
      exportedAt,
      updatedAt: out.updatedAt,
      assessment: out.assessment,
      modules: out.modules,
      sqlTasks: out.sqlTasks,
      quiz: out.quiz,
      flashcards: out.flashcards,
      mock: out.mock,
      diagnostics: out.diagnostics,
      program: out.program,
      weeklyNotes: out.weeklyNotes,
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
    levels,
    placement,
    startWeek,
    startModule,
    stats,
    currentWeek,
    currentModule,
    contextLine,
    isEvidenced,
    setLevel,
    resetAssessment,
    setModuleStatus,
    togglePractice,
    setManualApproval,
    recordSqlCheck,
    answerQuiz,
    resetQuiz,
    setFlashcard,
    setMock,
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
