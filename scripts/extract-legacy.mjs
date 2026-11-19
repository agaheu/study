// One-off, idempotent: legacy/index.html -> content/*.json
// Texts are carried over verbatim; only metadata (ids, moduleId, evidence…) is added here.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readLegacy, getConst, decodeEntities, htmlToMd } from './lib/legacy.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = (rel, data) => {
  const p = join(root, 'content', rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, JSON.stringify(data, null, 2) + '\n');
};
export const TRACK = 'da-ae';
const pad = (n, w = 2) => String(n).padStart(w, '0');

const MODULE_SLUGS = [
  'temeller',
  'sql-temelleri',
  'ileri-sql',
  'veri-modelleme',
  'excel-sheets',
  'power-bi-dax',
  'python-pandas',
  'istatistik',
  'veri-kalitesi-iletisim',
  'git-portfolyo',
  'dbt-bigquery',
  'orkestrasyon',
  'sertifika-basvuru',
];
const manual = { kind: 'manual', ref: [] };
const EVIDENCE = {
  0: { kind: 'all', parts: [{ kind: 'python', ref: ['py01'] }, manual] },
  1: { kind: 'sql-tasks', ref: ['1', '2', '3', '4', '5'] },
  2: { kind: 'sql-tasks', ref: ['6', '7', '8', '9', '10'] },
  6: { kind: 'all', parts: [{ kind: 'python', ref: ['py01', 'py02', 'py03', 'py04', 'py05', 'py06'] }, manual] },
  7: { kind: 'all', parts: [{ kind: 'python', ref: ['py06', 'py07', 'py08', 'py09'] }, manual] },
};
// Automatic check for Python exercises (Faz 2). `setup`: exercises whose reference code runs first
// (they build on each other). `vars`: result variables compared with the reference run.
const PY_REF_06 = [
  'import math',
  '_g = df.groupby("depot_id")["approved"].agg(["sum", "count", "mean"])',
  '# several depots can tie for the highest/lowest rate; any of those pairs is a correct choice',
  '_vkm_candidates = []',
  'for _, h in _g[_g["mean"] == _g["mean"].max()].iterrows():',
  '    for _, l in _g[_g["mean"] == _g["mean"].min()].iterrows():',
  '        x1, n1, x2, n2 = h["sum"], h["count"], l["sum"], l["count"]',
  '        pp = (x1 + x2) / (n1 + n2)',
  '        z = (x1 / n1 - x2 / n2) / math.sqrt(pp * (1 - pp) * (1 / n1 + 1 / n2))',
  '        _vkm_candidates.append({"stat": z, "p": math.erfc(abs(z) / math.sqrt(2))})',
].join('\n');
const PY_CHECK = [
  { setup: [], vars: [{ name: 'df', dtypes: { report_date: 'datetime64', approved: 'bool' } }] },
  { setup: ['py01'], vars: [{ name: 'out' }] },
  { setup: ['py01'], vars: [{ name: 'last' }] },
  { setup: ['py01'], vars: [{ name: 'm' }] },
  { setup: ['py01'], vars: [{ name: 'df', columns: ['report_id', 'depot_avg', 'dev'] }] },
  {
    setup: ['py01'],
    vars: [
      { name: 'stat', tolerance: 0.01, abs: true },
      { name: 'p', tolerance: 0.001 },
    ],
    reference: PY_REF_06,
  },
];
// moduleId metadata for lab items (see DECISIONS.md)
const QUIZ_MODULE = [1, 2, 1, 2, 2, 3, 3, 3, 5, 5, 6, 6, 7, 7, 7, 11, 10, 10, 11, 8, 8];
const FC_MODULE = [3, 3, 3, 3, 2, 2, 1, 11, 10, 10, 10, 11, 11, 8, 5, 5, 7, 7, 7, 7, 1, 2, 8, 8];
const MOCK_MODULE = [8, 2, 5, 12, 3, 11, 10, 11, 2, 12];
const PY_MODULE = [6, 6, 6, 6, 6, 7];
// Python exercise descriptions: [description, expectedOutputNote] split of the legacy `d` text.
const PY_SPLIT = [
  ['Beklenen: df.dtypes çıktısında report_date datetime64, approved bool.'],
  ['Sandbox görev 9 ile aynı sayılar çıkmalı.'],
  ['Sandbox görev 6 ile karşılaştır.'],
  ['Sandbox görev 7 ile aynı.'],
  [],
  [],
];
const UNVERIFIED = /doğrulanamadı|doğrulanmadı|doğrula\b|doğrula\)/;
const PRICING = { free: 'free', part: 'partial', paid: 'paid' };
const SOURCE_CATEGORIES = {
  src1: 'İlan analizleri ve piyasa',
  src2: 'Mülakat ve işe alım yorumları',
  src3: 'Sertifikalar',
  src4: 'Remote / global istihdam',
  src5: 'Kurs sayfaları',
};

