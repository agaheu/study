// K2: a module counts as "evidenced" only when its evidence condition holds.
import type { Module } from '../types';
import type { ModuleStatus, ProgressData } from './progress-format';

export interface EvidenceStatus {
  kind: Module['evidence']['kind'];
  required: string[];
  passed: string[];
  ok: boolean;
  manual: { date: string; note: string } | null;
}

export function evidenceStatus(m: Module, p: ProgressData): EvidenceStatus {
  const manual = p.modules[m.id]?.manualApproval ?? null;
  if (m.evidence.kind === 'manual') {
    return { kind: 'manual', required: [], passed: [], ok: !!manual, manual };
  }
  const passed =
    m.evidence.kind === 'sql-tasks'
      ? m.evidence.ref.filter((id) => !!p.sqlTasks[id]?.passedAt)
      : m.evidence.ref.filter((id) => !!p.quiz[id]?.correct);
  return { kind: m.evidence.kind, required: m.evidence.ref, passed, ok: passed.length === m.evidence.ref.length, manual };
}

export function moduleStatus(m: Module, p: ProgressData): ModuleStatus {
  if (evidenceStatus(m, p).ok) return 'evidenced';
  return p.modules[m.id]?.status ?? 'not-started';
}

export const STATUS_LABEL: Record<ModuleStatus, string> = {
  'not-started': 'Başlanmadı',
  'in-progress': 'Devam ediyor',
  'self-done': 'Bitirdim (beyan)',
  evidenced: 'Kanıtlı tamam',
};
