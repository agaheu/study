// Placement rule, ported 1:1 from legacy calc(): modules are walked in order; a module is skippable
// by self-assessment only while every earlier module was skippable too. K2 adds: a declared skip
// only counts once the module's evidence is in place.
import type { Assessment } from '../types';

export type Levels = Record<string, number | undefined>;

export interface PlacementResult {
  complete: boolean;
  answered: number;
  total: number;
  declaredStart: number;
  declaredStartWeek: number;
  /** Modules skippable by declaration (before declaredStart). */
  skippable: number[];
  /** Skippable by declaration but no evidence yet → cannot be skipped. */
  blocked: number[];
  /** Effective start module after the evidence check. */
  start: number;
  startWeek: number;
  durationWeeks: number;
  /** Skill names with level <= 1. */
  gaps: string[];
}

export function ruleSatisfied(a: Assessment, moduleId: number, levels: Levels): boolean {
  const rule = a.rules.find((r) => r.moduleId === moduleId);
  if (!rule || rule.requires.length === 0) return false;
  return rule.requires.every((q) => (levels[q.skill] ?? -1) >= q.min);
}

export function place(
  a: Assessment,
  moduleOrder: number[],
  levels: Levels,
  evidenced: (moduleId: number) => boolean = () => false,
  totalWeeks = 20,
): PlacementResult {
  const answered = a.skills.filter((s) => levels[s.key] !== undefined).length;
  const total = a.skills.length;

  const skippable: number[] = [];
  let declaredStart: number | null = null;
  for (const m of moduleOrder) {
    if (declaredStart === null && ruleSatisfied(a, m, levels)) skippable.push(m);
    else if (declaredStart === null) declaredStart = m;
  }
  if (declaredStart === null) declaredStart = moduleOrder[moduleOrder.length - 1];

  const blocked = skippable.filter((m) => !evidenced(m));
  const start = blocked.length ? blocked[0] : declaredStart;
  const week = (m: number) => a.moduleStartWeek[String(m)] ?? 1;

  return {
    complete: answered === total,
    answered,
    total,
    declaredStart,
    declaredStartWeek: week(declaredStart),
    skippable,
    blocked,
    start,
    startWeek: week(start),
    durationWeeks: totalWeeks + 1 - week(start),
    gaps: a.skills.filter((s) => (levels[s.key] ?? 0) <= 1).map((s) => s.name),
  };
}
