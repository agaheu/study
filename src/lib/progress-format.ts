// progress/YYYY-MM-DD.json format (see progress/README.md). Pure functions; the Pinia store wraps them.
import { isoLocal } from './dates';

export const PROGRESS_VERSION = 1;

export type ModuleStatus = 'not-started' | 'in-progress' | 'self-done' | 'evidenced';
export type StoredModuleStatus = Exclude<ModuleStatus, 'evidenced'>;

export interface ModuleProgress {
  status: StoredModuleStatus;
  practiceDone: number[];
  manualApproval: { date: string; note: string } | null;
}

export interface AssessmentProgress {
  [skill: string]: number | string | null | undefined;
  startModule?: number;
  startWeek?: number;
  takenAt?: string;
}

export interface ProgressData {
  version: number;
  updatedAt: string;
  exportedAt?: string;
  assessment: AssessmentProgress | null;
  modules: Record<string, ModuleProgress>;
  sqlTasks: Record<string, { passedAt: string | null; attempts: number }>;
  quiz: Record<string, { answer: number; correct: boolean; at: string }>;
  flashcards: Record<string, { state: 'know' | 'again' }>;
  mock: Record<string, { spokenAt: string; note: string }>;
  diagnostics: Record<string, { answers: string[]; copiedAt: string | null }>;
  program: Record<string, boolean>;
  weeklyNotes: { week: number; date: string; note: string }[];
}

const MAP_KEYS = ['modules', 'sqlTasks', 'quiz', 'flashcards', 'mock', 'diagnostics', 'program'] as const;

export function emptyProgress(now: Date = new Date()): ProgressData {
  return {
    version: PROGRESS_VERSION,
    updatedAt: isoLocal(now),
    assessment: null,
    modules: {},
    sqlTasks: {},
    quiz: {},
    flashcards: {},
    mock: {},
    diagnostics: {},
    program: {},
    weeklyNotes: [],
  };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Accepts any supported version and returns a v1 object.
 * - no `version` field (hand-written/early files) → treated as v1 with missing sections filled in
 * - version > PROGRESS_VERSION → error (file from a newer site)
 */
export function migrate(raw: unknown): ProgressData {
  if (!isObj(raw)) throw new Error('İlerleme dosyası bir JSON nesnesi olmalı.');
  const version = raw.version === undefined ? 0 : Number(raw.version);
  if (!Number.isInteger(version) || version < 0) throw new Error('Geçersiz "version" alanı.');
  if (version > PROGRESS_VERSION) throw new Error(`Dosya daha yeni bir sürümden (version ${version}); siteyi güncelle.`);
  const base = emptyProgress(new Date(0));
  const out: ProgressData = {
    ...base,
    version: PROGRESS_VERSION,
    updatedAt:
      typeof raw.updatedAt === 'string' ? raw.updatedAt : typeof raw.exportedAt === 'string' ? raw.exportedAt : base.updatedAt,
  };
  if (typeof raw.exportedAt === 'string') out.exportedAt = raw.exportedAt;
  out.assessment = isObj(raw.assessment) ? (raw.assessment as AssessmentProgress) : null;
  for (const k of MAP_KEYS) if (isObj(raw[k])) (out as unknown as Record<string, unknown>)[k] = raw[k];
  if (Array.isArray(raw.weeklyNotes)) out.weeklyNotes = raw.weeklyNotes as ProgressData['weeklyNotes'];
  for (const [id, m] of Object.entries(out.modules)) {
    out.modules[id] = {
      status: (['not-started', 'in-progress', 'self-done'] as const).includes(m.status as StoredModuleStatus)
        ? m.status
        : 'not-started',
      practiceDone: Array.isArray(m.practiceDone) ? m.practiceDone : [],
      manualApproval: m.manualApproval ?? null,
    };
  }
  for (const [id, t] of Object.entries(out.sqlTasks))
    out.sqlTasks[id] = { passedAt: t.passedAt ?? null, attempts: Number(t.attempts) || 0 };
  return out;
}

const newer = (a: ProgressData, b: ProgressData) => (Date.parse(b.updatedAt) > Date.parse(a.updatedAt) ? b : a);

/**
 * Merge two progress objects. Keys present on one side only are kept.
 * On conflict the side with the newer `updatedAt` wins — except SQL passes, which are sticky
 * (earliest passedAt, max attempts), because a pass is evidence (K2).
 */
export function mergeProgress(a: ProgressData, b: ProgressData): ProgressData {
  const win = newer(a, b);
  const lose = win === a ? b : a;
  const out: ProgressData = { ...emptyProgress(), version: PROGRESS_VERSION, updatedAt: win.updatedAt };
  for (const k of MAP_KEYS) {
    (out as unknown as Record<string, unknown>)[k] = { ...lose[k], ...win[k] };
  }
  for (const id of new Set([...Object.keys(a.sqlTasks), ...Object.keys(b.sqlTasks)])) {
    const x = a.sqlTasks[id];
    const y = b.sqlTasks[id];
    if (!x || !y) continue;
    const passes = [x.passedAt, y.passedAt].filter((v): v is string => !!v).sort();
    out.sqlTasks[id] = { passedAt: passes[0] ?? null, attempts: Math.max(x.attempts, y.attempts) };
  }
  out.assessment = win.assessment ?? lose.assessment;
  const seen = new Set<string>();
  out.weeklyNotes = [...lose.weeklyNotes, ...win.weeklyNotes]
    .filter((n) => {
      const key = JSON.stringify([n.week, n.date, n.note]);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((x, y) => x.week - y.week || x.date.localeCompare(y.date));
  return out;
}

export function exportFileName(d: Date = new Date()): string {
  const p2 = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}.json`;
}
