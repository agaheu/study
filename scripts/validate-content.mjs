// Validates every file under content/ against content/schema and checks cross-references.
// Usage: npm run validate:content
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv';
import { load as yamlLoad } from 'js-yaml';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', 'content');

// Collections: base file + optional extra files in a same-named folder (e.g. quiz.json + quiz/*.json).
export const TRACK_COLLECTIONS = {
  quiz: 'quiz-question',
  flashcards: 'flashcard',
  'mock-interview': 'mock-question',
  'python-exercises': 'python-exercise',
  'sql-tasks': 'sql-task',
};
export const ROOT_COLLECTIONS = { courses: 'course', sources: 'source' };
const ROOT_SINGLES = { 'site.json': 'site', 'prompts.json': 'prompts' };
const TRACK_SINGLES = { 'track.json': 'track', 'assessment.json': 'assessment', 'program.json': 'program' };

function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

export function parseFrontmatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  if (!m) return { data: null, body: text };
  return { data: yamlLoad(m[1]), body: m[2] };
}

const newTrack = () => ({ items: {}, modules: [], diagnostics: [], singles: {}, index: null });

export function validateContent(root = ROOT) {
  const errors = [];
  const ajv = new Ajv({ allErrors: true });
  for (const f of readdirSync(join(root, 'schema'))) {
    ajv.addSchema(JSON.parse(readFileSync(join(root, 'schema', f), 'utf8')));
  }
  const check = (schemaId, data, file) => {
    const v = ajv.getSchema(schemaId);
    const ok = v(data);
    if (!ok) for (const e of v.errors) errors.push(`${file}: ${e.instancePath || '/'} ${e.message}`);
    return ok;
  };
  const load = (file, rel) => {
    try {
      return JSON.parse(readFileSync(file, 'utf8'));
    } catch (e) {
      errors.push(`${rel}: geçersiz JSON (${e.message})`);
      return undefined;
    }
  };
  const collect = (bucket, name, schemaId, data, rel) => {
    if (!Array.isArray(data)) return errors.push(`${rel}: bir dizi (array) olmalı`);
    data.forEach((it, i) => check(schemaId, it, `${rel}[${i}]`));
    (bucket[name] ??= []).push(...data.map((it) => ({ ...it, _file: rel })));
  };

  const rootItems = {};
  const tracks = {};

  for (const file of walk(root)) {
    const rel = relative(root, file).split('\\').join('/');
    if (rel.startsWith('schema/') || rel === 'CHANGELOG.md' || rel === 'sql-seed.sql') continue;
    if (rel.startsWith('pages/') && rel.endsWith('.md')) {
      const { data } = parseFrontmatter(readFileSync(file, 'utf8'));
      if (!data) errors.push(`${rel}: frontmatter (---) eksik`);
      else check('page', data, rel);
      continue;
    }
    const parts = rel.split('/');
    if (parts[0] === 'tracks' && parts.length >= 3) {
      const id = parts[1];
      const t = (tracks[id] ??= newTrack());
      const sub = parts.slice(2);
      const subRel = sub.join('/');
      if (subRel === 'README.md') continue;
      if (!subRel.endsWith('.json')) {
        errors.push(`${rel}: beklenmeyen dosya`);
        continue;
      }
      const data = load(file, rel);
      if (data === undefined) continue;
      const head = sub[0].replace(/\.json$/, '');
      if (TRACK_SINGLES[subRel]) {
        if (check(TRACK_SINGLES[subRel], data, rel)) t.singles[subRel] = data;
      } else if (TRACK_COLLECTIONS[head] && sub.length <= 2) collect(t.items, head, TRACK_COLLECTIONS[head], data, rel);
      else if (subRel === 'modules/index.json') {
        if (check('module-index', data, rel)) t.index = data;
      } else if (sub[0] === 'modules' && sub.length === 2) {
        check('module', data, rel);
        t.modules.push({ ...data, _file: rel, _name: sub[1] });
      } else if (sub[0] === 'diagnostics' && sub.length === 2) {
        check('diagnostic', data, rel);
        t.diagnostics.push({ ...data, _file: rel });
      } else errors.push(`${rel}: hangi şemaya ait olduğu bilinmiyor (CONTENT_AUTHORING.md'ye bak)`);
      continue;
    }
    if (!rel.endsWith('.json')) {
      errors.push(`${rel}: beklenmeyen dosya`);
      continue;
    }
    const data = load(file, rel);
    if (data === undefined) continue;
    const head = parts[0].replace(/\.json$/, '');
    if (ROOT_SINGLES[rel]) check(ROOT_SINGLES[rel], data, rel);
    else if (ROOT_COLLECTIONS[head] && parts.length <= 2) collect(rootItems, head, ROOT_COLLECTIONS[head], data, rel);
    else errors.push(`${rel}: hangi şemaya ait olduğu bilinmiyor (CONTENT_AUTHORING.md'ye bak)`);
  }

  const uniq = (list, label) => {
    const seen = new Set();
    for (const it of list) {
      const key = it.id ?? it.url;
      if (seen.has(key)) errors.push(`${it._file}: tekrar eden id "${key}" (${label})`);
      seen.add(key);
    }
  };
  for (const [name, list] of Object.entries(rootItems)) uniq(list, name);

  const counts = { tracks: {} };
  for (const [name, list] of Object.entries(rootItems)) counts[name] = list.length;

  for (const [id, t] of Object.entries(tracks)) {
    const P = `tracks/${id}`;
    const meta = t.singles['track.json'];
    if (!meta) {
      errors.push(`${P}/track.json eksik`);
      continue;
    }
    if (meta.id !== id) errors.push(`${P}/track.json: id "${meta.id}" klasör adıyla ("${id}") aynı olmalı`);
    if (!t.index) errors.push(`${P}/modules/index.json eksik`);
    const active = meta.status === 'active';
    if (active) {
      if (!t.index?.modules.length) errors.push(`${P}: aktif yolda en az 1 modül olmalı`);
      for (const f of ['assessment.json', 'program.json']) if (!t.singles[f]) errors.push(`${P}/${f} eksik (aktif yol)`);
    }
    const moduleIds = new Set(t.modules.map((m) => m.id));
    for (const e of t.index?.modules ?? []) {
      const m = t.modules.find((x) => x._name === e.file);
      if (!m) errors.push(`${P}/modules/index.json: ${e.file} dosyası yok`);
      else if (m.id !== e.id || m.slug !== e.slug) errors.push(`${P}/modules/index.json: ${e.file} id/slug uyuşmuyor`);
    }
    for (const m of t.modules) {
      if (!t.index?.modules.some((e) => e.file === m._name)) errors.push(`${m._file}: modules/index.json'da listelenmemiş`);
      if (active && m.draft) errors.push(`${m._file}: aktif yolda taslak modül var (önce onayla, "draft" alanını kaldır)`);
    }
    for (const [name, list] of Object.entries(t.items)) {
      uniq(list, name);
      for (const it of list) if (!moduleIds.has(it.moduleId)) errors.push(`${it._file}: moduleId ${it.moduleId} yok`);
    }
    for (const q of t.items.quiz ?? []) {
      if (q.answerIndex >= q.options.length) errors.push(`${q._file}: ${q.id} answerIndex seçenek sayısından büyük`);
    }
    const pools = {
      'sql-tasks': new Set((t.items['sql-tasks'] ?? []).map((x) => x.id)),
      quiz: new Set((t.items.quiz ?? []).map((q) => q.id)),
      python: new Set((t.items['python-exercises'] ?? []).map((x) => x.id)),
    };
    for (const m of t.modules) {
      for (const p of m.prerequisites ?? []) if (!moduleIds.has(p)) errors.push(`${m._file}: prerequisite ${p} yok`);
      const parts = m.evidence?.kind === 'all' ? (m.evidence.parts ?? []) : m.evidence ? [m.evidence] : [];
      for (const part of parts) {
        const pool = pools[part.kind];
        if (!pool) continue;
        if (part.ref.length === 0) errors.push(`${m._file}: evidence (${part.kind}) ref boş`);
        for (const r of part.ref) if (!pool.has(r)) errors.push(`${m._file}: evidence ref "${r}" (${part.kind}) yok`);
      }
    }
    for (const x of t.items['python-exercises'] ?? []) {
      for (const s of x.check?.setup ?? []) {
        if (!pools.python.has(s)) errors.push(`${x._file}: ${x.id} check.setup "${s}" yok`);
        if (s === x.id) errors.push(`${x._file}: ${x.id} kendi setup'ında olamaz`);
      }
    }
    for (const d of t.diagnostics) if (!moduleIds.has(d.moduleId)) errors.push(`${d._file}: moduleId ${d.moduleId} yok`);
    for (const w of t.singles['program.json']?.weeks ?? [])
      for (const mid of w.moduleIds) if (!moduleIds.has(mid)) errors.push(`${P}/program.json: hafta ${w.n} modül ${mid} yok`);
    const assessment = t.singles['assessment.json'];
    if (assessment) {
      const skills = new Set(assessment.skills.map((s) => s.key));
      for (const r of assessment.rules) {
        if (!moduleIds.has(r.moduleId)) errors.push(`${P}/assessment.json: rule modül ${r.moduleId} yok`);
        for (const q of r.requires) if (!skills.has(q.skill)) errors.push(`${P}/assessment.json: beceri "${q.skill}" yok`);
      }
      for (const mid of moduleIds)
        if (!(mid in assessment.moduleStartWeek)) errors.push(`${P}/assessment.json: moduleStartWeek modül ${mid} eksik`);
    }
    counts.tracks[id] = {
      ...Object.fromEntries(Object.entries(t.items).map(([k, v]) => [k, v.length])),
      modules: t.modules.length,
      diagnostics: t.diagnostics.length,
    };
  }

  // unlock rules refer to other tracks
  for (const [id, t] of Object.entries(tracks)) {
    const u = t.singles['track.json']?.unlock;
    if (!u) continue;
    const target = tracks[u.track];
    if (!target || u.track === id) errors.push(`tracks/${id}/track.json: unlock.track "${u.track}" geçersiz`);
    else
      for (const mid of u.evidencedModules)
        if (!target.modules.some((m) => m.id === mid))
          errors.push(`tracks/${id}/track.json: unlock modül ${mid} "${u.track}" yolunda yok`);
  }
  if (!Object.values(tracks).some((t) => t.singles['track.json']?.status === 'active')) errors.push('en az bir aktif yol olmalı');
  if (!existsSync(join(root, 'sql-seed.sql'))) errors.push('sql-seed.sql eksik');

  return { errors, counts };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { errors, counts } = validateContent();
  if (errors.length) {
    console.error(`validate:content — ${errors.length} hata:\n  ` + errors.join('\n  '));
    process.exit(1);
  }
  console.log('validate:content OK', JSON.stringify(counts));
}
