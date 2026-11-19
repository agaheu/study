import { describe, expect, it } from 'vitest';
import { fmtSec, speechHints, speechMetrics } from '../src/lib/speech-metrics';

const good =
  'First, I would clarify the metric: approved reports divided by total, by report date. Second, I check the data pipeline for delays. ' +
  'Third, I segment by depot and component; the drop was 12 percent in two depots. Finally, I recommend one process fix and monitor it for 4 weeks.';

describe('sesli anlatım ön kontrolü', () => {
  it('yapılı ve sayılı cevap', () => {
    const m = speechMetrics(good, 95);
    expect(m.steps).toBe(4);
    expect(m.numbers).toBeGreaterThanOrEqual(4);
    expect(m.fillers).toBe(0);
    expect(m.wpm).toBe(Math.round(m.words / (95 / 60)));
    expect(speechHints(m, 120)).toEqual(["Ön kontrolde belirgin bir sorun yok. Asıl değerlendirme Claude'da."]);
  });

  it('yapısız, sayısız, uzun ve dolgulu cevap için ipuçları', () => {
    const bad =
      'Um so basically I would look at the data and um like you know check things and uh see what happened, actually it depends, like, um.';
    const m = speechMetrics(bad, 200);
    expect(m.steps).toBe(0);
    expect(m.numbers).toBe(0);
    expect(m.fillers).toBeGreaterThanOrEqual(5);
    const hints = speechHints(m, 120).join('\n');
    expect(hints).toContain('Adım işareti az (0)');
    expect(hints).toContain('Sayı/metrik az (0)');
    expect(hints).toContain('Süreyi aştın (3:20 / hedef 2:00)');
    expect(hints).toContain('Dolgu kelimesi çok');
  });

  it('"1) 2)" adımları sayı değil adım sayılır; kısa sürede hız hesaplanmaz', () => {
    const m = speechMetrics('1) clarify the metric 2) segment by depot 3) quantify 40 percent', 5);
    expect(m.steps).toBe(3);
    expect(m.numbers).toBe(2);
    expect(m.wpm).toBeNull();
    expect(speechMetrics('', 0).words).toBe(0);
    expect(fmtSec(65)).toBe('1:05');
  });
});
