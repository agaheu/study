// progress/YYYY-MM-DD.json format (see progress/README.md). Pure functions; the Pinia store wraps them.
import { isoLocal } from './dates';

export const PROGRESS_VERSION = 2;
/** Track that v1 files (single program, no tracks) belong to. */
export const V1_TRACK = 'da-ae';
/** A pass after seeing the solution counts as evidence only after this delay (Z5). */
export const SOLUTION_COOLDOWN_MS = 24 * 60 * 60 * 1000;

export type ModuleStatus = 'not-started' | 'in-progress' | 'self-done' | 'evidenced' | 'review-needed';
export type StoredModuleStatus = Exclude<ModuleStatus, 'evidenced' | 'review-needed'>;

export interface ManualApproval {
  date: string;
  note: string;
  /** https link to the artifact Claude reviewed (repo, notebook, dashboard PDF). Required for evidence. */
  link: string;
  /** Last time Claude re-checked this approval in a weekly review. */
  auditedAt: string | null;
}

export interface ModuleProgress {
  status: StoredModuleStatus;
  practiceDone: number[];
  manualApproval: ManualApproval | null;
}

/** Progress of an automatically checked lab task (SQL task or Python exercise). */
export interface SqlTaskProgress {
  attempts: number;
  /** First correct check, any circumstances. */
  passedAt: string | null;
  /** First correct check that counts as evidence (solution not seen, or seen ≥ 24h earlier). */
  evidenceAt: string | null;
  /** Last time "Çözümü göster" was opened. */
  solutionViewedAt: string | null;
  /** The evidence pass came right after a large paste into the editor (audit signal only). */
  pastedPass?: boolean;
  /** Pass imported from a v1 file; whether the solution was seen is unknown (audit signal only). */
  fromV1?: boolean;
  /** Z6: last successful weekly review. */
  lastReviewAt?: string | null;
  /** Z6: consecutive failed weekly reviews; 2 → evidence suspended. */
  reviewFails?: number;
  /** Z6: evidence suspended until the task is solved again in the lab (Z5 rules apply). */
  suspended?: boolean;
}

export type ReviewKind = 'sqlTasks' | 'python';

/** Z6: the review assigned for one ISO week. */
export interface WeeklyReview {
  kind: ReviewKind;
  id: string;
  assignedAt: string;
  status: 'pending' | 'passed' | 'failed' | 'missed';
  attempts: number;
  doneAt: string | null;
  /** Gave up and looked at the solution. */
  gaveUp?: boolean;
  /** The pass came right after a large paste (audit signal). */
  pasted?: boolean;
}

export interface AssessmentProgress {
  [skill: string]: number | string | null | undefined;
  startModule?: number;
  startWeek?: number;
  takenAt?: string;
}

export interface TrackProgress {
  assessment: AssessmentProgress | null;
  modules: Record<string, ModuleProgress>;
  sqlTasks: Record<string, SqlTaskProgress>;
  /** Python exercises; same evidence rules as SQL tasks (Z5). */
  python: Record<string, SqlTaskProgress>;
  quiz: Record<string, { answer: number; correct: boolean; at: string }>;
  flashcards: Record<string, { state: 'know' | 'again' }>;
  mock: Record<string, MockProgress>;
  diagnostics: Record<string, { answers: string[]; copiedAt: string | null }>;
  program: Record<string, boolean>;
  /** ISO week (2026-W47) → weekly review (Z6). */
  reviews: Record<string, WeeklyReview>;
}

/** Mock question (id from content) or Friday narration (`cuma-<week>`). */
export interface MockProgress {
  spokenAt: string;
  note: string;
  /** Transcribed answer (browser speech recognition or keyboard dictation), Z4. */
  transcript?: string;
  durationSec?: number;
  /** Scores Claude gave for this transcript (1–5); cleared when the transcript changes. */
  score?: { structure: number; specificity: number; note: string; at: string } | null;
}

export interface WeeklyNote {
  week: number;
  date: string;
  note: string;
  track?: string;
}

