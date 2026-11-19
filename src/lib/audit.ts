// Z7: signals the weekly review prompt hands to Claude. Not proof of anything; reasons to ask a question.
import type { TrackContent } from './content';
import { evidenceStatus, moduleStatus } from './evidence';
import type { TrackProgress } from './progress-format';

export interface AuditFlag {
  level: 'warn' | 'info';
  code: string;
  text: string;
}

const BURST_WINDOW_MS = 5 * 60 * 1000;
const BURST_MIN = 3;

export function auditFlags(tc: TrackContent, tp: TrackProgress): AuditFlag[] {
  const flags: AuditFlag[] = [];
  const title = (id: string) => tc.sqlTasks.find((t) => t.id === id)?.title ?? id;

  for (const t of tc.sqlTasks) {
    const s = tp.sqlTasks[t.id];
    if (!s) continue;
    if (s.passedAt && !s.evidenceAt)
      flags.push({
        level: 'info',
        code: 'sql-solution-viewed',
        text: `SQL "${title(t.id)}": çözüm görüldükten sonra geçildi; kanıt sayılmadı (24 saat sonra boş editörde yeniden çözülmeli).`,
      });
    if (s.evidenceAt && s.pastedPass)
      flags.push({
        level: 'warn',
        code: 'sql-pasted',
        text: `SQL "${title(t.id)}": kanıt geçişi editöre büyük bir yapıştırmadan hemen sonra geldi.`,
      });
    if (s.evidenceAt && s.fromV1)
      flags.push({
        level: 'warn',
        code: 'sql-v1',
        text: `SQL "${title(t.id)}": eski (v1) kayıttan geliyor; o sürüm çözüme bakılıp bakılmadığını kaydetmiyordu.`,
      });
  }

  const passes = tc.sqlTasks
    .map((t) => ({ id: t.id, at: tp.sqlTasks[t.id]?.evidenceAt }))
    .filter((x): x is { id: string; at: string } => !!x.at)
    .sort((a, b) => a.at.localeCompare(b.at));
  for (let i = 0; i + BURST_MIN - 1 < passes.length; i++) {
    const j = i + BURST_MIN - 1;
    if (Date.parse(passes[j].at) - Date.parse(passes[i].at) <= BURST_WINDOW_MS) {
      let k = j;
      while (k + 1 < passes.length && Date.parse(passes[k + 1].at) - Date.parse(passes[i].at) <= BURST_WINDOW_MS) k++;
      const ids = passes.slice(i, k + 1).map((x) => x.id);
      flags.push({ level: 'warn', code: 'sql-burst', text: `SQL görevleri ${ids.join(', ')} 5 dakika içinde art arda geçildi.` });
      i = k;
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
    else if (ev.kind === 'manual' && ev.ok && !ev.manual?.auditedAt)
      flags.push({
        level: 'warn',
        code: 'manual-unaudited',
        text: `Modül ${m.id}: manuel onay (${ev.manual?.date}) henüz haftalık değerlendirmede denetlenmedi. Link: ${ev.manual?.link}`,
      });
    if (moduleStatus(m, tp) === 'self-done')
      flags.push({ level: 'info', code: 'self-done', text: `Modül ${m.id}: "bitirdim" beyanı var, kanıt yok.` });
  }
  return flags;
}