export function extract() {
  const { script } = readLegacy();
  const C = (n) => getConst(script, n);
  const result = {};

  // courses
  result['courses.json'] = C('COURSES').map((c, i) => {
    const verified = !UNVERIFIED.test(c.d);
    return {
      id: 'c' + pad(i + 1),
      name: c.n,
      provider: c.p,
      pricing: PRICING[c.t],
      topic: c.c,
      description: c.d,
      url: c.u,
      verified,
      ...(verified ? {} : { verifyNote: 'Açıklamada doğrulanmadığı belirtiliyor; kaynak sayfasından kontrol et.' }),
    };
  });

  // modules
  const modules = C('MODULES');
  result['modules/index.json'] = {
    modules: modules.map((m) => ({ id: m.id, slug: MODULE_SLUGS[m.id], file: `${pad(m.id)}-${MODULE_SLUGS[m.id]}.json` })),
  };
  for (const m of modules) {
    result[`modules/${pad(m.id)}-${MODULE_SLUGS[m.id]}.json`] = {
      id: m.id,
      slug: MODULE_SLUGS[m.id],
      title: m.t,
      hours: m.h,
      goal: decodeEntities(m.g),
      topics: m.k.map(decodeEntities),
      notes: htmlToMd(m.n),
      practice: m.e.map(decodeEntities),
      doneCriteria: decodeEntities(m.d),
      claudePrompt: m.p,
      prerequisites: m.id === 0 ? [] : [m.id - 1],
      evidence: EVIDENCE[m.id] ?? { kind: 'manual', ref: [] },
    };
  }

  // sql tasks (the free-mode entry with s:null is UI, not content)
  result['sql-tasks.json'] = C('TASKS')
    .filter((t) => t.s)
    .map((t, i) => {
      const cols = /Sütunlar: ([^.(]+)/.exec(t.d)[1];
      return {
        id: String(i + 1),
        title: t.t,
        description: t.d,
        expectedColumns: cols.split(',').map((s) => s.trim()),
        solution: t.s,
        difficulty: i < 5 ? 'temel' : 'ileri',
        moduleId: i < 5 ? 1 : 2,
      };
    });

  result['quiz.json'] = C('QUIZ').map((q, i) => ({
    id: 'q' + pad(i + 1),
    category: q.c,
    question: q.q,
    options: q.o,
    answerIndex: q.a,
    explanation: q.e,
    moduleId: QUIZ_MODULE[i],
  }));

  result['flashcards.json'] = C('FC').map(([term, definition], i) => ({
    id: 'fc' + pad(i + 1),
    term,
    definition,
    moduleId: FC_MODULE[i],
  }));

  result['mock-interview.json'] = C('MOCK').map((m, i) => ({
    id: 'm' + pad(i + 1),
    role: m.r,
    question: m.q,
    answerSkeleton: m.a,
    moduleId: MOCK_MODULE[i],
  }));

  result['python-exercises.json'] = C('PY').map((p, i) => {
    const [note] = PY_SPLIT[i];
    const description = note ? p.d.replace(note, '').trim() : p.d;
    if (note && !p.d.includes(note)) throw new Error('PY split mismatch ' + i);
    return {
      id: 'py' + pad(i + 1),
      title: p.t,
      description,
      solution: p.s,
      expectedOutputNote: note ?? '',
      moduleId: PY_MODULE[i],
      check: PY_CHECK[i],
    };
  });

  for (const d of C('DIAG')) {
    result[`diagnostics/${pad(d.m)}.json`] = {
      moduleId: d.m,
      title: d.t,
      questions: d.q.map((q, i) => ({
        id: `d${d.m}-${i + 1}`,
        prompt: htmlToMd(q.q),
        ...(q.c ? { code: q.c } : {}),
        modelAnswer: decodeEntities(q.a),
      })),
    };
  }

  // assessment: levels + legacy calc() rules (need{}) as data
  const assess = C('ASSESS');
  result['assessment.json'] = {
    skills: assess.map((a) => ({ key: a.k, name: a.n, levels: a.l, moduleId: a.m })),
    moduleStartWeek: C('MOD_WEEK'),
    rules: [
      {
        moduleId: 0,
        requires: [
          { skill: 'temel', min: 2 },
          { skill: 'py', min: 2 },
        ],
      },
      { moduleId: 1, requires: [{ skill: 'sql', min: 2 }] },
      { moduleId: 2, requires: [{ skill: 'sql', min: 3 }] },
      { moduleId: 3, requires: [{ skill: 'model', min: 2 }] },
      { moduleId: 4, requires: [{ skill: 'excel', min: 2 }] },
      { moduleId: 5, requires: [{ skill: 'bi', min: 2 }] },
      { moduleId: 6, requires: [{ skill: 'py', min: 3 }] },
      { moduleId: 7, requires: [{ skill: 'stat', min: 2 }] },
      { moduleId: 8, requires: [] },
      { moduleId: 9, requires: [{ skill: 'temel', min: 2 }] },
      { moduleId: 10, requires: [{ skill: 'mds', min: 2 }] },
      { moduleId: 11, requires: [{ skill: 'mds', min: 3 }] },
      { moduleId: 12, requires: [] },
    ],
  };

  // program
  const weekModules = (title, n) => {
    const m = /\(Modül ([^)]+)\)/.exec(title);
    if (m) return m[1].split(/[+/]/).map((x) => Number(x.trim()));
    if (n === 19) return [11, 12];
    return [];
  };
  result['program.json'] = {
    weeks: C('WEEKS').map(([n, title, items]) => ({ n, title, items, moduleIds: weekModules(title, n) })),
    routines: [
      '**Her gün 20 dk SQL:** Hafta 1-4 SQLBolt/Mode → Hafta 5+ LeetCode SQL 50 → Hafta 9+ DataLemur/StrataScratch.',
      '**Cuma:** O haftanın konusunu İngilizce, 3 dakikada, numaralı adımlarla sesli anlat; kaydet, dinle.',
      "**Pazar:** GitHub'a commit + README güncelle. Boş hafta geçmesin.",
      "**Hafta 9'dan itibaren:** Haftada 5 başvuru (hedefli, ilan beceri listesine göre özgeçmiş uyarlayarak), 1 mock mülakat (bu lab veya benimle).",
    ],
  };

  result['sources.json'] = Object.entries(C('SRC')).flatMap(([k, list]) =>
    list.map(([title, url]) => ({ category: SOURCE_CATEGORIES[k], title, url })),
  );

  // track-specific files live under content/tracks/da-ae/
  const ROOT_FILES = new Set(['courses.json', 'sources.json']);
  return Object.fromEntries(Object.entries(result).map(([k, v]) => [ROOT_FILES.has(k) ? k : `tracks/${TRACK}/${k}`, v]));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const result = extract();
  for (const [file, data] of Object.entries(result)) out(file, data);
  console.log(`extract-legacy: ${Object.keys(result).length} files written to content/`);
}
