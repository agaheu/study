import type { Diagnostic } from '../types';

/** Same text format as the legacy "Cevaplarımı kopyala" button. */
export function formatDiagnosticAnswers(d: Diagnostic, answers: string[]): string {
  return (
    `${d.title} — teşhis cevaplarım\n` +
    d.questions.map((_, i) => `${i + 1}) ${(answers[i] || '(boş)').trim()}`).join('\n') +
    `\n\nLütfen değerlendir: her soruya doğru/eksik/yanlış ver, zayıf konular için mini ders + 1 uygulama ile devam et.`
  );
}