export interface ProgressData {
  version: number;
  updatedAt: string;
  exportedAt?: string;
  activeTrack: string;
  tracks: Record<string, TrackProgress>;
  weeklyNotes: WeeklyNote[];
}

const MAP_KEYS = ['modules', 'sqlTasks', 'python', 'quiz', 'flashcards', 'mock', 'diagnostics', 'program', 'reviews'] as const;
const TASK_KEYS = ['sqlTasks', 'python'] as const;

export function emptyTrackProgress(): TrackProgress {
  return {
    assessment: null,
    modules: {},
    sqlTasks: {},
    python: {},
    quiz: {},
    flashcards: {},
    mock: {},
    diagnostics: {},
    program: {},
    reviews: {},
  };
}

export function emptyProgress(now: Date = new Date(), activeTrack = V1_TRACK): ProgressData {
  return { version: PROGRESS_VERSION, updatedAt: isoLocal(now), activeTrack, tracks: {}, weeklyNotes: [] };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);

export const isHttpsLink = (s: string | null | undefined): boolean => !!s && /^https:\/\/\S+\.\S+/.test(s.trim());

function reviewFields(r: Record<string, unknown>): Pick<SqlTaskProgress, 'lastReviewAt' | 'reviewFails' | 'suspended'> {
  return {
    ...(str(r.lastReviewAt) ? { lastReviewAt: str(r.lastReviewAt) } : {}),
    ...(Number(r.reviewFails) > 0 ? { reviewFails: Number(r.reviewFails) } : {}),
    ...(r.suspended ? { suspended: true } : {}),
  };
}

function normalizeTrack(raw: Record<string, unknown>, fromV1: boolean): TrackProgress {
  const t = emptyTrackProgress();
  t.assessment = isObj(raw.assessment) ? (raw.assessment as AssessmentProgress) : null;
  for (const k of MAP_KEYS) if (isObj(raw[k])) (t as unknown as Record<string, unknown>)[k] = { ...(raw[k] as object) };
  for (const [id, m] of Object.entries(t.modules) as unknown as [string, Record<string, unknown>][]) {
    const a = isObj(m.manualApproval) ? m.manualApproval : null;
    t.modules[id] = {
      status: (['not-started', 'in-progress', 'self-done'] as const).includes(m.status as StoredModuleStatus)
        ? (m.status as StoredModuleStatus)
        : 'not-started',
      practiceDone: Array.isArray(m.practiceDone) ? (m.practiceDone as number[]) : [],
      manualApproval: a
        ? { date: str(a.date) ?? '', note: str(a.note) ?? '', link: str(a.link) ?? '', auditedAt: str(a.auditedAt) }
        : null,
    };
  }
  for (const key of TASK_KEYS) {
    for (const [id, raw2] of Object.entries(t[key]) as unknown as [string, Record<string, unknown>][]) {
      const passedAt = str(raw2.passedAt);
      const v1Pass = fromV1 && key === 'sqlTasks' && !!passedAt;
      t[key][id] = {
        attempts: Number(raw2.attempts) || 0,
        passedAt,
        evidenceAt: v1Pass ? passedAt : str(raw2.evidenceAt),
        solutionViewedAt: str(raw2.solutionViewedAt),
        ...(raw2.pastedPass ? { pastedPass: true } : {}),
        ...(v1Pass || raw2.fromV1 ? { fromV1: true } : {}),
        ...reviewFields(raw2),
      };
    }
  }
  return t;
}

/**
 * Accepts any supported version and returns a v2 object.
 * - v1 (or no `version`): the single program becomes tracks["da-ae"]; SQL passes stay evidence but are flagged
 *   `fromV1` for audit; manual approvals keep their note but have no link, so they stop counting as evidence (Z2).
 * - version > PROGRESS_VERSION → error (file from a newer site)
 */
