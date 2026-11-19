// Rough, local pre-check of a spoken (transcribed) English answer. Not evidence and not a grade:
// it only flags the two things micro1 feedback named — structure and specificity — before Claude scores it.

export interface SpeechMetrics {
  words: number;
  durationSec: number;
  wpm: number | null;
  /** Step markers: "first", "second", "then", "finally", "step two", "1)", "2." … */
  steps: number;
  /** Concrete figures: digits, percentages, number words above one. */
  numbers: number;
  /** um, uh, erm, you know, basically, actually, like */
  fillers: number;
}

const STEP_WORDS =
  /\b(first(ly)?|second(ly)?|third(ly)?|fourth(ly)?|fifth|next|then|after that|finally|lastly|step (one|two|three|four|five|\d+))\b/gi;
const STEP_NUMERALS = /(^|\s)\d+[.)](?=\s)/g;
const DIGITS = /\b\d+(?:[.,]\d+)?%?/g;
const NUMBER_WORDS =
  /\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|hundred|thousand|million|billion|percent|half|double|twice)\b/gi;
const FILLERS = /\b(u+m+|u+h+|erm|you know|basically|actually|like)\b/gi;

const count = (s: string, re: RegExp) => (s.match(re) ?? []).length;

export function speechMetrics(text: string, durationSec: number): SpeechMetrics {
  const t = text.trim();
  const words = t ? t.split(/\s+/).length : 0;
  const stepNumerals = count(t, STEP_NUMERALS);
  return {
    words,
    durationSec,
    wpm: durationSec >= 10 && words ? Math.round(words / (durationSec / 60)) : null,
    steps: count(t, STEP_WORDS) + stepNumerals,
    numbers: count(t, DIGITS) - stepNumerals + count(t, NUMBER_WORDS),
    fillers: count(t, FILLERS),
  };
}

/** Short Turkish hints for the pre-check. */
export function speechHints(m: SpeechMetrics, targetSec: number): string[] {
  const hints: string[] = [];
  if (!m.words) return ['Henüz metin yok.'];
  if (m.steps < 3) hints.push(`Adım işareti az (${m.steps}). "First, … Second, … Third, … Finally, …" kalıbını kullan.`);
  if (m.numbers < 2) hints.push(`Sayı/metrik az (${m.numbers}). Her iddiayı bir sayıyla, oranla veya örnekle destekle.`);
  if (m.durationSec > targetSec)
    hints.push(`Süreyi aştın (${fmtSec(m.durationSec)} / hedef ${fmtSec(targetSec)}). Önce sonucu söyle, ayrıntıyı kısalt.`);
  if (m.fillers >= 5)
    hints.push(`Dolgu kelimesi çok (${m.fillers}: um, uh, like, you know…). Duraksamayı sessiz bırakmak daha iyi.`);
  if (!hints.length) hints.push("Ön kontrolde belirgin bir sorun yok. Asıl değerlendirme Claude'da.");
  return hints;
}

export function fmtSec(s: number): string {
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
}
