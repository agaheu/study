import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { extract } from '../scripts/extract-legacy.mjs';
import { decodeEntities, getConst, readLegacy } from '../scripts/lib/legacy.mjs';
import { validateContent } from '../scripts/validate-content.mjs';
import * as C from '../src/lib/content';
import { formatDiagnosticAnswers } from '../src/lib/diagnostic-format';
import { renderMarkdownPage } from '../src/lib/page';

const readJson = (rel: string) => JSON.parse(readFileSync(new URL(`../content/${rel}`, import.meta.url), 'utf8'));
const T = 'tracks/da-ae/';
const da = C.getTrack('da-ae');

describe('content/ şema doğrulaması', () => {
  it('tüm dosyalar şemaya uyar, çapraz referanslar tutarlı', () => {
    expect(validateContent().errors).toEqual([]);
  });
});

describe('sayılar (legacy ile eşit)', () => {
  it('tracks/da-ae/modules/index.json 13 modül (0-12)', () => {
    expect(readJson(T + 'modules/index.json').modules.map((m: { id: number }) => m.id)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    ]);
    expect(da.modules).toHaveLength(13);
  });
  it('sql-tasks.json 10', () => expect(readJson(T + 'sql-tasks.json')).toHaveLength(10));
  it('quiz.json 21', () => expect(readJson(T + 'quiz.json')).toHaveLength(21));
  it('flashcards.json 24', () => expect(readJson(T + 'flashcards.json')).toHaveLength(24));
  it('mock-interview.json 10', () => expect(readJson(T + 'mock-interview.json')).toHaveLength(10));
  it('python-exercises.json 6', () => expect(readJson(T + 'python-exercises.json')).toHaveLength(6));
  // Görev tanımı 42 diyor; legacy/index.html'de 41 kurs var (DECISIONS.md D-01).
  it('courses.json 41 (= legacy COURSES)', () => {
    const { script } = readLegacy();
    expect((getConst(script, 'COURSES') as unknown[]).length).toBe(41);
    expect(readJson('courses.json')).toHaveLength(41);
  });
  it('program.json 20 hafta, 80 madde', () => {
    const p = readJson(T + 'program.json');
    expect(p.weeks).toHaveLength(20);
    expect(p.weeks.reduce((a: number, w: { items: string[] }) => a + w.items.length, 0)).toBe(80);
  });
  it('diagnostics: her modül için bir dosya', () => {
    const ids = (t: typeof da) => t.diagnostics.map((d) => d.moduleId).sort((a, b) => a - b);
    expect(ids(da)).toEqual(da.modules.map((m) => m.id));
    expect(ids(C.getTrack('de'))).toEqual(C.getTrack('de').modules.map((m) => m.id));
  });
  it('DE quiz ve flashcard dolu', () => {
    const de = C.getTrack('de');
    expect(de.quiz).toHaveLength(24);
    expect(de.flashcards).toHaveLength(33);
  });
  it('sources.json 49 link', () => expect(readJson('sources.json')).toHaveLength(49));
});

describe('legacy metin eşitliği', () => {
  const extracted = extract() as Record<string, unknown>;

  it.each(Object.keys(extracted))('%s legacy çıkarımını içerir', (file) => {
    const legacy = extracted[file];
    const current = readJson(file);
    if (Array.isArray(legacy)) {
      // content may grow; every legacy item must still be there unchanged
      for (const item of legacy as { id?: string; url?: string }[]) {
        const key = item.id ?? item.url;
        expect(current.find((x: { id?: string; url?: string }) => (x.id ?? x.url) === key)).toEqual(item);
      }
    } else {
      expect(current).toEqual(legacy);
    }
  });

  const textNodes = (html: string) =>
    html
      .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '')
      .split(/<[^>]+>/)
      .map((s) => decodeEntities(s).replace(/\s+/g, ' ').trim())
      .filter((s) => s.length > 1);
  const pageText = (name: string) =>
    [C.page(name).meta.title, ...textNodes(renderMarkdownPage(C.page(name)))].join(' ').replace(/\s+/g, ' ');

  it.each([
    ['ozet', 'v-ozet'],
    ['piyasa', 'v-piyasa'],
  ])('pages/%s.md legacy #%s metninin tamamını içerir', (name, id) => {
    const { html } = readLegacy();
    const start = html.indexOf(`id="${id}"`);
    const section = html.slice(html.indexOf('>', start) + 1, html.indexOf('</section>', start));
    const rendered = pageText(name);
    const missing = textNodes(section).filter((t) => !rendered.includes(t));
    expect(missing).toEqual([]);
  });

  it('doğrulanmadı / tek kaynak işaretleri korunur', () => {
    const all = pageText('piyasa') + ' ' + JSON.stringify(C.courses);
    for (const s of [
      'tek kaynak, doğrulanmadı',
      '(tek kaynak)',
      'doğrulanmadı; Microsoft sayfasından kontrol et',
      'fiyat doğrulanmadı',
      'sayfadan doğrulanamadı',
      'doğrula',
    ]) {
      expect(all).toContain(s);
    }
    expect(C.courses.filter((c) => !c.verified).map((c) => c.id)).toEqual(['c16', 'c29']);
  });
});

describe('teşhis kopyalama formatı', () => {
  it('legacy dcopy formatı ile aynı', () => {
    const d = da.diagnostics.find((x) => x.moduleId === 1)!;
    const answers = ['WHERE önce, HAVING sonra ', '', 'IS NULL'];
    const legacy =
      `${d.title} — teşhis cevaplarım\n` +
      d.questions.map((_, i) => `${i + 1}) ${(answers[i] || '(boş)').trim()}`).join('\n') +
      `\n\nLütfen değerlendir: her soruya doğru/eksik/yanlış ver, zayıf konular için mini ders + 1 uygulama ile devam et.`;
    expect(formatDiagnosticAnswers(d, answers)).toBe(legacy);
    expect(legacy).toContain(
      'Modül 1 — SQL temelleri — teşhis cevaplarım\n1) WHERE önce, HAVING sonra\n2) (boş)\n3) IS NULL\n4) (boş)\n5) (boş)',
    );
  });
});
