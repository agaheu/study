// K2: a module counts as "evidenced" only when its evidence condition holds.
import type { EvidencePartDef, Module } from '../types';
import { isHttpsLink, type ManualApproval, type ModuleStatus, type TrackProgress } from './progress-format';

export interface EvidencePartStatus {
  kind: EvidencePartDef['kind'];
  required: string[];
  passed: string[];
  ok: boolean;
}

export interface EvidenceStatus {
  /** Every part holds. */
  ok: boolean;
  parts: EvidencePartStatus[];
  /** True if any part is manual. */
  needsManual: boolean;
  manual: ManualApproval | null;
  /** Manual approval saved without a valid link (does not count). */
  manualMissingLink: boolean;
}

export function evidenceParts(m: Module): EvidencePartDef[] {
  return m.evidence.kind === 'all' ? m.evidence.parts : [m.evidence];
}

export function evidenceStatus(m: Module, p: TrackProgress): EvidenceStatus {
  const manual = p.modules[m.id]?.manualApproval ?? null;
  const linked = !!manual && isHttpsLink(manual.link);
  const parts = evidenceParts(m).map((d): EvidencePartStatus => {
    if (d.kind === 'manual') return { kind: 'manual', required: [], passed: [], ok: linked };
    const passed = d.ref.filter((id) =>
      d.kind === 'sql-tasks'
        ? !!p.sqlTasks[id]?.evidenceAt
        : d.kind === 'python'
          ? !!p.python[id]?.evidenceAt
          : !!p.quiz[id]?.correct,
    );
    return { kind: d.kind, required: d.ref, passed, ok: passed.length === d.ref.length };
  });
  const needsManual = parts.some((x) => x.kind === 'manual');
  return {
    ok: parts.every((x) => x.ok),
    parts,
    needsManual,
    manual,
    manualMissingLink: needsManual && !!manual && !linked,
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

export const PART_LABEL: Record<EvidencePartDef['kind'], string> = {
  'sql-tasks': 'SQL görevi kanıtlı geçti',
  python: 'Python alıştırması kanıtlı geçti',
  quiz: 'quiz sorusu doğru',
  manual: 'manuel onay (Claude + çıktı linki)',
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
