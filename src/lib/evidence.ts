// K2: a module counts as "evidenced" only when its evidence condition holds.
import type { Module } from '../types';
import { isHttpsLink, type ManualApproval, type ModuleStatus, type TrackProgress } from './progress-format';

export interface EvidenceStatus {
  kind: Module['evidence']['kind'];
  required: string[];
  passed: string[];
  ok: boolean;
  manual: ManualApproval | null;
  /** Manual approval saved without a valid link (does not count). */
  manualMissingLink: boolean;
}

export function evidenceStatus(m: Module, p: TrackProgress): EvidenceStatus {
  const manual = p.modules[m.id]?.manualApproval ?? null;
  if (m.evidence.kind === 'manual') {
    const linked = !!manual && isHttpsLink(manual.link);
    return { kind: 'manual', required: [], passed: [], ok: linked, manual, manualMissingLink: !!manual && !linked };
  }
  const passed =
    m.evidence.kind === 'sql-tasks'
      ? m.evidence.ref.filter((id) => !!p.sqlTasks[id]?.evidenceAt)
      : m.evidence.ref.filter((id) => !!p.quiz[id]?.correct);
  return {
    kind: m.evidence.kind,
    required: m.evidence.ref,
    passed,
    ok: passed.length === m.evidence.ref.length,
    manual,
    manualMissingLink: false,
  };
}

export function moduleStatus(m: Module, p: TrackProgress): ModuleStatus {
  if (evidenceStatus(m, p).ok) return 'evidenced';
  return p.modules[m.id]?.status ?? 'not-started';
}

export const STATUS_LABEL: Record<ModuleStatus, string> = {
  'not-started': 'Başlanmadı',
  'in-progress': 'Devam ediyor',
  'self-done': 'Bitirdim (beyan)',
  evidenced: 'Kanıtlı tamam',
};

/** "12-15 saat" → 13.5, "10-12 saat + başvurular" → 11, "6 saat" → 6. Used to weight evidenced progress. */
export function parseHours(h: string): number {
  const m = /(\d+(?:[.,]\d+)?)(?:\s*[-–]\s*(\d+(?:[.,]\d+)?))?/.exec(h);
  if (!m) return 1;
  const a = Number(m[1].replace(',', '.'));
  const b = m[2] ? Number(m[2].replace(',', '.')) : a;
  return (a + b) / 2;
}

/** Z1: share of module hours that are evidenced (0–100). */
export function evidencedPercent(modules: Module[], p: TrackProgress): number {
  const total = modules.reduce((s, m) => s + parseHours(m.hours), 0);
  if (!total) return 0;
  const done = modules.filter((m) => evidenceStatus(m, p).ok).reduce((s, m) => s + parseHours(m.hours), 0);
  return Math.round((100 * done) / total);
}
