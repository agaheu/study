import type { AuditFlag } from './audit';

/** Text copied by "İlerleme raporunu Claude'a gönder": prompt + audit flags + progress JSON. */
export function buildReviewText(prompt: string, flags: AuditFlag[], progressJson: string): string {
  const lines = flags.length ? flags.map((f) => `- [${f.level === 'warn' ? 'uyarı' : 'bilgi'}] ${f.text}`).join('\n') : '- yok';
  return (
    `${prompt}\n\n` +
    `Denetim işaretleri (site tarafından otomatik çıkarıldı; kanıt değil, soru sorma sebebi):\n${lines}\n\n` +
    '```json\n' +
    progressJson +
    '```'
  );
}
