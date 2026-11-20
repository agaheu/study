// Z7: signals the weekly review prompt hands to Claude. Not proof of anything; reasons to ask a question.
import type { TrackContent } from './content';
import { evidenceStatus, moduleStatus } from './evidence';
import { isHttpsLink, type TrackProgress } from './progress-format';

export interface AuditFlag {
  level: 'warn' | 'info';
  code: string;
  text: string;
}

const BURST_WINDOW_MS = 5 * 60 * 1000;
const BURST_MIN = 3;

export function auditFlags(tc: TrackContent, tp: TrackProgress): AuditFlag[] {
  const flags: AuditFlag[] = [];

  const groups = [
    { label: 'SQL', items: tc.sqlTasks.map((t) => ({ id: t.id, title: t.title })), prog: tp.sqlTasks, code: 'sql' },
    { label: 'Python', items: tc.pythonExercises.map((t) => ({ id: t.id, title: t.title })), prog: tp.python, code: 'py' },
  ];
  for (const g of groups) {
    for (const it of g.items) {
      const s = g.prog[it.id];
      if (!s) continue;
      const name = `${g.label} "${it.title}"`;
      if (s.passedAt && !s.evidenceAt)
        flags.push({
          level: 'info',
          code: `${g.code}-solution-viewed`,
          text: `${name}: çözüm görüldükten sonra geçildi; kanıt sayılmadı (24 saat sonra boş editörde yeniden çözülmeli).`,
        });
      if (s.evidenceAt && s.pastedPass)
        flags.push({
          level: 'warn',
          code: `${g.code}-pasted`,
          text: `${name}: kanıt geçişi editöre büyük bir yapıştırmadan hemen sonra geldi.`,
        });
      if (s.evidenceAt && s.fromV1)
        flags.push({
          level: 'warn',
          code: `${g.code}-v1`,
          text: `${name}: eski (v1) kayıttan geliyor; o sürüm çözüme bakılıp bakılmadığını kaydetmiyordu.`,
        });
    }
    const passes = g.items
      .map((x) => ({ id: x.id, at: g.prog[x.id]?.evidenceAt }))
      .filter((x): x is { id: string; at: string } => !!x.at)
      .sort((a, b) => a.at.localeCompare(b.at));
    for (let i = 0; i + BURST_MIN - 1 < passes.length; i++) {
      const j = i + BURST_MIN - 1;
      if (Date.parse(passes[j].at) - Date.parse(passes[i].at) <= BURST_WINDOW_MS) {
        let k = j;
        while (k + 1 < passes.length && Date.parse(passes[k + 1].at) - Date.parse(passes[i].at) <= BURST_WINDOW_MS) k++;
        const ids = passes.slice(i, k + 1).map((x) => x.id);
        flags.push({
          level: 'warn',
          code: `${g.code}-burst`,
          text: `${g.label} görevleri ${ids.join(', ')} 5 dakika içinde art arda geçildi.`,
        });
        i = k;
      }
    }
  }

  for (const m of tc.modules) {
    const ev = evidenceStatus(m, tp);
    if (ev.manualMissingLink)
      flags.push({
        level: 'warn',
        code: 'manual-no-link',
        text: `Modül ${m.id}: manuel onayda geçerli link yok; kanıt sayılmadı.`,
      });
    else if (ev.needsManual && ev.manual && isHttpsLink(ev.manual.link) && !ev.manual.auditedAt)
      flags.push({
        level: 'warn',
        code: 'manual-unaudited',
        text: `Modül ${m.id}: manuel onay (${ev.manual?.date}) henüz haftalık değerlendirmede denetlenmedi. Link: ${ev.manual?.link}`,
      });
    if (moduleStatus(m, tp) === 'self-done')
      flags.push({ level: 'info', code: 'self-done', text: `Modül ${m.id}: "bitirdim" beyanı var, kanıt yok.` });
  }
  // Z6: weekly reviews
  const titleOf = (kind: 'sqlTasks' | 'python', id: string) =>
    (kind === 'sqlTasks' ? tc.sqlTasks : tc.pythonExercises).find((x) => x.id === id)?.title ?? id;
  for (const kind of ['sqlTasks', 'python'] as const) {
    for (const [id, t] of Object.entries(tp[kind])) {
      if (t.suspended)
        flags.push({
          level: 'warn',
          code: 'review-suspended',
          text: `"${titleOf(kind, id)}": haftalık tekrarda üst üste ${t.reviewFails ?? 2} kez başarısız; kanıt askıya alındı (lab'da yeniden çözülmeli).`,
        });
    }
  }
  const weeks = Object.keys(tp.reviews ?? {})
    .sort()
    .slice(-4);
  for (const w of weeks) {
    const r = tp.reviews[w];
    const name = `"${titleOf(r.kind, r.id)}"`;
    if (r.status === 'missed')
      flags.push({ level: 'warn', code: 'review-missed', text: `${w} tekrarı (${name}) yapılmadı; başarısız sayıldı.` });
    else if (r.status === 'failed')
      flags.push({ level: 'warn', code: 'review-failed', text: `${w} tekrarında (${name}) pes edildi; başarısız sayıldı.` });
    else if (r.status === 'passed' && r.pasted)
      flags.push({
        level: 'warn',
        code: 'review-pasted',
        text: `${w} tekrarı (${name}) büyük bir yapıştırmadan hemen sonra geçildi.`,
      });
  }

  for (const [id, m] of Object.entries(tp.mock)) {
    if (m.transcript && !m.score)
      flags.push({
        level: 'info',
        code: 'mock-unscored',
        text: `Sesli cevap ${id}: transkript kaydedildi, Claude puanı girilmedi.`,
      });
  }
  const scored = Object.values(tp.mock).filter((m) => m.score);
  if (scored.length) {
    const avg = (k: 'structure' | 'specificity') => (scored.reduce((a, m) => a + m.score![k], 0) / scored.length).toFixed(1);
    flags.push({
      level: 'info',
      code: 'mock-scores',
      text: `Sesli cevap puan ortalaması (${scored.length} cevap): Yapı ${avg('structure')}/5 · Spesifiklik ${avg('specificity')}/5.`,
    });
  }
  return flags;
}