export function migrate(raw: unknown): ProgressData {
  if (!isObj(raw)) throw new Error('İlerleme dosyası bir JSON nesnesi olmalı.');
  const version = raw.version === undefined ? 1 : Number(raw.version);
  if (!Number.isInteger(version) || version < 1) throw new Error('Geçersiz "version" alanı.');
  if (version > PROGRESS_VERSION) throw new Error(`Dosya daha yeni bir sürümden (version ${version}); siteyi güncelle.`);
  const out = emptyProgress(new Date(0));
  out.updatedAt = str(raw.updatedAt) ?? str(raw.exportedAt) ?? out.updatedAt;
  if (str(raw.exportedAt)) out.exportedAt = raw.exportedAt as string;
  if (version === 1) {
    out.tracks[V1_TRACK] = normalizeTrack(raw, true);
  } else {
    out.activeTrack = str(raw.activeTrack) ?? V1_TRACK;
    if (isObj(raw.tracks))
      for (const [id, t] of Object.entries(raw.tracks)) if (isObj(t)) out.tracks[id] = normalizeTrack(t, false);
  }
  if (Array.isArray(raw.weeklyNotes)) out.weeklyNotes = raw.weeklyNotes as WeeklyNote[];
  return out;
}

const minIso = (...v: (string | null | undefined)[]) => v.filter((x): x is string => !!x).sort()[0] ?? null;
const maxIso = (...v: (string | null | undefined)[]) =>
  v
    .filter((x): x is string => !!x)
    .sort()
    .reverse()[0] ?? null;

function mergeTrack(win: TrackProgress | undefined, lose: TrackProgress | undefined): TrackProgress {
  const w = win ?? emptyTrackProgress();
  const l = lose ?? emptyTrackProgress();
  const out = emptyTrackProgress();
  for (const k of MAP_KEYS) (out as unknown as Record<string, unknown>)[k] = { ...l[k], ...w[k] };
  for (const key of TASK_KEYS) {
    for (const id of Object.keys(out[key])) {
      const x = w[key][id];
      const y = l[key][id];
      if (!x || !y) continue;
      // passes are evidence: never lost in a merge
      out[key][id] = {
        attempts: Math.max(x.attempts, y.attempts),
        passedAt: minIso(x.passedAt, y.passedAt),
        evidenceAt: minIso(x.evidenceAt, y.evidenceAt),
        solutionViewedAt: maxIso(x.solutionViewedAt, y.solutionViewedAt),
        ...(x.pastedPass || y.pastedPass ? { pastedPass: true } : {}),
        ...(x.fromV1 || y.fromV1 ? { fromV1: true } : {}),
        ...reviewFields((y.lastReviewAt ?? '') > (x.lastReviewAt ?? '') ? { ...y } : { ...x }),
      };
    }
  }
  out.assessment = w.assessment ?? l.assessment;
  return out;
}

/**
 * Merge two progress objects. Keys present on one side only are kept.
 * On conflict the side with the newer `updatedAt` wins — except SQL passes, which are sticky
 * (earliest passedAt/evidenceAt, max attempts), because a pass is evidence (K2).
 */
export function mergeProgress(a: ProgressData, b: ProgressData): ProgressData {
  const win = Date.parse(b.updatedAt) > Date.parse(a.updatedAt) ? b : a;
  const lose = win === a ? b : a;
  const out = emptyProgress(new Date(), win.activeTrack);
  out.updatedAt = win.updatedAt;
  for (const id of new Set([...Object.keys(a.tracks), ...Object.keys(b.tracks)])) {
    out.tracks[id] = mergeTrack(win.tracks[id], lose.tracks[id]);
  }
  const seen = new Set<string>();
  out.weeklyNotes = [...lose.weeklyNotes, ...win.weeklyNotes]
    .filter((n) => {
      const key = JSON.stringify([n.track ?? '', n.week, n.date, n.note]);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((x, y) => x.week - y.week || x.date.localeCompare(y.date));
  return out;
}

/** Z5: a correct check counts as evidence unless the solution was opened less than 24h before. */
export function passCountsAsEvidence(t: Pick<SqlTaskProgress, 'solutionViewedAt'> | undefined, now: Date): boolean {
  if (!t?.solutionViewedAt) return true;
  return now.getTime() - Date.parse(t.solutionViewedAt) >= SOLUTION_COOLDOWN_MS;
}

export function exportFileName(d: Date = new Date()): string {
  const p2 = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}.json`;
}
