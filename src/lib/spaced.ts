// Z6: weekly re-verification of evidenced lab tasks (spaced review). Pure functions; the store applies them.
import type { TrackContent } from './content';
import type { ReviewKind, SqlTaskProgress, TrackProgress } from './progress-format';

export const REVIEW_MIN_AGE_MS = 7 * 24 * 60 * 60 * 1000;
export const SUSPEND_AFTER_FAILS = 2;

export interface ReviewCandidate {
  kind: ReviewKind;
  id: string;
  title: string;
  lastVerified: string;
  fails: number;
}

const later = (a?: string | null, b?: string | null) => ((a ?? '') > (b ?? '') ? (a ?? null) : (b ?? null));

/** Last time the task was proven: first evidence or last successful review. */
export const lastVerified = (t: SqlTaskProgress) => later(t.evidenceAt, t.lastReviewAt);

/** Evidenced, not suspended, last proven at least 7 days ago. */
export function reviewPool(tc: TrackContent, tp: TrackProgress, now: Date): ReviewCandidate[] {
  const items: { kind: ReviewKind; id: string; title: string }[] = [
    ...tc.sqlTasks.map((t) => ({ kind: 'sqlTasks' as const, id: t.id, title: t.title })),
    ...tc.pythonExercises.filter((x) => x.check).map((x) => ({ kind: 'python' as const, id: x.id, title: x.title })),
  ];
  const out: ReviewCandidate[] = [];
  for (const it of items) {
    const t = tp[it.kind][it.id];
    if (!t?.evidenceAt || t.suspended) continue;
    const lv = lastVerified(t)!;
    if (now.getTime() - Date.parse(lv) < REVIEW_MIN_AGE_MS) continue;
    out.push({ ...it, lastVerified: lv, fails: t.reviewFails ?? 0 });
  }
  return out;
}

/** A task that failed its last review comes first; otherwise the one proven longest ago (content order breaks ties). */
export function pickReview(tc: TrackContent, tp: TrackProgress, now: Date): ReviewCandidate | null {
  const pool = reviewPool(tc, tp, now);
  if (!pool.length) return null;
  return [...pool].sort((a, b) => b.fails - a.fails || a.lastVerified.localeCompare(b.lastVerified))[0];
}

/** Mutates the task: a pass resets the failure count, the second consecutive failure suspends the evidence. */
export function applyReviewOutcome(t: SqlTaskProgress, passed: boolean, nowIso: string): void {
  if (passed) {
    t.lastReviewAt = nowIso;
    delete t.reviewFails;
    delete t.suspended;
    return;
  }
  t.reviewFails = (t.reviewFails ?? 0) + 1;
  if (t.reviewFails >= SUSPEND_AFTER_FAILS) t.suspended = true;
}
